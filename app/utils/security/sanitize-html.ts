import DOMPurify from "dompurify";

const ALLOWED_TAGS = [
  "div", "span", "p", "br", "hr", "h1", "h2", "h3", "h4", "h5", "h6",
  "b", "strong", "i", "em", "u", "small", "mark", "sub", "sup",
  "ul", "ol", "li", "table", "thead", "tbody", "tfoot", "tr", "th", "td",
  "caption", "colgroup", "col", "blockquote", "pre", "code", "a",
];

const ALLOWED_ATTRIBUTES = [
  "class", "href", "target", "rel", "colspan", "rowspan", "scope",
];

/** Sanitizes model output before it is inserted with v-html. */
export function sanitizeHtml(dirty: string): string {
  if (!dirty || typeof dirty !== "string") return "";

  return DOMPurify.sanitize(dirty, {
    ALLOWED_TAGS,
    ALLOWED_ATTR: ALLOWED_ATTRIBUTES,
    ALLOW_DATA_ATTR: false,
    // These already-allowed attributes contain structure or link metadata, not URLs.
    ADD_URI_SAFE_ATTR: ["colspan", "rowspan", "scope", "target", "rel"],
    ALLOWED_URI_REGEXP: /^(?:(?:https?|mailto):|\/)/i,
  });
}