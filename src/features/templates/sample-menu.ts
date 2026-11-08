import type { PublicMenu, PublicProduct } from "@/features/public-menu/types";

/**
 * Illustrative content used ONLY to preview templates before a restaurant has its own
 * products (onboarding + design gallery). Always labeled as a sample in the UI and
 * never written to the database.
 */
let n = 0;
const id = () => `00000000-0000-4000-8000-${String(++n).padStart(12, "0")}`;

function product(
  category_id: string,
  name_ar: string,
  name_en: string,
  price: number,
  extra: Partial<PublicProduct> = {},
): PublicProduct {
  return {
    id: id(),
    category_id,
    name_ar,
    name_en,
    description_ar: null,
    description_en: null,
    price,
    currency: "IQD",
    image_url: null,
    is_available: true,
    is_featured: false,
    tags: [],
    variants: [],
    addons: [],
    ...extra,
  };
}

export function sampleMenu(overrides?: Partial<PublicMenu["restaurant"]>): PublicMenu {
  n = 0;
  const grills = id();
  const mains = id();
  const sides = id();
  const drinks = id();
  const sweets = id();
  return {
    restaurant: {
      id: id(),
      slug: "sample",
      name_ar: "بيت الشبوط",
      name_en: "Beit Al Shabout",
      description_ar: "مشويات عراقية على الفحم وخبز تنور طازج منذ 1998.",
      description_en: "Charcoal Iraqi grills and fresh tannour bread since 1998.",
      business_type: "restaurant",
      logo_url: null,
      cover_url: null,
      phone: "+9647701234567",
      whatsapp: null,
      address: "Karrada, Baghdad",
      maps_url: null,
      instagram: null,
      currency: "IQD",
      default_locale: "ar",
      locales: ["ar", "en"],
      template: "editorial",
      theme: {},
      whatsapp_ordering: false,
      is_published: true,
      ...overrides,
    },
    categories: [
      {
        id: grills,
        name_ar: "المشويات",
        name_en: "Grills",
        description_ar: "تُقدَّم مع خبز التنور والطرشي والبصل بالسماق.",
        description_en: "Served with tannour bread, pickles and sumac onions.",
        image_url: null,
        products: [
          product(grills, "كباب عراقي", "Iraqi Kebab", 9000, {
            description_ar: "لحم غنم مفروم يدوياً، مشوي على الفحم.",
            description_en: "Hand-minced lamb, grilled over charcoal.",
            is_featured: true,
            tags: ["signature"],
            variants: [
              { id: id(), name_ar: "نفر", name_en: "Single", price: 9000 },
              { id: id(), name_ar: "نفرين", name_en: "Double", price: 17000 },
            ],
          }),
          product(grills, "تكة لحم", "Lamb Tikka", 11000, {
            description_ar: "قطع لحم متبّلة باللبن والبهارات.",
            description_en: "Lamb cubes marinated in yogurt and spices.",
          }),
          product(grills, "سمك مسگوف", "Masgouf Fish", 35000, {
            description_ar: "شبوط مشوي على الحطب على الطريقة البغدادية. يكفي لشخصين.",
            description_en: "Baghdadi-style carp roasted by the wood fire. Serves two.",
            is_featured: true,
          }),
          product(grills, "دجاج مشوي", "Grilled Chicken", 12000, { is_available: false }),
        ],
      },
      {
        id: mains,
        name_ar: "الأطباق الرئيسية",
        name_en: "Mains",
        description_ar: null,
        description_en: null,
        image_url: null,
        products: [
          product(mains, "قوزي على تمن", "Quzi with Rice", 16000, {
            description_ar: "لحم غنم مطهو ببطء على تمن بالكشمش واللوز.",
            description_en: "Slow-cooked lamb over rice with raisins and almonds.",
            is_featured: true,
          }),
          product(mains, "دولمة", "Dolma", 10000, {
            description_ar: "ورق عنب وبصل وباذنجان محشي بالرز واللحم.",
            description_en: "Vine leaves, onions and aubergine stuffed with rice and meat.",
            addons: [{ id: id(), name_ar: "لبن إضافي", name_en: "Extra yogurt", price: 1000 }],
          }),
          product(mains, "باچة", "Pacha", 12000),
        ],
      },
      {
        id: sides,
        name_ar: "المقبلات",
        name_en: "Starters",
        description_ar: null,
        description_en: null,
        image_url: null,
        products: [
          product(sides, "حمص", "Hummus", 3000),
          product(sides, "زلاطة عراقية", "Iraqi Salad", 2500),
          product(sides, "كبة حلب", "Kubba Halab", 4000, { description_ar: "كبة رز مقلية محشوة باللحم.", description_en: "Fried rice kubba stuffed with spiced meat." }),
        ],
      },
      {
        id: drinks,
        name_ar: "المشروبات",
        name_en: "Drinks",
        description_ar: null,
        description_en: null,
        image_url: null,
        products: [
          product(drinks, "شاي عراقي", "Iraqi Tea", 750, { tags: ["hot"] }),
          product(drinks, "لبن", "Laban", 1500),
          product(drinks, "نومي بصرة", "Noomi Basra", 1500, { description_ar: "شاي الليمون الأسود.", description_en: "Dried black lime tea." }),
        ],
      },
      {
        id: sweets,
        name_ar: "الحلويات",
        name_en: "Desserts",
        description_ar: null,
        description_en: null,
        image_url: null,
        products: [
          product(sweets, "كاهي بالقيمر", "Kahi with Geymar", 4000, { is_featured: true }),
          product(sweets, "زلابية", "Zalabia", 3000),
        ],
      },
    ],
  };
}
