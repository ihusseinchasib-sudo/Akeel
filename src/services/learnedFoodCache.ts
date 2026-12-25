// Intelligent Learned Food Cache & Semantic Template Engine
// Learns recurring food patterns, verifies qualifiers/nuances, and delivers instant validated results.

import type { CalorieCalculationResult, FoodDish, MacroNutrients } from '../types';
import fs from 'node:fs';
import path from 'node:path';

export interface LearnedFoodTemplate {
  signature: string;
  originalQuery: string;
  normalizedQuery: string;
  dishes: FoodDish[];
  nutrients: MacroNutrients;
  estimatedCalories: number;
  summary: string;
  isFood: boolean;
  hitCount: number;
  createdAt: number;
  lastUsedAt: number;
  qualifiers: string[]; // e.g. ['عراقي', 'بقشره', '100_جرام']
}

// Persistent storage path shared by all users on the server
const PERSISTENCE_FILE_PATH = path.join(process.cwd(), 'learned_foods_database.json');

// In-memory learned knowledge base
const learnedDatabase = new Map<string, LearnedFoodTemplate>();

// Normalize Arabic text for signature generation
export function cleanArabicSemanticText(text: string): string {
  if (!text) return '';
  return text
    .replace(/[\u0660-\u0669]/g, (d) => String(d.charCodeAt(0) - 0x0660)) // normalize Arabic-Indic digits ٠-٩
    .replace(/[\u06F0-\u06F9]/g, (d) => String(d.charCodeAt(0) - 0x06F0)) // normalize Persian digits ۰-۹
    .replace(/[٫]/g, '.')
    .replace(/[\u064B-\u065F\u0670\u0640]/g, '') // strip tashkeel & tatweel
    .replace(/[أإآٱ]/g, 'ا')
    .replace(/ة/g, 'ه')
    .replace(/ى/g, 'ي')
    .replace(/(?<!\d)\.|\.(?!\d)/g, ' ')
    .replace(/[^\u0600-\u06FFa-zA-Z0-9.\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .toLowerCase();
}

// Important specific food varieties & regional cultivars that MUST be preserved strictly
const REGIONAL_AND_VARIETY_QUALIFIERS = [
  'عراقي', 'عراقيه',
  'بلدي', 'بلديه',
  'شامي', 'شاميه',
  'لبناني', 'لبنانيه',
  'مصري', 'مصريه',
  'سوري', 'سوريه',
  'تركي', 'تركيه',
  'يمني', 'يمنيه',
  'هندي', 'هنديه',
  'امريكي', 'امريكيه',
  'ايطالي', 'ايطاليه',
  'يوناني', 'يونانيه',
  'مغربي', 'مغربيه',
  'سعودي', 'سعوديه',
  'خليجي', 'خليجيه',
  'اردني', 'اردنيه',
  'تونسي', 'تونسيه',
  'بسمتي', 'عنبر', 'مزة', 'سيلا',
  'سجق', 'بلدي',
  'عضوي', 'اورجانيك'
];

// Preparation states & conditions that change calories / density
const PREPARATION_QUALIFIERS = [
  'مع قشرته', 'مع قشرتها', 'بقشرته', 'بقشرها', 'بقشره', 'بالقشر', 'بالقشره',
  'مقشر', 'مقشره', 'بدون قشر', 'بدون قشره', 'منزوع القشر', 'منزوع الجلد',
  'مسلوق', 'مسلوقه', 'سلق',
  'مشوي', 'مشويه', 'شوي', 'على الفحم',
  'مقلي', 'مقليه', 'قلي', 'بالزيت', 'في الزيت',
  'بالفرن', 'مطبوخ', 'مطبوخه', 'طبيخ',
  'نيء', 'نيئه', 'طازج', 'طازجه', 'خام', 'جاف', 'جافه', 'ناشف',
  'مجفف', 'مجففه', 'تجفيف',
  'معصور', 'عصير', 'فريش',
  'بدون سكر', 'خالي من السكر', 'سكر اصطناعي', 'سكر دايت', 'ستيفيا', 'سكر صناعي', 'محلي دايت',
  'كامل الدسم', 'قليل الدسم', 'خالي الدسم', 'منزوع الدسم',
  'بدون زيت', 'ملعقة زيت', 'ملعقتين زيت'
];

// Comprehensive specific oil & fat qualifiers to prevent unwanted generalization
export const OIL_AND_FAT_QUALIFIERS = [
  'زيت زيتون', 'زيت زيتون بكر', 'زيت زيتون بكر ممتاز',
  'زيت ذرة', 'زيت الذرة',
  'زيت دوار الشمس', 'زيت عباد الشمس',
  'زيت كانولا', 'زيت بذور اللفت',
  'زيت افوكادو', 'زيت الافوكادو',
  'زيت جوز الهند', 'زيت جوز هند',
  'زيت سمسم', 'زيت السمسم', 'سيرج',
  'زيت بذور الكتان', 'زيت الحار', 'الزيت الحار', 'زيت كتان',
  'زيت فول سوداني', 'زيت الفول السوداني', 'زيت كاوكاو',
  'زيت صويا', 'زيت الصويا',
  'زيت نخيل', 'زيت النخيل',
  'زيت بذور العنب', 'زيت عنب',
  'زيت نخالة الارز', 'زيت حبة البركة', 'زيت الحبة السوداء',
  'زيت خردل', 'زيت لوز', 'زيت جوز',
  'سمن بلدي', 'سمن حيواني', 'سمن بقري', 'سمن غنم', 'دهن حر', 'سمن عربي',
  'سمن نباتي', 'شورتننج',
  'زبدة', 'زبده', 'زبدة حيوانية', 'زبدة بقرية', 'زبدة لورباك', 'زبدة المراعي', 'زبدة مملحة', 'زبدة غير مملحة',
  'زبدة نباتية', 'مارجرين', 'زبدة لايت', 'زبدة دايت',
  'لية خروف', 'ليه خروف', 'شحم خروف', 'شحم بقري', 'ودك', 'دهن لية', 'تلو', 'دهن بط', 'دهن وز'
];

// Extract distinct qualifiers from user input
export function extractQualifiers(cleanText: string): string[] {
  const extracted: string[] = [];

  // 1. Regional / Variety
  for (const item of REGIONAL_AND_VARIETY_QUALIFIERS) {
    const cleanItem = cleanArabicSemanticText(item);
    if (cleanText.includes(cleanItem)) {
      extracted.push(cleanItem);
    }
  }

  // 2. Specific Oil & Fat Qualifiers
  for (const item of OIL_AND_FAT_QUALIFIERS) {
    const cleanItem = cleanArabicSemanticText(item);
    if (cleanText.includes(cleanItem)) {
      extracted.push(cleanItem);
    }
  }

  // 3. Preparation / State
  for (const item of PREPARATION_QUALIFIERS) {
    const cleanItem = cleanArabicSemanticText(item);
    if (cleanText.includes(cleanItem)) {
      // Canonicalize common synonymous cooking roots
      if (cleanItem === 'سلق' || cleanItem === 'مسلوقه' || cleanItem === 'مسلوق') {
        extracted.push('مسلوق');
      } else if (cleanItem === 'شوي' || cleanItem === 'مشويه' || cleanItem === 'مشوي') {
        extracted.push('مشوي');
      } else if (cleanItem === 'قلي' || cleanItem === 'مقليه' || cleanItem === 'مقلي') {
        extracted.push('مقلي');
      } else {
        extracted.push(cleanItem);
      }
    }
  }

  // 3. Numbers & Units (e.g. 100 جرام, 13.5 جم, 200 مل, 2 حبة)
  const numberUnitMatches = cleanText.match(/\d+(?:\.\d+)?\s*(جرام|غرام|جم|غ|مل|ملل|ملم|حبه|حبات|كوب|اكواب|ملعقه|ملاعق|صحن|شريحه|قطعه|قطع)/g);
  if (numberUnitMatches) {
    for (const m of numberUnitMatches) {
      extracted.push(cleanArabicSemanticText(m).replace(/\s+/g, '_'));
    }
  }

  return Array.from(new Set(extracted)).sort();
}

// Generate canonical unique signature
export function generateFoodSignature(text: string): string {
  const clean = cleanArabicSemanticText(text);
  if (!clean) return '';

  const words = clean.split(/\s+/).filter((w) => w.length > 0);
  const qualifiers = extractQualifiers(clean);

  // Filter core semantic tokens
  const keyTokens: string[] = [];
  for (const w of words) {
    // Skip filler stopwords
    if (['انا', 'اليوم', 'اكلت', 'تناولت', 'شربت', 'اريد', 'حساب', 'سعرات', 'وجبه', 'فقط', 'لكن', 'مع'].includes(w)) {
      continue;
    }
    // Morphological canonicalization
    if (w === 'سلق' || w === 'مسلوقه' || w === 'مسلوق') {
      keyTokens.push('مسلوق');
    } else if (w === 'شوي' || w === 'مشويه' || w === 'مشوي') {
      keyTokens.push('مشوي');
    } else if (w === 'قلي' || w === 'مقليه' || w === 'مقلي') {
      keyTokens.push('مقلي');
    } else {
      keyTokens.push(w);
    }
  }

  return `${keyTokens.join('_')}__q:${qualifiers.join('-')}`;
}

// Seed baseline verified templates (high-frequency Arabic dietary staples and everyday foods)
function seedInitialKnowledgeBase() {
  const baselines: Array<{
    queries: string[];
    estimatedCalories: number;
    dishes: FoodDish[];
    nutrients: MacroNutrients;
    summary: string;
    unitName?: string;
    isFood?: boolean;
  }> = [
    {
      queries: [
        'بيضة مسلوقة', 'بيضه مسلوقه', 'بيض مسلوق', 'حبة بيض مسلوقة', 'حبه بيض مسلوقه',
        '1 بيضة مسلوقة', 'بيضة مسلوقة واحدة', 'بيضة سلق', 'بيضه سلق', 'بيض سلق', 'حبة بيض سلق', '1 بيضة سلق'
      ],
      estimatedCalories: 74,
      dishes: [{ name: 'بيضة دجاج مسلوقة', portion: '1 حبة متوسطة (~50 جرام)', calories: 74 }],
      nutrients: { protein: 6, carbs: 0, fat: 5 },
      summary: 'بيضة دجاج مسلوقة متوسطة الحجم، بروتين عالي القيمة الحيوية مع دهون صحية خفيفة.',
      unitName: 'بيضة مسلوقة',
    },
    {
      queries: [
        'بيضتين مسلوقة', 'بيضتان مسلوقتان', '2 بيضة مسلوقة', '2 بيض مسلوق', 'بيضتين',
        'بيضتين سلق', 'بيضتان سلق', '2 بيضة سلق', '2 بيض سلق'
      ],
      estimatedCalories: 148,
      dishes: [{ name: 'بيض دجاج مسلوق', portion: '2 حبة متوسطة (~100 جرام)', calories: 148 }],
      nutrients: { protein: 12, carbs: 0, fat: 10 },
      summary: 'بيضتان مسلوقتان متوسطتا الحجم، توفران 12 جرام من البروتين الصافي.',
    },
    {
      queries: ['بيضة مقلية', 'بيضه مقليه', 'بيض مقلي', 'حبة بيض مقلية', 'اومليت بيضة', '1 بيضة مقلية'],
      estimatedCalories: 92,
      dishes: [
        { name: 'بيضة دجاج', portion: '1 حبة متوسطة (~50 جرام)', calories: 74 },
        { name: 'زيت طهي (الكمية الممتصة فعلياً بالبيضة مع بقاء الفائض في المقلاة)', portion: '~2 جرام ممتصة', calories: 18 },
      ],
      nutrients: { protein: 6, carbs: 0, fat: 7 },
      summary: 'بيضة دجاج مقلية، محسوبة بناءً على كمية الزيت الممتصة فعلياً في البيضة (~2 جرام فقط) مع استبعاد الزيت الفائض المتبقي في قاع المقلاة.',
    },
    {
      queries: ['بيضتين مقلية', 'بيضتان مقليتان', '2 بيضة مقلية', '2 بيض مقلي', 'بيضتين مقلي', 'اومليت بيضتين'],
      estimatedCalories: 184,
      dishes: [
        { name: 'بيض دجاج مقلي', portion: '2 حبة متوسطة (~100 جرام)', calories: 148 },
        { name: 'زيت طهي (الكمية الممتصة فعلياً بالبيض مع بقاء الفائض في المقلاة)', portion: '~4 جرام ممتصة', calories: 36 },
      ],
      nutrients: { protein: 12, carbs: 1, fat: 14 },
      summary: 'بيضتان مقليتان، تم احتساب السعرات بناءً على كمية الزيت الممتصة فعلياً في البيض (~4 جرام) مع استبعاد الزيت الفائض المتبقي في قاع المقلاة.',
    },
    {
      queries: ['بيضتين مقلية بزيت زيتون', '2 بيضة مقلية بزيت زيتون', 'بيضتين مقلية زيت زيتون'],
      estimatedCalories: 180,
      dishes: [
        { name: 'بيض دجاج مقلي', portion: '2 حبة متوسطة (~100 جرام)', calories: 148 },
        { name: 'زيت زيتون بكر ممتاز (الكمية الممتصة فعلياً بالبيض)', portion: '~3.5 جرام ممتصة (مع بقاء باقي الزيت بالمقلاة)', calories: 32 },
      ],
      nutrients: { protein: 12, carbs: 0, fat: 13.5 },
      summary: 'بيضتان مقليتان بزيت الزيتون البكر، محسوبة بدقة بناءً على الزيت الممتص فعلياً (~3.5 جرام فقط) مع استبعاد الزيت الفائض المتبقي في قاع المقلاة.',
    },
    {
      queries: ['بيضتين مقلية بسمن بلدي', '2 بيضة مقلية بسمن بلدي', 'بيضتين مقلية سمن بلدي'],
      estimatedCalories: 180,
      dishes: [
        { name: 'بيض دجاج مقلي', portion: '2 حبة متوسطة (~100 جرام)', calories: 148 },
        { name: 'سمن بلدي حيواني مصفى (الكمية الممتصة فعلياً بالبيض)', portion: '~3.5 جرام ممتصة (مع بقاء الفائض بالمقلاة)', calories: 32 },
      ],
      nutrients: { protein: 12, carbs: 0, fat: 13.5 },
      summary: 'بيضتان مقليتان بالسمن البلدي، محسوبة بناءً على السمن الممتص فعلياً في البيض (~3.5 جرام) واستبعاد الفائض المتروك في المقلاة.',
    },
    {
      queries: ['بيضتين مقلية بالزبدة', 'بيضتين مقلية بزبدة', '2 بيضة مقلية بزبدة', 'بيضتين مقلية زبدة'],
      estimatedCalories: 174,
      dishes: [
        { name: 'بيض دجاج مقلي', portion: '2 حبة متوسطة (~100 جرام)', calories: 148 },
        { name: 'زبدة حيوانية طبيعية (الكمية الممتصة فعلياً بالبيض)', portion: '~3.5 جرام ممتصة (مع بقاء الفائض بالمقلاة)', calories: 26 },
      ],
      nutrients: { protein: 12, carbs: 0, fat: 13 },
      summary: 'بيضتان مقليتان بالزبدة الطبيعية، محسوبة بناءً على كمية الزبدة الممتصة فعلياً في البيض (~3.5 جرام فقط) واستبعاد الزبدة الذائبة المتبقية في المقلاة.',
    },
    {
      queries: ['تفاحة', 'تفاحه', 'تفاح', 'حبة تفاح', 'حبه تفاح', 'تفاحة متوسطة', '1 تفاحة', 'تفاح مع قشرته'],
      estimatedCalories: 95,
      dishes: [{ name: 'تفاح طازج مع القشرة', portion: '1 حبة متوسطة (~180 جرام)', calories: 95 }],
      nutrients: { protein: 0, carbs: 25, fat: 0 },
      summary: 'تفاحة طازجة متوسطة الحجم، غنية بالألياف الطبيعية ومضادات الأكسدة والماء.',
    },
    {
      queries: ['تفاح مع قشرته 100 جرام', 'تفاح 100 جرام'],
      estimatedCalories: 52,
      dishes: [{ name: 'تفاح طازج', portion: '100 جرام', calories: 52 }],
      nutrients: { protein: 0, carbs: 14, fat: 0 },
      summary: 'تفاح طازج بوزن 100 جرام، يحتوي على 52 سعرة حرارية وكربوهيدرات صحية.',
    },
    {
      queries: ['موزة', 'موزه', 'موز', 'حبة موز', 'حبه موز', 'موزة متوسطة', '1 موزة'],
      estimatedCalories: 105,
      dishes: [{ name: 'موز طازج', portion: '1 حبة متوسطة (~120 جرام)', calories: 105 }],
      nutrients: { protein: 1, carbs: 27, fat: 0 },
      summary: 'موزة متوسطة الحجم، غنية بالبوتاسيوم والكربوهيدرات سهلة الامتصاص التي تمد الجسم بالطاقة.',
    },
    {
      queries: ['موز 100 جرام'],
      estimatedCalories: 89,
      dishes: [{ name: 'موز طازج مقشر', portion: '100 جرام', calories: 89 }],
      nutrients: { protein: 1, carbs: 23, fat: 0 },
      summary: 'موز طازج بوزن 100 جرام، غني بالبوتاسيوم والألياف الطبيعية.',
    },
    {
      queries: ['برتقالة', 'برتقاله', 'برتقال', 'حبة برتقال', 'حبه برتقال'],
      estimatedCalories: 62,
      dishes: [{ name: 'برتقال طازج', portion: '1 حبة متوسطة (~130 جرام)', calories: 62 }],
      nutrients: { protein: 1, carbs: 15, fat: 0 },
      summary: 'برتقالة طازجة غنية بفيتامين C والألياف وتمنح ترطيباً ممتازاً للجسم.',
    },
    {
      queries: ['خيار', 'خيارة', 'خياره', 'حبة خيار', 'حبه خيار'],
      estimatedCalories: 15,
      dishes: [{ name: 'خيار طازج مع القشرة', portion: '1 حبة (~100 جرام)', calories: 15 }],
      nutrients: { protein: 1, carbs: 3, fat: 0 },
      summary: 'خيار طازج منخفض السعرات جداً وغني بالماء والألياف المعززة للشبع.',
    },
    {
      queries: ['طماطم', 'طماطة', 'طماطه', 'حبة طماطم', 'حبه طماطم'],
      estimatedCalories: 22,
      dishes: [{ name: 'طماطم طازجة', portion: '1 حبة متوسطة (~120 جرام)', calories: 22 }],
      nutrients: { protein: 1, carbs: 5, fat: 0 },
      summary: 'طماطم طازجة غنية بالليكوبين والفيتامينات مع سعرات حرارية منخفضة جداً.',
    },
    {
      queries: ['علبة زبادي', 'زبادي', 'لبن زبادي', 'روب', 'علبة روب'],
      estimatedCalories: 110,
      dishes: [{ name: 'لبن زبادي طبيعي', portion: '1 علبة (~170 جرام)', calories: 110 }],
      nutrients: { protein: 6, carbs: 9, fat: 5 },
      summary: 'علبة لبن زبادي طبيعي متوسط الدسم، مصدر رائع للبروبيوتيك والكالسيوم.',
    },
    {
      queries: ['زبادي يوناني', 'روب يوناني', 'لبن زبادي يوناني'],
      estimatedCalories: 130,
      dishes: [{ name: 'زبادي يوناني سادة', portion: '1 علبة (~150 جرام)', calories: 130 }],
      nutrients: { protein: 15, carbs: 6, fat: 4 },
      summary: 'زبادي يوناني عالي البروتين (15 جرام) يساعد على الشبع وبناء العضلات.',
    },
    {
      queries: ['كوب حليب', 'حليب', 'كاس حليب', 'كاسه حليب'],
      estimatedCalories: 120,
      dishes: [{ name: 'حليب بقري متوسط الدسم', portion: '1 كوب (~240 مل)', calories: 120 }],
      nutrients: { protein: 8, carbs: 12, fat: 5 },
      summary: 'كوب حليب متوسط الدسم، مصدر ممتاز للكالسيوم وفيتامين D والبروتين الكامل.',
    },
    {
      queries: ['كوب قهوة', 'قهوة سوداء', 'قهوة بدون سكر', 'كوب قهوة بدون سكر', 'قهوة', 'اسبريسو', 'امريكانو', 'بلاك كوفي', 'قهوه سوداء'],
      estimatedCalories: 2,
      dishes: [{ name: 'قهوة سوداء سادة (بدون سكر أو حليب)', portion: '1 كوب (~240 مل)', calories: 2 }],
      nutrients: { protein: 0, carbs: 0, fat: 0 },
      summary: 'قهوة سوداء نقية خالية تقريباً من السعرات والماكروز، غنية بمضادات الأكسدة.',
    },
    {
      queries: ['كوب شاي', 'شاي', 'شاي بدون سكر', 'كوب شاي بدون سكر', 'شاي احمر', 'شاي اخضر', 'شاي اسود'],
      estimatedCalories: 2,
      dishes: [{ name: 'شاي سادة بدون سكر', portion: '1 كوب (~240 مل)', calories: 2 }],
      nutrients: { protein: 0, carbs: 0, fat: 0 },
      summary: 'شاي سادة طبيعي خالٍ من السعرات الحرارية وغني بمضادات الأكسدة المنعشة.',
    },
    {
      queries: ['شاي مع سكر', 'شاي بملعقة سكر', 'شاي محلى'],
      estimatedCalories: 35,
      dishes: [
        { name: 'شاي', portion: '1 كوب', calories: 2 },
        { name: 'سكر مائدة مضاف', portion: '1 ملعقة صغيرة (~8 جرام)', calories: 33 },
      ],
      nutrients: { protein: 0, carbs: 8, fat: 0 },
      summary: 'كوب شاي محلى بملعقة صغيرة من السكر تمنح 8 جرام كربوهيدرات بسيطة.',
    },
    {
      queries: ['شريحة توست', 'توست', 'شريحه توست', 'توست اسمر', 'توست ابيض'],
      estimatedCalories: 75,
      dishes: [{ name: 'شريحة خبز توست', portion: '1 شريحة (~30 جرام)', calories: 75 }],
      nutrients: { protein: 3, carbs: 14, fat: 1 },
      summary: 'شريحة خبز توست خفيفة تمنح طاقة كربوهيدراتية متوازنة مع قليل من البروتين.',
    },
    {
      queries: ['رغيف خبز', 'خبز عربي', 'رغيف خبز ابيض', 'رغيف خبز اسمر', 'خبز لبناني'],
      estimatedCalories: 260,
      dishes: [{ name: 'رغيف خبز مفرود', portion: '1 رغيف متوسط (~100 جرام)', calories: 260 }],
      nutrients: { protein: 8, carbs: 52, fat: 1 },
      summary: 'رغيف خبز عربي متوسط الحجم، مصدر رئيسي للكربوهيدرات اليومية المركبة.',
    },
    {
      queries: ['صمونة', 'صمونه', 'صمون', 'صمون عراقي'],
      estimatedCalories: 170,
      dishes: [{ name: 'صمون حجري / عراقي', portion: '1 قطعة متوسطة (~70 جرام)', calories: 170 }],
      nutrients: { protein: 5, carbs: 34, fat: 1 },
      summary: 'صمونة مخبوزة طازجة متوسطة الحجم، تحتوي على 170 سعرة حرارية كربوهيدراتية.',
    },
    {
      queries: ['حبة تمر', 'تمرة', 'تمره', 'تمر'],
      estimatedCalories: 23,
      dishes: [{ name: 'تمر سكري أو خضري', portion: '1 حبة (~8 جرام)', calories: 23 }],
      nutrients: { protein: 0, carbs: 6, fat: 0 },
      summary: 'حبة تمر واحدة، مصدر طبيعي فوري للسكريات السريعة والألياف والمعادن.',
    },
    {
      queries: ['3 حبات تمر', 'ثلاث حبات تمر', '3 تمرات'],
      estimatedCalories: 69,
      dishes: [{ name: 'تمر طبيعي', portion: '3 حبات (~24 جرام)', calories: 69 }],
      nutrients: { protein: 1, carbs: 18, fat: 0 },
      summary: 'ثلاث حبات تمر طبيعي تمد الجسم بطاقة نقية غنية بالبوتاسيوم والمغنيسيوم.',
    },
    {
      queries: ['علبة تونة', 'علبة تونة بالماء', 'تونة بالماء', 'تونه مصفاة', 'تونة مصفاة'],
      estimatedCalories: 120,
      dishes: [{ name: 'تونة خفيفة معلبة بالماء ومصفاة', portion: '1 علبة (~100 جرام)', calories: 120 }],
      nutrients: { protein: 26, carbs: 0, fat: 1 },
      summary: 'علبة تونة مصفاة بالماء، بروتين فائق النقاء (26 جرام) مع نسبة دهون شبه منعدمة.',
    },
    {
      queries: ['صدر دجاج مشوي', 'صدر دجاج', 'صدر دجاج مسلوق', 'صدر دجاج مشوي 100 جرام'],
      estimatedCalories: 165,
      dishes: [{ name: 'صدر دجاج مشوي بدون جلد', portion: '100 جرام', calories: 165 }],
      nutrients: { protein: 31, carbs: 0, fat: 4 },
      summary: 'صدر دجاج مشوي خالٍ من الجلد، غني جداً بالبروتين الصافي (31 جرام) وقليل الدهون.',
    },
    {
      queries: ['صحن سلطة خضراء', 'سلطة خضراء', 'سلطة خضار', 'سلطه خضراء'],
      estimatedCalories: 45,
      dishes: [{ name: 'سلطة خضراء مشكلة (خيار، خس، طماطم)', portion: 'صحن متوسط (~150 جرام)', calories: 45 }],
      nutrients: { protein: 2, carbs: 8, fat: 1 },
      summary: 'صحن سلطة خضار طازجة منوعة، منخفضة السعرات وغنية بالألياف والمعادن ومضادات الأكسدة.',
    },
    {
      queries: ['صحن رز', 'كوب رز', 'ارز ابيض مطبوخ', 'ارز ابيض مطبوخ 100 جرام', 'كوب رز ابيض'],
      estimatedCalories: 205,
      dishes: [{ name: 'أرز أبيض مسلوق/مطبوخ', portion: 'كوب مطبوخ (~158 جرام)', calories: 205 }],
      nutrients: { protein: 4, carbs: 45, fat: 0 },
      summary: 'كوب أرز أبيض مطبوخ، كربوهيدرات سهلة الهضم تمد الجسم بالطاقة للنشاط البدني.',
    },
    {
      queries: [
        'بطاطس مسلوقة', 'حبة بطاطس مسلوقة', 'بطاطا مسلوقة', '1 بطاطس مسلوقة', 'بطاطس سلق', 'بطاطا سلق'
      ],
      estimatedCalories: 130,
      dishes: [{ name: 'بطاطس مسلوقة بالماء', portion: '1 حبة متوسطة (~150 جرام)', calories: 130 }],
      nutrients: { protein: 3, carbs: 30, fat: 0 },
      summary: 'حبة بطاطس مسلوقة بدون زيت، مشبعة ومصدر طبيعي رائع للنشويات الصحية والبوتاسيوم.',
    },
    {
      queries: [
        'بطاطس 100 جرام مسلوقة',
        'بطاطس مسلوقة 100 جرام',
        '100 جرام بطاطس مسلوقة',
        'بطاطا 100 جرام مسلوقة',
        'بطاطس 100 غرام مسلوقة',
        'بطاطس 100جم مسلوقة',
        'بطاطس 100 جرام سلق',
        'بطاطس سلق 100 جرام',
        '100 جرام بطاطس سلق',
        'بطاطا سلق 100 جرام',
        '100 غرام بطاطس مسلوقة'
      ],
      estimatedCalories: 87,
      dishes: [{ name: 'بطاطس مسلوقة بالماء', portion: '100 جرام', calories: 87 }],
      nutrients: { protein: 2, carbs: 20, fat: 0.1 },
      summary: '100 جرام بطاطس مسلوقة بالماء، كربوهيدرات نقية غنية بالألياف والمعادن بدون دهون مضافة.',
    },
    {
      queries: ['ملعقة زيت زيتون', 'ملعقة زيت زيتون بكر', 'ملعقة زيت زيتون بكر ممتاز', 'زيت زيتون ملعقة'],
      estimatedCalories: 119,
      dishes: [{ name: 'زيت زيتون بكر ممتاز', portion: '1 ملعقة طعام (~14 مل / 13.5 جم)', calories: 119 }],
      nutrients: { protein: 0, carbs: 0, fat: 14 },
      summary: 'ملعقة طعام من زيت الزيتون البكر الممتاز، دهون أحادية غير مشبعة (حمض الأوليك 73%) ومضادات أكسدة طبيعية (بوليفينول).',
    },
    {
      queries: ['ملعقة صغيرة زيت زيتون'],
      estimatedCalories: 40,
      dishes: [{ name: 'زيت زيتون بكر ممتاز', portion: '1 ملعقة صغيرة (~5 مل / 4.5 جم)', calories: 40 }],
      nutrients: { protein: 0, carbs: 0, fat: 4.5 },
      summary: 'ملعقة صغيرة من زيت الزيتون البكر الممتاز، تمنح 4.5 جرام دهون أحادية صحية.',
    },
    {
      queries: ['ملعقة سمن بلدي', 'ملعقة سمن بقري', 'ملعقة سمن غنم', 'ملعقة دهن حر', 'سمن بلدي ملعقة'],
      estimatedCalories: 112,
      dishes: [{ name: 'سمن بلدي حيواني مصفى (دهن حر)', portion: '1 ملعقة طعام (~13 جم)', calories: 112 }],
      nutrients: { protein: 0, carbs: 0, fat: 13 },
      summary: 'ملعقة طعام من السمن البلدي الحيواني، دهن حليبي نقي 99.5% خالٍ من الماء واللاكتوز غني بفيتامين A و D و K2.',
    },
    {
      queries: ['ملعقة صغيرة سمن بلدي', 'ملعقة صغيرة سمن'],
      estimatedCalories: 45,
      dishes: [{ name: 'سمن بلدي حيواني مصفى', portion: '1 ملعقة صغيرة (~5 جم)', calories: 45 }],
      nutrients: { protein: 0, carbs: 0, fat: 5 },
      summary: 'ملعقة صغيرة من السمن البلدي الطبيعي، توفر 5 جرام دهون نقية ونكهة طهي أصيلة.',
    },
    {
      queries: ['ملعقة زبدة', 'ملعقة زبدة حيوانية', 'ملعقة زبدة بقرية', 'ملعقة زبدة لورباك', 'زبدة ملعقة'],
      estimatedCalories: 102,
      dishes: [{ name: 'زبدة حيوانية طبيعية', portion: '1 ملعقة طعام (~14.2 جم)', calories: 102 }],
      nutrients: { protein: 0, carbs: 0, fat: 11.5 },
      summary: 'ملعقة طعام من الزبدة الحيوانية الطبيعية (81% دهون مع 16-18% ماء ومستحلبات حليبية طبيعية)، تمنح 102 سعرة حرارية.',
    },
    {
      queries: ['ملعقة صغيرة زبدة', 'ملعقة صغيرة زبدة حيوانية'],
      estimatedCalories: 36,
      dishes: [{ name: 'زبدة حيوانية طبيعية', portion: '1 ملعقة صغيرة (~5 جم)', calories: 36 }],
      nutrients: { protein: 0, carbs: 0, fat: 4 },
      summary: 'ملعقة صغيرة من الزبدة الطبيعية، تحتوي على 4 جرام دهون حليبية تمنح 36 سعرة.',
    },
    {
      queries: ['ملعقة زبدة لايت', 'ملعقة زبدة دايت', 'زبدة قليلة الدسم ملعقة'],
      estimatedCalories: 50,
      dishes: [{ name: 'زبدة خفيفة (لايت)', portion: '1 ملعقة طعام (~14 جم)', calories: 50 }],
      nutrients: { protein: 0, carbs: 0, fat: 5.5 },
      summary: 'ملعقة طعام من الزبدة الخفيفة الدايت، منخفضة الدسم بنسبة 50% مع محتوى مائي أعلى.',
    },
    {
      queries: ['ملعقة زيت جوز الهند', 'ملعقة زيت جوز هند', 'زيت جوز هند ملعقة'],
      estimatedCalories: 117,
      dishes: [{ name: 'زيت جوز الهند البكر', portion: '1 ملعقة طعام (~13.6 جم)', calories: 117 }],
      nutrients: { protein: 0, carbs: 0, fat: 13.6 },
      summary: 'ملعقة طعام من زيت جوز الهند، غنية بالأحماض الدهنية متوسطة السلسلة (MCTs وحمض اللوريك 50%).',
    },
    {
      queries: ['ملعقة زيت ذرة', 'ملعقة زيت الذرة'],
      estimatedCalories: 122,
      dishes: [{ name: 'زيت ذرة نقي', portion: '1 ملعقة طعام (~14 مل / 13.6 جم)', calories: 122 }],
      nutrients: { protein: 0, carbs: 0, fat: 14 },
      summary: 'ملعقة طعام من زيت الذرة النقي، دهون غير مشبعة غنية بأوميغا 6 وفيتامين E مع نقطة تدخين مرتفعة ملائمة للقلي.',
    },
    {
      queries: ['ملعقة زيت دوار الشمس', 'ملعقة زيت عباد الشمس'],
      estimatedCalories: 120,
      dishes: [{ name: 'زيت دوار الشمس نقي', portion: '1 ملعقة طعام (~14 مل / 13.6 جم)', calories: 120 }],
      nutrients: { protein: 0, carbs: 0, fat: 14 },
      summary: 'ملعقة طعام من زيت دوار الشمس المكرر، دهون متعددة غير مشبعة تمنح 120 سعرة حرارية.',
    },
    {
      queries: ['ملعقة زيت كانولا', 'ملعقة زيت بذور اللفت'],
      estimatedCalories: 124,
      dishes: [{ name: 'زيت كانولا نقي', portion: '1 ملعقة طعام (~14 مل / 14 جم)', calories: 124 }],
      nutrients: { protein: 0, carbs: 0, fat: 14 },
      summary: 'ملعقة طعام من زيت الكانولا، تركيبة دهنية متوازنة منخفضة الدهون المشبعة وغنية بالأوميغا 3 والأوميغا 9.',
    },
    {
      queries: ['ملعقة زيت افوكادو', 'ملعقة زيت أفوكادو'],
      estimatedCalories: 124,
      dishes: [{ name: 'زيت أفوكادو بكر ممتاز', portion: '1 ملعقة طعام (~14 مل / 14 جم)', calories: 124 }],
      nutrients: { protein: 0, carbs: 0, fat: 14 },
      summary: 'ملعقة طعام من زيت الأفوكادو البكر، دهون أحادية غير مشبعة فائقة الجودة بنقطة تدخين استثنائية (270°م).',
    },
    {
      queries: ['ملعقة زيت سمسم', 'ملعقة سيرج', 'ملعقة زيت السمسم'],
      estimatedCalories: 120,
      dishes: [{ name: 'زيت سمسم معصور (سيرج)', portion: '1 ملعقة طعام (~13.6 جم)', calories: 120 }],
      nutrients: { protein: 0, carbs: 0, fat: 14 },
      summary: 'ملعقة طعام من زيت السمسم الطبيعي، غني بمركبات السيسامول ومضادات الأكسدة والدهون المتوازنة.',
    },
    {
      queries: ['ملعقة زيت حار', 'ملعقة زيت بذور الكتان', 'ملعقة زيت كتان'],
      estimatedCalories: 120,
      dishes: [{ name: 'زيت حار (بذور الكتان على البارد)', portion: '1 ملعقة طعام (~13.6 جم)', calories: 120 }],
      nutrients: { protein: 0, carbs: 0, fat: 14 },
      summary: 'ملعقة طعام من الزيت الحار المعصور على البارد، المصدر النباتي الأغنى بحمض ألفا لينولينيك (أوميغا 3 النباتي).',
    },
    {
      queries: ['ملعقة لية خروف', 'ملعقة شحم خروف', 'ملعقة ودك', 'ملعقة دهن لية'],
      estimatedCalories: 115,
      dishes: [{ name: 'شحم لية خروف مذاب (ودك)', portion: '1 ملعقة طعام (~13 جم)', calories: 115 }],
      nutrients: { protein: 0, carbs: 0, fat: 13 },
      summary: 'ملعقة طعام من دهن لية الخروف المذاب، دهن حيواني تقليدي مكثف النكهة والأحماض الدهنية المشبعة.',
    },
    {
      queries: ['ملعقة سمن نباتي', 'ملعقة شورتننج'],
      estimatedCalories: 115,
      dishes: [{ name: 'سمن نباتي مهدرج (شورتننج)', portion: '1 ملعقة طعام (~13 جم)', calories: 115 }],
      nutrients: { protein: 0, carbs: 0, fat: 13 },
      summary: 'ملعقة طعام من السمن النباتي المهدرج، دهن نباتي مصلد بنسبة 100% دهون للطهي والحلويات.',
    },
    {
      queries: ['ملعقة مارجرين', 'ملعقة زبدة نباتية'],
      estimatedCalories: 100,
      dishes: [{ name: 'مارجرين نباتي مائدي', portion: '1 ملعقة طعام (~14 جم)', calories: 100 }],
      nutrients: { protein: 0, carbs: 0, fat: 11 },
      summary: 'ملعقة طعام من المارجرين النباتي، مستحلب دهني نباتي يحتوي على نسبة ماء وزيوت نباتية.',
    },
    {
      queries: ['ملعقة عسل', 'ملعقة عسل نحل'],
      estimatedCalories: 64,
      dishes: [{ name: 'عسل نحل طبيعي', portion: '1 ملعقة طعام (~21 جرام)', calories: 64 }],
      nutrients: { protein: 0, carbs: 17, fat: 0 },
      summary: 'ملعقة عسل طبيعي تمنح سكريات صحية سهلة الامتصاص مع خصائص مضادة للبكتيريا.',
    },
    {
      queries: ['ملعقة سكر', 'ملعقة سكر ابيض'],
      estimatedCalories: 32,
      dishes: [{ name: 'سكر مائدة نقي', portion: '1 ملعقة صغيرة (~8 جرام)', calories: 32 }],
      nutrients: { protein: 0, carbs: 8, fat: 0 },
      summary: 'ملعقة سكر أبيض صغيرة توفر 8 جرام كربوهيدرات بسيطة سريعة الهضم.',
      isFood: true,
    },
    {
      queries: ['ورق الذهب', 'ورق ذهب', 'ورق الذهب الغذائي', 'ورق ذهب غذائي', 'ذهب غذائي'],
      estimatedCalories: 0,
      dishes: [{ name: 'ورق الذهب الغذائي (E175) الصالح للأكل', portion: 'رقائق تزيين خفيفة', calories: 0 }],
      nutrients: { protein: 0, carbs: 0, fat: 0 },
      summary: 'ورق الذهب الغذائي النقي (عيار 24 قيراط / E175) صالح للاستهلاك البشري ويُستخدم لتزيين الأطعمة والحلويات الفاخرة، وهو خامل حيوياً لا يهضمه الجسم ولا يضيف أي سعرات حرارية.',
      isFood: true,
    },
    {
      queries: ['ورق عنب', 'ورق العنب', 'صحن ورق عنب', 'دوالي', 'يلنجي'],
      estimatedCalories: 180,
      dishes: [{ name: 'ورق عنب محشي بالأرز والخضار (يلنجي/دولمة)', portion: '6 حبات متوسطة (~150 جرام)', calories: 180 }],
      nutrients: { protein: 3, carbs: 32, fat: 5 },
      summary: 'ورق عنب محشي بالأرز والأعشاب وزيت الزيتون، غني بالألياف ومضادات الأكسدة والكربوهيدرات المعقدة.',
      isFood: true,
    },
    {
      queries: ['فخارة لحم', 'فخاره لحم', 'طاجن فخار لحم', 'لحم بالفخار'],
      estimatedCalories: 480,
      dishes: [{ name: 'لحم مطهو ببطء بالخضار في إناء الفخار', portion: 'فخارة متوسطة (~300 جرام)', calories: 480 }],
      nutrients: { protein: 42, carbs: 12, fat: 28 },
      summary: 'فخارة لحم تقليدية مطهوة ببطء في إناء الفخار مع الخضار والمرق الأصيل، غنية بالبروتينات والحديد.',
      isFood: true,
    },
    {
      queries: ['فخارة دجاج', 'فخاره دجاج', 'طاجن فخار دجاج', 'دجاج بالفخار'],
      estimatedCalories: 380,
      dishes: [{ name: 'دجاج مطهو بالخضار والصلصة في إناء الفخار', portion: 'فخارة متوسطة (~300 جرام)', calories: 380 }],
      nutrients: { protein: 38, carbs: 10, fat: 20 },
      summary: 'فخارة دجاج شهية مطهوة بالفرن في إناء الفخار مع الخضروات، وجبة بروتينية متكاملة وقليلة الدهون.',
      isFood: true,
    },
    {
      queries: ['اصابع زينب', 'أصابع زينب', 'حلى اصابع زينب'],
      estimatedCalories: 260,
      dishes: [{ name: 'حلوى أصابع زينب المقلية بالقطر', portion: '3 حبات متوسطة (~75 جرام)', calories: 260 }],
      nutrients: { protein: 4, carbs: 38, fat: 10 },
      summary: 'أصابع زينب حلوى شرقية تراثية مصنوعة من السميد والدقيق ومقلية ومغمورة بالقطر، غنية بالطاقة والكربوهيدرات.',
      isFood: true,
    },
    {
      queries: ['ام علي', 'أم علي', 'حلى ام علي'],
      estimatedCalories: 340,
      dishes: [{ name: 'حلوى أم علي بالحليب والمكسرات', portion: 'طاجن صغير (~200 جرام)', calories: 340 }],
      nutrients: { protein: 8, carbs: 42, fat: 15 },
      summary: 'حلوى أم علي المصرية التراثية المكونة من رقائق العجين المحمصة مع الحليب الساخن والمكسرات والقشطة.',
      isFood: true,
    },
    {
      queries: ['يورانيوم', 'مادة مشعة', 'بلوتونيوم'],
      estimatedCalories: 0,
      dishes: [{ name: 'عنصر كيميائي مشع غير صالح للأكل', portion: 'مادة غير صالحة للاستهلاك', calories: 0 }],
      nutrients: { protein: 0, carbs: 0, fat: 0 },
      summary: 'اليورانيوم مادة كيميائية مشعة وسامة للغاية وغير صالحة للاستهلاك البشري نهائياً، وتخلو تماماً من أي طاقة غذائية أو سعرات حرارية.',
      isFood: false,
    },
    {
      queries: ['فخار', 'كسر فخار', 'طين', 'صلصال'],
      estimatedCalories: 0,
      dishes: [{ name: 'مادة طينية/خزفية جمادية', portion: 'جماد غير صالح للأكل', calories: 0 }],
      nutrients: { protein: 0, carbs: 0, fat: 0 },
      summary: 'الفخار والطين مواد جمادية غير صالحة للاستهلاك البشري ولا تحتوي على أي سعرات حرارية (يُستثنى الأطعمة المحضرة في أواني الفخار كفخارة اللحم).',
      isFood: false,
    },
    {
      queries: ['سبيكة ذهب', 'خاتم ذهب', 'ذهب خام', 'معدن الذهب'],
      estimatedCalories: 0,
      dishes: [{ name: 'معدن نفيس جمادي', portion: 'معدن غير صالح للأكل', calories: 0 }],
      nutrients: { protein: 0, carbs: 0, fat: 0 },
      summary: 'سبائك ومصوغات الذهب مواد معدنية جمادية غير صالحة للاستهلاك البشري (يُستثنى رقائق ورق الذهب الغذائي المعتمد E175 المستخدم لتزيين الأطعمة).',
      isFood: false,
    },
    {
      queries: ['ارز ابيض 100 جرام', 'رز ابيض 100 جرام', 'ارز مطبوخ 100 جرام', 'رز مطبوخ 100 جرام', '100 جرام ارز مطبوخ', '100 جرام رز مطبوخ', 'تمن 100 جرام'],
      estimatedCalories: 130,
      dishes: [{ name: 'أرز أبيض مطبوخ بالبخار (بدون زيت مضاف)', portion: '100 جرام مطبوخ', calories: 130 }],
      nutrients: { protein: 2.7, carbs: 28.2, fat: 0.3 },
      summary: '100 جرام من الأرز الأبيض المطبوخ بالبخار بدون زيت، مصدر نظيف للكربوهيدرات سهلة الهضم.',
    },
    {
      queries: ['ارز نيء 100 جرام', 'رز نيء 100 جرام', '100 جرام ارز نيء', '100 جرام رز نيء', 'ارز جاف 100 جرام'],
      estimatedCalories: 360,
      dishes: [{ name: 'أرز أبيض جاف (قبل الطهي)', portion: '100 جرام نيء', calories: 360 }],
      nutrients: { protein: 7.1, carbs: 80, fat: 0.7 },
      summary: '100 جرام من الأرز الأبيض الجاف غير المطبوخ (يتضاعف وزنه عند السلق إلى نحو 280 جرام).',
    },
    {
      queries: ['معكرونة مسلوقة 100 جرام', 'مكرونة مسلوقة 100 جرام', 'باستا مسلوقة 100 جرام', 'معكرونه 100 جرام'],
      estimatedCalories: 155,
      dishes: [{ name: 'معكرونة مسلوقة بالماء', portion: '100 جرام مطبوخ', calories: 155 }],
      nutrients: { protein: 5.5, carbs: 30.8, fat: 0.9 },
      summary: '100 جرام معكرونة مسلوقة سادة، كربوهيدرات مركبة تمنح طاقة مستدامة.',
    },
    {
      queries: ['شوفان جاف 100 جرام', 'شوفان 100 جرام', '100 جرام شوفان'],
      estimatedCalories: 380,
      dishes: [{ name: 'شوفان جاف كامل الحبة', portion: '100 جرام جاف', calories: 380 }],
      nutrients: { protein: 13.2, carbs: 67.7, fat: 6.5 },
      summary: '100 جرام شوفان جاف، غني بألياف البيتا جلوكان والبروتين النباتي.',
    },
    {
      queries: ['عدس مطبوخ 100 جرام', 'عدس مسلوق 100 جرام', '100 جرام عدس مطبوخ', '100 جرام عدس مسلوق'],
      estimatedCalories: 116,
      dishes: [{ name: 'عدس مسلوق بدون زيت', portion: '100 جرام مطبوخ', calories: 116 }],
      nutrients: { protein: 9, carbs: 20, fat: 0.4 },
      summary: '100 جرام عدس مسلوق، مصدر ممتاز للبروتين النباتي والألياف والحديد.',
    },
    {
      queries: ['حمص مسلوق 100 جرام', 'لبلبي 100 جرام', '100 جرام حمص مسلوق'],
      estimatedCalories: 164,
      dishes: [{ name: 'حمص حب مسلوق', portion: '100 جرام مطبوخ', calories: 164 }],
      nutrients: { protein: 8.9, carbs: 27.4, fat: 2.6 },
      summary: '100 جرام حمص مسلوق، غني بالألياف والبروتين النباتي والمعادن.',
    },
    {
      queries: ['سمك سلمون مشوي 100 جرام', 'سلمون مشوي 100 جرام', '100 جرام سلمون مشوي'],
      estimatedCalories: 206,
      dishes: [{ name: 'فيليه سلمون مشوي', portion: '100 جرام مطهو', calories: 206 }],
      nutrients: { protein: 22.1, carbs: 0, fat: 12.4 },
      summary: '100 جرام سلمون مشوي، بروتين كامل عالي الجودة وغني بأحماض أوميغا 3 الدهنية.',
    },
    {
      queries: ['فخذ دجاج مشوي 100 جرام', 'فخذ دجاج مشوي بدون جلد 100 جرام'],
      estimatedCalories: 195,
      dishes: [{ name: 'فخذ دجاج مشوي منزوع الجلد', portion: '100 جرام صافي بدون عظم', calories: 195 }],
      nutrients: { protein: 25, carbs: 0, fat: 10 },
      summary: '100 جرام من لحم فخذ الدجاج المشوي الصافي منزوع الجلد والعظم.',
    },
    {
      queries: ['لحم مفروم مشوي 100 جرام', 'لحم بقري مشوي 100 جرام', 'ستيك لحم مشوي 100 جرام'],
      estimatedCalories: 220,
      dishes: [{ name: 'لحم بقري مشوي قليل الدهن', portion: '100 جرام مطهو', calories: 220 }],
      nutrients: { protein: 27, carbs: 0, fat: 12 },
      summary: '100 جرام لحم بقري مشوي قليل الدهن، غني بالبروتين والحديد والزنك وفيتامين B12.',
    },
    {
      queries: ['فلافل', 'قرص فلافل', 'حبة فلافل', 'طعمية', 'حبة طعمية'],
      estimatedCalories: 82,
      dishes: [{ name: 'فلافل مقلية', portion: '1 قرص متوسط (~28 جرام)', calories: 82 }],
      nutrients: { protein: 3.3, carbs: 8.5, fat: 4 },
      summary: 'قرص فلافل مقلي متوسط الحجم، محسوب مع نسبة الزيت الممتص في القلي العميق.',
    },
    {
      queries: ['حمص بالطحينة 100 جرام', 'حمص بالطحينه 100 جرام', 'صحن حمص 100 جرام'],
      estimatedCalories: 195,
      dishes: [{ name: 'حمص بالطحينة', portion: '100 جرام', calories: 195 }],
      nutrients: { protein: 7, carbs: 16, fat: 11.5 },
      summary: '100 جرام حمص بالطحينة، متوازن بين الكربوهيدرات المركبة والدهون النباتية.',
    },
    {
      queries: ['سيخ كباب مشوي', 'كباب مشوي', 'سيخ كباب', 'كباب لحم مشوي'],
      estimatedCalories: 250,
      dishes: [{ name: 'سيخ كباب لحم مشوي على الفحم', portion: '1 سيخ مطهو (~90 جرام)', calories: 250 }],
      nutrients: { protein: 19.5, carbs: 1.5, fat: 18 },
      summary: 'سيخ كباب لحم مشوي على الفحم بوزن ~90 جرام مطهو، غني بالبروتين والدهون الحيوانية.',
    },
    {
      queries: ['ملعقة طحينة', 'ملعقة طحينه', 'ملعقة راشي', 'راشي ملعقة'],
      estimatedCalories: 95,
      dishes: [{ name: 'طحينة سمسم (راشي)', portion: '1 ملعقة طعام (~16 جرام)', calories: 95 }],
      nutrients: { protein: 2.8, carbs: 3.2, fat: 8.2 },
      summary: 'ملعقة طعام من الطحينة (الراشي) المصنوعة من بذور السمسم المحمصة، غنية بالكالسيوم والدهون الصحية.',
    },
    {
      queries: ['ملعقة زبدة الفول السوداني', 'ملعقة زبده الفول السوداني'],
      estimatedCalories: 96,
      dishes: [{ name: 'زبدة الفول السوداني الطبيعية', portion: '1 ملعقة طعام (~16 جرام)', calories: 96 }],
      nutrients: { protein: 4, carbs: 3.2, fat: 8 },
      summary: 'ملعقة طعام من زبدة الفول السوداني، تمنح مزيجاً من الدهون الصحية والبروتين النباتي.',
    },
    {
      queries: ['افوكادو 100 جرام', 'أفوكادو 100 جرام', '100 جرام افوكادو'],
      estimatedCalories: 160,
      dishes: [{ name: 'لب أفوكادو طازج (بدون قشرة ونواة)', portion: '100 جرام صافي', calories: 160 }],
      nutrients: { protein: 2, carbs: 8.5, fat: 14.7 },
      summary: '100 جرام من لب الأفوكادو الصافي، غني بالدهون الأحادية غير المشبعة والألياف والبوتاسيوم.',
    },
    {
      queries: ['لوز 100 جرام', '100 جرام لوز'],
      estimatedCalories: 579,
      dishes: [{ name: 'لوز نيء أو محمص جاف', portion: '100 جرام', calories: 579 }],
      nutrients: { protein: 21.2, carbs: 21.6, fat: 49.9 },
      summary: '100 جرام من اللوز، كثيف الطاقة وغني بفيتامين E والمغنيسيوم والدهون الأحادية المفيدة.',
    },
    {
      queries: ['مشروب غازي دايت', 'بيبسي دايت', 'كولا زيرو', 'بيبسي زيرو', 'كوكاكولا زيرو'],
      estimatedCalories: 1,
      dishes: [{ name: 'مشروب غازي خالٍ من السكر (دايت/زيرو)', portion: '1 علبة (330 مل)', calories: 1 }],
      nutrients: { protein: 0, carbs: 0, fat: 0 },
      summary: 'مشروب غازي محلى ببدائل سكر خالية من السعرات، يحتوي على ~0-1 سعرة حرارية.',
    },
  ];

  for (const b of baselines) {
    for (const q of b.queries) {
      const clean = cleanArabicSemanticText(q);
      const sig = generateFoodSignature(q);
      const quals = extractQualifiers(clean);
      learnedDatabase.set(sig, {
        signature: sig,
        originalQuery: q,
        normalizedQuery: clean,
        dishes: b.dishes,
        nutrients: b.nutrients,
        estimatedCalories: b.estimatedCalories,
        summary: b.summary,
        isFood: b.isFood !== undefined ? b.isFood : true,
        hitCount: 10,
        createdAt: Date.now(),
        lastUsedAt: Date.now(),
        qualifiers: quals,
      });
    }
  }

  // Load shared persistent templates recorded from previous user calculations
  loadPersistedKnowledgeBase();
}

// Load stored templates from disk (shared across all users)
function loadPersistedKnowledgeBase() {
  try {
    if (fs.existsSync(PERSISTENCE_FILE_PATH)) {
      const raw = fs.readFileSync(PERSISTENCE_FILE_PATH, 'utf-8');
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) {
        let loadedCount = 0;
        for (const item of parsed) {
          if (item && item.signature && item.dishes && item.nutrients) {
            learnedDatabase.set(item.signature, item);
            loadedCount++;
          }
        }
        if (loadedCount > 0) {
          console.log(`[LearnedFoodCache] Loaded ${loadedCount} shared food templates from disk.`);
        }
      }
    }
  } catch (err) {
    console.warn('[LearnedFoodCache] Failed to read persisted database file:', err);
  }
}

let persistTimer: ReturnType<typeof setTimeout> | null = null;
let isPersistingToDisk = false;
let needsAnotherPersist = false;

function pruneLearnedDatabaseIfNeeded() {
  if (learnedDatabase.size <= 3000) return;
  const sorted = Array.from(learnedDatabase.values()).sort(
    (a, b) => b.hitCount - a.hitCount || b.lastUsedAt - a.lastUsedAt
  );
  learnedDatabase.clear();
  for (const item of sorted.slice(0, 2500)) {
    learnedDatabase.set(item.signature, item);
  }
}

async function flushKnowledgeBaseToDisk() {
  if (isPersistingToDisk) {
    needsAnotherPersist = true;
    return;
  }
  isPersistingToDisk = true;
  try {
    do {
      needsAnotherPersist = false;
      pruneLearnedDatabaseIfNeeded();
      let list = Array.from(learnedDatabase.values());
      if (list.length > 2500) {
        list.sort((a, b) => b.hitCount - a.hitCount || b.lastUsedAt - a.lastUsedAt);
        list = list.slice(0, 2500);
      }
      const tempPath = `${PERSISTENCE_FILE_PATH}.${process.pid}.${Date.now()}.tmp`;
      try {
        await fs.promises.writeFile(tempPath, JSON.stringify(list), 'utf-8');
        await fs.promises.rename(tempPath, PERSISTENCE_FILE_PATH);
      } catch (err) {
        try {
          await fs.promises.unlink(tempPath);
        } catch {
          // ignore cleanup failure
        }
        throw err;
      }
    } while (needsAnotherPersist);
  } catch (err) {
    console.warn('[LearnedFoodCache] Failed to save persisted database to disk asynchronously:', err);
  } finally {
    isPersistingToDisk = false;
  }
}

// Save stored templates to disk asynchronously so all users share new learned knowledge without blocking event loop or racing
function persistKnowledgeBase() {
  if (persistTimer) clearTimeout(persistTimer);
  persistTimer = setTimeout(() => {
    persistTimer = null;
    void flushKnowledgeBaseToDisk();
  }, 1500);
}

// Split compound queries into individual food items
export function splitCompoundFoodQuery(query: string): string[] {
  if (!query || !query.trim()) return [];

  // Primary pass: split on explicit separators: newlines, commas, semicolons, plus, and ' مع '
  const primarySplits = query
    .trim()
    .split(/\r?\n+|[،,;+&]+|\s+مع\s+/)
    .map((s) => s.trim())
    .filter(Boolean);

  const finalParts: string[] = [];

  for (const part of primarySplits) {
    // Secondary pass: split on ' و ' (space + و + space)
    const andParts = part
      .split(/\s+و\s+/)
      .map((s) => s.trim())
      .filter(Boolean);

    for (const sub of andParts) {
      // Check if sub contains an embedded ' و' attached to the next word (e.g. 'بطاطس مسلوقة وتفاحة')
      const attachedAndMatch = sub.match(/^(.*?)\s+و([\u0600-\u06FF]{3,}.*)$/);
      if (attachedAndMatch && attachedAndMatch[1].length >= 2 && attachedAndMatch[2].length >= 2) {
        finalParts.push(attachedAndMatch[1].trim());
        finalParts.push(attachedAndMatch[2].trim());
      } else {
        finalParts.push(sub);
      }
    }
  }

  return finalParts;
}

// Match an individual, single food query against templates (with exact match, multipliers, and gram weight scaling)
export function findSingleVerifiedLearnedTemplate(
  singleQuery: string
): { matched: boolean; result?: CalorieCalculationResult; template?: LearnedFoodTemplate; reason?: string } {
  if (!singleQuery || !singleQuery.trim()) {
    return { matched: false, reason: 'empty_query' };
  }

  const cleanQuery = cleanArabicSemanticText(singleQuery);
  const userQualifiers = extractQualifiers(cleanQuery);
  const signature = generateFoodSignature(singleQuery);

  // 1. Direct exact signature lookup
  const exactMatch = learnedDatabase.get(signature);
  if (exactMatch) {
    const hasAllQualifiers = userQualifiers.every((q) => exactMatch.qualifiers.includes(q));
    const hasNoExtraQualifiers = exactMatch.qualifiers.every((q) => userQualifiers.includes(q));

    if (hasAllQualifiers && hasNoExtraQualifiers) {
      const expectedFromMacros =
        exactMatch.nutrients.protein * 4 +
        exactMatch.nutrients.carbs * 4 +
        exactMatch.nutrients.fat * 9;

      const diff = Math.abs(expectedFromMacros - exactMatch.estimatedCalories);
      if (diff <= 25 || exactMatch.estimatedCalories === 0) {
        exactMatch.hitCount += 1;
        exactMatch.lastUsedAt = Date.now();

        return {
          matched: true,
          template: exactMatch,
          result: {
            estimatedCalories: exactMatch.estimatedCalories,
            summary: exactMatch.summary,
            dishes: exactMatch.dishes,
            nutrients: exactMatch.nutrients,
            isFood: exactMatch.isFood,
          },
        };
      }
    }
  }

  // 2. Intelligent Quantity Multiplier Lookup (e.g., "2 بيضة مسلوقة", "3 تمرات", "2 موز", "بيضة مسلوقة 2", "بيضتين")
  let countMultiplier = 1;
  let baseQuery = cleanQuery;

  const leadingCountMatch = cleanQuery.match(/^(\d+)\s+(.+)$/);
  const trailingCountMatch = !leadingCountMatch ? cleanQuery.match(/^(.+?)\s+(\d+)$/) : null;
  const measurementUnitStartRegex = /^(?:جرام|غرام|جم|غ|مل|ملل|ملم|كيلو|كجم|لتر|g|kg|ml|l)(?:\s|$)/i;

  if (leadingCountMatch) {
    const num = parseInt(leadingCountMatch[1], 10);
    const candidateBase = leadingCountMatch[2].trim();
    if (num >= 1 && num <= 10 && !measurementUnitStartRegex.test(candidateBase)) {
      countMultiplier = num;
      baseQuery = candidateBase;
    }
  } else if (trailingCountMatch) {
    const num = parseInt(trailingCountMatch[2], 10);
    const candidateBase = trailingCountMatch[1].trim();
    if (num >= 1 && num <= 10) {
      countMultiplier = num;
      baseQuery = candidateBase;
    }
  } else if (
    cleanQuery.includes('حبتين') ||
    cleanQuery.includes('تفاحتين') ||
    cleanQuery.includes('موزتين') ||
    cleanQuery.includes('بيضتين')
  ) {
    countMultiplier = 2;
    baseQuery = cleanQuery
      .replace(/حبتين/g, 'حبه')
      .replace(/تفاحتين/g, 'تفاحه')
      .replace(/موزتين/g, 'موزه')
      .replace(/بيضتين/g, 'بيضه')
      .trim();
  }

  if (countMultiplier > 1 && baseQuery) {
    const baseSig = generateFoodSignature(baseQuery);
    const baseTemplate = learnedDatabase.get(baseSig);
    if (baseTemplate && baseTemplate.isFood) {
      baseTemplate.hitCount += 1;
      baseTemplate.lastUsedAt = Date.now();

      const scaledDishes = baseTemplate.dishes.map((d) => ({
        name: d.name,
        portion: `${countMultiplier} × (${d.portion})`,
        calories: Math.max(0, Math.round(d.calories * countMultiplier)),
      }));

      return {
        matched: true,
        template: baseTemplate,
        result: {
          estimatedCalories: Math.max(0, Math.round(baseTemplate.estimatedCalories * countMultiplier)),
          summary: `${countMultiplier} × ${baseTemplate.summary}`,
          dishes: scaledDishes,
          nutrients: {
            protein: Math.round(baseTemplate.nutrients.protein * countMultiplier * 10) / 10,
            carbs: Math.round(baseTemplate.nutrients.carbs * countMultiplier * 10) / 10,
            fat: Math.round(baseTemplate.nutrients.fat * countMultiplier * 10) / 10,
          },
          isFood: true,
        },
      };
    }
  }

  // 3. Intelligent Gram Weight Scaling (e.g., "100 جرام بطاطس مسلوقة", "200 جرام أرز مطبوخ")
  const gramRegex = /(\d+(?:\.\d+)?)\s*(جرام|غرام|جم|غ|g)(?=\s|$)/i;
  const gramMatch = cleanQuery.match(gramRegex);
  if (gramMatch) {
    const targetGrams = parseFloat(gramMatch[1]);
    if (targetGrams > 0 && targetGrams <= 2500) {
      // Extract the food description without the gram weight
      const foodWithoutGrams = cleanQuery.replace(gramRegex, '').replace(/\s+/g, ' ').trim();
      if (foodWithoutGrams) {
        // Try signature for the base food
        const baseSig = generateFoodSignature(foodWithoutGrams);
        const baseTemplate = learnedDatabase.get(baseSig);

        if (baseTemplate && baseTemplate.isFood) {
          // Determine the base weight in grams of this template
          let baseGrams = 100; // default standard basis
          const portionStr = baseTemplate.dishes[0]?.portion || '';
          const portionGramMatch = portionStr.match(/(\d+(?:\.\d+)?)\s*(?:جرام|جم|غرام|غ|g)(?=\s|\)|$)/i);
          if (portionGramMatch) {
            const parsedBaseGrams = parseFloat(portionGramMatch[1]);
            if (parsedBaseGrams > 0) {
              baseGrams = parsedBaseGrams;
            }
          }

          const ratio = targetGrams / baseGrams;
          const scaledCalories =
            baseTemplate.estimatedCalories > 0
              ? Math.max(1, Math.round(baseTemplate.estimatedCalories * ratio))
              : 0;
          const scaledNutrients: MacroNutrients = {
            protein: Math.round(baseTemplate.nutrients.protein * ratio * 10) / 10,
            carbs: Math.round(baseTemplate.nutrients.carbs * ratio * 10) / 10,
            fat: Math.round(baseTemplate.nutrients.fat * ratio * 10) / 10,
          };
          const formattedTargetGrams = Math.round(targetGrams * 10) / 10;

          const scaledDishes: FoodDish[] = [
            {
              name: baseTemplate.dishes[0]?.name || foodWithoutGrams,
              portion: `${formattedTargetGrams} جرام`,
              calories: scaledCalories,
            },
          ];

          baseTemplate.hitCount += 1;
          baseTemplate.lastUsedAt = Date.now();

          return {
            matched: true,
            template: baseTemplate,
            result: {
              estimatedCalories: scaledCalories,
              summary: `${baseTemplate.dishes[0]?.name || foodWithoutGrams} بوزن ${formattedTargetGrams} جرام، تحتوي على ${scaledCalories} سعرة حرارية (${scaledNutrients.protein}جم بروتين، ${scaledNutrients.carbs}جم كربوهيدرات، ${scaledNutrients.fat}جم دهون).`,
              dishes: scaledDishes,
              nutrients: scaledNutrients,
              isFood: true,
            },
          };
        }
      }
    }
  }

  // If there are specific regional or unique varieties not in exact match, do not guess
  const hasSpecificVariety = userQualifiers.some((q) =>
    REGIONAL_AND_VARIETY_QUALIFIERS.some((rv) => cleanArabicSemanticText(rv) === q)
  );

  if (hasSpecificVariety) {
    return {
      matched: false,
      reason: 'specific_variety_requires_exact_analysis',
    };
  }

  return { matched: false, reason: 'no_exact_verified_template' };
}

// Check if a query matches a learned template (single OR multi-item compound query)
export function findVerifiedLearnedTemplate(
  userQuery: string,
  hasImages: boolean
): { matched: boolean; result?: CalorieCalculationResult; template?: LearnedFoodTemplate; reason?: string } {
  // If user provided photos, prefer fresh multi-modal AI analysis to account for visual plating
  if (hasImages || !userQuery || !userQuery.trim()) {
    return { matched: false, reason: 'visual_analysis_required' };
  }

  // Step 1: Check if the whole query matches a single verified template
  const singleMatch = findSingleVerifiedLearnedTemplate(userQuery);
  if (singleMatch.matched && singleMatch.result) {
    return singleMatch;
  }

  // Step 2: Check if this is a compound multi-item meal (e.g. "بطاطس 100 جرام مسلوقة و بيضة سلق")
  const subItems = splitCompoundFoodQuery(userQuery);
  if (subItems.length >= 2) {
    const subMatches = subItems.map((item) => findSingleVerifiedLearnedTemplate(item));
    const allMatched = subMatches.every((m) => m.matched && m.result && m.result.isFood);

    if (allMatched) {
      const combinedDishes: FoodDish[] = [];
      let totalCalories = 0;
      let totalProtein = 0;
      let totalCarbs = 0;
      let totalFat = 0;

      for (const m of subMatches) {
        if (!m.result) continue;
        totalCalories += Number(m.result.estimatedCalories) || 0;
        totalProtein += Number(m.result.nutrients?.protein) || 0;
        totalCarbs += Number(m.result.nutrients?.carbs) || 0;
        totalFat += Number(m.result.nutrients?.fat) || 0;

        if (m.result.dishes && m.result.dishes.length > 0) {
          combinedDishes.push(...m.result.dishes);
        }
      }

      totalCalories = Math.max(0, Math.round(totalCalories));
      totalProtein = Math.round(totalProtein * 10) / 10;
      totalCarbs = Math.round(totalCarbs * 10) / 10;
      totalFat = Math.round(totalFat * 10) / 10;

      const dishDescriptions = combinedDishes.map((d) => `${d.name} (${d.portion})`).join('، ');
      const combinedSummary = `وجبة خفيفة متوازنة تحتوي على: ${dishDescriptions}، بإجمالي ${totalCalories} سعرة حرارية (${totalProtein}جم بروتين، ${totalCarbs}جم كربوهيدرات، ${totalFat}جم دهون).`;

      return {
        matched: true,
        result: {
          estimatedCalories: totalCalories,
          summary: combinedSummary,
          dishes: combinedDishes,
          nutrients: {
            protein: totalProtein,
            carbs: totalCarbs,
            fat: totalFat,
          },
          isFood: true,
        },
      };
    }
  }

  return { matched: false, reason: 'no_exact_verified_template' };
}

// Learn and register newly verified AI calculation result across the shared global server database
export function recordLearnedFoodTemplate(
  userQuery: string,
  result: CalorieCalculationResult,
  hasImages: boolean
): void {
  // Only learn from text-specified or clearly captioned queries with high quality
  if (!userQuery || !userQuery.trim() || !result || !result.isFood) {
    return;
  }

  const cleanQuery = cleanArabicSemanticText(userQuery);
  const signature = generateFoodSignature(userQuery);
  const qualifiers = extractQualifiers(cleanQuery);

  // Validate math integrity before storing as a learned template
  const p = Math.max(0, Math.round((Number(result.nutrients?.protein) || 0) * 10) / 10);
  const c = Math.max(0, Math.round((Number(result.nutrients?.carbs) || 0) * 10) / 10);
  const f = Math.max(0, Math.round((Number(result.nutrients?.fat) || 0) * 10) / 10);
  const cal = Math.max(0, Math.round(Number(result.estimatedCalories) || 0));

  const macroCal = p * 4 + c * 4 + f * 9;
  if (cal > 0 && Math.abs(macroCal - cal) > 40) {
    // Inconsistent macro math - do not save as template
    return;
  }

  const existing = learnedDatabase.get(signature);
  if (existing) {
    existing.hitCount += 1;
    existing.lastUsedAt = Date.now();
    if (result.dishes && result.dishes.length > 0) {
      existing.dishes = result.dishes;
    }
    existing.nutrients = { protein: p, carbs: c, fat: f };
    existing.estimatedCalories = cal;
  } else {
    learnedDatabase.set(signature, {
      signature,
      originalQuery: userQuery,
      normalizedQuery: cleanQuery,
      dishes: result.dishes || [],
      nutrients: { protein: p, carbs: c, fat: f },
      estimatedCalories: cal,
      summary: result.summary,
      isFood: Boolean(result.isFood),
      hitCount: 1,
      createdAt: Date.now(),
      lastUsedAt: Date.now(),
      qualifiers,
    });
  }

  // Also index individual distinct dishes if query was a multi-dish meal
  if (result.dishes && result.dishes.length > 1) {
    for (const dish of result.dishes) {
      if (dish.name && dish.calories > 10 && dish.portion) {
        const dishClean = cleanArabicSemanticText(dish.name);
        const dishSig = generateFoodSignature(dish.name);
        if (!learnedDatabase.has(dishSig)) {
          // Estimate macro distribution proportionally
          const dishRatio = cal > 0 ? dish.calories / cal : 0;
          learnedDatabase.set(dishSig, {
            signature: dishSig,
            originalQuery: dish.name,
            normalizedQuery: dishClean,
            dishes: [dish],
            nutrients: {
              protein: Math.round(p * dishRatio * 10) / 10,
              carbs: Math.round(c * dishRatio * 10) / 10,
              fat: Math.round(f * dishRatio * 10) / 10,
            },
            estimatedCalories: dish.calories,
            summary: `${dish.name} (${dish.portion})، تمنح ${dish.calories} سعرة حرارية.`,
            isFood: true,
            hitCount: 1,
            createdAt: Date.now(),
            lastUsedAt: Date.now(),
            qualifiers: extractQualifiers(dishClean),
          });
        }
      }
    }
  }

  // Prevent unbounded in-memory growth under heavy concurrent traffic
  pruneLearnedDatabaseIfNeeded();

  // Persist updated database to disk so all users share this learned knowledge
  persistKnowledgeBase();
}

// Initialize seed templates and load shared persistent knowledge base
seedInitialKnowledgeBase();

// Get statistics for debug/health
export function getLearnedTemplatesCount(): number {
  return learnedDatabase.size;
}
