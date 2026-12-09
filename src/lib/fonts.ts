/**
 * Font-family list from a next/font loader WITHOUT its metric-fallback alias
 * ("Inter Fallback" → local Arial/Times). That alias has no unicode-range, so in a
 * mixed stack like "Inter, IBM Plex Sans Arabic" it would render Arabic letters in
 * Arial before the Arabic face is reached. Use this instead of `font.variable`
 * whenever a Latin-only face sits before an Arabic face.
 */
export function fontStack(font: { style: { fontFamily: string } }): string {
  return font.style.fontFamily
    .split(",")
    .map((s) => s.trim())
    .filter((s) => s && !/fallback/i.test(s))
    .join(", ");
}
