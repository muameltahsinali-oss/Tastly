/**
 * Demo restaurants for local/staging demos. Used only by scripts/seed-demo.ts —
 * never imported by the app. Every account is clearly a demo (example.com emails,
 * "demo-" slugs).
 */
import type { BusinessType, MenuTemplate } from "../src/lib/supabase/database.types";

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
};
type Section = { name_ar: string; name_en: string; description_ar?: string; description_en?: string; items: Item[] };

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
  sections: Section[];
};

export const DEMO_RESTAURANTS: DemoRestaurant[] = [
  {
    key: "shabout",
    slug: "demo-beit-alshabout",
    owner: "أبو علي (تجريبي)",
    name_ar: "بيت الشبوط",
    name_en: "Beit Al Shabout",
    description_ar: "مشويات عراقية على الفحم ومسگوف على الحطب وخبز تنور طازج.",
    description_en: "Charcoal Iraqi grills, wood-fired masgouf and fresh tannour bread.",
    business_type: "restaurant",
    template: "heritage",
    default_locale: "ar",
    currency: "IQD",
    phone: "+964 770 000 0001",
    whatsapp: "9647700000001",
    address: "الكرادة، بغداد",
    sections: [
      {
        name_ar: "المشويات",
        name_en: "Grills",
        description_ar: "تُقدَّم مع خبز التنور والطرشي والبصل بالسماق.",
        description_en: "Served with tannour bread, pickles and sumac onions.",
        items: [
          {
            name_ar: "كباب عراقي",
            name_en: "Iraqi Kebab",
            description_ar: "لحم غنم مفروم يدوياً ومشوي على الفحم.",
            description_en: "Hand-minced lamb grilled over charcoal.",
            price: 9000,
            is_featured: true,
            tags: ["signature", "grill"],
            options: [
              { kind: "variant", name_ar: "نفر", name_en: "Single", price: 9000 },
              { kind: "variant", name_ar: "نفرين", name_en: "Double", price: 17000 },
              { kind: "addon", name_ar: "طماطة مشوية", name_en: "Grilled tomato", price: 500 },
            ],
          },
          { name_ar: "تكة لحم", name_en: "Lamb Tikka", description_ar: "قطع لحم متبّلة باللبن والبهارات.", description_en: "Lamb cubes marinated in yogurt and spices.", price: 11000, tags: ["grill"] },
          { name_ar: "تكة دجاج", name_en: "Chicken Tikka", price: 8000, tags: ["grill"] },
          {
            name_ar: "سمك مسگوف",
            name_en: "Masgouf Fish",
            description_ar: "شبوط مشوي على الحطب على الطريقة البغدادية. يكفي لشخصين.",
            description_en: "Baghdadi-style carp roasted by the wood fire. Serves two.",
            price: 35000,
            is_featured: true,
            tags: ["signature"],
          },
          { name_ar: "دجاج مشوي كامل", name_en: "Whole Grilled Chicken", price: 15000, is_available: false },
        ],
      },
      {
        name_ar: "الأطباق الرئيسية",
        name_en: "Mains",
        items: [
          { name_ar: "قوزي على تمن", name_en: "Quzi with Rice", description_ar: "لحم غنم مطهو ببطء على تمن بالكشمش واللوز.", description_en: "Slow-cooked lamb over rice with raisins and almonds.", price: 16000, is_featured: true },
          {
            name_ar: "دولمة",
            name_en: "Dolma",
            description_ar: "ورق عنب وبصل وباذنجان محشي بالرز واللحم.",
            description_en: "Vine leaves, onions and aubergine stuffed with rice and meat.",
            price: 10000,
            options: [{ kind: "addon", name_ar: "لبن إضافي", name_en: "Extra yogurt", price: 1000 }],
          },
          { name_ar: "تبسي باذنجان", name_en: "Tepsi Baytinijan", description_ar: "باذنجان وكفتة وطماطة بالفرن.", description_en: "Oven-baked aubergine, kofta and tomato.", price: 12000 },
          { name_ar: "باچة", name_en: "Pacha", price: 12000, tags: ["traditional"] },
        ],
      },
      {
        name_ar: "المقبلات",
        name_en: "Starters",
        items: [
          { name_ar: "حمص", name_en: "Hummus", price: 3000, tags: ["vegetarian"] },
          { name_ar: "زلاطة عراقية", name_en: "Iraqi Salad", price: 2500, tags: ["vegetarian"] },
          { name_ar: "كبة حلب", name_en: "Kubba Halab", description_ar: "كبة رز مقلية محشوة باللحم.", description_en: "Fried rice kubba stuffed with spiced meat.", price: 4000 },
          { name_ar: "شوربة عدس", name_en: "Lentil Soup", price: 2500, tags: ["vegetarian", "hot"] },
        ],
      },
      {
        name_ar: "المشروبات",
        name_en: "Drinks",
        items: [
          { name_ar: "شاي عراقي", name_en: "Iraqi Tea", price: 750, tags: ["hot"] },
          { name_ar: "لبن", name_en: "Laban", price: 1500 },
          { name_ar: "نومي بصرة", name_en: "Noomi Basra", description_ar: "شاي الليمون الأسود.", description_en: "Dried black lime tea.", price: 1500, tags: ["hot"] },
        ],
      },
      {
        name_ar: "الحلويات",
        name_en: "Desserts",
        items: [
          { name_ar: "كاهي بالقيمر", name_en: "Kahi with Geymar", price: 4000, is_featured: true },
          { name_ar: "زلابية", name_en: "Zalabia", price: 3000 },
        ],
      },
    ],
  },
  {
    key: "smash",
    slug: "demo-smash-lab",
    owner: "Smash Lab (demo)",
    name_ar: "سماش لاب",
    name_en: "Smash Lab",
    description_ar: "برغر سماش مقرمش، بطاطا طازجة وميلك شيك كثيف.",
    description_en: "Crispy smash burgers, fresh-cut fries and thick shakes.",
    business_type: "fast_food",
    template: "vibrant",
    default_locale: "ar",
    currency: "IQD",
    phone: "+964 750 000 0002",
    whatsapp: "9647500000002",
    address: "شارع المنصور، بغداد",
    sections: [
      {
        name_ar: "البرغر",
        name_en: "Burgers",
        items: [
          {
            name_ar: "برغر كلاسيك",
            name_en: "Classic Smash",
            description_ar: "قطعتين لحم سماش، جبن شيدر، بصل، صوص البيت.",
            description_en: "Two smashed patties, cheddar, onions, house sauce.",
            price: 7500,
            is_featured: true,
            tags: ["bestseller"],
            options: [
              { kind: "variant", name_ar: "دبل", name_en: "Double", price: 7500 },
              { kind: "variant", name_ar: "تربل", name_en: "Triple", price: 9500 },
              { kind: "addon", name_ar: "بيكون لحم", name_en: "Beef bacon", price: 1500 },
              { kind: "addon", name_ar: "جبن إضافي", name_en: "Extra cheese", price: 750 },
            ],
          },
          { name_ar: "برغر دجاج كرسبي", name_en: "Crispy Chicken", description_ar: "صدر دجاج مقرمش، مخلل، مايونيز حار.", description_en: "Crispy chicken breast, pickles, spicy mayo.", price: 6500, tags: ["spicy"] },
          { name_ar: "برغر ترافل", name_en: "Truffle Burger", description_ar: "فطر سوتيه، جبن سويسري، مايونيز ترافل.", description_en: "Sautéed mushrooms, Swiss cheese, truffle mayo.", price: 9000, tags: ["new"], is_featured: true },
          { name_ar: "برغر نباتي", name_en: "Veggie Smash", price: 6000, tags: ["vegetarian"] },
        ],
      },
      {
        name_ar: "الجوانب",
        name_en: "Sides",
        items: [
          {
            name_ar: "بطاطا مقلية",
            name_en: "Fries",
            price: 2500,
            options: [
              { kind: "variant", name_ar: "عادي", name_en: "Regular", price: 2500 },
              { kind: "variant", name_ar: "كبير", name_en: "Large", price: 3500 },
            ],
          },
          { name_ar: "بطاطا بالجبن", name_en: "Cheese Fries", price: 4000, is_featured: true },
          { name_ar: "حلقات بصل", name_en: "Onion Rings", price: 3000 },
          { name_ar: "أجنحة دجاج حارة", name_en: "Hot Wings", description_ar: "6 قطع مع صوص بافلو.", description_en: "6 pieces with buffalo sauce.", price: 5500, tags: ["spicy"] },
        ],
      },
      {
        name_ar: "ميلك شيك",
        name_en: "Shakes",
        items: [
          { name_ar: "فانيلا", name_en: "Vanilla", price: 4000 },
          { name_ar: "شوكولاتة", name_en: "Chocolate", price: 4000 },
          { name_ar: "لوتس", name_en: "Lotus Biscoff", price: 4500, tags: ["new"] },
        ],
      },
      {
        name_ar: "المشروبات",
        name_en: "Drinks",
        items: [
          { name_ar: "مشروب غازي", name_en: "Soft Drink", price: 1000 },
          { name_ar: "ليموناضة بالنعناع", name_en: "Mint Lemonade", price: 2500, tags: ["cold"] },
          { name_ar: "ماء", name_en: "Water", price: 500 },
        ],
      },
    ],
  },
  {
    key: "roast",
    slug: "demo-roast-ritual",
    owner: "Roast & Ritual (demo)",
    name_ar: "روست آند ريتشوال",
    name_en: "Roast & Ritual",
    description_ar: "قهوة مختصة محمّصة أسبوعياً ومخبوزات يومية.",
    description_en: "Specialty coffee roasted weekly, pastries baked every morning.",
    business_type: "cafe",
    template: "editorial",
    default_locale: "en",
    currency: "IQD",
    phone: "+964 780 000 0003",
    whatsapp: null,
    address: "Ankawa, Erbil",
    sections: [
      {
        name_ar: "إسبريسو",
        name_en: "Espresso Bar",
        description_ar: "حبوب إثيوبية وكولومبية بتحميص متوسط.",
        description_en: "Ethiopian and Colombian beans, medium roast.",
        items: [
          { name_ar: "إسبريسو", name_en: "Espresso", price: 2500 },
          {
            name_ar: "فلات وايت",
            name_en: "Flat White",
            description_ar: "شوت مزدوج مع حليب مخملي.",
            description_en: "Double shot with velvety microfoam.",
            price: 4000,
            is_featured: true,
            options: [
              { kind: "addon", name_ar: "حليب الشوفان", name_en: "Oat milk", price: 750 },
              { kind: "addon", name_ar: "شوت إضافي", name_en: "Extra shot", price: 1000 },
            ],
          },
          {
            name_ar: "لاتيه",
            name_en: "Latte",
            price: 4000,
            options: [
              { kind: "variant", name_ar: "وسط", name_en: "Regular", price: 4000 },
              { kind: "variant", name_ar: "كبير", name_en: "Large", price: 5000 },
              { kind: "addon", name_ar: "فانيلا", name_en: "Vanilla syrup", price: 500 },
            ],
          },
          { name_ar: "كورتادو", name_en: "Cortado", price: 3500 },
          { name_ar: "سبانش لاتيه", name_en: "Spanish Latte", price: 4500, tags: ["sweet"] },
        ],
      },
      {
        name_ar: "قهوة مقطّرة",
        name_en: "Slow Bar",
        items: [
          { name_ar: "V60 إثيوبي", name_en: "Ethiopia Guji V60", description_ar: "نكهات الياسمين والخوخ.", description_en: "Notes of jasmine and peach.", price: 6000, is_featured: true },
          { name_ar: "كولد برو", name_en: "Cold Brew", description_ar: "منقوع 18 ساعة.", description_en: "Steeped for 18 hours.", price: 5000, tags: ["cold"] },
        ],
      },
      {
        name_ar: "مخبوزات",
        name_en: "Bakery",
        items: [
          { name_ar: "كرواسون زبدة", name_en: "Butter Croissant", price: 3000 },
          { name_ar: "كرواسون زعتر", name_en: "Zaatar Croissant", price: 3500, is_featured: true },
          { name_ar: "كوكيز شوكولاتة", name_en: "Chocolate Chip Cookie", price: 2500 },
          { name_ar: "بانانا بريد", name_en: "Banana Bread", price: 3500, is_available: false },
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
    description_ar: "تجربة عشاء موسمية بلمسة شرقية حديثة.",
    description_en: "A seasonal tasting kitchen with a modern Levantine touch.",
    business_type: "fine_dining",
    template: "luxury",
    default_locale: "en",
    currency: "USD",
    phone: "+964 790 000 0004",
    whatsapp: null,
    address: "Jadriya, Baghdad",
    sections: [
      {
        name_ar: "البدايات",
        name_en: "To Begin",
        items: [
          { name_ar: "كارپاتشيو لحم", name_en: "Beef Carpaccio", description_ar: "سماق، صنوبر محمّص، زيت زيتون.", description_en: "Sumac, toasted pine nuts, olive oil.", price: 14 },
          { name_ar: "حمّص بالكمأ", name_en: "Truffle Hummus", description_ar: "كمأ صحراوي، خبز مقرمش.", description_en: "Desert truffle, crisp bread.", price: 12, is_featured: true },
          { name_ar: "سلطة الشمندر", name_en: "Beetroot & Labneh", price: 11, tags: ["vegetarian"] },
        ],
      },
      {
        name_ar: "الأطباق الرئيسية",
        name_en: "Mains",
        items: [
          { name_ar: "ضلع غنم", name_en: "Lamb Rack", description_ar: "مطهو ببطء، فريكة، صوص الرمان.", description_en: "Slow-roasted, freekeh, pomegranate jus.", price: 38, is_featured: true },
          { name_ar: "سمك القاروص", name_en: "Sea Bass", description_ar: "زبدة الليمون الأسود، خضار الموسم.", description_en: "Black-lime butter, seasonal greens.", price: 34 },
          {
            name_ar: "ستيك ريب آي",
            name_en: "Ribeye Steak",
            price: 45,
            options: [
              { kind: "variant", name_ar: "250 غم", name_en: "250 g", price: 45 },
              { kind: "variant", name_ar: "400 غم", name_en: "400 g", price: 62 },
            ],
          },
        ],
      },
      {
        name_ar: "الحلويات",
        name_en: "Desserts",
        items: [
          { name_ar: "كنافة مفككة", name_en: "Deconstructed Kunafa", price: 12, is_featured: true },
          { name_ar: "موس الشوكولاتة والهيل", name_en: "Chocolate & Cardamom Mousse", price: 11 },
        ],
      },
    ],
  },
];
