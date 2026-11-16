import { createError, type H3Event } from 'h3';

export function analysisCancellationError() {
  return createError({ statusCode: 499, statusMessage: 'Analysis cancelled.', data: { code: 'analysis_cancelled' } });
}

/** Abort provider work when the caller closes an unfinished HTTP response. */
export function analysisRequestCancellation(event: H3Event) {
  const controller = new AbortController();
  const response = event.node?.res;
  function onClose() {
    if (response && !response.writableEnded) controller.abort(analysisCancellationError());
  }
  response?.once('close', onClose);
  if (response?.destroyed) onClose();
  return { signal: controller.signal, dispose: () => response?.off('close', onClose) };
}
