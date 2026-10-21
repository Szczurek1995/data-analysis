import { beforeEach, describe, expect, it, vi } from 'vitest';
import { getSecureCookieOptions } from '../../server/utils/cookie-options';

vi.mock('h3', () => ({ sendRedirect: vi.fn() }));

let returnTo: unknown;
const cookie = vi.fn();
beforeEach(() => {
  vi.clearAllMocks();
  returnTo = undefined;
  vi.stubGlobal('defineEventHandler', (handler: unknown) => handler);
  vi.stubGlobal('getQuery', () => ({ returnTo }));
  vi.stubGlobal('setCookie', cookie);
  vi.stubGlobal('useRuntimeConfig', () => ({ stravaClientId: 'client', public: { appUrl: 'http://localhost:3000' } }));
});

describe('OAuth login destination', () => {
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
