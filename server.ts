import express from 'express';
import path from 'path';
import fs from 'node:fs/promises';
import crypto from 'crypto';
import { fileURLToPath } from 'url';
import dotenv from 'dotenv';
import { GoogleGenAI, ThinkingLevel, Type } from '@google/genai';
import {
  findVerifiedLearnedTemplate,
  recordLearnedFoodTemplate,
  getLearnedTemplatesCount,
} from './src/services/learnedFoodCache.js';
import {
  buildNutritionSystemInstruction,
  reconcileNutritionConsistency,
} from './src/services/nutritionKnowledgeBase.js';

dotenv.config();

const currentUrl = typeof import.meta !== 'undefined' && import.meta.url ? import.meta.url : null;
const __filename = currentUrl ? fileURLToPath(currentUrl) : process.cwd();
const __dirname = path.dirname(__filename);

const PORT = 3000;

// Deterministic in-memory calculation cache for identical queries
interface CachedMealResult {
  data: any;
  timestamp: number;
}
const recentMealCalculationsCache = new Map<string, CachedMealResult>();

function generateMealInputHash(notes: string, images: string[], language: string = 'ar'): string {
  const hash = crypto.createHash('sha256');
  hash.update(language || 'ar');
  hash.update((notes || '').trim().toLowerCase());
  if (Array.isArray(images)) {
    for (const img of images) {
      if (typeof img === 'string') {
        hash.update(img.slice(0, 300) + img.slice(-300) + String(img.length));
      }
    }
  }
  return hash.digest('hex');
}

// Process-level resilience so transient upstream/socket rejections never crash the server
process.on('unhandledRejection', (reason) => {
  console.error('[Server] Unhandled promise rejection prevented crash:', reason);
});
process.on('uncaughtException', (err) => {
  console.error('[Server] Uncaught exception intercepted:', err);
});

// Lightweight async concurrency queue (semaphore) to smooth concurrent spikes without dropping requests or OOMing
class QueueFullError extends Error {
  constructor() {
    super('QUEUE_FULL');
    this.name = 'QueueFullError';
  }
}

class ClientAbortedError extends Error {
  constructor() {
    super('CLIENT_ABORTED');
    this.name = 'ClientAbortedError';
  }
}

class MissingApiKeyError extends Error {
  constructor() {
    super('GEMINI_API_KEY is not configured');
    this.name = 'MissingApiKeyError';
  }
}

function createConcurrencyLimiter(maxConcurrent: number, maxQueue: number) {
  let activeCount = 0;
  const waitingQueue: Array<{
    fn: () => Promise<any>;
    resolve: (value: any) => void;
    reject: (reason?: any) => void;
    isAborted?: () => boolean;
  }> = [];

  const next = () => {
    while (activeCount < maxConcurrent && waitingQueue.length > 0) {
      const task = waitingQueue.shift()!;
      if (task.isAborted?.()) {
        task.reject(new ClientAbortedError());
        continue;
      }
      activeCount++;
      Promise.resolve()
        .then(() => task.fn())
        .then(
          (val) => {
            activeCount--;
            task.resolve(val);
            next();
          },
          (err) => {
            activeCount--;
            task.reject(err);
            next();
          }
        );
    }
  };

  return function runLimited<T>(fn: () => Promise<T>, isAborted?: () => boolean): Promise<T> {
    if (isAborted?.()) {
      return Promise.reject(new ClientAbortedError());
    }
    if (activeCount < maxConcurrent) {
      activeCount++;
      return Promise.resolve()
        .then(fn)
        .finally(() => {
          activeCount--;
          next();
        });
    }
    if (waitingQueue.length >= maxQueue) {
      return Promise.reject(new QueueFullError());
    }
    return new Promise<T>((resolve, reject) => {
      waitingQueue.push({ fn, resolve, reject, isAborted });
    });
  };
}

function raceWithTimeout<T>(promise: Promise<T>, timeoutMs: number, timeoutMessage: string): Promise<T> {
  // Prevent delayed rejection on abandoned promise if timeout wins first
  promise.catch(() => {});
  let timeoutId: ReturnType<typeof setTimeout> | undefined;
  const timeoutPromise = new Promise<never>((_, reject) => {
    timeoutId = setTimeout(() => reject(new Error(timeoutMessage)), timeoutMs);
  });
  return Promise.race([promise, timeoutPromise]).finally(() => {
    if (timeoutId) clearTimeout(timeoutId);
  });
}

function isTransientUpstreamError(err: any): boolean {
  const status = err?.status ?? err?.code ?? err?.response?.status;
  if (status === 429 || status === 502 || status === 503 || status === 504) return true;
  const msg = String(err?.message || err || '').toLowerCase();
  return (
    msg.includes('429') ||
    msg.includes('503') ||
    msg.includes('resource_exhausted') ||
    msg.includes('rate limit') ||
    msg.includes('overloaded') ||
    msg.includes('econnreset') ||
    msg.includes('etimedout') ||
    msg.includes('socket hang up') ||
    msg.includes('fetch failed')
  );
}

function classifyApiErrorStatus(err: any): number {
  if (err instanceof MissingApiKeyError || err instanceof QueueFullError) {
    return 503;
  }
  const msg = String(err?.message || err || '').toLowerCase();
  if (msg.includes('timed out') || msg.includes('etimedout') || err?.name === 'AbortError') {
    return 504;
  }
  if (isTransientUpstreamError(err)) {
    return 503;
  }
  return 500;
}

const geminiCalculateLimiter = createConcurrencyLimiter(6, 30);
const geminiTranscribeLimiter = createConcurrencyLimiter(6, 20);
const barcodeLookupLimiter = createConcurrencyLimiter(8, 30);

// In-flight request coalescing to prevent cache stampedes under simultaneous duplicate requests
const inFlightBarcodeLookups = new Map<string, Promise<{ found: boolean; product?: Record<string, unknown> }>>();
const inFlightCalorieCalculations = new Map<string, Promise<any>>();

// Lazy/safe initialization for Gemini
let aiClient: GoogleGenAI | null = null;
function getGeminiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) {
    throw new MissingApiKeyError();
  }
  if (!aiClient) {
    aiClient = new GoogleGenAI({
      apiKey,
      httpOptions: {
        headers: {
          'User-Agent': 'aistudio-build',
        },
      },
    });
  }
  return aiClient;
}

async function startServer() {
  const app = express();

  // Keep global JSON limit lean; allow larger 25mb payloads specifically on media calculation/transcription routes
  const defaultJsonParser = express.json({ limit: '2mb' });
  const mediaJsonParser = express.json({ limit: '25mb' });

  app.use((req, res, next) => {
    if (req.path === '/api/calculate-calories' || req.path === '/api/transcribe-audio') {
      return mediaJsonParser(req, res, next);
    }
    return defaultJsonParser(req, res, next);
  });
  app.use(express.urlencoded({ extended: true, limit: '2mb' }));

  // Clean JSON error handling for malformed bodies or oversized payloads
  app.use((err: any, req: express.Request, res: express.Response, next: express.NextFunction) => {
    if (!err) return next();
    if (err.type === 'entity.too.large' || err.status === 413) {
      console.warn(`[API Error] ${req.method} ${req.path} status=413 Payload too large`);
      if (!res.headersSent) {
        return res.status(413).json({
          success: false,
          error: 'حجم البيانات المرسلة كبير جداً. يرجى تقليل حجم أو عدد الصور.',
        });
      }
      return;
    }
    if (err instanceof SyntaxError && 'body' in err) {
      console.warn(`[API Error] ${req.method} ${req.path} status=400 Invalid JSON body`);
      if (!res.headersSent) {
        return res.status(400).json({
          success: false,
          error: 'تنسيق JSON غير صالح.',
        });
      }
      return;
    }
    return next(err);
  });

  // Health check
  app.get('/api/health', (_req, res) => {
    res.json({ status: 'ok', timestamp: new Date().toISOString() });
  });

  // In-memory cache for barcode product lookups (24h TTL)
  interface CachedBarcodeEntry {
    found: boolean;
    product?: Record<string, unknown>;
    timestamp: number;
  }
  const recentBarcodeCache = new Map<string, CachedBarcodeEntry>();

  const parseNumericQuantity = (raw: unknown): number | undefined => {
    if (typeof raw === 'number' && Number.isFinite(raw) && raw > 0) return raw;
    if (typeof raw !== 'string') return undefined;
    const match = raw.replace(',', '.').match(/(\d+(?:\.\d+)?)\s*(kg|كجم|l|لتر|g|gm|ml|جم|غ|مل)?/i);
    if (!match) return undefined;
    const num = parseFloat(match[1]);
    if (!Number.isFinite(num) || num <= 0) return undefined;
    const unit = (match[2] || '').toLowerCase();
    if (unit === 'kg' || unit === 'كجم' || unit === 'l' || unit === 'لتر') {
      return Math.round(num * 1000);
    }
    return Math.round(num * 10) / 10;
  };

  const toFiniteNumber = (val: unknown): number | null => {
    if (typeof val === 'number' && Number.isFinite(val)) return val;
    if (typeof val === 'string' && val.trim() !== '') {
      const parsed = Number(val);
      return Number.isFinite(parsed) ? parsed : null;
    }
    return null;
  };

  const fetchOpenFoodFactsProduct = async (barcode: string): Promise<any | null> => {
    const fields = [
      'code',
      'product_name',
      'product_name_ar',
      'product_name_en',
      'product_name_fa',
      'product_name_ku',
      'generic_name',
      'generic_name_ar',
      'generic_name_en',
      'brands',
      'quantity',
      'serving_size',
      'serving_quantity',
      'product_quantity',
      'nutriments',
      'image_front_small_url',
      'image_front_url',
      'nutriscore_grade',
    ].join(',');

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 8500);
    try {
      const url = `https://world.openfoodfacts.org/api/v2/product/${encodeURIComponent(barcode)}.json?fields=${fields}`;
      const response = await fetch(url, {
        headers: {
          'User-Agent': 'AkeelNutritionApp/1.4.1 (+https://akeel.app)',
          Accept: 'application/json',
        },
        signal: controller.signal,
      });
      if (!response.ok) return null;
      const json = (await response.json()) as any;
      if (json && json.status === 1 && json.product) {
        return json.product;
      }
      return null;
    } finally {
      clearTimeout(timer);
    }
  };

  // Barcode Nutrition Lookup API
  app.get('/api/barcode/:code', async (req, res) => {
    let clientClosed = false;
    res.on('close', () => {
      if (!res.writableFinished) clientClosed = true;
    });

    try {
      const rawCode = typeof req.params.code === 'string' ? req.params.code : '';
      const cleanCode = rawCode.trim().replace(/\s+/g, '');
      const rawLang = typeof req.query.lang === 'string' ? req.query.lang : 'ar';
      const language =
        rawLang === 'ar' || rawLang === 'en' || rawLang === 'fa' || rawLang === 'ku' || rawLang === 'tk'
          ? rawLang
          : 'ar';

      if (!/^[A-Za-z0-9\-]{6,24}$/.test(cleanCode)) {
        return res.status(400).json({
          success: false,
          found: false,
          error: 'رمز الباركود غير صالح.',
        });
      }

      const cacheKey = `${cleanCode}_${language}`;
      const cached = recentBarcodeCache.get(cacheKey);
      if (cached && Date.now() - cached.timestamp < 24 * 60 * 60 * 1000) {
        return res.json({
          success: true,
          found: cached.found,
          ...(cached.product ? { product: cached.product } : {}),
        });
      }

      let lookupPromise = inFlightBarcodeLookups.get(cacheKey);
      if (!lookupPromise) {
        lookupPromise = barcodeLookupLimiter(
          async () => {
            let rawProduct = await fetchOpenFoodFactsProduct(cleanCode);
            // UPC-A (12 digits) -> try 13-digit EAN-13 leading zero fallback if needed
            if (!rawProduct && /^\d{12}$/.test(cleanCode)) {
              rawProduct = await fetchOpenFoodFactsProduct(`0${cleanCode}`);
            }

            if (!rawProduct) {
              if (recentBarcodeCache.size >= 500) {
                const oldest = recentBarcodeCache.keys().next().value;
                if (oldest) recentBarcodeCache.delete(oldest);
              }
              recentBarcodeCache.set(cacheKey, { found: false, timestamp: Date.now() });
              return { found: false };
            }

            const nutriments: Record<string, unknown> =
              rawProduct.nutriments && typeof rawProduct.nutriments === 'object'
                ? rawProduct.nutriments
                : {};

            const kcal100gDirect =
              toFiniteNumber(nutriments['energy-kcal_100g']) ??
              toFiniteNumber(nutriments['energy-kcal_value']) ??
              toFiniteNumber(nutriments['energy-kcal']);
            const kj100g = toFiniteNumber(nutriments['energy_100g']);
            const energyUnit = typeof nutriments['energy_unit'] === 'string' ? nutriments['energy_unit'].toLowerCase() : '';

            const calories100g =
              kcal100gDirect !== null
                ? Math.max(0, Math.round(kcal100gDirect))
                : kj100g !== null
                ? Math.max(0, Math.round(energyUnit === 'kcal' ? kj100g : kj100g / 4.184))
                : 0;

            const protein100gRaw =
              toFiniteNumber(nutriments['proteins_100g']) ??
              toFiniteNumber(nutriments['proteins_value']) ??
              0;
            const carbs100gRaw =
              toFiniteNumber(nutriments['carbohydrates_100g']) ??
              toFiniteNumber(nutriments['carbohydrates_value']) ??
              0;
            const fat100gRaw =
              toFiniteNumber(nutriments['fat_100g']) ??
              toFiniteNumber(nutriments['fat_value']) ??
              0;

            const per100g = {
              calories: calories100g,
              protein: Math.max(0, Math.round(protein100gRaw * 10) / 10),
              carbs: Math.max(0, Math.round(carbs100gRaw * 10) / 10),
              fat: Math.max(0, Math.round(fat100gRaw * 10) / 10),
            };

            const servingGramsRaw =
              toFiniteNumber(rawProduct.serving_quantity) ??
              parseNumericQuantity(rawProduct.serving_size);
            const servingGrams =
              servingGramsRaw && servingGramsRaw > 0 ? Math.round(servingGramsRaw * 10) / 10 : undefined;

            const kcalServingDirect = toFiniteNumber(nutriments['energy-kcal_serving']);
            const kjServing = toFiniteNumber(nutriments['energy_serving']);
            const proteinServing = toFiniteNumber(nutriments['proteins_serving']);
            const carbsServing = toFiniteNumber(nutriments['carbohydrates_serving']);
            const fatServing = toFiniteNumber(nutriments['fat_serving']);

            const hasExplicitServingNutrients =
              kcalServingDirect !== null ||
              kjServing !== null ||
              proteinServing !== null ||
              carbsServing !== null ||
              fatServing !== null;

            let perServing:
              | { grams: number; calories: number; protein: number; carbs: number; fat: number }
              | undefined;

            if (servingGrams || hasExplicitServingNutrients) {
              const effGrams = servingGrams || 100;
              const factor = effGrams / 100;
              const servingCal =
                kcalServingDirect !== null
                  ? Math.max(0, Math.round(kcalServingDirect))
                  : kjServing !== null
                  ? Math.max(0, Math.round(energyUnit === 'kcal' ? kjServing : kjServing / 4.184))
                  : Math.round(per100g.calories * factor);

              perServing = {
                grams: effGrams,
                calories: servingCal,
                protein:
                  proteinServing !== null
                    ? Math.max(0, Math.round(proteinServing * 10) / 10)
                    : Math.round(per100g.protein * factor * 10) / 10,
                carbs:
                  carbsServing !== null
                    ? Math.max(0, Math.round(carbsServing * 10) / 10)
                    : Math.round(per100g.carbs * factor * 10) / 10,
                fat:
                  fatServing !== null
                    ? Math.max(0, Math.round(fatServing * 10) / 10)
                    : Math.round(per100g.fat * factor * 10) / 10,
              };
            }

            const hasNutritionData =
              kcal100gDirect !== null ||
              kj100g !== null ||
              toFiniteNumber(nutriments['proteins_100g']) !== null ||
              toFiniteNumber(nutriments['carbohydrates_100g']) !== null ||
              toFiniteNumber(nutriments['fat_100g']) !== null ||
              hasExplicitServingNutrients;

            const packageGrams =
              toFiniteNumber(rawProduct.product_quantity) ??
              parseNumericQuantity(rawProduct.quantity) ??
              undefined;

            const defaultGrams =
              perServing && perServing.grams >= 5 && perServing.grams <= 1000
                ? Math.round(perServing.grams)
                : packageGrams && packageGrams >= 5 && packageGrams <= 500
                ? Math.round(packageGrams)
                : 100;

            const rawName =
              (typeof rawProduct[`product_name_${language}`] === 'string' &&
                rawProduct[`product_name_${language}`].trim()) ||
              (typeof rawProduct.product_name === 'string' && rawProduct.product_name.trim()) ||
              (typeof rawProduct.product_name_en === 'string' && rawProduct.product_name_en.trim()) ||
              (typeof rawProduct.product_name_ar === 'string' && rawProduct.product_name_ar.trim()) ||
              (typeof rawProduct[`generic_name_${language}`] === 'string' &&
                rawProduct[`generic_name_${language}`].trim()) ||
              (typeof rawProduct.generic_name === 'string' && rawProduct.generic_name.trim()) ||
              cleanCode;

            let localizedName = String(rawName).trim();
            const brand =
              typeof rawProduct.brands === 'string'
                ? rawProduct.brands.split(',')[0].trim()
                : '';

            const needsArabicScriptLocalization =
              language !== 'en' &&
              !/[\u0600-\u06FF]/.test(localizedName) &&
              /[A-Za-z]{2,}/.test(localizedName) &&
              Boolean(process.env.GEMINI_API_KEY);

            if (needsArabicScriptLocalization) {
              try {
                const ai = getGeminiClient();
                const targetLangName =
                  language === 'fa'
                    ? 'Persian'
                    : language === 'ku'
                    ? 'Sorani Kurdish'
                    : language === 'tk'
                    ? 'Turkmen written in the extended Arabic script (تورکمنچه, using پ، چ، ژ، گ، ڭ، ۆ، ە، ی، ئ — NOT Latin)'
                    : 'Arabic';
                const genP = ai.models.generateContent({
                  model: 'gemini-4-hydrogen',
                  contents: `Translate this packaged food product name accurately and concisely into ${targetLangName} (output ONLY the translated product name, no quotes or explanation): "${localizedName}"`,
                  config: {
                    thinkingConfig: { thinkingLevel: ThinkingLevel.MINIMAL },
                  },
                });
                const aiResp: any = await raceWithTimeout(genP, 3000, 'Barcode title translation timed out');
                const translated = typeof aiResp?.text === 'string' ? aiResp.text.trim() : '';
                if (translated && translated.length > 1 && translated.length < 120) {
                  localizedName = translated;
                }
              } catch {
                // Non-blocking fallback: keep original product name
              }
            }

            const productPayload = {
              barcode: cleanCode,
              productName: localizedName,
              brand,
              imageUrl:
                (typeof rawProduct.image_front_small_url === 'string' && rawProduct.image_front_small_url) ||
                (typeof rawProduct.image_front_url === 'string' && rawProduct.image_front_url) ||
                undefined,
              quantityLabel: typeof rawProduct.quantity === 'string' ? rawProduct.quantity.trim() : undefined,
              servingSizeLabel:
                typeof rawProduct.serving_size === 'string' ? rawProduct.serving_size.trim() : undefined,
              packageGrams: packageGrams ? Math.round(packageGrams) : undefined,
              defaultGrams,
              nutriscoreGrade:
                typeof rawProduct.nutriscore_grade === 'string' &&
                /^[a-e]$/i.test(rawProduct.nutriscore_grade.trim())
                  ? rawProduct.nutriscore_grade.trim().toUpperCase()
                  : undefined,
              hasNutritionData,
              per100g,
              ...(perServing ? { perServing } : {}),
            };

            if (recentBarcodeCache.size >= 500) {
              const oldest = recentBarcodeCache.keys().next().value;
              if (oldest) recentBarcodeCache.delete(oldest);
            }
            recentBarcodeCache.set(cacheKey, {
              found: true,
              product: productPayload,
              timestamp: Date.now(),
            });

            return { found: true, product: productPayload };
          },
          () => clientClosed
        ).finally(() => {
          inFlightBarcodeLookups.delete(cacheKey);
        });
        inFlightBarcodeLookups.set(cacheKey, lookupPromise);
      }

      const result = await lookupPromise;
      if (!res.writableEnded && !clientClosed) {
        return res.json({
          success: true,
          found: result.found,
          ...(result.product ? { product: result.product } : {}),
        });
      }
    } catch (err: any) {
      if (err instanceof ClientAbortedError) return;
      if (err instanceof QueueFullError) {
        if (!res.writableEnded) {
          res.setHeader('Retry-After', '2');
          return res.status(503).json({
            success: false,
            found: false,
            error: 'قاعدة بيانات الباركود مشغولة حالياً بكثرة الطلبات. يرجى المحاولة بعد ثوانٍ.',
          });
        }
        return;
      }
      console.error('[Barcode Lookup API] Error:', err);
      if (!res.writableEnded) {
        return res.status(502).json({
          success: false,
          found: false,
          error: 'تعذر الاتصال بقاعدة بيانات الباركود حالياً.',
        });
      }
    }
  });

  // Calorie calculation API
  app.post('/api/calculate-calories', async (req, res) => {
    let clientClosed = false;
    res.on('close', () => {
      if (!res.writableFinished) clientClosed = true;
    });

    try {
      if (!req.body || typeof req.body !== 'object' || Array.isArray(req.body)) {
        return res.status(400).json({
          error: 'تنسيق الطلب غير صالح.',
        });
      }

      const rawBody = req.body as Record<string, unknown>;
      const rawImages = rawBody.images;
      const rawNotes = rawBody.notes;
      const rawLanguage = rawBody.language;

      const images: string[] = Array.isArray(rawImages)
        ? rawImages
            .filter((item): item is string => typeof item === 'string' && item.trim().length > 0)
            .slice(0, 5)
        : [];
      const notes = typeof rawNotes === 'string' ? rawNotes : '';
      const language =
        rawLanguage === 'ar' || rawLanguage === 'en' || rawLanguage === 'fa' || rawLanguage === 'ku' || rawLanguage === 'tk'
          ? rawLanguage
          : 'ar';

      if (images.length === 0 && notes.trim() === '') {
        return res.status(400).json({
          error: 'يرجى تقديم صورة واحدة على الأقل أو نص مفصل لتحليل السعرات.',
        });
      }

      const hasImages = images.length > 0;

      // 1. Deterministic Meal Cache Check
      const mealInputHash = generateMealInputHash(notes, images, language);
      const cachedCalculation = recentMealCalculationsCache.get(mealInputHash);
      if (cachedCalculation && Date.now() - cachedCalculation.timestamp < 24 * 60 * 60 * 1000) {
        console.log(`[Deterministic Cache] Returning identical verified result for repeated meal check`);
        return res.json({
          success: true,
          source: 'deterministic_cache',
          data: cachedCalculation.data,
        });
      }

      // 2. Fast Intelligent Learned Template Lookup
      if (!hasImages && notes.trim() && language === 'ar') {
        const learnedCheck = findVerifiedLearnedTemplate(notes, false);
        if (learnedCheck.matched && learnedCheck.result) {
          console.log(`[Learned Cache] Instant verified template served for query: "${notes.trim()}"`);
          return res.json({
            success: true,
            source: 'learned_template',
            data: learnedCheck.result,
          });
        }
      }

      // 3. Coalesce identical concurrent in-flight calculations & apply concurrency queue
      let calculationPromise = inFlightCalorieCalculations.get(mealInputHash);
      if (!calculationPromise) {
        calculationPromise = geminiCalculateLimiter(
          async () => {
            const ai = getGeminiClient();

            const parts: any[] = [];
            for (const imgStr of images.slice(0, 5)) {
              if (typeof imgStr === 'string') {
                let mimeType = 'image/jpeg';
                let base64Data = imgStr;

                if (imgStr.startsWith('data:')) {
                  const match = imgStr.match(/^data:([^;]+);base64,(.+)$/);
                  if (match) {
                    mimeType = match[1];
                    base64Data = match[2];
                  }
                }

                parts.push({
                  inlineData: {
                    mimeType: mimeType,
                    data: base64Data,
                  },
                });
              }
            }

            const systemInstruction = buildNutritionSystemInstruction({
              language,
              hasImages,
              hasNotes: notes.trim().length > 0,
            });

            const languageLabel =
              language === 'tk'
                ? 'تورکمنچه (اللغة التركمانية بالأحرف العربية الإضافية پ، چ، ژ، گ، ڭ، ۆ، ە، ی، ئ)'
                : language === 'ku'
                ? 'زمانی کوردی سۆرانی'
                : language === 'fa'
                ? 'زبان فارسی'
                : language === 'en'
                ? 'English'
                : 'اللغة العربية الفصحى';

            const userTextPrompt = hasImages
              ? `قم بتحليل الصور الغذائية المرفقة${images.length > 1 ? ` (${images.length} صور — ادمج الزوايا للتحقق من العمق والارتفاع وعدم تكرار نفس الطبق)` : ''} بدقة عالية لتحديد نوع كل عنصر وطريقة طهيه وتقدير وزنه وحجمه الفعلي بالجرام أو المليلتر وسعراته والماكروز.
${notes ? `ملاحظات وتفاصيل إضافية من المستخدم: "${notes}"` : 'لا توجد ملاحظات نصية إضافية؛ اعتمد على التحليل البصري الدقيق للمكونات والصلصات والزيوت الظاهرة وأي نصوص/ملصقات على العبوات.'}
تنبيه حاسم: نفّذ الحسابات الحجمية والهندسية داخلياً بصمت تام؛ يُمنع منعاً باتاً ذكر أي مقارنة بأدوات مائدة أو أجسام مرجعية أو شرح أسلوب القياس في النتيجة. اكتب النتيجة باللغة المطلوبة حصراً (${languageLabel}) بصيغة JSON مطابقة للمخطط المحدد.`
              : `قم بتحليل وتقدير السعرات الحرارية والعناصر الغذائية لهذا المدخل بدقة علمية ورياضية مباشرة.
${notes ? `ملاحظات وتفاصيل إضافية من المستخدم: "${notes}"` : 'لا توجد ملاحظات نصية إضافية.'}
تنبيه حاسم: يمنع منعاً باتاً ذكر أي مقارنة بأدوات مائدة أو أجسام مرجعية في الشرح. اكتب النتيجة باللغة المطلوبة حصراً (${languageLabel}) بصيغة JSON مطابقة للمخطط المحدد.`;

            parts.push({ text: userTextPrompt });

            const candidateModels = [
              {
                name: 'gemini-4-hydrogen',
                thinkingLevel: hasImages ? ThinkingLevel.MEDIUM : ThinkingLevel.LOW,
                timeoutMs: hasImages ? 28000 : 18000,
                supportsTemperature: false,
              },
              {
                name: 'gemini-3.1-flash-lite',
                thinkingLevel: ThinkingLevel.MINIMAL,
                timeoutMs: hasImages ? 18000 : 14000,
                supportsTemperature: true,
              },
            ];

            let lastError: any = null;
            let parsedData: any = null;
            let successfulModel = '';

            for (const candidate of candidateModels) {
              const modelName = candidate.name;
              const modelConfig: any = {
                ...(candidate.supportsTemperature ? { temperature: 0.1 } : {}),
                systemInstruction: systemInstruction,
                responseMimeType: 'application/json',
                responseSchema: {
                  type: Type.OBJECT,
                  properties: {
                    isFood: {
                      type: Type.BOOLEAN,
                      description: 'هل المدخل مادة غذائية أو طعام صالح للأكل البشري (true) أم جماد/عنصر غير صالح للأكل أو غير منطقي (false)',
                    },
                    estimatedCalories: {
                      type: Type.INTEGER,
                      description: 'الرقم الإجمالي التقديري للسعرات الحرارية للوجبة',
                    },
                    summary: {
                      type: Type.STRING,
                      description: 'شرح عقلاني وموجز لمحتوى الوجبة وقيمتها الغذائية باللغة المطلوبة حصراً، دون أي رموز تعبيرية ودون أي حديث عن أدوات قياس أو أجسام مرجعية',
                    },
                    dishes: {
                      type: Type.ARRAY,
                      description: 'قائمة الأصناف والمكونات المكتشفة في الوجبة',
                      items: {
                        type: Type.OBJECT,
                        properties: {
                          name: {
                            type: Type.STRING,
                            description: 'اسم الصنف أو المكون باللغة المطلوبة حصراً',
                          },
                          portion: {
                            type: Type.STRING,
                            description: 'تقدير الكمية أو الوزن بالجرام باللغة المطلوبة حصراً (مثال: حبة متوسطة حوالي 50 جم)',
                          },
                          calories: {
                            type: Type.INTEGER,
                            description: 'السعرات التقديرية لهذا الصنف',
                          },
                        },
                        required: ['name', 'portion', 'calories'],
                      },
                    },
                    nutrients: {
                      type: Type.OBJECT,
                      description: 'تقدير الماكروز بالجرام بدقة',
                      properties: {
                        protein: { type: Type.NUMBER, description: 'البروتين بالجرام' },
                        carbs: { type: Type.NUMBER, description: 'الكربوهيدرات بالجرام' },
                        fat: { type: Type.NUMBER, description: 'الدهون بالجرام' },
                      },
                      required: ['protein', 'carbs', 'fat'],
                    },
                  },
                  required: ['estimatedCalories', 'summary', 'dishes', 'nutrients'],
                },
              };

              if (candidate.thinkingLevel) {
                modelConfig.thinkingConfig = { thinkingLevel: candidate.thinkingLevel };
              }

              // Allow 1 quick jittered retry on transient 429/503/network errors before failing over
              for (let attempt = 0; attempt < 2; attempt++) {
                try {
                  const generatePromise = ai.models.generateContent({
                    model: modelName,
                    contents: {
                      parts: parts,
                    },
                    config: modelConfig,
                  });

                  const response: any = await raceWithTimeout(
                    generatePromise,
                    candidate.timeoutMs,
                    `Model ${modelName} timed out`
                  );

                  const responseText = response.text || '';
                  if (responseText) {
                    try {
                      parsedData = JSON.parse(responseText);
                    } catch {
                      const cleaned = responseText.replace(/```json\n?|\n?```/g, '').trim();
                      parsedData = JSON.parse(cleaned);
                    }

                    if (parsedData && (parsedData.estimatedCalories !== undefined || parsedData.summary)) {
                      successfulModel = modelName;
                      console.log(`[Calorie AI] Successfully processed using model: ${successfulModel}`);
                      break;
                    }
                  }
                } catch (modelErr: any) {
                  lastError = modelErr;
                  if (attempt === 0 && isTransientUpstreamError(modelErr)) {
                    const backoffMs = 350 + Math.floor(Math.random() * 300);
                    await new Promise((r) => setTimeout(r, backoffMs));
                    continue;
                  }
                  console.warn(`[Calorie AI] Model ${modelName} issue (${modelErr?.message || modelErr}), failing over to next model...`);
                  break;
                }
              }

              if (parsedData) break;
            }

            if (!parsedData && !hasImages && notes.trim() && language === 'ar') {
              try {
                const fallbackCheck = findVerifiedLearnedTemplate(notes, false);
                if (fallbackCheck.matched && fallbackCheck.result) {
                  console.log(`[Calorie AI] Graceful fallback to verified template for: "${notes.trim()}"`);
                  parsedData = fallbackCheck.result;
                }
              } catch (fbErr) {
                console.warn('[Calorie AI] Fallback template check failed:', fbErr);
              }
            }

            if (!parsedData) {
              throw lastError || new Error('تعذر الحصول على استجابة من نموذج الذكاء الاصطناعي.');
            }

            const rawCalories = Math.max(0, Math.round(Number(parsedData.estimatedCalories) || 0));
            const rawDishes = Array.isArray(parsedData.dishes)
              ? parsedData.dishes.map((dish: any) => ({
                  name: typeof dish?.name === 'string' ? dish.name : '',
                  portion: typeof dish?.portion === 'string' ? dish.portion : '',
                  calories: Math.max(0, Math.round(Number(dish?.calories) || 0)),
                }))
              : [];
            const isFoodCalculated =
              parsedData.isFood !== false &&
              (rawCalories > 0 || (rawDishes.length > 0 && !String(parsedData.summary || '').includes('غير صالحة')));
            const resolvedIsFood = parsedData.isFood === undefined ? isFoodCalculated : Boolean(parsedData.isFood);

            const reconciled = reconcileNutritionConsistency({
              isFood: resolvedIsFood,
              estimatedCalories: rawCalories,
              dishes: rawDishes,
              nutrients: {
                protein: Number(parsedData.nutrients?.protein) || 0,
                carbs: Number(parsedData.nutrients?.carbs) || 0,
                fat: Number(parsedData.nutrients?.fat) || 0,
              },
            });

            const finalResponseData = {
              isFood: resolvedIsFood,
              estimatedCalories: reconciled.estimatedCalories,
              summary:
                typeof parsedData.summary === 'string' && parsedData.summary.trim()
                  ? parsedData.summary
                  : 'تم تقدير السعرات للوجبة بنجاح.',
              dishes: reconciled.dishes,
              nutrients: reconciled.nutrients,
            };

            if (notes.trim() && finalResponseData.isFood && language === 'ar') {
              recordLearnedFoodTemplate(notes, finalResponseData, hasImages);
            }

            if (recentMealCalculationsCache.size >= 500) {
              const oldestKey = recentMealCalculationsCache.keys().next().value;
              if (oldestKey) recentMealCalculationsCache.delete(oldestKey);
            }
            recentMealCalculationsCache.set(mealInputHash, {
              data: finalResponseData,
              timestamp: Date.now(),
            });

            return finalResponseData;
          },
          () => clientClosed
        ).finally(() => {
          inFlightCalorieCalculations.delete(mealInputHash);
        });
        inFlightCalorieCalculations.set(mealInputHash, calculationPromise);
      }

      const finalResponseData = await calculationPromise;

      if (!res.writableEnded && !clientClosed) {
        return res.json({
          success: true,
          data: finalResponseData,
        });
      }
    } catch (err: any) {
      if (err instanceof ClientAbortedError) return;
      if (err instanceof QueueFullError) {
        if (!res.writableEnded) {
          res.setHeader('Retry-After', '3');
          return res.status(503).json({
            error: 'الخادم يواجه ضغطاً متزامناً حالياً. يرجى المحاولة بعد بضع ثوانٍ.',
          });
        }
        return;
      }
      const httpStatus = classifyApiErrorStatus(err);
      console.error(
        `[API Error] POST /api/calculate-calories status=${httpStatus} message=${err?.message || err}`
      );
      if (!res.writableEnded) {
        if (httpStatus === 503 || httpStatus === 504) {
          res.setHeader('Retry-After', '3');
        }
        return res.status(httpStatus).json({
          error:
            err instanceof MissingApiKeyError
              ? 'الخدمة غير مهيأة حالياً. يرجى المحاولة لاحقاً.'
              : httpStatus === 504
              ? 'استغرق التحليل وقتاً أطول من المعتاد. يرجى إعادة المحاولة.'
              : 'النموذج يواجه ضغطاً مؤقتاً حالياً. يرجى إعادة المحاولة بعد بضع ثوانٍ.',
        });
      }
    }
  });

  // Audio transcription API using Gemini for 100% universal browser and dialect compatibility
  app.post('/api/transcribe-audio', async (req, res) => {
    let clientClosed = false;
    res.on('close', () => {
      if (!res.writableFinished) clientClosed = true;
    });

    try {
      if (!req.body || typeof req.body !== 'object' || Array.isArray(req.body)) {
        return res.status(400).json({ error: 'تنسيق الطلب غير صالح' });
      }

      const rawBody = req.body as Record<string, unknown>;
      const audioData = typeof rawBody.audioData === 'string' ? rawBody.audioData : '';
      const mimeType = typeof rawBody.mimeType === 'string' ? rawBody.mimeType : 'audio/webm';
      const language =
        rawBody.language === 'ar' ||
        rawBody.language === 'en' ||
        rawBody.language === 'fa' ||
        rawBody.language === 'ku' ||
        rawBody.language === 'tk'
          ? rawBody.language
          : 'ar';

      if (!audioData.trim()) {
        return res.status(400).json({ error: 'لم يتم استلام أي بيانات صوتية' });
      }

      let cleanBase64 = audioData;
      let effectiveMime = mimeType || 'audio/webm';
      if (audioData.startsWith('data:')) {
        const match = audioData.match(/^data:([^;]+);base64,(.+)$/);
        if (match) {
          effectiveMime = match[1];
          cleanBase64 = match[2];
        }
      }
      if (effectiveMime && effectiveMime.includes(';')) {
        effectiveMime = effectiveMime.split(';')[0].trim();
      }
      if (effectiveMime === 'audio/x-m4a' || effectiveMime === 'audio/m4a') {
        effectiveMime = 'audio/mp4';
      }

      const transcript = await geminiTranscribeLimiter(async () => {
        const ai = getGeminiClient();
        const langDesc =
          language === 'ar'
            ? 'باللغة العربية (بما فيها اللهجات المختلفة كالعراقية والسعودية والمصرية والشامية والمغاربية والفصحى)'
            : language === 'fa'
            ? 'به زبان فارسی'
            : language === 'ku'
            ? 'بزمانی کوردی'
            : language === 'tk'
            ? 'باللغة التركمانية بالأحرف العربية الإضافية (تورکمنچه: پ، چ، ژ، گ، ڭ، ۆ، ە، ی، ئ — وليس بالأحرف اللاتينية)'
            : 'in English';

        const promptText = `أنت نظام تحويل الصوت إلى نص فائق الدقة متخصص في تسجيل الوجبات والمكونات الغذائية ${langDesc}.
حوّل هذا التسجيل الصوتي بدقة تامة إلى نص مكتوب.
تعليمات صارمة:
1. اكتب نص الكلام المنطوق فقط كما قاله المستخدم بالضبط.
2. لا تضف أي تعليقات، لا تضف مقدمة مثل "النص هو:" أو "المستخدم قال:"، ولا تضف طوابع زمنية.
3. إذا كان التسجيل صامتاً تماماً أو لا يحتوي على كلام مفهوم، أرجع نصاً فارغاً فقط.`;

        const modelsToTry = ['gemini-3.5-transcribe', 'gemini-4-hydrogen'];
        let textResult = '';
        let transcriptionSuccess = false;
        let lastTranscriptionErr: any = null;

        for (const modelName of modelsToTry) {
          for (let attempt = 0; attempt < 2; attempt++) {
            try {
              const genPromise = ai.models.generateContent({
                model: modelName,
                contents: {
                  parts: [
                    {
                      inlineData: {
                        mimeType: effectiveMime,
                        data: cleanBase64,
                      },
                    },
                    {
                      text: promptText,
                    },
                  ],
                },
              });

              const response: any = await raceWithTimeout(
                genPromise,
                15000,
                `Model ${modelName} timed out`
              );
              textResult = (response.text || '').trim();
              transcriptionSuccess = true;
              break;
            } catch (mErr: any) {
              lastTranscriptionErr = mErr;
              if (attempt === 0 && isTransientUpstreamError(mErr)) {
                await new Promise((r) => setTimeout(r, 300 + Math.floor(Math.random() * 250)));
                continue;
              }
              console.warn(`[Transcribe API] Model ${modelName} failed, trying next:`, mErr?.message || mErr);
              break;
            }
          }
          if (transcriptionSuccess) break;
        }

        if (!transcriptionSuccess) {
          throw lastTranscriptionErr || new Error('All models failed to transcribe audio');
        }

        return textResult;
      }, () => clientClosed);

      if (!res.writableEnded && !clientClosed) {
        return res.json({
          success: true,
          text: transcript,
        });
      }
    } catch (err: any) {
      if (err instanceof ClientAbortedError) return;
      if (err instanceof QueueFullError) {
        if (!res.writableEnded) {
          res.setHeader('Retry-After', '2');
          return res.status(503).json({
            error: 'الخادم يواجه ضغطاً متزامناً حالياً. يرجى المحاولة بعد ثوانٍ.',
          });
        }
        return;
      }
      const httpStatus = classifyApiErrorStatus(err);
      console.error(
        `[API Error] POST /api/transcribe-audio status=${httpStatus} message=${err?.message || err}`
      );
      if (!res.writableEnded) {
        if (httpStatus === 503 || httpStatus === 504) {
          res.setHeader('Retry-After', '2');
        }
        return res.status(httpStatus).json({
          error:
            err instanceof MissingApiKeyError
              ? 'الخدمة الصوتية غير مهيأة حالياً.'
              : httpStatus === 504
              ? 'انتهت مهلة تحويل الصوت إلى نص. يرجى المحاولة مرة أخرى.'
              : 'تعذر تحويل الصوت إلى نص حالياً',
        });
      }
    }
  });

  const resolveRequestBaseUrl = (req: express.Request): string => {
    const forwardedProto = (req.headers['x-forwarded-proto'] as string | undefined)
      ?.split(',')[0]
      ?.trim();
    const proto = forwardedProto || req.protocol || 'https';
    const host =
      (req.headers['x-forwarded-host'] as string | undefined)?.split(',')[0]?.trim() ||
      req.get('host');
    if (host && !/^(localhost|127\.0\.0\.1)(:\d+)?$/i.test(host)) {
      return `${proto}://${host}`;
    }
    const envUrl = process.env.APP_URL?.trim();
    if (envUrl && /^https?:\/\//i.test(envUrl)) {
      return envUrl.replace(/\/+$/, '');
    }
    return host ? `${proto}://${host}` : '';
  };

  const injectSocialMetaUrls = (html: string, req: express.Request): string => {
    const baseUrl = resolveRequestBaseUrl(req);
    if (!baseUrl) return html;
    return html
      .replace(/(<link rel="canonical" href=")\/(")/, `$1${baseUrl}/$2`)
      .replace(/(<meta property="og:url" content=")\/(")/, `$1${baseUrl}/$2`)
      .replace(/(content=")\/(og-image\.jpg(?:\?[^"]*)?)(")/g, `$1${baseUrl}/$2$3`)
      .replace(/("(?:image|screenshot|logo)"\s*:\s*")\/([^"]+)(")/g, `$1${baseUrl}/$2$3`)
      .replace(/("(?:@id|url)"\s*:\s*")\/([^"]*)(")/g, `$1${baseUrl}/$2$3`)
      .replace(/(href=")\/(sitemap\.xml|llms\.txt|llms-full\.txt|ai-context\.json)(")/g, `$1${baseUrl}/$2$3`);
  };

  // Dynamic robots.txt & sitemap.xml with resolved live base URL for search engines & AI answer engines
  app.get('/robots.txt', (req, res) => {
    const baseUrl = resolveRequestBaseUrl(req);
    const sitemapUrl = baseUrl ? `${baseUrl}/sitemap.xml` : '/sitemap.xml';
    const llmsUrl = baseUrl ? `${baseUrl}/llms.txt` : '/llms.txt';
    const llmsFullUrl = baseUrl ? `${baseUrl}/llms-full.txt` : '/llms-full.txt';
    const aiContextUrl = baseUrl ? `${baseUrl}/ai-context.json` : '/ai-context.json';
    res
      .status(200)
      .set('Content-Type', 'text/plain; charset=utf-8')
      .send(
        `User-agent: *\nAllow: /\nDisallow: /api/\n\nUser-agent: Googlebot\nAllow: /\n\nUser-agent: Bingbot\nAllow: /\n\nUser-agent: Applebot\nAllow: /\n\nUser-agent: Applebot-Extended\nAllow: /\n\nUser-agent: GPTBot\nAllow: /\n\nUser-agent: OAI-SearchBot\nAllow: /\n\nUser-agent: ChatGPT-User\nAllow: /\n\nUser-agent: ClaudeBot\nAllow: /\n\nUser-agent: anthropic-ai\nAllow: /\n\nUser-agent: PerplexityBot\nAllow: /\n\nUser-agent: Google-Extended\nAllow: /\n\nSitemap: ${sitemapUrl}\n# LLMs & Answer Engine Context: ${llmsUrl} | ${llmsFullUrl} | ${aiContextUrl}\n`
      );
  });

  app.get('/sitemap.xml', (req, res) => {
    const baseUrl = resolveRequestBaseUrl(req);
    const prefix = baseUrl || '';
    const lastMod = '2026-12-24';
    res
      .status(200)
      .set('Content-Type', 'application/xml; charset=utf-8')
      .send(
        `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n  <url>\n    <loc>${prefix}/</loc>\n    <lastmod>${lastMod}</lastmod>\n    <changefreq>weekly</changefreq>\n    <priority>1.0</priority>\n  </url>\n  <url>\n    <loc>${prefix}/llms.txt</loc>\n    <lastmod>${lastMod}</lastmod>\n    <changefreq>weekly</changefreq>\n    <priority>0.8</priority>\n  </url>\n  <url>\n    <loc>${prefix}/llms-full.txt</loc>\n    <lastmod>${lastMod}</lastmod>\n    <changefreq>weekly</changefreq>\n    <priority>0.8</priority>\n  </url>\n  <url>\n    <loc>${prefix}/ai-context.json</loc>\n    <lastmod>${lastMod}</lastmod>\n    <changefreq>weekly</changefreq>\n    <priority>0.7</priority>\n  </url>\n</urlset>\n`
      );
  });

  // Vite middleware in development vs static serving in production
  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        hmr: false,
      },
      appType: 'spa',
    });

    let cachedViteClientCode: string | null = null;
    app.get('/@vite/client', async (req, res, next) => {
      try {
        if (cachedViteClientCode) {
          res.status(200).set('Content-Type', 'application/javascript; charset=utf-8').send(cachedViteClientCode);
          return;
        }
        const transformed = await vite.transformRequest(req.originalUrl);
        if (transformed && transformed.code) {
          cachedViteClientCode = transformed.code.replace(
            /const transport = normalizeModuleRunnerTransport\(\s*\(\(\)\s*=>\s*\{[\s\S]*?\}\)\(\)\s*\);/,
            'const transport = normalizeModuleRunnerTransport({ connect() {}, disconnect() {}, send() {} });'
          );
          res.status(200).set('Content-Type', 'application/javascript; charset=utf-8').send(cachedViteClientCode);
          return;
        }
      } catch {
        // Fall back to default Vite middleware if transform fails
      }
      next();
    });

    // Self-destructing /dev-sw.js & /sw.js handlers in dev mode so browsers with an
    // already-installed SW purge stale Workbox caches and unregister cleanly instead of
    // hitting MIME errors or loading mismatched cached bundles across restarts.
    app.get(['/dev-sw.js', '/sw.js'], (_req, res) => {
      res
        .status(200)
        .set({
          'Content-Type': 'application/javascript; charset=utf-8',
          'Cache-Control': 'no-store, no-cache, must-revalidate',
        })
        .send(
          `self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (event) => {
  event.waitUntil((async () => {
    try {
      const keys = await caches.keys();
      await Promise.all(keys.map((k) => caches.delete(k)));
    } catch {}
    try {
      await self.registration.unregister();
    } catch {}
  })());
});`
        );
    });

    app.get(['/', '/index.html'], async (req, res, next) => {
      try {
        const rawHtml = await fs.readFile(path.join(process.cwd(), 'index.html'), 'utf-8');
        const transformedHtml = await vite.transformIndexHtml(req.originalUrl, rawHtml);
        const finalHtml = injectSocialMetaUrls(transformedHtml, req);
        res
          .status(200)
          .set({
            'Content-Type': 'text/html; charset=utf-8',
            'Cache-Control': 'no-store, no-cache, must-revalidate',
          })
          .send(finalHtml);
      } catch (err) {
        console.error('[Server] Failed to render dev index.html:', err);
        next();
      }
    });

    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), 'dist');
    app.use(
      express.static(distPath, {
        maxAge: '1h',
        etag: true,
        index: false,
        setHeaders: (res, filePath) => {
          const base = path.basename(filePath);
          if (
            base === 'sw.js' ||
            base === 'dev-sw.js' ||
            base === 'sw-widget.js' ||
            base === 'manifest.json' ||
            base === 'index.html'
          ) {
            res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate');
          } else if (filePath.includes(`${path.sep}assets${path.sep}`)) {
            // Hashed Vite build bundles are immutable
            if (/-[A-Za-z0-9_-]{8,}\.(js|css)$/.test(base)) {
              res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
            }
          }
        },
      })
    );
    // Never fall back missing JS/CSS/image assets to index.html (avoids MIME/syntax errors)
    app.use('/assets', (_req, res) => {
      res.status(404).set('Cache-Control', 'no-store').type('text/plain').send('Asset not found');
    });
    let cachedDistHtml: string | null = null;
    app.get('*', async (req, res) => {
      try {
        if (!cachedDistHtml) {
          cachedDistHtml = await fs.readFile(path.join(distPath, 'index.html'), 'utf-8');
        }
        const finalHtml = injectSocialMetaUrls(cachedDistHtml, req);
        res
          .status(200)
          .set({
            'Content-Type': 'text/html; charset=utf-8',
            'Cache-Control': 'no-store, no-cache, must-revalidate',
          })
          .send(finalHtml);
      } catch (err) {
        console.error('[Server] Failed to serve dist index.html:', err);
        res.sendFile(path.join(distPath, 'index.html'));
      }
    });
  }

  // Final safety error handler so unhandled route errors log cleanly and return structured responses
  app.use((err: any, req: express.Request, res: express.Response, _next: express.NextFunction) => {
    const httpStatus = Number.isInteger(err?.status) && err.status >= 400 && err.status < 600 ? err.status : 500;
    console.error(`[Server Error] ${req.method} ${req.originalUrl} status=${httpStatus} message=${err?.message || err}`);
    if (res.headersSent || res.writableEnded) return;
    if (req.path.startsWith('/api/')) {
      return res.status(httpStatus).json({
        success: false,
        error: 'حدث خطأ غير متوقع في الخادم.',
      });
    }
    return res.status(httpStatus).type('text/plain').send('Internal Server Error');
  });

  const server = app.listen(PORT, '0.0.0.0', () => {
    console.log(`Server running on http://localhost:${PORT}`);
  });

  // Tune HTTP server timeouts above reverse-proxy idle limits to prevent 502 resets under concurrent keep-alive load
  server.keepAliveTimeout = 65000;
  server.headersTimeout = 66000;
  server.requestTimeout = 90000;
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
});
