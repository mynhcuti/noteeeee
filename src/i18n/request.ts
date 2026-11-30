import { cookies } from "next/headers";
import { getRequestConfig } from "next-intl/server";
import type { SupportedLocale } from "@/types/database";

export const LOCALE_COOKIE_NAME = "gg_locale";
export const SUPPORTED_LOCALES: SupportedLocale[] = ["vi", "en"];
export const DEFAULT_LOCALE: SupportedLocale = "vi";

export function resolveSupportedLocale(raw?: string | null): SupportedLocale {
  if (raw === "en" || raw === "vi") {
    return raw;
  }
  return DEFAULT_LOCALE;
}

export default getRequestConfig(async () => {
  const cookieStore = await cookies();
  const locale = resolveSupportedLocale(
    cookieStore.get(LOCALE_COOKIE_NAME)?.value
  );

  const messages =
    locale === "en"
      ? (await import("./messages/en.json")).default
      : (await import("./messages/vi.json")).default;

  return {
    locale,
    messages,
  };
});
