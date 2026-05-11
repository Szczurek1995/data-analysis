import type { CookieSerializeOptions } from "h3";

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
    secure: isProduction,
    sameSite: "lax",
    path: "/",
    ...overrides,
  };
}
