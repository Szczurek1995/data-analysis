// @vitest-environment jsdom
import { describe, expect, it } from 'vitest';
import { prepareAnalysisHtml } from '../../../app/utils/analysis/analysis-html';

describe('Analysis reader HTML', () => {
  it('normalizes mixed plan targets for every sport while preserving intervals, pace and stored HTML', () => {
    const original = '<table><thead><tr><th>Dyscyplina</th><th>Opis</th><th>Dystans</th><th>Czas</th><th>Tempo</th></tr></thead><tbody><tr><td>Bieg</td><td>4 × 1000 m, przerwa 70 s</td><td>8000</td><td>70 min</td><td>5:00/km</td></tr><tr><td>Pływanie</td><td>4 × 50 m</td><td><strong>1000 m</strong></td><td>30 minut</td><td>2:00/100 m</td></tr><tr><td>Pływanie</td><td>Technika</td><td>0,4 km</td><td>4200 s</td><td>—</td></tr></tbody></table>';
    const host = document.createElement('div'); host.innerHTML = prepareAnalysisHtml(original);
    const cells = [...host.querySelectorAll('tbody tr')].map(row => [...row.querySelectorAll('td')].map(cell => cell.textContent?.replaceAll('\u00A0', ' ')));
    expect(cells).toEqual([
      ['Bieg', '4 × 1000 m, przerwa 70 s', '8 km', '1h 10min', '5:00/km'],
      ['Pływanie', '4 × 50 m', '1 km', '30min', '2:00/100 m'],
      ['Pływanie', 'Technika', '400 m', '1h 10min', '—'],
    ]);
    expect(original).toContain('<strong>1000 m</strong>');
    expect(original).toContain('70 min');
    const repeated = document.createElement('div'); repeated.innerHTML = prepareAnalysisHtml(host.innerHTML);
    expect(repeated.querySelector('table')?.innerHTML).toBe(host.querySelector('table')?.innerHTML);
  });
  it('reads units from headers, clock durations and decimal numbers without leaving misleading unit labels', () => {
    const host = document.createElement('div');
    host.innerHTML = prepareAnalysisHtml('<table><tr><th>Distance [km]</th><th>Duration (min)</th></tr><tr><td>1.5</td><td>70</td></tr><tr><td>0.5</td><td>01:10:00</td></tr><tr><td>8 000 m</td><td>1 h 10 min</td></tr></table>');
    expect([...host.querySelectorAll('th')].map(cell => cell.textContent)).toEqual(['Distance', 'Duration']);
    expect([...host.querySelectorAll('td')].map(cell => cell.textContent?.replaceAll('\u00A0', ' '))).toEqual(['1,5 km', '1h 10min', '500 m', '1h 10min', '8 km', '1h 10min']);
  });
  it('leaves unknown targets, merged cells, unrelated columns and prose intact', () => {
    const host = document.createElement('div');
    host.innerHTML = prepareAnalysisHtml('<p>70 min i 1000 m</p><table><tr><th>Opis</th><th>Dystans</th><th>Czas</th></tr><tr><td>1000 m</td><td>—</td><td>według samopoczucia</td></tr><tr><td colspan="3">4 × 1000 m przez 70 min</td></tr></table>');
    expect(host.querySelector('p')?.textContent).toBe('70 min i 1000 m');
    expect([...host.querySelectorAll('td')].map(cell => cell.textContent)).toEqual(['1000 m', '—', 'według samopoczucia', '4 × 1000 m przez 70 min']);
  });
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
