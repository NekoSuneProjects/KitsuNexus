// modules/ai/locales.js
// Some speech and translation services want a full locale ("en-US") where the app
// stores a plain language code ("en").

const LOCALES = {
  en: 'en-US', ja: 'ja-JP', es: 'es-ES', ru: 'ru-RU', pl: 'pl-PL', nl: 'nl-NL', de: 'de-DE', fr: 'fr-FR', it: 'it-IT',
  pt: 'pt-PT', zh: 'zh-CN', ko: 'ko-KR', ar: 'ar-SA', tr: 'tr-TR', vi: 'vi-VN', th: 'th-TH', sv: 'sv-SE', no: 'nb-NO',
  da: 'da-DK', fi: 'fi-FI', cs: 'cs-CZ', el: 'el-GR', he: 'he-IL', hi: 'hi-IN', id: 'id-ID', uk: 'uk-UA', ro: 'ro-RO',
  hu: 'hu-HU', ms: 'ms-MY', bn: 'bn-IN', ta: 'ta-IN', te: 'te-IN', mr: 'mr-IN', gu: 'gu-IN', kn: 'kn-IN', ml: 'ml-IN',
  pa: 'pa-IN', ur: 'ur-PK', bg: 'bg-BG', hr: 'hr-HR', sk: 'sk-SK', sl: 'sl-SI', sr: 'sr-RS', lt: 'lt-LT', lv: 'lv-LV',
  et: 'et-EE', ca: 'ca-ES', fa: 'fa-IR', sw: 'sw-KE', af: 'af-ZA'
}

// "ja" -> "ja-JP"; a code that already has a region, or isn't listed, is returned as it is.
function toLocale (code) {
  const c = String(code || '').trim().replace('_', '-')
  return LOCALES[c.toLowerCase()] || c
}

module.exports = { toLocale, LOCALES }
