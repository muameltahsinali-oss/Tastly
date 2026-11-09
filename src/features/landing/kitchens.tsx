import type { MenuTemplate } from "@/lib/supabase/database.types";
import type { Messages } from "@/i18n/messages/en";
import { menuUrl } from "@/lib/site";
import type { DemoMenu } from "@/server/menu/demos";
import { Photo } from "./photo";
import { resolvePhoto, type PhotoSlot } from "./photos";
import { KitchenThumb } from "./kitchen-thumb";

const KITCHENS: { template: MenuTemplate; photo: PhotoSlot; fallback: "saffron" | "pomegranate" | "char" | "olive"; words: { ar: string[]; en: string[] } }[] = [
  { template: "heritage", photo: "grill", fallback: "pomegranate", words: { ar: ["كباب", "مسگوف", "دولمة"], en: ["Kebab", "Masgouf", "Dolma"] } },
  { template: "vibrant", photo: "burger", fallback: "saffron", words: { ar: ["برغر", "بطاطا", "شيك"], en: ["Burger", "Fries", "Shake"] } },
  { template: "editorial", photo: "coffee", fallback: "olive", words: { ar: ["قهوة", "كرواسون"], en: ["Coffee", "Croissant"] } },
  { template: "luxury", photo: "fine", fallback: "char", words: { ar: ["عشاء", "موسمي"], en: ["Dinner", "Seasonal"] } },
];

export function Kitchens({ locale, m, demos }: { locale: "ar" | "en"; m: Messages; demos: DemoMenu[] }) {
  return (
    <ul className="grid gap-x-6 gap-y-14 sm:grid-cols-2 xl:grid-cols-4">
      {KITCHENS.map((k) => {
        const demo = demos.find((d) => d.template === k.template);
        return (
          <li key={k.template}>
            <div className="relative pb-10">
              <Photo
                photo={resolvePhoto(k.photo, locale)}
                fallback={k.fallback}
                words={k.words[locale]}
                sizes="(min-width:1280px) 25vw, (min-width:640px) 50vw, 100vw"
                className="aspect-[4/5] rounded-[28px]"
              />
              <div className="absolute end-4 bottom-0">
                <KitchenThumb template={k.template} />
              </div>
            </div>
            <h3 className="mt-2 text-2xl" style={{ fontFamily: "var(--font-lalezar)" }}>
              {m.design.templateNames[k.template]}
            </h3>
            <p className="mt-1 leading-relaxed text-[#6d5d4f]">{m.design.templateDescriptions[k.template]}</p>
            {demo ? (
              <a
                href={menuUrl(demo.slug, locale)}
                target="_blank"
                rel="noopener noreferrer"
                className="mt-3 inline-block font-semibold text-[#b8322a] underline decoration-2 underline-offset-4 hover:text-[#8f2420]"
              >
                {m.landing.demosOpen}
              </a>
            ) : null}
          </li>
        );
      })}
    </ul>
  );
}
