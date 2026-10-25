type SessionResponse = { isAuth: boolean };
type RawResponse = { _data?: SessionResponse; headers: Headers };

/** Forward rotated or cleared cookies from the internal SSR request. */
export async function refreshSession(
  request: () => Promise<RawResponse>,
  forwardCookies?: (cookies: string[]) => void,
): Promise<SessionResponse> {
  const forward = (headers?: Headers) => {
    const cookies = headers?.getSetCookie();
    if (cookies?.length) forwardCookies?.(cookies);
  };
  let response: RawResponse;
  try {
    response = await request();
  } catch (error) {
    forward((error as { response?: RawResponse })?.response?.headers);
    throw error;
  }
  forward(response.headers);
  if (typeof response._data?.isAuth !== "boolean") throw new Error("Invalid session response");
  return response._data;
}

/** Nuxt may run middleware again while resolving a redirect in the same request. */
export function forwardSessionCookies(
  response: { getHeader(name: string): string | number | string[] | undefined; setHeader(name: string, value: string[]): unknown },
  cookies: string[],
) {
  const previous = response.getHeader("set-cookie");
  const existing = previous === undefined ? [] : Array.isArray(previous) ? previous : [String(previous)];
  response.setHeader("set-cookie", [...new Set([...existing, ...cookies])]);
}
