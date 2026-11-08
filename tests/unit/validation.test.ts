import { describe, expect, it } from "vitest";
import { isValidSlug, slugCandidate, slugify } from "@/lib/slug";
import { categorySchema, productSchema, restaurantLocaleSchema, restaurantProfileSchema } from "@/lib/validation";
import { negotiateLocale } from "@/i18n/config";

describe("slug", () => {
  it("slugifies English and Arabic names", () => {
    expect(slugify("Burger House & Grill")).toBe("burger-house-and-grill");
    expect(slugify("مطعم الشام")).toMatch(/^[a-z0-9-]+$/);
    expect(slugify("مطعم الشام").length).toBeGreaterThan(3);
  });
  it("rejects reserved and malformed slugs", () => {
    expect(isValidSlug("dashboard")).toBe(false);
    expect(isValidSlug("-abc")).toBe(false);
    expect(isValidSlug("ab")).toBe(false);
    expect(isValidSlug("Burger")).toBe(false);
    expect(isValidSlug("burger-house")).toBe(true);
  });
  it("builds valid candidates", () => {
    expect(isValidSlug(slugCandidate("A"))).toBe(true);
    expect(isValidSlug(slugCandidate("admin"))).toBe(true);
    expect(isValidSlug(slugCandidate("Some very long restaurant name that goes on and on forever", "x7k2"))).toBe(true);
  });
});

describe("productSchema", () => {
  it("accepts a minimal Arabic-only product and normalizes price", () => {
    const r = productSchema.safeParse({ name_ar: "برغر كلاسيك", price: "٧٬٥٠٠" });
    expect(r.success).toBe(true);
    if (r.success) {
      expect(r.data.price).toBe(7500);
      expect(r.data.name_en).toBeNull();
      expect(r.data.tags).toEqual([]);
      expect(r.data.is_available).toBe(true);
    }
  });
  it("requires at least one name", () => {
    const r = productSchema.safeParse({ name_ar: "  ", name_en: "", price: 1000 });
    expect(r.success).toBe(false);
  });
  it("rejects negative and garbage prices", () => {
    expect(productSchema.safeParse({ name_en: "Tea", price: -1 }).success).toBe(false);
    expect(productSchema.safeParse({ name_en: "Tea", price: "abc" }).success).toBe(false);
  });
  it("dedupes and lowercases tags, caps count", () => {
    const r = productSchema.safeParse({ name_en: "Tea", price: 1000, tags: ["Hot", "hot", " New "] });
    expect(r.success && r.data.tags).toEqual(["hot", "new"]);
    const many = Array.from({ length: 13 }, (_, i) => `t${i}`);
    expect(productSchema.safeParse({ name_en: "Tea", price: 1, tags: many }).success).toBe(false);
  });
  it("validates options", () => {
    const r = productSchema.safeParse({
      name_en: "Pizza",
      price: 9000,
      options: [
        { kind: "variant", name_en: "Large", price: "12,000" },
        { kind: "addon", name_ar: "جبن إضافي", price: 1000 },
      ],
    });
    expect(r.success).toBe(true);
    if (r.success) expect(r.data.options[0].price).toBe(12000);
    expect(
      productSchema.safeParse({ name_en: "Pizza", price: 1, options: [{ kind: "variant", price: 1 }] }).success,
    ).toBe(false);
  });
  it("rejects a non-uuid category id", () => {
    expect(productSchema.safeParse({ name_en: "x", price: 1, category_id: "1 or 1=1" }).success).toBe(false);
  });
});

describe("restaurant schemas", () => {
  it("validates profile", () => {
    const ok = restaurantProfileSchema.safeParse({
      name_en: "Smash Lab",
      business_type: "fast_food",
      slug: "smash-lab",
      whatsapp: "+964 770 123 4567",
      instagram: "@smashlab",
    });
    expect(ok.success).toBe(true);
    if (ok.success) {
      expect(ok.data.whatsapp).toBe("9647701234567");
      expect(ok.data.instagram).toBe("smashlab");
    }
    expect(
      restaurantProfileSchema.safeParse({ name_en: "x", business_type: "cafe", slug: "x", maps_url: "javascript:alert(1)" })
        .success,
    ).toBe(false);
  });
  it("requires default locale to be enabled", () => {
    expect(restaurantLocaleSchema.safeParse({ locales: ["en"], default_locale: "ar", currency: "IQD" }).success).toBe(false);
    expect(restaurantLocaleSchema.safeParse({ locales: ["ar", "en"], default_locale: "ar", currency: "IQD" }).success).toBe(true);
  });
  it("category requires a name", () => {
    expect(categorySchema.safeParse({}).success).toBe(false);
    expect(categorySchema.safeParse({ name_ar: "مشروبات" }).success).toBe(true);
  });
});

describe("negotiateLocale", () => {
  it("picks the best supported language", () => {
    expect(negotiateLocale("en-US,en;q=0.9,ar;q=0.8")).toBe("en");
    expect(negotiateLocale("ar-IQ,ar;q=0.9")).toBe("ar");
    expect(negotiateLocale("fr-FR,fr;q=0.9,en;q=0.5")).toBe("en");
    expect(negotiateLocale("de")).toBe("ar");
    expect(negotiateLocale(null)).toBe("ar");
  });
});
