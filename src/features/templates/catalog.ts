import type { MenuTemplate } from "@/lib/supabase/database.types";

/** Template catalog (server- and client-safe). Swatch = [background, accent, line]. */
export const TEMPLATES: { id: MenuTemplate; swatch: [string, string, string] }[] = [
  { id: "editorial", swatch: ["#fbfaf7", "#161512", "#e6e1d8"] },
  { id: "vibrant", swatch: ["#fff7ec", "#e8501a", "#ffd43b"] },
  { id: "luxury", swatch: ["#0e0d0b", "#c8a35f", "#f1eadb"] },
  { id: "heritage", swatch: ["#f4eadb", "#9c3d22", "#2f5d50"] },
];
