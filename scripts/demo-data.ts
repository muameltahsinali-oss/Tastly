/**
 * Demo restaurants for local/staging demos. Used only by scripts/seed-demo.ts —
 * never imported by the app. Every account is clearly a demo (example.com emails,
 * "demo-" slugs). Each demo also carries a pantry (ingredients + recipes) and running
 * costs so the cashier, stock and profit pages have realistic data.
 */
import type { BusinessType, ExpenseCategory, MenuTemplate, StockUnit } from "../src/lib/supabase/database.types";

type Opt = { kind: "variant" | "addon"; name_ar: string; name_en: string; price: number };
type Item = {
  name_ar: string;
  name_en: string;
  description_ar?: string;
  description_en?: string;
  price: number;
  tags?: string[];
  is_featured?: boolean;
  is_available?: boolean;
  options?: Opt[];
  /** Recipe per serving: [pantry key, quantity in the ingredient's unit]. */
  recipe?: [string, number][];
};
type Section = { name_ar: string; name_en: string; description_ar?: string; description_en?: string; items: Item[] };

export type PantryItem = {
  key: string;
  name_ar: string;
  name_en: string;
  unit: StockUnit;
  cost: number;
  stock: number;
  low: number;
  /** Leave below the alert level after seeding to demo the low-stock warning. */
  keepLow?: boolean;
};

export type DemoRestaurant = {
  key: string;
  slug: string;
  owner: string;
  name_ar: string;
  name_en: string;
  description_ar: string;
  description_en: string;
  business_type: BusinessType;
  template: MenuTemplate;
  accent?: string;
  default_locale: "ar" | "en";
  currency: string;
  phone: string;
  whatsapp: string | null;
  address: string;
  cashier: string;
  /** Typical paid orders per day in the simulated history. */
  ordersPerDay: [number, number];
  pantry: PantryItem[];
  monthlyExpenses: [ExpenseCategory, number, string][];
  sections: Section[];
};

/** Keys of earlier demo accounts, removed when seeding so old menus don't linger. */
export const LEGACY_DEMO_KEYS = ["shabout", "smash", "roast"];

export const DEMO_RESTAURANTS: DemoRestaurant[] = [
  {
    key: "yasmin",
    slug: "demo-dar-alyasmin",
    owner: "دار الياسمين (تجريبي)",
    name_ar: "دار الياسمين",
    name_en: "Dar Al Yasmin",
    description_ar: "بيت بغدادي تراثي على دجلة — مشويات على الفحم، مسگوف على الحطب، وخبز تنور يُخبز لحظة الطلب.",
    description_en: "A Baghdadi heritage house on the Tigris — charcoal grills, wood-fired masgouf and tannour bread baked to order.",
    business_type: "restaurant",
    template: "heritage",
    default_locale: "ar",
    currency: "IQD",
    phone: "+964 770 000 0001",
    whatsapp: "9647700000001",
    address: "شارع أبو نؤاس، بغداد",
    cashier: "سارة",
    ordersPerDay: [7, 12],
    pantry: [
      { key: "lamb", name_ar: "لحم غنم", name_en: "Lamb", unit: "kg", cost: 18000, stock: 30, low: 6 },
      { key: "chicken", name_ar: "دجاج", name_en: "Chicken", unit: "kg", cost: 6000, stock: 25, low: 5 },
      { key: "carp", name_ar: "سمك شبوط", name_en: "Carp", unit: "piece", cost: 16000, stock: 14, low: 4, keepLow: true },
      { key: "rice", name_ar: "رز عنبر", name_en: "Amber rice", unit: "kg", cost: 3000, stock: 40, low: 8 },
      { key: "bread", name_ar: "خبز تنور", name_en: "Tannour bread", unit: "piece", cost: 250, stock: 400, low: 80 },
      { key: "tomato", name_ar: "طماطة", name_en: "Tomatoes", unit: "kg", cost: 1000, stock: 20, low: 4 },
      { key: "onion", name_ar: "بصل", name_en: "Onions", unit: "kg", cost: 750, stock: 25, low: 5 },
      { key: "yogurt", name_ar: "لبن رائب", name_en: "Yogurt", unit: "kg", cost: 2500, stock: 12, low: 3 },
      { key: "vine", name_ar: "ورق عنب", name_en: "Vine leaves", unit: "kg", cost: 7000, stock: 6, low: 1.5 },
      { key: "eggplant", name_ar: "باذنجان", name_en: "Aubergine", unit: "kg", cost: 1200, stock: 15, low: 3 },
      { key: "chickpeas", name_ar: "حمص حب", name_en: "Chickpeas", unit: "kg", cost: 2500, stock: 10, low: 2 },
      { key: "geymar", name_ar: "قيمر عرب", name_en: "Geymar cream", unit: "kg", cost: 14000, stock: 5, low: 1.5, keepLow: true },
      { key: "tea", name_ar: "شاي سيلاني", name_en: "Ceylon tea", unit: "kg", cost: 16000, stock: 4, low: 0.5 },
    ],
    monthlyExpenses: [
      ["rent", 2_000_000, "إيجار البيت التراثي"],
      ["salaries", 3_200_000, "رواتب الطاقم"],
      ["utilities", 600_000, "كهرباء ومولدة"],
      ["supplies", 300_000, "فحم وحطب"],
      ["marketing", 250_000, "إعلانات إنستغرام"],
    ],
    sections: [
      {
        name_ar: "من الفحم",
        name_en: "From the Charcoal",
        description_ar: "تُقدَّم مع خبز التنور والطرشي البيتي والبصل بالسماق.",
        description_en: "Served with tannour bread, house pickles and sumac onions.",
        items: [
          {
            name_ar: "كباب الدار",
            name_en: "House Kebab",
            description_ar: "لحم غنم عواسي مفروم بالساطور، مشوي على جمر البلوط.",
            description_en: "Hand-chopped Awassi lamb grilled over oak embers.",
            price: 14000,
            is_featured: true,
            tags: ["signature", "grill"],
            options: [
              { kind: "variant", name_ar: "نفر", name_en: "Single", price: 14000 },
              { kind: "variant", name_ar: "نفرين", name_en: "For two", price: 26000 },
              { kind: "addon", name_ar: "طماطة وفلفل مشوي", name_en: "Charred tomato & pepper", price: 1000 },
            ],
            recipe: [["lamb", 0.25], ["bread", 2], ["tomato", 0.1], ["onion", 0.05]],
          },
          { name_ar: "تكة غنم", name_en: "Lamb Tikka", description_ar: "قطع غنم متبّلة باللبن والبهارات البغدادية.", description_en: "Lamb cubes marinated in yogurt and Baghdadi spice.", price: 16000, tags: ["grill"], recipe: [["lamb", 0.3], ["yogurt", 0.05], ["bread", 2]] },
          { name_ar: "تكة دجاج بالزعفران", name_en: "Saffron Chicken Tikka", price: 12000, tags: ["grill"], recipe: [["chicken", 0.35], ["yogurt", 0.05], ["bread", 2]] },
          {
            name_ar: "مسگوف على الحطب",
            name_en: "Wood-fired Masgouf",
            description_ar: "شبوط دجلة مشقوق ومشوي حول نار الحطب على الطريقة البغدادية. يكفي لشخصين.",
            description_en: "Tigris carp butterflied and roasted around an open wood fire. Serves two.",
            price: 55000,
            is_featured: true,
            tags: ["signature"],
            recipe: [["carp", 1], ["bread", 4], ["tomato", 0.2], ["onion", 0.15]],
          },
          { name_ar: "دجاج مشوي كامل", name_en: "Whole Roast Chicken", price: 22000, is_available: false, recipe: [["chicken", 1.2], ["bread", 3]] },
        ],
      },
      {
        name_ar: "أطباق البيت",
        name_en: "House Classics",
        items: [
          { name_ar: "قوزي على تمن", name_en: "Quzi with Amber Rice", description_ar: "كتف غنم مطهو ست ساعات على تمن عنبر بالكشمش واللوز.", description_en: "Lamb shoulder slow-cooked for six hours over amber rice, raisins and almonds.", price: 28000, is_featured: true, recipe: [["lamb", 0.45], ["rice", 0.3]] },
          {
            name_ar: "دولمة الدار",
            name_en: "House Dolma",
            description_ar: "ورق عنب وبصل وباذنجان محشي بالرز واللحم، بوصفة الجدّة.",
            description_en: "Vine leaves, onion and aubergine stuffed with rice and lamb — grandmother's recipe.",
            price: 18000,
            options: [{ kind: "addon", name_ar: "لبن بالخيار", name_en: "Cucumber yogurt", price: 1500 }],
            recipe: [["vine", 0.1], ["rice", 0.15], ["lamb", 0.1], ["onion", 0.1], ["eggplant", 0.15]],
          },
          { name_ar: "تبسي باذنجان", name_en: "Tepsi Baytinijan", description_ar: "باذنجان وكفتة وطماطة بالفرن الحجري.", description_en: "Stone-oven aubergine, kofta and tomato.", price: 16000, recipe: [["eggplant", 0.3], ["lamb", 0.15], ["tomato", 0.2]] },
        ],
      },
      {
        name_ar: "المقبلات",
        name_en: "Mezze",
        items: [
          { name_ar: "حمص بالطحينة", name_en: "Hummus with Tahini", price: 5000, tags: ["vegetarian"], recipe: [["chickpeas", 0.12]] },
          { name_ar: "زلاطة الدار", name_en: "Garden Salad", price: 4500, tags: ["vegetarian"], recipe: [["tomato", 0.15], ["onion", 0.05]] },
          { name_ar: "كبة حلب", name_en: "Kubba Halab", description_ar: "كبة رز مقرمشة محشوة باللحم المتبّل.", description_en: "Crisp rice kubba filled with spiced lamb.", price: 7000, recipe: [["rice", 0.08], ["lamb", 0.06]] },
        ],
      },
      {
        name_ar: "المشروبات",
        name_en: "Drinks",
        items: [
          { name_ar: "شاي بالهيل على الفحم", name_en: "Charcoal Cardamom Tea", price: 1500, tags: ["hot"], recipe: [["tea", 0.006]] },
          { name_ar: "لبن عيران", name_en: "Ayran", price: 2500, recipe: [["yogurt", 0.15]] },
          { name_ar: "نومي بصرة", name_en: "Noomi Basra", description_ar: "شاي الليمون الأسود.", description_en: "Dried black-lime infusion.", price: 2500, tags: ["hot"] },
        ],
      },
      {
        name_ar: "الحلو",
        name_en: "Sweets",
        items: [
          { name_ar: "كاهي بالقيمر والدبس", name_en: "Kahi with Geymar & Date Syrup", price: 7000, is_featured: true, recipe: [["geymar", 0.08]] },
          { name_ar: "زلابية بالعسل", name_en: "Honey Zalabia", price: 5000 },
        ],
      },
    ],
  },
  {
    key: "saffron",
    slug: "demo-saffron-social",
    owner: "Saffron Social (demo)",
    name_ar: "زعفران سوشال",
    name_en: "Saffron Social",
    description_ar: "برانش طوال اليوم، برغر واغيو سماش، وموكتيلات من توقيع البار.",
    description_en: "All-day brunch, wagyu smash burgers and signature mocktails.",
    business_type: "restaurant",
    template: "vibrant",
    default_locale: "ar",
    currency: "IQD",
    phone: "+964 750 000 0002",
    whatsapp: "9647500000002",
    address: "شارع الأميرات، المنصور، بغداد",
    cashier: "علي",
    ordersPerDay: [9, 15],
    pantry: [
      { key: "wagyu", name_ar: "لحم واغيو مفروم", name_en: "Ground wagyu", unit: "kg", cost: 42000, stock: 18, low: 4 },
      { key: "bun", name_ar: "خبز بريوش", name_en: "Brioche bun", unit: "piece", cost: 600, stock: 220, low: 50 },
      { key: "cheddar", name_ar: "جبن شيدر معتّق", name_en: "Aged cheddar", unit: "kg", cost: 18000, stock: 6, low: 1.5 },
      { key: "chicken", name_ar: "صدور دجاج", name_en: "Chicken breast", unit: "kg", cost: 7000, stock: 15, low: 3 },
      { key: "eggs", name_ar: "بيض بلدي", name_en: "Free-range eggs", unit: "piece", cost: 300, stock: 360, low: 60 },
      { key: "potato", name_ar: "بطاطا", name_en: "Potatoes", unit: "kg", cost: 1000, stock: 40, low: 8 },
      { key: "truffle", name_ar: "زيت الكمأ", name_en: "Truffle oil", unit: "ml", cost: 90, stock: 900, low: 150 },
      { key: "milk", name_ar: "حليب طازج", name_en: "Fresh milk", unit: "l", cost: 1750, stock: 30, low: 6 },
      { key: "pistachio", name_ar: "فستق حلبي", name_en: "Aleppo pistachio", unit: "kg", cost: 45000, stock: 2.5, low: 1, keepLow: true },
      { key: "lemon", name_ar: "ليمون", name_en: "Lemons", unit: "kg", cost: 2500, stock: 12, low: 2 },
      { key: "mint", name_ar: "نعناع", name_en: "Mint", unit: "kg", cost: 4000, stock: 3, low: 0.5 },
    ],
    monthlyExpenses: [
      ["rent", 1_800_000, "Mansour unit rent"],
      ["salaries", 2_400_000, "Kitchen & floor team"],
      ["utilities", 400_000, "Power, water, internet"],
      ["marketing", 350_000, "Influencer brunch day"],
      ["maintenance", 100_000, "Grill service"],
    ],
    sections: [
      {
        name_ar: "برانش",
        name_en: "Brunch",
        description_ar: "يُقدَّم طوال اليوم.",
        description_en: "Served all day.",
        items: [
          { name_ar: "شكشوكة رويال", name_en: "Shakshuka Royale", description_ar: "بيض بلدي، طماطة مدخّنة، فيتا وزعتر أخضر.", description_en: "Free-range eggs, smoked tomato, feta and green za'atar.", price: 11000, is_featured: true, recipe: [["eggs", 3]] },
          { name_ar: "بنديكت بالكمأ", name_en: "Truffle Benedict", description_ar: "بريوش محمّص، بيض مسلوق، هولنديز بالكمأ.", description_en: "Toasted brioche, poached eggs, truffle hollandaise.", price: 14000, tags: ["new"], recipe: [["eggs", 2], ["bun", 1], ["truffle", 8]] },
          { name_ar: "فرنش توست بريوش", name_en: "Brioche French Toast", description_ar: "كراميل مملّح وفستق حلبي.", description_en: "Salted caramel and Aleppo pistachio.", price: 10000, recipe: [["bun", 1], ["eggs", 2], ["milk", 0.1], ["pistachio", 0.015]] },
        ],
      },
      {
        name_ar: "واغيو سماش",
        name_en: "Wagyu Smash",
        items: [
          {
            name_ar: "دبل واغيو",
            name_en: "Double Wagyu",
            description_ar: "قطعتا واغيو سماش، شيدر معتّق، بصل مكرمل، صوص البيت.",
            description_en: "Two smashed wagyu patties, aged cheddar, caramelised onion, house sauce.",
            price: 16000,
            is_featured: true,
            tags: ["bestseller"],
            options: [
              { kind: "variant", name_ar: "دبل", name_en: "Double", price: 16000 },
              { kind: "variant", name_ar: "تربل", name_en: "Triple", price: 21000 },
              { kind: "addon", name_ar: "بيكون لحم مدخّن", name_en: "Smoked beef bacon", price: 2500 },
              { kind: "addon", name_ar: "بيض مقلي", name_en: "Fried egg", price: 1000 },
            ],
            recipe: [["wagyu", 0.24], ["bun", 1], ["cheddar", 0.04]],
          },
          { name_ar: "واغيو بالكمأ", name_en: "Truffle Wagyu", description_ar: "فطر سوتيه، جبن سويسري، مايونيز الكمأ.", description_en: "Sautéed mushrooms, Swiss cheese, truffle mayo.", price: 19000, tags: ["signature"], is_featured: true, recipe: [["wagyu", 0.24], ["bun", 1], ["truffle", 10]] },
          { name_ar: "دجاج كرسبي حار", name_en: "Nashville Hot Chicken", description_ar: "صدر دجاج مقرمش، مخلل، مايونيز حار.", description_en: "Crispy chicken breast, pickles, hot honey mayo.", price: 12500, tags: ["spicy"], recipe: [["chicken", 0.2], ["bun", 1]] },
        ],
      },
      {
        name_ar: "على الجانب",
        name_en: "On the Side",
        items: [
          {
            name_ar: "بطاطا بالكمأ والبارميزان",
            name_en: "Truffle Parmesan Fries",
            price: 7000,
            options: [
              { kind: "variant", name_ar: "عادي", name_en: "Regular", price: 7000 },
              { kind: "variant", name_ar: "للمشاركة", name_en: "Sharing", price: 10000 },
            ],
            recipe: [["potato", 0.3], ["truffle", 5]],
          },
          { name_ar: "بطاطا بالشيدر", name_en: "Cheddar Fries", price: 7500, recipe: [["potato", 0.3], ["cheddar", 0.05]] },
        ],
      },
      {
        name_ar: "موكتيلات التوقيع",
        name_en: "Signature Mocktails",
        items: [
          { name_ar: "زعفران سبريتز", name_en: "Saffron Spritz", description_ar: "زعفران، برتقال دموي، صودا.", description_en: "Saffron, blood orange, soda.", price: 7500, is_featured: true, tags: ["signature", "cold"], recipe: [["lemon", 0.03]] },
          { name_ar: "ليمون ونعناع مثلّج", name_en: "Frozen Mint Lemonade", price: 6000, tags: ["cold"], recipe: [["lemon", 0.08], ["mint", 0.01]] },
          { name_ar: "ميلك شيك فستق", name_en: "Pistachio Shake", price: 8500, recipe: [["milk", 0.3], ["pistachio", 0.03]] },
        ],
      },
      {
        name_ar: "الحلويات",
        name_en: "Desserts",
        items: [{ name_ar: "تشيز كيك كنافة بالفستق", name_en: "Pistachio Kunafa Cheesecake", price: 9500, tags: ["new"], recipe: [["pistachio", 0.02], ["milk", 0.05]] }],
      },
    ],
  },
  {
    key: "atelier",
    slug: "demo-atelier-1925",
    owner: "Atelier 1925 (demo)",
    name_ar: "أتيليه ١٩٢٥",
    name_en: "Atelier 1925",
    description_ar: "قهوة مختصة ومعجنات فرنسية في بيت عينكاوي رُمِّم من عام ١٩٢٥.",
    description_en: "Specialty coffee and French patisserie in a restored 1925 Ankawa townhouse.",
    business_type: "cafe",
    template: "editorial",
    default_locale: "en",
    currency: "IQD",
    phone: "+964 780 000 0003",
    whatsapp: null,
    address: "Ankawa, Erbil",
    cashier: "Rana",
    ordersPerDay: [10, 18],
    pantry: [
      { key: "beans", name_ar: "بن مختص", name_en: "Specialty beans", unit: "kg", cost: 60000, stock: 12, low: 3 },
      { key: "milk", name_ar: "حليب طازج", name_en: "Fresh milk", unit: "l", cost: 1750, stock: 40, low: 8 },
      { key: "oat", name_ar: "حليب الشوفان", name_en: "Oat milk", unit: "l", cost: 6500, stock: 8, low: 2, keepLow: true },
      { key: "butter", name_ar: "زبدة فرنسية", name_en: "French butter", unit: "kg", cost: 16000, stock: 10, low: 2 },
      { key: "flour", name_ar: "طحين فرنسي", name_en: "French flour", unit: "kg", cost: 1800, stock: 30, low: 6 },
      { key: "chocolate", name_ar: "شوكولاتة بلجيكية", name_en: "Belgian chocolate", unit: "kg", cost: 22000, stock: 5, low: 1 },
      { key: "zaatar", name_ar: "زعتر بري", name_en: "Wild za'atar", unit: "kg", cost: 9000, stock: 2, low: 0.4 },
    ],
    monthlyExpenses: [
      ["rent", 1_100_000, "Townhouse lease"],
      ["salaries", 1_600_000, "Baristas & pastry chef"],
      ["utilities", 250_000, "Power & water"],
      ["supplies", 200_000, "Cups, takeaway packaging"],
      ["maintenance", 80_000, "Espresso machine service"],
    ],
    sections: [
      {
        name_ar: "بار الإسبريسو",
        name_en: "Espresso Bar",
        description_ar: "حبوب إثيوبية وكولومبية، تُحمَّص كل أسبوع.",
        description_en: "Ethiopian and Colombian beans, roasted weekly.",
        items: [
          { name_ar: "إسبريسو", name_en: "Espresso", price: 3500, recipe: [["beans", 0.018]] },
          {
            name_ar: "فلات وايت",
            name_en: "Flat White",
            description_ar: "شوت مزدوج مع حليب مخملي.",
            description_en: "Double ristretto with velvety microfoam.",
            price: 5500,
            is_featured: true,
            options: [
              { kind: "addon", name_ar: "حليب الشوفان", name_en: "Oat milk", price: 1000 },
              { kind: "addon", name_ar: "شوت إضافي", name_en: "Extra shot", price: 1500 },
            ],
            recipe: [["beans", 0.018], ["milk", 0.15]],
          },
          {
            name_ar: "لاتيه",
            name_en: "Latte",
            price: 5500,
            options: [
              { kind: "variant", name_ar: "وسط", name_en: "Regular", price: 5500 },
              { kind: "variant", name_ar: "كبير", name_en: "Large", price: 6500 },
              { kind: "addon", name_ar: "فانيلا مدغشقر", name_en: "Madagascar vanilla", price: 750 },
            ],
            recipe: [["beans", 0.018], ["milk", 0.25]],
          },
          { name_ar: "كورتادو", name_en: "Cortado", price: 4500, recipe: [["beans", 0.018], ["milk", 0.06]] },
          { name_ar: "سبانش لاتيه", name_en: "Spanish Latte", price: 6000, tags: ["sweet"], recipe: [["beans", 0.018], ["milk", 0.2]] },
        ],
      },
      {
        name_ar: "البار البطيء",
        name_en: "Slow Bar",
        items: [
          { name_ar: "V60 إثيوبيا غوجي", name_en: "Ethiopia Guji V60", description_ar: "نكهات الياسمين والخوخ الأبيض.", description_en: "Notes of jasmine and white peach.", price: 8000, is_featured: true, recipe: [["beans", 0.02]] },
          { name_ar: "كولد برو", name_en: "Cold Brew", description_ar: "منقوع ١٨ ساعة.", description_en: "Steeped for 18 hours.", price: 6500, tags: ["cold"], recipe: [["beans", 0.025]] },
        ],
      },
      {
        name_ar: "الباتيسري",
        name_en: "Patisserie",
        items: [
          { name_ar: "كرواسون بالزبدة الفرنسية", name_en: "French Butter Croissant", price: 4000, recipe: [["butter", 0.03], ["flour", 0.06]] },
          { name_ar: "كرواسون زعتر وجبنة", name_en: "Za'atar & Cheese Croissant", price: 5000, is_featured: true, recipe: [["butter", 0.03], ["flour", 0.06], ["zaatar", 0.01]] },
          { name_ar: "كوكي الشوكولاتة البلجيكية", name_en: "Belgian Chocolate Cookie", price: 3500, recipe: [["butter", 0.02], ["flour", 0.03], ["chocolate", 0.02]] },
          { name_ar: "تارت الفستق والتوت", name_en: "Pistachio & Raspberry Tart", price: 6500, is_available: false, recipe: [["butter", 0.02], ["flour", 0.04]] },
        ],
      },
    ],
  },
  {
    key: "noir",
    slug: "demo-maison-noir",
    owner: "Maison Noir (demo)",
    name_ar: "ميزون نوار",
    name_en: "Maison Noir",
    description_ar: "مطبخ تذوّق موسمي بلمسة مشرقية حديثة. بالحجز فقط.",
    description_en: "A seasonal tasting kitchen with a modern Levantine touch. By reservation.",
    business_type: "fine_dining",
    template: "luxury",
    default_locale: "en",
    currency: "USD",
    phone: "+964 790 000 0004",
    whatsapp: null,
    address: "Jadriya, Baghdad",
    cashier: "Omar",
    ordersPerDay: [4, 8],
    pantry: [
      { key: "beef", name_ar: "لحم بقري تندرلوين", name_en: "Beef tenderloin", unit: "kg", cost: 32, stock: 8, low: 2 },
      { key: "lamb", name_ar: "ضلع غنم", name_en: "Lamb rack", unit: "kg", cost: 28, stock: 9, low: 2 },
      { key: "bass", name_ar: "سمك قاروص", name_en: "Sea bass", unit: "kg", cost: 22, stock: 7, low: 2 },
      { key: "ribeye", name_ar: "ريب آي معتّق", name_en: "Dry-aged ribeye", unit: "kg", cost: 38, stock: 6, low: 1.5, keepLow: true },
      { key: "truffle", name_ar: "كمأ صحراوي", name_en: "Desert truffle", unit: "g", cost: 0.9, stock: 1200, low: 200 },
      { key: "labneh", name_ar: "لبنة", name_en: "Labneh", unit: "kg", cost: 6, stock: 4, low: 1 },
      { key: "freekeh", name_ar: "فريكة", name_en: "Freekeh", unit: "kg", cost: 4, stock: 5, low: 1 },
      { key: "chocolate", name_ar: "شوكولاتة داكنة", name_en: "Dark chocolate", unit: "kg", cost: 16, stock: 3, low: 0.5 },
    ],
    monthlyExpenses: [
      ["rent", 1800, "Jadriya villa"],
      ["salaries", 3400, "Brigade & sommelier"],
      ["utilities", 450, "Power & water"],
      ["supplies", 250, "Linen & flowers"],
      ["marketing", 300, "Tasting-night campaign"],
    ],
    sections: [
      {
        name_ar: "البدايات",
        name_en: "To Begin",
        items: [
          { name_ar: "كارپاتشيو تندرلوين", name_en: "Tenderloin Carpaccio", description_ar: "سماق، صنوبر محمّص، زيت زيتون بكر.", description_en: "Sumac, toasted pine nuts, first-press olive oil.", price: 18, recipe: [["beef", 0.08]] },
          { name_ar: "حمّص بالكمأ", name_en: "Truffle Hummus", description_ar: "كمأ صحراوي مبشور، خبز مقرمش.", description_en: "Shaved desert truffle, crisp bread.", price: 16, is_featured: true, recipe: [["truffle", 12]] },
          { name_ar: "شمندر ولبنة", name_en: "Beetroot & Labneh", price: 14, tags: ["vegetarian"], recipe: [["labneh", 0.08]] },
        ],
      },
      {
        name_ar: "الأطباق الرئيسية",
        name_en: "Mains",
        items: [
          { name_ar: "ضلع غنم", name_en: "Lamb Rack", description_ar: "مطهو ببطء، فريكة مدخّنة، صوص الرمان.", description_en: "Slow-roasted, smoked freekeh, pomegranate jus.", price: 46, is_featured: true, recipe: [["lamb", 0.35], ["freekeh", 0.08]] },
          { name_ar: "قاروص بزبدة الليمون الأسود", name_en: "Sea Bass, Black-lime Butter", description_ar: "خضار الموسم.", description_en: "Seasonal greens.", price: 42, recipe: [["bass", 0.3]] },
          {
            name_ar: "ريب آي معتّق",
            name_en: "Dry-aged Ribeye",
            price: 58,
            options: [
              { kind: "variant", name_ar: "٣٠٠ غم", name_en: "300 g", price: 58 },
              { kind: "variant", name_ar: "٥٠٠ غم", name_en: "500 g", price: 88 },
              { kind: "addon", name_ar: "كمأ مبشور", name_en: "Shaved truffle", price: 14 },
            ],
            recipe: [["ribeye", 0.3]],
          },
        ],
      },
      {
        name_ar: "الحلويات",
        name_en: "Desserts",
        items: [
          { name_ar: "كنافة مفكّكة", name_en: "Deconstructed Kunafa", price: 15, is_featured: true, recipe: [["labneh", 0.03]] },
          { name_ar: "موس الشوكولاتة والهيل", name_en: "Chocolate & Cardamom Mousse", price: 14, recipe: [["chocolate", 0.06]] },
        ],
      },
    ],
  },
];
