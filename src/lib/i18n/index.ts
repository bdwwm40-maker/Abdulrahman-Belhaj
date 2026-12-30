import ar, { type Dictionary } from "./ar";
import en from "./en";

export type Locale = "ar" | "en";
export type { Dictionary };

export const LOCALES: Locale[] = ["ar", "en"];
export const DEFAULT_LOCALE: Locale = "ar";
export const LOCALE_COOKIE = "NEXT_LOCALE";

const dictionaries: Record<Locale, Dictionary> = { ar, en };

export function isLocale(value: unknown): value is Locale {
  return value === "ar" || value === "en";
}

export function getDictionary(locale: Locale): Dictionary {
  return dictionaries[locale] ?? ar;
}

export function dirOf(locale: Locale): "rtl" | "ltr" {
  return locale === "ar" ? "rtl" : "ltr";
}

/** Replace {name} placeholders. */
export function fmt(template: string, vars: Record<string, string | number> = {}): string {
  return template.replace(/\{(\w+)\}/g, (_, key: string) =>
    key in vars ? String(vars[key]) : `{${key}}`,
  );
}

/** Pick the localized variant of a bilingual DB field, falling back to the other language. */
export function pick(
  locale: Locale,
  arValue: string | null | undefined,
  enValue: string | null | undefined,
): string {
  if (locale === "en") return (enValue || arValue || "").trim();
  return (arValue || enValue || "").trim();
}
