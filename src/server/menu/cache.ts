import "server-only";
import { updateTag } from "next/cache";

export const menuTag = (restaurantId: string) => `menu:${restaurantId}`;
export const slugTag = (slug: string) => `menu-slug:${slug.toLowerCase()}`;

/** Call from Server Actions after any change that affects the public menu. */
export function invalidateMenu(restaurantId: string, ...slugs: (string | null | undefined)[]) {
  updateTag(menuTag(restaurantId));
  for (const s of slugs) if (s) updateTag(slugTag(s));
}
