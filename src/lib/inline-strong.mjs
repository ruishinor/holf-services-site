/**
 * Split a value into plain and strongly emphasised segments using one narrow
 * Markdown-like rule: text enclosed by matching ** markers is strong.
 * Unmatched markers remain literal text. HTML is never parsed or accepted.
 *
 * @param {unknown} value
 * @returns {Array<{ text: string, strong: boolean }>}
 */
export function parseInlineStrong(value) {
  const text = String(value ?? '');
  const segments = [];
  let cursor = 0;

  while (cursor < text.length) {
    const start = text.indexOf('**', cursor);

    if (start === -1) {
      segments.push({ text: text.slice(cursor), strong: false });
      break;
    }

    const end = text.indexOf('**', start + 2);

    if (end === -1) {
      segments.push({ text: text.slice(cursor), strong: false });
      break;
    }

    if (start > cursor) {
      segments.push({ text: text.slice(cursor, start), strong: false });
    }

    if (end === start + 2) {
      segments.push({ text: '****', strong: false });
    } else {
      segments.push({ text: text.slice(start + 2, end), strong: true });
    }

    cursor = end + 2;
  }

  return segments;
}

/**
 * Remove only matched ** formatting markers while preserving their text.
 * Useful for metadata, alt text and accessible names that cannot contain HTML.
 *
 * @param {unknown} value
 * @returns {string}
 */
export function stripInlineStrong(value) {
  return parseInlineStrong(value).map((segment) => segment.text).join('');
}
