import type { Firestore } from 'firebase-admin/firestore';
import { createLogger } from './logger';

export const MAX_PREVIOUS_ANALYSIS_LENGTH = 8_000;
const log = createLogger('analysis-history');

export function previousAnalysisText(value: unknown): string {
  if (typeof value !== 'string') return '';
  return value
    .replace(/<!--[\s\S]*?-->/g, ' ')
    .replace(/<(script|style)\b[^>]*>[\s\S]*?<\/\1\s*>/gi, ' ')
    .replace(/<[^>]*>/g, ' ')
    .replace(/&(#x[0-9a-f]+|#\d+|amp|lt|gt|quot|apos|nbsp);/gi, (entity, code: string) => {
      const named: Record<string, string> = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ' };
      if (!code.startsWith('#')) return named[code.toLowerCase()] ?? entity;
      const point = code.toLowerCase().startsWith('#x') ? Number.parseInt(code.slice(2), 16) : Number.parseInt(code.slice(1), 10);
      return point > 0 && point <= 0x10FFFF && !(point >= 0xD800 && point <= 0xDFFF)
        ? String.fromCodePoint(point) : ' ';
    })
    .replace(/\s+/g, ' ')
    .trim();
}

export async function loadPreviousAnalysis(db: Firestore, uid: string) {
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    const snapshot = await Promise.race([
      db.collection(`users/${uid}/analyses`).orderBy('date', 'desc').limit(1).get(),
      new Promise<never>((_, reject) => {
        timer = setTimeout(() => reject(new Error('History read timed out')), 5_000);
      }),
    ]);
    const data = snapshot.docs[0]?.data();
    const text = previousAnalysisText(data?.analysis);
    if (!text) return null;
    const date = typeof data?.date === 'string' && Number.isFinite(Date.parse(data.date))
      ? new Date(data.date).toISOString() : null;
    return { date, text: text.slice(0, MAX_PREVIOUS_ANALYSIS_LENGTH), truncated: text.length > MAX_PREVIOUS_ANALYSIS_LENGTH };
  } catch {
    // Do not log plan contents or fail an otherwise valid analysis request.
    log.warn('Previous analysis unavailable; generating without history');
    return null;
  } finally {
    clearTimeout(timer);
  }
}