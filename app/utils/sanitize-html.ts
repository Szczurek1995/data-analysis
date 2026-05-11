/**
 * Lightweight HTML sanitizer to prevent XSS from AI-generated content.
 * Allows only safe HTML tags and attributes (Tailwind classes, basic formatting).
 * 
 * This replaces the need for DOMPurify in environments where it can't be installed.
 */

const ALLOWED_TAGS = new Set([
  // Structure
  'div', 'span', 'p', 'br', 'hr',
  // Headings
  'h1', 'h2', 'h3', 'h4', 'h5', 'h6',
  // Text formatting
  'b', 'strong', 'i', 'em', 'u', 'small', 'mark', 'sub', 'sup',
  // Lists
  'ul', 'ol', 'li',
  // Tables
  'table', 'thead', 'tbody', 'tfoot', 'tr', 'th', 'td', 'caption', 'colgroup', 'col',
  // Misc
  'blockquote', 'pre', 'code', 'a', 'img',
]);

const ALLOWED_ATTRIBUTES = new Set([
  'class', 'id', 'href', 'target', 'rel',
  'src', 'alt', 'width', 'height',
  'colspan', 'rowspan', 'scope',
]);

/** Attributes that can contain URLs — we validate them */
const URL_ATTRIBUTES = new Set(['href', 'src']);

/** Only allow these URL protocols */
const SAFE_PROTOCOLS = ['http:', 'https:', 'mailto:'];

function isSafeUrl(value: string): boolean {
  try {
    const url = new URL(value, 'https://placeholder.local');
    return SAFE_PROTOCOLS.includes(url.protocol);
  } catch {
    // Relative URLs are fine
    return !value.trim().toLowerCase().startsWith('javascript:');
  }
}

/**
 * Sanitizes HTML string by removing dangerous tags, attributes, and scripts.
 * Keeps only safe structural/formatting HTML suitable for rendering training plans.
 */
export function sanitizeHtml(dirty: string): string {
  if (!dirty || typeof dirty !== 'string') return '';

  // Remove script/style tags and their content entirely
  let clean = dirty
    .replace(/<script\b[^<]*(?:(?!<\/script>)<[^<]*)*<\/script>/gi, '')
    .replace(/<style\b[^<]*(?:(?!<\/style>)<[^<]*)*<\/style>/gi, '')
    .replace(/<!--[\s\S]*?-->/g, '');

  // Remove event handlers (on*="...")
  clean = clean.replace(/\s+on\w+\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]*)/gi, '');

  // Process tags: keep allowed, strip others
  clean = clean.replace(/<\/?([a-z][a-z0-9]*)\b([^>]*)?\/?>/gi, (match, tag, attrs) => {
    const tagLower = tag.toLowerCase();

    if (!ALLOWED_TAGS.has(tagLower)) {
      return ''; // Strip disallowed tags entirely
    }

    // It's a closing tag
    if (match.startsWith('</')) {
      return `</${tagLower}>`;
    }

    // Parse and filter attributes
    const safeAttrs: string[] = [];
    if (attrs) {
      const attrRegex = /([a-z][a-z0-9-]*)\s*=\s*(?:"([^"]*)"|'([^']*)'|(\S+))/gi;
      let attrMatch;
      while ((attrMatch = attrRegex.exec(attrs)) !== null) {
        const attrName = attrMatch[1].toLowerCase();
        const attrValue = attrMatch[2] ?? attrMatch[3] ?? attrMatch[4] ?? '';

        if (!ALLOWED_ATTRIBUTES.has(attrName)) continue;

        // Validate URL attributes
        if (URL_ATTRIBUTES.has(attrName) && !isSafeUrl(attrValue)) continue;

        safeAttrs.push(`${attrName}="${attrValue.replace(/"/g, '&quot;')}"`);
      }
    }

    // Force target="_blank" links to have rel="noopener noreferrer"
    if (tagLower === 'a') {
      const hasTarget = safeAttrs.some(a => a.startsWith('target='));
      if (hasTarget) {
        const hasRel = safeAttrs.some(a => a.startsWith('rel='));
        if (!hasRel) {
          safeAttrs.push('rel="noopener noreferrer"');
        }
      }
    }

    const selfClosing = match.endsWith('/>') ? ' /' : '';
    const attrStr = safeAttrs.length > 0 ? ' ' + safeAttrs.join(' ') : '';
    return `<${tagLower}${attrStr}${selfClosing}>`;
  });

  return clean;
}
