export const locales = [
	"en",
	"zh-CN",
	"es",
	"ar",
	"fr",
	"he",
	"de",
	"ko",
	"ja",
] as const;
export type Locale = (typeof locales)[number];
export const defaultLocale: Locale = "en";
export const direction = (locale: Locale) =>
	locale === "ar" || locale === "he" ? "rtl" : "ltr";
