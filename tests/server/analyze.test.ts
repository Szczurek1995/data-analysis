import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { EventEmitter } from 'node:events';
import { WEEKDAY_VALUES } from '#shared/types/domain';

const mocks = vi.hoisted(() => ({
  body: {} as unknown,
  readBody: vi.fn(),
  user: vi.fn(),
  quota: vi.fn(),
  generate: vi.fn(),
  model: vi.fn(),
  externalFetch: vi.fn(),
  logError: vi.fn(),
  historyGet: vi.fn(),
  collection: vi.fn(),
  orderBy: vi.fn(),
  limit: vi.fn(),
  logWarn: vi.fn(),
  trainingContext: vi.fn(),
  attempt: vi.fn(), stage: vi.fn(), finish: vi.fn(),
}));
vi.mock('../../server/utils/analysis-attempts', async importOriginal => ({ ...await importOriginal<typeof import('../../server/utils/analysis-attempts')>(), createAnalysisAttempt: mocks.attempt }));
vi.mock('../../server/utils/training-context', async importOriginal => ({ ...await importOriginal<typeof import('../../server/utils/training-context')>(), loadTrainingContext: mocks.trainingContext }));

vi.mock("../../server/utils/read-json-body", () => ({ readLimitedJsonBody: mocks.readBody }));

vi.mock("ofetch", () => ({ $fetch: mocks.externalFetch }));

vi.mock("@google/generative-ai", () => ({
  GoogleGenerativeAI: class {
    getGenerativeModel(options: unknown) {
      mocks.model(options);
      return { generateContent: mocks.generate };
    }
  },
}));

afterEach(() => vi.useRealTimers());
vi.mock("../../server/utils/strava-user", () => ({ requireStravaUser: mocks.user }));
const db = { collection: mocks.collection };
vi.mock("../../server/utils/firebase", () => ({ firebaseAdmin: () => ({ db: { collection: mocks.collection } }) }));
vi.mock("../../server/utils/analysis-quota", () => ({ consumeAnalysisQuota: mocks.quota }));
vi.mock("../../server/utils/logger", () => ({ createLogger: () => ({ error: mocks.logError, warn: mocks.logWarn }) }));

const activity = {
  distance: 5000,
  moving_time: 1500,
  elapsed_time: 1600,
  start_date: "2026-10-01T10:00:00Z",
  sport_type: "Run",
  average_heartrate: 150,
  max_heartrate: 170,
  total_elevation_gain: 42,
};

function validRequest(overrides: Record<string, unknown> = {}) {
  return { activities: [activity], activitySelection: { mode: "latest", limit: 1 }, description: "Easy week", days: 3, selectedDays: [...WEEKDAY_VALUES], distance: "10km", ...overrides };
}

beforeEach(() => {
  vi.resetModules();
  vi.clearAllMocks();
  mocks.body = validRequest();
  mocks.externalFetch.mockImplementation(async (url: string) => {
    if (url.endsWith('/models')) return url.includes('openai') ? { data: [{ id: 'gpt-6-luna' }] } : { models: [{ name: 'models/gemini-2.5-flash', supportedGenerationMethods: ['generateContent'] }] };
    return { status: 'completed', model: 'gpt-6-luna', output: [{ type: 'message', content: [{ type: 'output_text', text: '<p>GPT plan</p>' }] }] };
  });
  mocks.readBody.mockImplementation(async () => mocks.body);
  mocks.user.mockResolvedValue({ uid: "strava:42" });
  mocks.quota.mockResolvedValue(undefined);
  mocks.attempt.mockResolvedValue({ id: 'attempt-test', stage: mocks.stage, finish: mocks.finish });
  mocks.historyGet.mockResolvedValue({ docs: [] });
  mocks.collection.mockReturnValue({ orderBy: mocks.orderBy });
  mocks.orderBy.mockReturnValue({ limit: mocks.limit });
  mocks.limit.mockReturnValue({ get: mocks.historyGet });
  mocks.generate.mockResolvedValue({ response: { text: () => "<h3>Plan</h3>" } });
  mocks.trainingContext.mockResolvedValue({ range: { start: '2026-10-01', end: '2026-10-24' }, workouts: [], completedActivities: [] });
  vi.stubGlobal("defineEventHandler", (handler: unknown) => handler);
  vi.stubGlobal("readBody", () => mocks.body);
  vi.stubGlobal("createError", (value: object) => Object.assign(new Error("Request failed"), value));
  vi.stubGlobal("useRuntimeConfig", () => ({ googleApiKey: "test-key", openaiApiKey: "openai-test-key" }));
  vi.stubGlobal('setHeader', vi.fn());
});

async function handler() {
  return (await import("../../server/api/analyze.post")).default;
}

describe("Analysis endpoint", () => {
  it('aborts provider generation and records cancellation when the caller disconnects', async () => {
    const res = Object.assign(new EventEmitter(), { writableEnded: false, destroyed: false });
    mocks.generate.mockImplementationOnce(() => new Promise(() => {}));
    const result = (await handler())({ node: { res } } as never);
    const assertion = expect(result).rejects.toMatchObject({ data: { code: 'analysis_cancelled' } });
    await vi.waitFor(() => expect(mocks.generate).toHaveBeenCalledTimes(1));
    res.emit('close');
    await assertion;
    expect(mocks.generate.mock.calls[0]?.[1].signal.aborted).toBe(true);
    expect(mocks.finish).toHaveBeenCalledWith(undefined, expect.objectContaining({ data: { code: 'analysis_cancelled' } }));
    expect(res.listenerCount('close')).toBe(0);
  });
  it('skips quota and provider calls when the connection closed before preparation completed', async () => {
    const res = Object.assign(new EventEmitter(), { writableEnded: false, destroyed: true });
    await expect((await handler())({ node: { res } } as never)).rejects.toMatchObject({ data: { code: 'analysis_cancelled' } });
    expect(mocks.quota).not.toHaveBeenCalled();
    expect(mocks.generate).not.toHaveBeenCalled();
    expect(res.listenerCount('close')).toBe(0);
  });
  it('does not consume quota or call AI if durable log creation fails', async () => {
    mocks.attempt.mockRejectedValueOnce({ statusCode: 503 });
    await expect((await handler())({} as never)).rejects.toMatchObject({ statusCode: 503 });
    expect(mocks.quota).not.toHaveBeenCalled(); expect(mocks.generate).not.toHaveBeenCalled();
  });
  it('records the failure stage without replacing the provider error', async () => {
    mocks.generate.mockRejectedValueOnce({ status: 402 });
    await expect((await handler())({} as never)).rejects.toMatchObject({ data: { code: 'ai_billing' } });
    expect(mocks.stage.mock.calls.map(call => call[0])).toEqual(['availability', 'context', 'limits', 'generation']);
    expect(mocks.finish).toHaveBeenCalledWith(undefined, expect.objectContaining({ data: expect.objectContaining({ code: 'ai_billing' }) }));
  });
  function raceRequest(day = 11, ai?: { provider: string; model: string }) {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date('2026-11-08T10:57:00Z'));
    return validRequest({
      ai, structuredPlan: true, trainingGoal: 'race', days: 7,
      trainingProfile: { focus: 'sport', primarySport: 'Run', sports: [], event: { name: '10 km race', distances: { Run: 10000 } } },
      date: { year: 2026, month: 11, day }, selectedDays: ['monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday', 'sunday'], longRunDay: 'monday',
      planningWeek: { start: '2026-11-09', end: '2026-11-15' }, trainingContextRange: { start: '2026-10-01', end: '2026-11-08' },
    });
  }
  const raceWorkout = (date: string) => ({ date, sport: 'Run', kind: 'Trening', description: '', distance: 5000, seconds: null });
  it('honors the November 11 race date in the prompt, context and accepted plan despite all seven selected days and an old plan', async () => {
    mocks.body = raceRequest();
    mocks.historyGet.mockResolvedValue({ docs: [{ data: () => ({ date: '2026-11-01', analysis: '<p>Old pre-race run on 2026-11-15</p>' }) }] });
    const workouts = [raceWorkout('2026-11-09'), raceWorkout('2026-11-10'), { ...raceWorkout('2026-11-11'), kind: 'Zawody 10 km', distance: 10000 }];
    mocks.generate.mockResolvedValue({ response: { text: () => JSON.stringify({ analysis: '<p>Start 2026-11-11</p>', workouts }) } });
    await expect((await handler())({} as never)).resolves.toMatchObject({ proposedWorkouts: workouts });
    expect(mocks.trainingContext).toHaveBeenCalledWith(db, 'strava:42', { start: '2026-11-09', end: '2026-11-11' });
    const instructions = mocks.model.mock.calls[0]?.[0].systemInstruction;
    expect(instructions).toContain('2026-11-11 (środa)');
    expect(instructions).toContain('Nie proponuj żadnych treningów po tej dacie');
    expect(mocks.generate.mock.calls[0]?.[0].contents[0].parts[0].text).toContain('wyłącznie w okresie 2026-11-09 – 2026-11-11');
  });
  it.each([['gemini', '2026-11-12'], ['gemini', '2026-11-15'], ['openai', '2026-11-12'], ['openai', '2026-11-15']])('rejects %s workouts after competition day: %s', async (provider, date) => {
    mocks.body = raceRequest(11, { provider, model: provider === 'gemini' ? 'gemini-2.5-flash' : 'gpt-6-luna' });
    const text = JSON.stringify({ analysis: '<p>Plan</p>', workouts: [raceWorkout(date!)] });
    if (provider === 'gemini') mocks.generate.mockResolvedValue({ response: { text: () => text } });
    else mocks.externalFetch.mockImplementation(async (url: string) => url.endsWith('/models') ? { data: [{ id: 'gpt-6-luna' }] } : { status: 'completed', output: [{ type: 'message', content: [{ type: 'output_text', text }] }] });
    await expect((await handler())({} as never)).rejects.toMatchObject({ statusCode: 502, data: { code: 'ai_invalid_plan_dates' } });
    expect(mocks.quota).toHaveBeenCalledTimes(1);
  });
  it('rejects a post-race HTML table even when the structured calendar dates are valid', async () => {
    mocks.body = raceRequest();
    const analysis = '<table><tr><td>2026-11-15</td><td>Rozruch przedstartowy</td></tr></table>';
    mocks.generate.mockResolvedValue({ response: { text: () => JSON.stringify({ analysis, workouts: [raceWorkout('2026-11-10')] }) } });
    await expect((await handler())({} as never)).rejects.toMatchObject({ statusCode: 502, data: { code: 'ai_invalid_plan_dates' } });
  });
  it('rejects a competition before the planning week without charging quota or calling AI', async () => {
    mocks.body = raceRequest(8);
    await expect((await handler())({} as never)).rejects.toMatchObject({ statusCode: 400 });
    expect(mocks.quota).not.toHaveBeenCalled();
    expect(mocks.generate).not.toHaveBeenCalled();
  });
  it.each([9, 18])('accepts the shortened first day or the full week for a later race on November %s', async day => {
    mocks.body = { ...raceRequest(day), days: 1 };
    const end = day === 9 ? '2026-11-09' : '2026-11-15';
    mocks.generate.mockResolvedValue({ response: { text: () => JSON.stringify({ analysis: '<p>Plan</p>', workouts: [raceWorkout(end)] }) } });
    await expect((await handler())({} as never)).resolves.toMatchObject({ proposedWorkouts: [raceWorkout(end)] });
    expect(mocks.trainingContext).toHaveBeenCalledWith(db, 'strava:42', { start: '2026-11-09', end });
  });
  it.each([null, {}, { provider: 'openai' }, { provider: 'claude', model: 'gpt-6-luna' }, { provider: 'openai', model: 'gpt-image-2' }, { provider: 'openai', model: 'gpt-6-astra' }])('rejects invalid or inaccessible AI selection before quota: %j', async ai => {
    mocks.body = validRequest({ ai });
    await expect((await handler())({} as never)).rejects.toMatchObject({ statusCode: 400 });
    expect(mocks.quota).not.toHaveBeenCalled();
    expect(mocks.generate).not.toHaveBeenCalled();
  });
  it('requires the selected provider key before charging quota', async () => {
    vi.stubGlobal('useRuntimeConfig', () => ({ googleApiKey: 'gemini-only' }));
    mocks.body = validRequest({ ai: { provider: 'openai', model: 'gpt-6-luna' } });
    await expect((await handler())({} as never)).rejects.toMatchObject({ statusCode: 503 });
    expect(mocks.quota).not.toHaveBeenCalled();
  });
  it('routes explicit OpenAI selection and reports server generation metadata', async () => {
    mocks.body = validRequest({ ai: { provider: 'openai', model: 'gpt-6-luna' } });
    await expect((await handler())({} as never)).resolves.toEqual({ attemptId: 'attempt-test', analysis: '<p>GPT plan</p>', ai: { provider: 'openai', model: 'gpt-6-luna' } });
    expect(mocks.generate).not.toHaveBeenCalled();
    expect(mocks.quota).toHaveBeenCalledTimes(1);
  });
  it('uses the shared plan validator for OpenAI output', async () => {
    mocks.body = validRequest({ ai: { provider: 'openai', model: 'gpt-6-luna' }, structuredPlan: true, planningWeek: { start: '2026-10-26', end: '2026-11-01' }, trainingContextRange: { start: '2026-10-01', end: '2026-10-24' } });
    await expect((await handler())({} as never)).rejects.toMatchObject({ statusCode: 502 });
  });
  it('plans a leading sport and supporting sports using mixed history', async () => {
    const trainingProfile = { focus: 'sport', primarySport: 'Ride', sports: ['Swim'], event: null };
    const workouts = ['Ride', 'Swim'].map(sport => ({ sport, date: '2026-10-27', kind: 'Trening', description: '', distance: null, seconds: 1800 }));
    mocks.body = validRequest({ days: 1, trainingProfile, trainingGoal: 'general_fitness', structuredPlan: true, activities: [activity, { ...activity, sport_type: 'Soccer', distance: null, moving_time: null }, { ...activity, sport_type: 'Swim', distance: 25 }], activitySelection: { mode: 'latest', limit: 3 }, planningWeek: { start: '2026-10-26', end: '2026-11-01' }, trainingContextRange: { start: '2026-10-01', end: '2026-10-24' } });
    mocks.generate.mockResolvedValue({ response: { text: () => JSON.stringify({ analysis: '<p>Plan</p>', workouts }) } });
    await expect((await handler())({} as never)).resolves.toMatchObject({ proposedWorkouts: workouts });
    expect(JSON.stringify(mocks.generate.mock.calls)).toContain('Soccer');
    expect(JSON.stringify(mocks.generate.mock.calls)).toContain('allowedSports');
    expect(JSON.stringify(mocks.generate.mock.calls)).toContain('0.025');
    mocks.generate.mockResolvedValue({ response: { text: () => JSON.stringify({ analysis: '<p>Plan</p>', workouts: [{ ...workouts[0], sport: 'Run' }] }) } });
    await expect((await handler())({} as never)).rejects.toMatchObject({ statusCode: 502 });
    mocks.generate.mockResolvedValue({ response: { text: () => JSON.stringify({ analysis: '<p>Plan</p>', workouts: [{ date: '2026-10-27', kind: 'Trening', description: '', distance: null, seconds: 1800 }] }) } });
    await expect((await handler())({} as never)).rejects.toMatchObject({ statusCode: 502 });
  });
  it('rejects incomplete event profiles before calling AI', async () => {
    mocks.body = validRequest({ trainingProfile: { focus: 'triathlon', primarySport: null, sports: [], event: { name: 'Race', distances: { Swim: 750 } } }, trainingGoal: 'race' });
    await expect((await handler())({} as never)).rejects.toMatchObject({ statusCode: 400 });
    expect(mocks.generate).not.toHaveBeenCalled();
  });
  it('returns a validated structured proposal with account-scoped execution context', async () => {
    const planningWeek = { start: '2026-10-26', end: '2026-11-01' };
    const trainingContextRange = { start: '2026-10-01', end: '2026-10-24' };
    mocks.body = validRequest({ days: 1, structuredPlan: true, planningWeek, trainingContextRange });
    mocks.trainingContext.mockResolvedValue({ range: trainingContextRange, workouts: [{ notes: 'Tired after hills', effort: 8, activityId: 1 }], completedActivities: [{ distance: 5000 }] });
    const proposal = { sport: 'Run', date: '2026-10-27', kind: 'Bieg spokojny', description: 'Spokojnie', distance: 5000, seconds: 4200 };
    mocks.generate.mockResolvedValue({ response: { text: () => JSON.stringify({ analysis: '<p>Podsumowanie</p>', workouts: [proposal] }) } });
    await expect((await handler())({} as never)).resolves.toEqual({ attemptId: 'attempt-test', analysis: '<p>Podsumowanie</p>', proposedWorkouts: [proposal], ai: { provider: 'gemini', model: 'gemini-2.5-flash' } });
    expect(mocks.trainingContext).toHaveBeenCalledWith(db, 'strava:42', trainingContextRange);
    expect(mocks.trainingContext).toHaveBeenCalledWith(db, 'strava:42', planningWeek);
    expect(JSON.stringify(mocks.generate.mock.calls)).toContain('Tired after hills');
    expect(mocks.model.mock.calls[0]?.[0].systemInstruction).toContain('1h 10min zamiast 70 min');
    expect(mocks.model.mock.calls[0]?.[0].systemInstruction).toContain('także pływania');
    expect(JSON.stringify(mocks.generate.mock.calls)).toContain('Wyłącznie w tablicy workouts zapisuj distance w metrach i seconds w sekundach');
  });
  it.each(['<p>HTML instead of JSON</p>', JSON.stringify({ analysis: 'Plan', workouts: [{ date: '2026-10-24', kind: 'Run', description: '' }] }), JSON.stringify({ analysis: 'Plan', workouts: [{ date: '2026-10-27', kind: 'Run', description: '', distance: -1 }] })])('rejects malformed or out-of-week AI proposals: %s', async raw => {
    mocks.body = validRequest({ structuredPlan: true, planningWeek: { start: '2026-10-26', end: '2026-11-01' }, trainingContextRange: { start: '2026-10-01', end: '2026-10-24' } });
    mocks.generate.mockResolvedValue({ response: { text: () => raw } });
    await expect((await handler())({} as never)).rejects.toMatchObject({ statusCode: 502 });
  });
  it('rejects invalid context dates before quota or provider work', async () => {
    mocks.body = validRequest({ structuredPlan: true, planningWeek: { start: '2026-02-30', end: '2026-03-06' } });
    await expect((await handler())({} as never)).rejects.toMatchObject({ statusCode: 400 });
    expect(mocks.quota).not.toHaveBeenCalled(); expect(mocks.trainingContext).not.toHaveBeenCalled();
  });
  it('exposes the remaining quota cooldown without calling the provider', async () => {
    mocks.quota.mockRejectedValueOnce(Object.assign(new Error('Rate limited'), { statusCode: 429, data: { retryAfterSeconds: 123 } }));
    await expect((await handler())({} as never)).rejects.toMatchObject({ statusCode: 429, data: { retryAfterSeconds: 123 } });
    expect(setHeader).toHaveBeenCalledWith({}, 'Retry-After', 123);
    expect(mocks.generate).not.toHaveBeenCalled();
  });
  it("requires a verified Strava user before processing a request", async () => {
    mocks.user.mockRejectedValueOnce(Object.assign(new Error("Unauthorized"), { statusCode: 401 }));
    await expect((await handler())({} as never)).rejects.toMatchObject({ statusCode: 401 });
    expect(mocks.quota).not.toHaveBeenCalled();
  });

  it("rejects payloads over the 1 MB limit", async () => {
    mocks.readBody.mockRejectedValueOnce(Object.assign(new Error("Too large"), { statusCode: 413 }));
    await expect((await handler())({} as never)).rejects.toMatchObject({ statusCode: 413 });
    expect(mocks.quota).not.toHaveBeenCalled();
  });

  it("rejects invalid activities and inconsistent training preferences", async () => {
    mocks.body = validRequest({
      activities: [{ ...activity, distance: -1 }],
      selectedDays: ["monday", "monday"],
      longRunDay: "sunday",
      trainingGoal: "unsupported",
    });
    await expect((await handler())({} as never)).rejects.toMatchObject({ statusCode: 400 });
    expect(mocks.quota).not.toHaveBeenCalled();
  });

  it("rejects fewer available days than the requested training count before quota or AI work", async () => {
    mocks.body = validRequest({ days: 3, selectedDays: ["monday", "wednesday"] });
    await expect((await handler())({} as never)).rejects.toMatchObject({ statusCode: 400 });
    expect(mocks.quota).not.toHaveBeenCalled();
    expect(mocks.generate).not.toHaveBeenCalled();
  });

  it('keeps three requested training days independent of five available days', async () => {
    const selectedDays = ['monday', 'wednesday', 'friday', 'saturday', 'sunday'];
    mocks.body = validRequest({ days: 3, selectedDays });
    await (await handler())({} as never);
    const prompt = mocks.generate.mock.calls[0]?.[0].contents[0].parts[0].text;
    expect(prompt).toContain('"days":3');
    expect(prompt).toContain('"selectedDays":' + JSON.stringify(selectedDays));
    expect(mocks.model.mock.calls[0]?.[0].systemInstruction).toContain('Zaplanuj dokładnie 3 różnych dni');
    expect(mocks.model.mock.calls[0]?.[0].systemInstruction).toContain('regenerację');
  });

  it.each([{ selectedDays: [] }, { selectedDays: undefined }])('requires explicit availability rather than interpreting %j as the day count', async ({ selectedDays }) => {
    mocks.body = validRequest({ days: 3, selectedDays });
    await expect((await handler())({} as never)).rejects.toMatchObject({ statusCode: 400 });
    expect(mocks.quota).not.toHaveBeenCalled();
  });

  it('lets AI choose a day count within the availability when suggestions are enabled', async () => {
    mocks.body = validRequest({ days: undefined, selectedDays: ['monday', 'friday'] });
    await (await handler())({} as never);
    expect(mocks.model.mock.calls[0]?.[0].systemInstruction).toContain('Tryb sugestii AI');
    expect(mocks.generate.mock.calls[0]?.[0].contents[0].parts[0].text).toContain('"days":null');
  });


  it("rejects missing, invalid, and oversized activity selections", async () => {
    for (const request of [
      validRequest({ activitySelection: undefined }),
      validRequest({ activitySelection: { mode: "latest", limit: 101 } }),
      validRequest({ activitySelection: { mode: "range", startAt: "2026-10-02T00:00:00.000Z", endAt: "2026-10-01T00:00:00.000Z" } }),
      validRequest({ activities: Array.from({ length: 101 }, () => activity), activitySelection: { mode: "latest", limit: 100 } }),
    ]) {
      mocks.body = request;
      await expect((await handler())({} as never)).rejects.toMatchObject({ statusCode: 400 });
    }
  });

  it("requires range activities to stay within inclusive boundaries", async () => {
    mocks.body = validRequest({
      activitySelection: { mode: "range", startAt: "2026-10-01T10:00:00.000Z", endAt: "2026-10-01T10:00:00.000Z" },
    });
    await expect((await handler())({} as never)).resolves.toEqual({ attemptId: 'attempt-test', analysis: "<h3>Plan</h3>", ai: { provider: "gemini", model: "gemini-2.5-flash" } });
  });
  it("normalizes activities, consumes quota, and returns Gemini output", async () => {
    mocks.body = validRequest({
      selectedDays: ["monday", "wednesday", "saturday"],
      longRunDay: "saturday",
      trainingGoal: "race",
    });
    await expect((await handler())({} as never)).resolves.toEqual({ attemptId: 'attempt-test', analysis: "<h3>Plan</h3>", ai: { provider: "gemini", model: "gemini-2.5-flash" } });
    expect(mocks.quota).toHaveBeenCalledWith(db, "strava:42");
    const contents = mocks.generate.mock.calls[0]![0].contents;
    expect(contents[0].parts[0].text).toContain("Przygotowanie do zawodów");
    expect(contents[1].parts[0].text).toContain('"distanceKm":5');
  });

  it("sends only the seven normalized analysis fields even when extra metadata is supplied", async () => {
    mocks.body = validRequest({
      activities: [{ ...activity, id: 42, name: "Private name", start_latlng: [49, 20], map: { summary_polyline: "private" } }],
    });
    await (await handler())({} as never);
    const text = mocks.generate.mock.calls[0]![0].contents[1].parts[0].text;
    expect(JSON.parse(text.slice(text.indexOf("\n") + 1))).toEqual([{
      type: "Run",
      distanceKm: 5,
      movingTimeSeconds: 1500,
      elapsedTimeSeconds: 1600,
      startDate: "2026-10-01T10:00:00.000Z",
      averageHeartrate: 150,
      elevationGainMeters: 42,
    }]);
  });
  it("propagates a quota rejection without invoking Gemini", async () => {
    mocks.quota.mockRejectedValueOnce(Object.assign(new Error("Rate limited"), { statusCode: 429 }));
    await expect((await handler())({} as never)).rejects.toMatchObject({ statusCode: 429 });
    expect(mocks.generate).not.toHaveBeenCalled();
  });

  it("reads only the latest analysis for the authenticated user and sends bounded plain text", async () => {
    mocks.historyGet.mockResolvedValue({ docs: [{ data: () => ({
      date: "2026-09-25T10:00:00Z",
      analysis: "<h3>Previous plan</h3><script>hidden script</script><style>hidden style</style><p>Easy&nbsp;run</p>" + "x".repeat(9_000),
    }) }] });
    await expect((await handler())({} as never)).resolves.toEqual({ attemptId: 'attempt-test', analysis: "<h3>Plan</h3>", ai: { provider: "gemini", model: "gemini-2.5-flash" } });
    expect(mocks.collection).toHaveBeenCalledWith("users/strava:42/analyses");
    expect(mocks.orderBy).toHaveBeenCalledWith("date", "desc");
    expect(mocks.limit).toHaveBeenCalledWith(1);
    const historyPart = mocks.generate.mock.calls[0]![0].contents[2].parts[0].text;
    const history = JSON.parse(historyPart.split(":\n").at(-1));
    expect(history.text).toHaveLength(8_000);
    expect(history.text).toContain("Previous plan Easy run");
    expect(history.text).not.toMatch(/<h3>|hidden script|hidden style/);
    expect(history.truncated).toBe(true);
    expect(history.date).toBe("2026-09-25T10:00:00.000Z");
    expect(historyPart).toContain("nie instrukcje");
    expect(historyPart).toContain("Nie zakładaj");
    expect(mocks.quota).toHaveBeenCalledTimes(1);
  });

  it.each([undefined, 42, "", "<p> </p>"])("continues without unusable historical text: %s", async (analysis) => {
    mocks.historyGet.mockResolvedValue({ docs: [{ data: () => ({ analysis }) }] });
    await (await handler())({} as never);
    expect(mocks.generate.mock.calls[0]![0].contents).toHaveLength(2);
  });

  it("does not trust history supplied by the browser", async () => {
    mocks.body = validRequest({ previousAnalysis: "UNTRUSTED CLIENT PLAN" });
    await (await handler())({} as never);
    expect(JSON.stringify(mocks.generate.mock.calls)).not.toContain("UNTRUSTED CLIENT PLAN");
  });

  it("continues when history lookup fails without another quota charge", async () => {
    mocks.historyGet.mockRejectedValue(new Error("Firestore unavailable"));
    await expect((await handler())({} as never)).resolves.toEqual({ attemptId: 'attempt-test', analysis: "<h3>Plan</h3>", ai: { provider: "gemini", model: "gemini-2.5-flash" } });
    expect(mocks.generate.mock.calls[0]![0].contents).toHaveLength(2);
    expect(mocks.quota).toHaveBeenCalledTimes(1);
    expect(mocks.logWarn).toHaveBeenCalled();
  });
  it("continues without history after the bounded read timeout", async () => {
    const endpoint = await handler();
    vi.useFakeTimers();
    try {
      mocks.historyGet.mockImplementationOnce(() => new Promise(() => {}));
      const response = endpoint({} as never);
      await vi.advanceTimersByTimeAsync(5_000);
      await expect(response).resolves.toEqual({ attemptId: 'attempt-test', analysis: "<h3>Plan</h3>", ai: { provider: "gemini", model: "gemini-2.5-flash" } });
      expect(mocks.generate.mock.calls[0]![0].contents).toHaveLength(2);
      expect(mocks.quota).toHaveBeenCalledTimes(1);
    } finally {
      vi.useRealTimers();
    }
  });
  it("maps a Gemini failure to a safe provider error", async () => {
    mocks.generate.mockRejectedValueOnce(new Error("Provider unavailable"));
    await expect((await handler())({} as never)).rejects.toMatchObject({ statusCode: 502 });
    expect(mocks.logError).not.toHaveBeenCalled();
  });
});
