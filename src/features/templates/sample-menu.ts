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
      name_ar: "دار الياسمين",
      name_en: "Dar Al Yasmin",
      description_ar: "بيت بغدادي تراثي على دجلة — مشويات على جمر البلوط وخبز تنور يُخبز لحظة الطلب.",
      description_en: "A Baghdadi heritage house on the Tigris — oak-ember grills and tannour bread baked to order.",
      business_type: "restaurant",
      logo_url: null,
      cover_url: null,
      phone: "+9647701234567",
      whatsapp: null,
      address: "Abu Nuwas St, Baghdad",
      maps_url: null,
      instagram: null,
      currency: "IQD",
      default_locale: "ar",
      locales: ["ar", "en"],
      template: "editorial",
      theme: {},
      whatsapp_ordering: false,
      cashier_ordering: false,
      is_published: true,
      ...overrides,
    },
    categories: [
      {
        id: grills,
        name_ar: "من الفحم",
        name_en: "From the Charcoal",
        description_ar: "تُقدَّم مع خبز التنور والطرشي البيتي والبصل بالسماق.",
        description_en: "Served with tannour bread, house pickles and sumac onions.",
        image_url: null,
        products: [
          product(grills, "كباب الدار", "House Kebab", 14000, {
            description_ar: "لحم غنم عواسي مفروم بالساطور، مشوي على جمر البلوط.",
            description_en: "Hand-chopped Awassi lamb grilled over oak embers.",
            is_featured: true,
            tags: ["signature"],
            variants: [
              { id: id(), name_ar: "نفر", name_en: "Single", price: 14000 },
              { id: id(), name_ar: "نفرين", name_en: "For two", price: 26000 },
            ],
          }),
          product(grills, "تكة غنم", "Lamb Tikka", 16000, {
            description_ar: "قطع غنم متبّلة باللبن والبهارات البغدادية.",
            description_en: "Lamb cubes marinated in yogurt and Baghdadi spice.",
          }),
          product(grills, "مسگوف على الحطب", "Wood-fired Masgouf", 55000, {
            description_ar: "شبوط دجلة مشقوق ومشوي حول نار الحطب. يكفي لشخصين.",
            description_en: "Tigris carp butterflied and roasted around an open wood fire. Serves two.",
            is_featured: true,
          }),
          product(grills, "دجاج مشوي كامل", "Whole Roast Chicken", 22000, { is_available: false }),
        ],
      },
      {
        id: mains,
        name_ar: "أطباق البيت",
        name_en: "House Classics",
        description_ar: null,
        description_en: null,
        image_url: null,
        products: [
          product(mains, "قوزي على تمن", "Quzi with Amber Rice", 28000, {
            description_ar: "كتف غنم مطهو ست ساعات على تمن عنبر بالكشمش واللوز.",
            description_en: "Lamb shoulder slow-cooked for six hours over amber rice, raisins and almonds.",
            is_featured: true,
          }),
          product(mains, "دولمة الدار", "House Dolma", 18000, {
            description_ar: "ورق عنب وبصل وباذنجان محشي بالرز واللحم، بوصفة الجدّة.",
            description_en: "Vine leaves, onion and aubergine stuffed with rice and lamb — grandmother’s recipe.",
            addons: [{ id: id(), name_ar: "لبن بالخيار", name_en: "Cucumber yogurt", price: 1500 }],
          }),
          product(mains, "تبسي باذنجان", "Tepsi Baytinijan", 16000, { description_ar: "باذنجان وكفتة وطماطة بالفرن الحجري.", description_en: "Stone-oven aubergine, kofta and tomato." }),
        ],
      },
      {
        id: sides,
        name_ar: "المقبلات",
        name_en: "Mezze",
        description_ar: null,
        description_en: null,
        image_url: null,
        products: [
          product(sides, "حمص بالطحينة", "Hummus with Tahini", 5000),
          product(sides, "زلاطة الدار", "Garden Salad", 4500),
          product(sides, "كبة حلب", "Kubba Halab", 7000, { description_ar: "كبة رز مقرمشة محشوة باللحم المتبّل.", description_en: "Crisp rice kubba filled with spiced lamb." }),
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
          product(drinks, "شاي بالهيل على الفحم", "Charcoal Cardamom Tea", 1500, { tags: ["hot"] }),
          product(drinks, "لبن عيران", "Ayran", 2500),
          product(drinks, "نومي بصرة", "Noomi Basra", 2500, { description_ar: "شاي الليمون الأسود.", description_en: "Dried black-lime infusion." }),
        ],
      },
      {
        id: sweets,
        name_ar: "الحلو",
        name_en: "Sweets",
        description_ar: null,
        description_en: null,
        image_url: null,
        products: [
          product(sweets, "كاهي بالقيمر والدبس", "Kahi with Geymar & Date Syrup", 7000, { is_featured: true }),
          product(sweets, "زلابية بالعسل", "Honey Zalabia", 5000),
        ],
      },
    ],
  };
}
