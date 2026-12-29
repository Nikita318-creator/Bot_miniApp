export function normalizeCharacterLocale(raw?: string | null): string {
  const value = (raw || "").trim().replace(/_/g, "-");
  if (!value) return "en-US";

  const parts = value.split("-").filter(Boolean);
  const lang = parts[0].toLowerCase();

  if (parts.length === 1) {
    const baseMap: Record<string, string> = {
      ru: "ru-RU",
      en: "en-US",
      es: "es-ES",
      de: "de-DE",
      fr: "fr-FR",
      it: "it-IT",
      pt: "pt-PT",
      ja: "ja-JP",
      ko: "ko-KR",
      zh: "zh-CN",
      ar: "ar-XA",
      hi: "hi-IN",
      tr: "tr-TR",
      pl: "pl-PL",
      uk: "uk-UA",
    };
    return baseMap[lang] ?? lang;
  }

  return `${lang}-${parts[1].toUpperCase()}`;
}

export function resolveCharacterLocale(override?: string | null): string {
  if (override && override.trim()) {
    return normalizeCharacterLocale(override);
  }
  if (typeof window !== "undefined") {
    const tgLang = window.Telegram?.WebApp?.initDataUnsafe?.user?.language_code;
    if (tgLang) return normalizeCharacterLocale(tgLang);
  }
  if (typeof navigator !== "undefined" && navigator.language) {
    return normalizeCharacterLocale(navigator.language);
  }
  return "en-US";
}
