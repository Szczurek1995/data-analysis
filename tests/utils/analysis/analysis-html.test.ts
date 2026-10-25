// @vitest-environment jsdom
import { describe, expect, it } from 'vitest';
import { prepareAnalysisHtml } from '../../../app/utils/analysis/analysis-html';

describe('Analysis reader HTML', () => {
  it('removes generated presentation classes without changing stored content or table structure', () => {
    const original = '<h3 class="bg-white fixed text-red-500">Plan</h3><table class="w-[2000px]"><caption>Tydzień 1</caption><tbody><tr><td colspan="2" class="bg-gray-100">Bieg spokojny</td></tr></tbody></table>';
    const host = document.createElement('div');
    host.innerHTML = prepareAnalysisHtml(original);
    expect(host.querySelector('h3')?.hasAttribute('class')).toBe(false);
    expect(host.querySelector('td')?.hasAttribute('class')).toBe(false);
    expect(host.querySelector('td')?.getAttribute('colspan')).toBe('2');
    expect(host.querySelector('td')?.textContent).toBe('Bieg spokojny');
    const wrapper = host.querySelector('.analysis-table-scroll');
    expect(wrapper?.getAttribute('tabindex')).toBe('0');
    expect(wrapper?.getAttribute('role')).toBe('region');
    expect(wrapper?.getAttribute('aria-label')).toBe('Tydzień 1');
    expect(wrapper?.querySelector('table')).not.toBeNull();
    expect(original).toContain('bg-gray-100');
  });
  it('retains sanitization against scripts, events, inline styles and dangerous URLs', () => {
    const host = document.createElement('div');
    host.innerHTML = prepareAnalysisHtml('<p onclick="evil()" style="position:fixed">Plan</p><script>evil()</script><img src=x onerror=evil()><a href="javascript:evil()">link</a><table><tbody><tr><td onmouseover="evil()">Run</td></tr></tbody></table>');
    expect(host.querySelector('script,img,[onclick],[style],[onmouseover]')).toBeNull();
    expect(host.querySelector('a')?.hasAttribute('href')).toBe(false);
    expect(host.querySelector('.analysis-table-scroll')?.getAttribute('aria-label')).toBe('Training plan table');
  });
  it.each(['data:text/html,evil', 'vbscript:evil()'])('removes unsafe link %s', href => {
    const host = document.createElement('div');
    host.innerHTML = prepareAnalysisHtml('<a href="' + href + '">link</a>');
    expect(host.querySelector('a')?.hasAttribute('href')).toBe(false);
  });
  it('preserves headings, lists and safe links, including an empty analysis', () => {
    expect(prepareAnalysisHtml('')).toBe('');
    const host = document.createElement('div');
    host.innerHTML = prepareAnalysisHtml('<h3>Forma</h3><ul><li>Odpoczynek</li></ul><a href="https://example.com">Źródło</a>');
    expect(host.querySelector('li')?.textContent).toBe('Odpoczynek');
    expect(host.querySelector('a')?.getAttribute('href')).toBe('https://example.com');
  });
});
