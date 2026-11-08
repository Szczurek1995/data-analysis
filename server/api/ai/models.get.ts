import { requireStravaUser } from '../../utils/strava-user';
import { aiCatalog } from '../../utils/ai-models';

export default defineEventHandler(async event => {
  await requireStravaUser(event);
  setHeader(event, 'Cache-Control', 'no-store');
  return aiCatalog.list(useRuntimeConfig());
});
