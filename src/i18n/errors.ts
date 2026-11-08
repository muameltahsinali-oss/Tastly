import type { Messages } from "./messages/en";

/** Maps a stable server error key to a localized message. */
export function errorText(m: Messages, key: string | undefined | null): string {
  if (!key) return m.common.unknownError;
  const errors = m.errors as Record<string, string>;
  const auth = m.auth as Record<string, string>;
  const product = m.product as Record<string, string>;
  const common = m.common as Record<string, string>;
  const map: Record<string, string | undefined> = {
    name_required: product.nameRequired,
    invalid_price: product.priceInvalid,
    invalid_slug: m.onboarding.business.linkHint,
    slug_taken: errors.slugTaken,
    required: common.required,
    invalid_email: errors.validation,
    link_invalid: auth.linkInvalid,
  };
  return map[key] ?? errors[key] ?? auth[key] ?? common[key] ?? m.common.unknownError;
}
