import { cookies, headers } from "next/headers"
import { isLocale, localeCookieName, type Locale } from "./config"
import { negotiateLocale } from "./negotiate-locale"

export { negotiateLocale }

/** Resolve the active locale from cookie, falling back to Accept-Language. */
export async function getLocale(): Promise<Locale> {
  const cookieStore = await cookies()
  const fromCookie = cookieStore.get(localeCookieName)?.value
  if (isLocale(fromCookie)) return fromCookie

  const headerStore = await headers()
  return negotiateLocale(headerStore.get("accept-language"))
}
