// @vitest-environment jsdom
import { describe, expect, it } from "vitest";
import { sanitizeHtml } from "../../../app/utils/security/sanitize-html";

describe("Analysis HTML sanitization", () => {
  it("removes scripts and event handlers while preserving the plan table", () => {
    const clean = sanitizeHtml('<h3 onclick="alert(1)">Plan</h3><script>alert(1)</script><img src=x onerror="alert(1)"><table><tbody><tr><td>Easy run</td></tr></tbody></table>');
    const host = document.createElement("div");
    host.innerHTML = clean;
    expect(host.querySelector("script, img, [onclick], [onerror]")).toBeNull();
    expect(host.querySelector("td")?.textContent).toBe("Easy run");
  });
  it.each(["javascript:alert(1)", "data:text/html,<script>alert(1)</script>", "vbscript:msgbox(1)"])("removes unsafe URL %s", (url) => {
    const host = document.createElement("div");
    host.innerHTML = sanitizeHtml(`<a href="${url}">link</a>`);
    expect(host.querySelector("a")?.hasAttribute("href")).toBe(false);
  });
  it("keeps permitted text, classes and HTTPS links", () => {
    const host = document.createElement("div");
    host.innerHTML = sanitizeHtml('<p class="font-bold">Polski plan</p><a href="https://example.com">link</a>');
    expect(host.querySelector("p")?.textContent).toBe("Polski plan");
    expect(host.querySelector("p")?.className).toBe("font-bold");
    expect(host.querySelector("a")?.getAttribute("href")).toBe("https://example.com");
  });
  it('preserves table structure and link metadata without accepting unsafe URLs', () => {
    const host = document.createElement('div');
    host.innerHTML = sanitizeHtml('<table><tbody><tr><th scope="row" rowspan="2">Day</th><td colspan="2">Plan</td></tr></tbody></table><a href="javascript:evil()" target="_blank" rel="noopener">link</a>');
    expect(host.querySelector('th')?.getAttribute('scope')).toBe('row');
    expect(host.querySelector('th')?.getAttribute('rowspan')).toBe('2');
    expect(host.querySelector('td')?.getAttribute('colspan')).toBe('2');
    expect(host.querySelector('a')?.getAttribute('target')).toBe('_blank');
    expect(host.querySelector('a')?.getAttribute('rel')).toBe('noopener');
    expect(host.querySelector('a')?.hasAttribute('href')).toBe(false);
  });

});
