import { en } from "./en";
import { hi } from "./hi";
import { mr } from "./mr";
import type { Lang, TranslationDict } from "./types";

export const RESOURCES: Record<Lang, TranslationDict> = { mr, hi, en };

export { en, hi, mr };
export { formatDate, formatInr, formatNumber } from "./format";
export { DEFAULT_LANG, LANGS, type Lang, type TranslationDict, type TranslationKey } from "./types";
