import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
const mocks = vi.hoisted(() => ({ user: vi.fn(), query: {} as Record<string, unknown>, id: 'one', doc: vi.fn(), collection: vi.fn(), transaction: vi.fn() }));
vi.mock('h3', async original => ({ ...await original<typeof import('h3')>(), getQuery: () => mocks.query, getRouterParam: () => mocks.id }));
vi.mock('../../server/utils/strava-user', () => ({ requireStravaUser: mocks.user }));
vi.mock('../../server/utils/firebase', () => ({ firebaseAdmin: () => ({ db: { doc: mocks.doc, collection: mocks.collection, runTransaction: mocks.transaction } }) }));
const row = { id: 'one', sourceAttemptId: 'parent', resultId: 'one', status: 'generated', saveConfirmedAt: null };
beforeEach(async () => {
  vi.clearAllMocks(); mocks.query = {}; mocks.id = 'one'; mocks.user.mockResolvedValue({ uid: 'owner' });
  vi.stubGlobal('defineEventHandler', (fn: unknown) => fn);
  vi.stubGlobal('setHeader', vi.fn());
  const { createError } = await import('h3'); vi.stubGlobal('createError', createError);
});
afterEach(() => vi.unstubAllGlobals());
describe('analysis attempt endpoints', () => {
  it('reports unavailable indexes without exposing the database console URL or stack', async () => {
    const query = { orderBy: vi.fn(), limit: vi.fn(), get: vi.fn().mockRejectedValue({ code: 9, message: 'The query requires an index. https://console.firebase.google.com/private' }) };
    query.orderBy.mockReturnValue(query); query.limit.mockReturnValue(query); mocks.collection.mockReturnValue(query);
    await expect((await import('../../server/api/analysis-attempts/index.get')).default({} as never)).rejects.toMatchObject({
      statusCode: 503, statusMessage: 'Analysis log filters are being prepared. Please retry shortly.', data: { code: 'analysis_log_indexes_not_ready' },
    });
  });
  it('requires authentication before reading any logs', async () => {
    mocks.user.mockRejectedValueOnce({ statusCode: 401 });
    const handler = (await import('../../server/api/analysis-attempts/index.get')).default;
    await expect(handler({} as never)).rejects.toMatchObject({ statusCode: 401 });
    expect(mocks.collection).not.toHaveBeenCalled();
  });
  it('applies all filters before fetching 21 rows and returns a stable cursor for 20', async () => {
    const query = { where: vi.fn(), orderBy: vi.fn(), limit: vi.fn(), get: vi.fn() };
    query.where.mockReturnValue(query); query.orderBy.mockReturnValue(query); query.limit.mockReturnValue(query);
    query.get.mockResolvedValue({ size: 21, docs: Array.from({ length: 21 }, (_, i) => ({ id: 'row-' + i, data: () => ({ status: 'failed' }) })) });
    mocks.collection.mockReturnValue(query);
    mocks.query = { status: 'failed', provider: 'openai', model: 'old-model', from: '2026-11-01T00:00:00Z', to: '2026-11-08T23:59:59Z' };
    const handler = (await import('../../server/api/analysis-attempts/index.get')).default;
    const result = await handler({} as never);
    expect(mocks.collection).toHaveBeenCalledWith('users/owner/analysisAttempts');
    expect(query.where.mock.calls).toEqual([['status', '==', 'failed'], ['requestedAi.provider', '==', 'openai'], ['requestedAi.model', '==', 'old-model'], ['createdAt', '>=', '2026-11-01T00:00:00.000Z'], ['createdAt', '<=', '2026-11-08T23:59:59.000Z']]);
    expect(query.limit).toHaveBeenCalledWith(21); expect(result.entries).toHaveLength(20); expect(result.nextCursor).toBe('row-19');
  });
  it.each([{ status: 'secret' }, { provider: 'unsupported' }, { from: 'bad' }, { rootAttemptId: '../other' }, { model: ['not', 'scalar'] }])('rejects invalid query %j', async query => {
    const chain = { where: vi.fn(), orderBy: vi.fn() }; chain.where.mockReturnValue(chain); chain.orderBy.mockReturnValue(chain); mocks.collection.mockReturnValue(chain); mocks.query = query;
    await expect((await import('../../server/api/analysis-attempts/index.get')).default({} as never)).rejects.toMatchObject({ statusCode: 400 });
  });
  it('reads source and result only inside the verified account', async () => {
    mocks.doc.mockImplementation((path: string) => ({ get: async () => ({ exists: true, id: path.split('/').at(-1), data: () => path.endsWith('analysisAttempts/one') ? row : path.includes('/analyses/') ? { id: 'one', attemptId: 'one', analysis: 'Result' } : { id: 'parent' } }) }));
    const result = await (await import('../../server/api/analysis-attempts/[id].get')).default({} as never);
    expect(result.resultExists).toBe(true); expect(result.source).toMatchObject({ id: 'parent' });
    expect(mocks.doc.mock.calls.flat()).toEqual(['users/owner/analysisAttempts/one', 'users/owner/analysisAttempts/parent', 'users/owner/analyses/one']);
  });
  it('does not expose a deleted or mismatched result', async () => {
    mocks.doc.mockImplementation((path: string) => ({ get: async () => ({ exists: !path.includes('/analyses/'), data: () => row }) }));
    const result = await (await import('../../server/api/analysis-attempts/[id].get')).default({} as never);
    expect(result.resultExists).toBe(false); expect(result.result).toBeNull();
  });
  it('returns 404 for a missing own-account attempt', async () => {
    mocks.doc.mockReturnValue({ get: async () => ({ exists: false }) });
    await expect((await import('../../server/api/analysis-attempts/[id].get')).default({} as never)).rejects.toMatchObject({ statusCode: 404 });
  });
  it.each([true, false])('confirms saving only after verifying the actual result document: %s', async exists => {
    mocks.doc.mockImplementation((path: string) => ({ path }));
    const update = vi.fn();
    mocks.transaction.mockImplementation(async fn => fn({ update, get: async (ref: { path: string }) => ({ exists: ref.path.includes('/analyses/') ? exists : true, data: () => ref.path.includes('/analyses/') ? { attemptId: 'one' } : row }) }));
    expect(await (await import('../../server/api/analysis-attempts/[id]/confirm-save.post')).default({} as never)).toEqual({ confirmed: exists });
    expect(update).toHaveBeenCalledTimes(exists ? 1 : 0);
  });
});
