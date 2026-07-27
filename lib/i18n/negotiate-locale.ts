import { defaultLocale, type Locale } from "./config"

/** Parse Accept-Language and return the best supported locale. */
export function negotiateLocale(acceptLanguage: string | null): Locale {
  if (!acceptLanguage) return defaultLocale

  const parts = acceptLanguage.split(",").map((part) => {
    const [tag, ...params] = part.trim().split(";")
    const qParam = params.find((p) => p.trim().startsWith("q="))
    const q = qParam ? Number(qParam.split("=")[1]) : 1
    return { tag: tag.trim().toLowerCase(), q: Number.isFinite(q) ? q : 1 }
  })

  parts.sort((a, b) => b.q - a.q)

  for (const { tag } of parts) {
    if (tag.startsWith("zh")) return "zh"
    if (tag.startsWith("en")) return "en"
  }

  return defaultLocale
}
