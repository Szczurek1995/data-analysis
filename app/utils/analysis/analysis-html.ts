import { sanitizeHtml } from '../security/sanitize-html';
import { normalizeAnalysisTableMetrics } from './analysis-table-metrics';

/** Presentation-only copy: saved HTML and the sanitizer's allowlist remain unchanged. */
export function prepareAnalysisHtml(html: string): string {
  if (typeof document === 'undefined') return '';
  const parsed = new DOMParser().parseFromString(sanitizeHtml(html), 'text/html');
  for (const element of parsed.body.querySelectorAll('[class]')) element.removeAttribute('class');
  for (const table of parsed.body.querySelectorAll('table')) {
    normalizeAnalysisTableMetrics(table);
    const wrapper = parsed.createElement('div');
    wrapper.className = 'analysis-table-scroll';
    wrapper.tabIndex = 0;
    wrapper.setAttribute('role', 'region');
    wrapper.setAttribute('aria-label', table.querySelector('caption')?.textContent?.trim() || 'Training plan table');
    table.replaceWith(wrapper);
    wrapper.append(table);
  }
  return parsed.body.innerHTML;
}
