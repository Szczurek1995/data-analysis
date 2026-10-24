import { beforeEach, describe, expect, it, vi } from 'vitest';
import { getSecureCookieOptions } from '../../server/utils/cookie-options';
import { getRequestURL, sendRedirect, setHeader } from 'h3';

vi.mock('h3', () => ({ sendRedirect: vi.fn(), getRequestURL: vi.fn(), setHeader: vi.fn() }));

let returnTo: unknown;
const cookie = vi.fn();
beforeEach(() => {
  vi.clearAllMocks();
  vi.mocked(getRequestURL).mockReturnValue(new URL('http://localhost:3000/api/strava/auth'));
  returnTo = undefined;
  vi.stubGlobal('defineEventHandler', (handler: unknown) => handler);
  vi.stubGlobal('getQuery', () => ({ returnTo }));
  vi.stubGlobal('setCookie', cookie);
  vi.stubGlobal('useRuntimeConfig', () => ({ stravaClientId: 'client', public: { appUrl: 'http://localhost:3000' } }));
});

describe('OAuth login destination', () => {
  it('normalizes a loopback alias before writing state cookies or leaving for Strava', async () => {
    vi.mocked(getRequestURL).mockReturnValue(new URL('http://127.0.0.1:3000/api/strava/auth'));
    returnTo = '/activities/calendar';
    const handler = (await import('../../server/api/strava/auth.get')).default;
    await handler({} as never);
    expect(cookie).not.toHaveBeenCalled();
    expect(sendRedirect).toHaveBeenCalledWith({}, 'http://localhost:3000/api/strava/auth?returnTo=%2Factivities%2Fcalendar', 302);
    expect(setHeader).toHaveBeenCalledWith({}, 'Cache-Control', 'no-store');
    expect(getRequestURL).toHaveBeenCalledWith({}, { xForwardedHost: false, xForwardedProto: false });
  });
  it('supports 127.0.0.1 as the configured origin and creates a callback without double slashes', async () => {
    vi.stubGlobal('useRuntimeConfig', () => ({ stravaClientId: 'client', public: { appUrl: 'http://127.0.0.1:3000/' } }));
    const handler = (await import('../../server/api/strava/auth.get')).default;
    await handler({} as never);
    expect(cookie).not.toHaveBeenCalled();
    expect(sendRedirect).toHaveBeenLastCalledWith({}, 'http://127.0.0.1:3000/api/strava/auth?returnTo=%2F', 302);
    vi.mocked(getRequestURL).mockReturnValue(new URL('http://127.0.0.1:3000/api/strava/auth'));
    await handler({} as never);
    const redirect = new URL(vi.mocked(sendRedirect).mock.calls.at(-1)![1]);
    expect(redirect.origin).toBe('https://www.strava.com');
    expect(redirect.searchParams.get('redirect_uri')).toBe('http://127.0.0.1:3000/api/strava/callback');
    expect(cookie).toHaveBeenCalledWith({}, 'strava_oauth_state', redirect.searchParams.get('state'), expect.any(Object));
  });
  it.each(['/', '/activities/table', '/activities/calendar', '/activities/charts', '/activities/custom'])('stores %s securely for ten minutes', async (destination) => {
    returnTo = destination;
    const event = { node: { res: { statusCode: 0, setHeader: vi.fn(), end: vi.fn() } } };
    const handler = (await import('../../server/api/strava/auth.get')).default;
    await handler(event as never);
    expect(cookie).toHaveBeenCalledWith(event, 'strava_oauth_return_to', destination, getSecureCookieOptions({ maxAge: 600 }));
    expect(cookie).toHaveBeenCalledWith(event, 'strava_oauth_state', expect.any(String), expect.objectContaining({ httpOnly: true, sameSite: 'lax', maxAge: 600 }));
  });
  it.each([undefined, ['/activities/calendar', '/activities/charts', '/activities/custom'], '//evil.example', 'https://evil.example', '/login', '/activities/nope', '/activities/calendar#foo'])('rejects invalid or repeated destination %j', async (destination) => {
    returnTo = destination;
    const event = { node: { res: { statusCode: 0, setHeader: vi.fn(), end: vi.fn() } } };
    const handler = (await import('../../server/api/strava/auth.get')).default;
    await handler(event as never);
    expect(cookie).toHaveBeenCalledWith(event, 'strava_oauth_return_to', '/', expect.any(Object));
  });
});
