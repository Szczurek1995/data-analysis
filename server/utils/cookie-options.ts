import type { setCookie } from "h3";
type CookieSerializeOptions = NonNullable<Parameters<typeof setCookie>[3]>;

/**
 * Returns secure cookie options based on the current environment.
 * In production, cookies are marked as `secure` to prevent transmission over HTTP.
 */
export function getSecureCookieOptions(
  overrides: Partial<CookieSerializeOptions> = {}
): CookieSerializeOptions {
  const isProduction = process.env.NODE_ENV === "production";

  return {
    httpOnly: true,
    secure: isProduction && (process.env.NUXT_PUBLIC_APP_URL ?? "http://localhost:3000").startsWith("https://"),
    sameSite: "lax",
    path: "/",
    ...overrides,
  };
}
