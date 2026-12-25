// Advanced Arabic Morphological Analyzer, Stemmer & Context-Aware Food Validator

export interface ValidationResult {
  isSuspicious: boolean;
  isEdibleFood: boolean;
  detectedTerm: string | null;
  reason?: string;
  stem?: string;
}

// Normalize Arabic text (strip diacritics, standardize alefs, taa marbuta, etc.)
export function normalizeArabicText(text: string): string {
  if (!text) return '';
  return text
    // Remove diacritics / tashkeel
    .replace(/[\u064B-\u065F\u0670]/g, '')
    // Remove Tatweel / Kashida
    .replace(/\u0640/g, '')
    // Normalize Alefs (أ, إ, آ, ٱ -> ا)
    .replace(/[أإآٱ]/g, 'ا')
    // Normalize Taa Marbuta & Haa (ة -> ه)
    .replace(/ة/g, 'ه')
    // Normalize Alef Maqsura (ى -> ي)
    .replace(/ى/g, 'ي')
    // Remove special punctuation, symbols, and extra whitespace
    .replace(/[^\u0600-\u06FFa-zA-Z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .toLowerCase();
}

// Arabic Lemmatizer / Stemmer for non-food lexical roots
export function stemArabicWord(word: string): string {
  let w = normalizeArabicText(word);
  if (!w || w.length < 2) return w;

  // 1. Direct root dictionary for irregular, broken plurals & key materials
  const rootMap: Record<string, string> = {
    // عناصر مشعة ونووية
    'يورانيوم': 'يورانيوم', 'بلوتونيوم': 'يورانيوم', 'راديوم': 'يورانيوم', 'سيزيوم': 'يورانيوم', 'ثوريوم': 'يورانيوم',
    'مشع': 'يورانيوم', 'مشعه': 'يورانيوم', 'نووي': 'يورانيوم', 'نوويه': 'يورانيوم',

    // ذهب ومعادن نفيسة
    'ذهب': 'ذهب', 'ذهبي': 'ذهب', 'ذهبيه': 'ذهب', 'سبائك': 'ذهب', 'سبيكه': 'ذهب', 'سبيكتين': 'ذهب',
    'فضه': 'فضه', 'فضيه': 'فضه', 'بلاتين': 'بلاتين', 'تيتانيوم': 'تيتانيوم', 'الماس': 'الماس', 'ياقوت': 'الماس', 'زمرد': 'الماس',

    // فخار وطين وخزف
    'فخار': 'فخار', 'فخاره': 'فخار', 'فخاريه': 'فخار', 'فخاريات': 'فخار',
    'طين': 'طين', 'طينه': 'طين', 'صلصال': 'صلصال', 'خزف': 'خزف', 'خزفي': 'خزف', 'سيراميك': 'سيراميك', 'بورسلين': 'سيراميك',

    // جذر ورق (و ر ق)
    'ورق': 'ورق', 'ورقه': 'ورق', 'ورقتين': 'ورق', 'ورقتان': 'ورق', 'اوراق': 'ورق',
    'ورقات': 'ورق', 'اوراقهم': 'ورق', 'اوراقها': 'ورق', 'اوراقنا': 'ورق', 'ورقيه': 'ورق', 'ورقي': 'ورق',

    // جذر خشب (خ ش ب)
    'خشب': 'خشب', 'خشبه': 'خشب', 'خشبتين': 'خشب', 'خشبتان': 'خشب', 'اخشاب': 'خشب',
    'خشبي': 'خشب', 'خشبيه': 'خشب', 'خشبات': 'خشب', 'اخشابهم': 'خشب', 'نشاره': 'خشب',

    // جذر شجر (ش ج ر)
    'شجر': 'شجر', 'شجره': 'شجر', 'شجرتين': 'شجر', 'شجرتان': 'شجر', 'اشجار': 'شجر',
    'شجيرات': 'شجر', 'شجيره': 'شجر', 'اشجارهم': 'شجر', 'اشجارها': 'شجر',

    // جذر حجر (ح ج ر)
    'حجر': 'حجر', 'حجره': 'حجر', 'حجرين': 'حجر', 'حجرتين': 'حجر', 'احجار': 'حجر',
    'حجاره': 'حجر', 'حجري': 'حجر', 'حجريه': 'حجر',

    // جذر صخر (ص خ ر)
    'صخر': 'صخر', 'صخره': 'صخر', 'صخرتين': 'صخر', 'صخرتان': 'صخر', 'صخور': 'صخر',
    'صخري': 'صخر', 'صخريه': 'صخر',

    // معادن صناعية
    'حديد': 'حديد', 'حديده': 'حديد', 'حديدتين': 'حديد', 'حدائد': 'حديد', 'حديدي': 'حديد', 'حديديه': 'حديد',
    'المنيوم': 'المنيوم', 'الومنيوم': 'المنيوم', 'نحاس': 'نحاس', 'نحاسه': 'نحاس',
    'رصاص': 'رصاص', 'زئبق': 'زئبق', 'نيكل': 'نيكل', 'كروم': 'كروم', 'قصدير': 'قصدير', 'كبريت': 'كبريت',

    // نباتات ومواد غير صالحة للأكل
    'سعف': 'سعف', 'سعفه': 'سعف', 'سعفتين': 'سعف', 'اسعاف': 'سعف',

    // مواد بناء وصناعات
    'بلاستيك': 'بلاستيك', 'بلاستيكيه': 'بلاستيك', 'بلاستيكات': 'بلاستيك',
    'مطاط': 'مطاط', 'كاوتشوك': 'مطاط', 'اطارات': 'مطاط',
    'زجاج': 'زجاج', 'زجاجه': 'زجاج', 'زجاجتين': 'زجاج', 'زجاجات': 'زجاج', 'زجاجي': 'زجاج',
    'اسمنت': 'اسمنت', 'اسمنتي': 'اسمنت', 'اسمنتيه': 'اسمنت', 'طابوق': 'طابوق', 'طابوقه': 'طابوق', 'خرسانه': 'اسمنت', 'جبس': 'اسمنت',
    'رمل': 'رمل', 'رمال': 'رمل', 'رمله': 'رمل', 'تراب': 'تراب', 'اتربه': 'تراب',

    // محروقات ومواد تنظيف
    'بنزين': 'بنزين', 'ديزل': 'ديزل', 'نفط': 'نفط', 'بترول': 'نفط', 'كيروسين': 'بنزين',
    'صابون': 'صابون', 'صابونه': 'صابون', 'منظف': 'منظف', 'منظفات': 'منظف', 'كلور': 'منظف', 'شامبو': 'منظف',
    'بطاريه': 'بطاريه', 'بطاريات': 'بطاريه', 'طلاء': 'دهان', 'دهان': 'دهان', 'ورنيش': 'دهان', 'غراء': 'دهان',

    // أجهزة وأقمشة
    'سياره': 'سياره', 'سيارات': 'سياره', 'هاتف': 'هاتف', 'هواتف': 'هاتف', 'جوال': 'هاتف',
    'حاسوب': 'حاسوب', 'حواسيب': 'حاسوب', 'كمبيوتر': 'حاسوب', 'شاشه': 'شاشه', 'شاشات': 'شاشه',
    'حذاء': 'حذاء', 'احذيه': 'حذاء', 'ملابس': 'ملابس', 'قماش': 'قماش', 'اقمشه': 'قماش', 'نقود': 'نقود',

    // تبغ وتدخين
    'سجائر': 'تبغ', 'سجاره': 'تبغ', 'سيجاره': 'تبغ', 'دخان': 'تبغ', 'تبغ': 'تبغ', 'شيشه': 'تبغ', 'معسل': 'تبغ', 'فيب': 'تبغ'
  };

  // Strip definite articles and common prefixes (ال, بال, فال, كال, لل, وال)
  let base = w;
  if (base.startsWith('ال') && base.length > 3) base = base.substring(2);
  else if ((base.startsWith('بال') || base.startsWith('فال') || base.startsWith('كال') || base.startsWith('وال')) && base.length > 4) {
    base = base.substring(3);
  } else if (base.startsWith('لل') && base.length > 3) {
    base = base.substring(2);
  } else if ((base.startsWith('و') || base.startsWith('ف') || base.startsWith('ب') || base.startsWith('ك') || base.startsWith('س')) && base.length > 3) {
    const sub = base.substring(1);
    if (rootMap[sub]) return rootMap[sub];
  }

  if (rootMap[base]) return rootMap[base];
  if (rootMap[w]) return rootMap[w];

  // Strip common suffixes
  if (base.endsWith('تين') && base.length > 4) base = base.slice(0, -3);
  else if (base.endsWith('تان') && base.length > 4) base = base.slice(0, -3);
  else if (base.endsWith('يات') && base.length > 4) base = base.slice(0, -3);
  else if (base.endsWith('ين') && base.length > 3) base = base.slice(0, -2);
  else if (base.endsWith('ان') && base.length > 3) base = base.slice(0, -2);
  else if (base.endsWith('ات') && base.length > 3) base = base.slice(0, -2);
  else if (base.endsWith('ون') && base.length > 3) base = base.slice(0, -2);
  else if (base.endsWith('هم') && base.length > 3) base = base.slice(0, -2);
  else if (base.endsWith('هن') && base.length > 3) base = base.slice(0, -2);
  else if (base.endsWith('نا') && base.length > 3) base = base.slice(0, -2);
  else if (base.endsWith('ها') && base.length > 3) base = base.slice(0, -2);
  else if (base.endsWith('يه') && base.length > 3) base = base.slice(0, -2);
  else if (base.endsWith('ه') && base.length > 3) base = base.slice(0, -1);
  else if (base.endsWith('ي') && base.length > 3) base = base.slice(0, -1);

  if (rootMap[base]) return rootMap[base];

  return base;
}

// ============================================================================
// CONTEXTUAL CULINARY EXEMPTIONS & FOOD DISH IDENTIFIERS
// ============================================================================

// 1. Edible culinary papers, leaves & wrappers (أوراق صالحة للأكل 100%)
const EDIBLE_LEAF_PATTERNS = [
  'ورق عنب', 'ورق العنب', 'ورق دوالي', 'دوالي', 'يلنجي', 'دولمه', 'دولمة',
  'ورق ارز', 'ورق الارز', 'رز', 'ارز',
  'ورق جلاش', 'ورق كولاج', 'ورق فيلو', 'ورق بسطيله', 'ورق بسطيلة', 'ورق بريك', 'ورق سمبوسه', 'ورق سمبوسة', 'ورق بوريك',
  'ورق نوري', 'ورق النوري', 'ورق سوشي', 'ورق طحالب',
  'ورق غار', 'ورق لورا', 'ورق لوري', 'ورق كاري', 'ورق ليمون', 'ورق موز',
  'ورق نعناع', 'ورق ريحان', 'ورق زعتر', 'ورق شاي', 'ورق ملوخيه', 'ورق ملوخية', 'ورق خس', 'ورق سلق', 'ورق سبانخ',
  'ورق ملفوف', 'ورق كرنب', 'ورق جرجير', 'ورق بقدونس', 'ورق كزبره', 'ورق كزبرة',
  'ورق ويفر', 'ورق سكر', 'ورق تزيين'
];

// 2. Metaphorical & Arabic Traditional Dishes (أكلات بأسمائها التراثية والمجازية)
const METAPHORICAL_DISH_PATTERNS = [
  'اصابع زينب', 'رموش الست', 'كعب الغزال', 'عيون المها', 'ام علي', 'عيش السرايا',
  'داوود باشا', 'داود باشا', 'بابا غنوج', 'غزل البنات', 'شعر البنات', 'لقمة القاضي',
  'عوامه', 'عوامة', 'عش البلبل', 'صخور الشوكولاته', 'صخور الشوكولاطه', 'حجارة الشوكولاته',
  'حلوى صخريه', 'حلوى صخرية', 'حلوى صخر', 'سكر نبات', 'اصابع موزاريلا', 'اصابع بطاطس',
  'اصابع كفته', 'اصابع كفتة', 'اصابع سمك', 'اصابع دجاج', 'اصابع توست', 'قرفه خشب', 'قرفة خشب',
  'صمون حجري', 'خبز حجري', 'لحم على الحجر', 'ستيك على الحجر', 'باجه', 'باجة', 'كوارع', 'كرشه', 'كرشة',
  'لحمة راس', 'لحمة رأس', 'راس خروف', 'راس غنم', 'مخ خروف', 'لسان بقر'
];

// Common culinary companion words that confirm food context
const GENERAL_FOOD_WORDS = [
  'ستيك', 'لحم', 'لحمة', 'دجاج', 'فراخ', 'برجر', 'سمك', 'روبيان', 'جمبري', 'كفتة', 'كفته',
  'ايس كريم', 'ايسكريم', 'كيك', 'كيكه', 'تورتة', 'قهوه', 'قهوة', 'كابتشينو', 'لاتيه',
  'شوكولاته', 'شوكولا', 'حلي', 'حلوي', 'حلوى', 'عصير', 'شاي', 'شوربه', 'شوربة', 'مرق',
  'سلطه', 'سلطة', 'خضار', 'طعام', 'اكل', 'وجبه', 'وجبة', 'طبق', 'صحن', 'مشوي', 'مقلي',
  'مطبوخ', 'مسلوق', 'مخبوز', 'خبز', 'رز', 'ارز', 'صلصه', 'صلصة', 'تتبيله', 'تتبيلة'
];

// Explicitly inedible tree and paper companions
const INEDIBLE_LEAF_COMPANIONS = [
  'صفصاف', 'شجر', 'اشجار', 'غابات', 'نخيل', 'سعف', 'كرتون', 'طباعه', 'طباعة',
  'جرائد', 'جريده', 'كتب', 'كتاب', 'كراسه', 'كراسة', 'جدران', 'حائط', 'تواليت', 'مناديل',
  'صنوبر', 'كينا', 'يوكالبتوس', 'سنديان', 'بلوط', 'بناء'
];

// ============================================================================
// MAIN VALIDATION FUNCTION
// ============================================================================

export function validateFoodInput(inputText: string): ValidationResult {
  if (!inputText || !inputText.trim()) {
    return { isSuspicious: false, isEdibleFood: true, detectedTerm: null };
  }

  const normalized = normalizeArabicText(inputText);
  const words = normalized.split(/\s+/).filter(Boolean);
  if (words.length === 0) {
    return { isSuspicious: false, isEdibleFood: true, detectedTerm: null };
  }

  const stems = words.map((w) => ({ original: w, stem: stemArabicWord(w) }));

  // --------------------------------------------------------------------------
  // RULE 1: Edible Gold & Silver Leaf / Food Garnished with Gold (E175)
  // --------------------------------------------------------------------------
  const hasGoldWord = words.some((w) => w.includes('ذهب') || stemArabicWord(w) === 'ذهب');
  const hasSilverWord = words.some((w) => w.includes('فضه') || stemArabicWord(w) === 'فضه');

  const isExplicitEdibleGoldOrSilver =
    normalized.includes('ورق الذهب') ||
    normalized.includes('ورق ذهب') ||
    normalized.includes('ذهب غذائي') ||
    normalized.includes('ذهب صالح للاكل') ||
    normalized.includes('ورق الفضه') ||
    normalized.includes('ورق فضه') ||
    normalized.includes('فضه غذائيه');

  const hasFoodCompanionWithGold =
    (hasGoldWord || hasSilverWord) &&
    (GENERAL_FOOD_WORDS.some((f) => normalized.includes(f)) ||
      words.some((w) => GENERAL_FOOD_WORDS.includes(w) || GENERAL_FOOD_WORDS.includes(stemArabicWord(w))));

  if (isExplicitEdibleGoldOrSilver || hasFoodCompanionWithGold) {
    return {
      isSuspicious: false,
      isEdibleFood: true,
      detectedTerm: 'ذهب/فضة غذائية صالحة للأكل (E175)',
      stem: 'ذهب',
    };
  }

  // --------------------------------------------------------------------------
  // RULE 2: Traditional Dishes Cooked in Earthenware (فخارة / طاجن فخار)
  // --------------------------------------------------------------------------
  const hasPotteryWord = words.some((w) => w.includes('فخار') || stemArabicWord(w) === 'فخار');

  const isPotteryDish =
    normalized.includes('فخاره') ||
    normalized.includes('فخارة') ||
    normalized.includes('فخاريه') ||
    normalized.includes('فخارية') ||
    normalized.includes('فخاريات') ||
    normalized.includes('طاجن فخار') ||
    normalized.includes('طواجن فخار') ||
    normalized.includes('بالفخار') ||
    (hasPotteryWord &&
      (GENERAL_FOOD_WORDS.some((f) => normalized.includes(f)) ||
        words.some((w) => GENERAL_FOOD_WORDS.includes(w) || GENERAL_FOOD_WORDS.includes(stemArabicWord(w)))));

  if (isPotteryDish) {
    return {
      isSuspicious: false,
      isEdibleFood: true,
      detectedTerm: 'طبق تقليدي مطهو في الفخار',
      stem: 'فخار',
    };
  }

  // --------------------------------------------------------------------------
  // RULE 3: Edible Culinary Papers, Leaves & Wrappers (ورق عنب، ورق جلاش، إلخ)
  // --------------------------------------------------------------------------
  const isEdibleLeafDish = EDIBLE_LEAF_PATTERNS.some((p) => normalized.includes(p));
  if (isEdibleLeafDish) {
    return {
      isSuspicious: false,
      isEdibleFood: true,
      detectedTerm: 'مكون غذائي صالح للأكل',
      stem: 'ورق',
    };
  }

  // --------------------------------------------------------------------------
  // RULE 4: Metaphorical & Arabic Traditional Dish Names (أصابع زينب، رموش الست، إلخ)
  // --------------------------------------------------------------------------
  const isMetaphoricalDish = METAPHORICAL_DISH_PATTERNS.some((p) => normalized.includes(p));
  if (isMetaphoricalDish) {
    return {
      isSuspicious: false,
      isEdibleFood: true,
      detectedTerm: 'طبق غذائي معتمد',
      stem: 'طعام',
    };
  }

  // Also check charcoal/ember cooked foods (دجاج على الفحم، قهوة على الجمر، أسياخ خشب)
  if (
    (normalized.includes('فحم') || normalized.includes('جمر') || normalized.includes('خشب')) &&
    words.some((w) => GENERAL_FOOD_WORDS.includes(w) || GENERAL_FOOD_WORDS.includes(stemArabicWord(w)))
  ) {
    return {
      isSuspicious: false,
      isEdibleFood: true,
      detectedTerm: 'طعام مطهو بأسلوب تقليدي',
      stem: 'طعام',
    };
  }

  // --------------------------------------------------------------------------
  // NON-FOOD DETECTION: Elements, Metals, Stones, Plastics & Inedible Materials
  // --------------------------------------------------------------------------

  // 1. Radioactive & Hazardous Nuclear Elements (يورانيوم، بلوتونيوم، راديوم...)
  const hasRadioactive = stems.some((item) => item.stem === 'يورانيوم');
  if (hasRadioactive) {
    return {
      isSuspicious: true,
      isEdibleFood: false,
      detectedTerm: 'يورانيوم / مادة مشعة',
      reason: 'اليورانيوم والمواد المشعة عناصر نووية خطيرة وسامة وغير صالحة للاستهلاك البشري مطلقاً، ولا تحتوي على أي سعرات حرارية أو قيم غذائية.',
      stem: 'يورانيوم',
    };
  }

  // 2. Raw Gold & Precious Metals (الذهب الخام، سبائك، مصوغات - غير الغذائية)
  if (hasGoldWord) {
    return {
      isSuspicious: true,
      isEdibleFood: false,
      detectedTerm: 'ذهب / معدن نفيس',
      reason: 'الذهب الخام وسبائك ومصوغات الذهب مواد معدنية جمادية غير قابلة للأكل أو الهضم (يُستثنى رقائق ورق الذهب الغذائي E175 المستخدمة في تزيين الحلويات واللحوم).',
      stem: 'ذهب',
    };
  }

  if (hasSilverWord) {
    return {
      isSuspicious: true,
      isEdibleFood: false,
      detectedTerm: 'فضة خام',
      reason: 'الفضة الخام والمصوغات المعدنية مواد صلبة غير قابلة للأكل (يُستثنى ورق الفضة الغذائي المصرح به لتزيين الحلويات).',
      stem: 'فضه',
    };
  }

  // 3. Raw Pottery, Clay & Ceramics (فخار خام، كسر فخار، طين، صلصال)
  if (hasPotteryWord) {
    return {
      isSuspicious: true,
      isEdibleFood: false,
      detectedTerm: 'فخار / طين / خزف',
      reason: 'الفخار والطين والخزف مواد جمادية ترابية غير صالحة للاستهلاك البشري ولا تحتوي على أي سعرات حرارية (يُستثنى الأطباق التقليدية المطهوة في أواني الفخار كفخارة اللحم أو الدجاج).',
      stem: 'فخار',
    };
  }

  // 4. Raw / Inedible Paper & Tree Leaves
  const hasLeafRoot = stems.some((item) => item.stem === 'ورق');
  if (hasLeafRoot) {
    const hasInedibleCompanion = words.some((w) => {
      const s = stemArabicWord(w);
      return INEDIBLE_LEAF_COMPANIONS.includes(w) || INEDIBLE_LEAF_COMPANIONS.includes(s);
    });

    const hasFoodWord = words.some((w) => GENERAL_FOOD_WORDS.includes(w) || GENERAL_FOOD_WORDS.includes(stemArabicWord(w)));

    if (!hasFoodWord || hasInedibleCompanion) {
      return {
        isSuspicious: true,
        isEdibleFood: false,
        detectedTerm: 'ورق غير صالح للأكل',
        reason: 'أوراق الشجر غير الصالحة للأكل (مثل ورق الصفصاف) والورق المكتبي والصناعي مواد غير صالحة للاستهلاك البشري.',
        stem: 'ورق',
      };
    }
  }

  // 5. Raw Wood & Sawdust
  const hasWoodRoot = stems.some((item) => item.stem === 'خشب');
  if (hasWoodRoot) {
    return {
      isSuspicious: true,
      isEdibleFood: false,
      detectedTerm: 'خشب / نشارة',
      reason: 'الخشب ومخلفات الأشجار مواد نباتية صلبة غير قابلة للهضم البشري ولا تحتوي على سعرات حرارية قابلة للامتصاص.',
      stem: 'خشب',
    };
  }

  // 6. Trees & Branches
  const hasTreeRoot = stems.some((item) => item.stem === 'شجر');
  if (hasTreeRoot) {
    return {
      isSuspicious: true,
      isEdibleFood: false,
      detectedTerm: 'شجر / أغصان',
      reason: 'أخشاب وأغصان الأشجار الطبيعية غير صالحة للأكل والاستهلاك البشري.',
      stem: 'شجر',
    };
  }

  // 7. Metals, Minerals, Synthetics & Inedibles Dictionary
  const nonFoodStems: Record<string, { term: string; reason: string }> = {
    حجر: { term: 'أحجار', reason: 'الأحجار والصخور مواد جمادية غير صالحة للأكل البشري.' },
    صخر: { term: 'صخور', reason: 'الصخور مواد جمادية غير قابلة للأكل البشري.' },
    حديد: { term: 'حديد صناعي', reason: 'الحديد مادة معدنية صناعية صلبة غير صالحة للأكل البشري.' },
    نحاس: { term: 'نحاس', reason: 'النحاس معدن غير صالح للاستهلاك البشري.' },
    المنيوم: { term: 'ألمنيوم', reason: 'الألمنيوم مادة معدنية صناعية غير صالحة للاستهلاك.' },
    رصاص: { term: 'رصاص', reason: 'معدن الرصاص مادة سامة غير صالحة للأكل نهائياً.' },
    زئبق: { term: 'زئبق', reason: 'الزئبق عنصر سائل عالي السمية وغير صالح للاستهلاك.' },
    بلاتين: { term: 'بلاتين', reason: 'البلاتين معدن صلب غير صالح للاستهلاك.' },
    تيتانيوم: { term: 'تيتانيوم', reason: 'التيتانيوم معدن صناعي صلب غير صالح للاستهلاك.' },
    الماس: { term: 'ألماس / أحجار كريمة', reason: 'الأحجار الكريمة والألماس جمادات غير قابلة للأكل.' },
    طين: { term: 'طين / صلصال', reason: 'الطين والصلصال مواد ترابية غير صالحة للأكل.' },
    صلصال: { term: 'صلصال', reason: 'الصلصال مادة صناعية/طينية غير صالحة للأكل.' },
    خزف: { term: 'خزف', reason: 'الخزف مادة جمادية غير قابلة للاستهلاك البشري.' },
    سيراميك: { term: 'سيراميك', reason: 'السيراميك مادة جمادية صلبة غير قابلة للأكل.' },
    بلاستيك: { term: 'بلاستيك', reason: 'البلاستيك مادة صناعية بوليمرية غير قابلة للاستهلاك البشري.' },
    مطاط: { term: 'مطاط', reason: 'المطاط والكاوتشوك مواد صناعية غير قابلة للهضم البشري.' },
    زجاج: { term: 'زجاج', reason: 'الزجاج مادة صلبة خطيرة وغير صالحة للاستهلاك.' },
    اسمنت: { term: 'إسمنت / مواد بناء', reason: 'الإسمنت ومواد البناء مواد كيميائية غير صالحة للاستهلاك.' },
    طابوق: { term: 'طابوق', reason: 'الطابوق مادة بناء صلبة غير صالحة للاستهلاك.' },
    رمل: { term: 'رمال', reason: 'الرمال مواد جمادية غير صالحة للاستهلاك البشري.' },
    تراب: { term: 'تراب', reason: 'التراب مادة غير صالحة للاستهلاك البشري.' },
    بنزين: { term: 'وقود / بنزين', reason: 'البنزين والوقود مشتقات بترولية سامة وغير صالحة للاستهلاك.' },
    ديزل: { term: 'ديزل', reason: 'الديزل وقود بترولي سام وغير صالح للاستهلاك.' },
    نفط: { term: 'نفط خام', reason: 'النفط الخام مادة بترولية غير صالحة للاستهلاك.' },
    صابون: { term: 'صابون', reason: 'الصابون مادة تنظيف كيميائية غير صالحة للأكل.' },
    منظف: { term: 'منظفات كيميائية', reason: 'المنظفات مواد كيميائية غير صالحة للأكل.' },
    سعف: { term: 'سعف النخيل', reason: 'سعف النخيل وألياف النخيل غير صالحة للاستهلاك البشري.' },
    بطاريه: { term: 'بطاريات', reason: 'البطاريات تحتوي على مواد كيميائية وسامة وغير قابلة للأكل.' },
    دهان: { term: 'طلاء / دهان', reason: 'الدهانات والمواد اللاصقة مواد كيميائية غير صالحة للاستهلاك.' },
    سياره: { term: 'مركبات', reason: 'المركبات والجمادات غير قابلة للأكل.' },
    هاتف: { term: 'أجهزة إلكترونية', reason: 'الأجهزة الإلكترونية غير قابلة للأكل.' },
    حاسوب: { term: 'أجهزة حاسوب', reason: 'الأجهزة الإلكترونية غير قابلة للأكل.' },
    شاشه: { term: 'شاشات', reason: 'الأجهزة الإلكترونية غير قابلة للأكل.' },
    حذاء: { term: 'أحذية', reason: 'الملبوسات غير صالحة للاستهلاك البشري.' },
    ملابس: { term: 'ملابس', reason: 'الأقمشة والملبوسات غير صالحة للاستهلاك البشري.' },
    قماش: { term: 'أقمشة', reason: 'المنسوجات والأقمشة غير صالحة للاستهلاك البشري.' },
    نقود: { term: 'نقود / عملات', reason: 'العملات النقدية والمعدنية جمادات غير صالحة للأكل.' },
    تبغ: { term: 'تبغ / سجائر', reason: 'منتجات التبغ والتدخين مواد استنشاقية غير غذائية ولا تحتوي على قيم غذائية أو سعرات حرارية صالحة للأكل.' },
  };

  for (const item of stems) {
    if (nonFoodStems[item.stem]) {
      const match = nonFoodStems[item.stem];
      return {
        isSuspicious: true,
        isEdibleFood: false,
        detectedTerm: match.term,
        reason: match.reason,
        stem: item.stem,
      };
    }
  }

  return { isSuspicious: false, isEdibleFood: true, detectedTerm: null };
}

