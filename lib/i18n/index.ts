// Interface text by language. Safe in server and client components (both dictionaries are small).

import { en, type Dictionary } from "./en";
import { tr } from "./tr";
import type { Locale } from "./config";

export * from "./config";
export type { Dictionary };

const dictionaries: Record<Locale, Dictionary> = { en, tr };

export function getDictionary(lang: Locale): Dictionary {
  return dictionaries[lang] ?? en;
}
