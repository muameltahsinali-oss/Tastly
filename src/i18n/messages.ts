import type { Locale } from "./config";
import ar from "./messages/ar";
import en from "./messages/en";
import type { Messages } from "./messages/en";

const dictionaries: Record<Locale, Messages> = { ar, en };

export function getMessages(locale: Locale): Messages {
  return dictionaries[locale];
}

export type { Messages };
