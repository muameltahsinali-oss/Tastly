import Image from "next/image";
import { cn } from "@/lib/utils";
import type { ResolvedPhoto } from "./photos";

/**
 * A photo when the owner has provided one, otherwise a designed warm fallback
 * (gradient + optional large dish-name typography) — never an empty box.
 */
export function Photo({
  photo,
  className,
  sizes,
  priority,
  fallback = "saffron",
  words,
}: {
  photo: ResolvedPhoto;
  className?: string;
  sizes: string;
  priority?: boolean;
  fallback?: "saffron" | "pomegranate" | "char" | "olive";
  words?: string[];
}) {
  if (photo.src) {
    return (
      <div className={cn("relative overflow-hidden", className)}>
        <Image src={photo.src} alt={photo.alt} fill sizes={sizes} priority={priority} className="object-cover" />
      </div>
    );
  }
  const gradients = {
    saffron: "linear-gradient(135deg,#f2b84b 0%,#e07a2f 55%,#b8322a 100%)",
    pomegranate: "linear-gradient(135deg,#c2412f 0%,#8f2420 60%,#4a1512 100%)",
    char: "linear-gradient(160deg,#3a2a20 0%,#1d1410 70%)",
    olive: "linear-gradient(135deg,#8c9a4b 0%,#5b6a2c 60%,#34401a 100%)",
  };
  return (
    <div className={cn("relative overflow-hidden", className)} style={{ background: gradients[fallback] }} role="img" aria-label={photo.alt}>
      {words?.length ? (
        <div
          className="pointer-events-none absolute inset-0 flex flex-wrap content-center gap-x-6 gap-y-1 p-6 leading-none text-white/[0.13] select-none"
          style={{ fontFamily: "var(--font-lalezar)" }}
          aria-hidden
        >
          {words.map((w, i) => (
            <span key={i} className="text-6xl sm:text-7xl">
              {w}
            </span>
          ))}
        </div>
      ) : null}
    </div>
  );
}
