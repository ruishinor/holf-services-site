/**
 * Split a value into plain, strong and emphasised segments using narrow
 * Markdown-like rules: **text** is strong and *text* is emphasis.
 * Unmatched markers remain literal text. HTML is never parsed or accepted.
 *
 * @param {unknown} value
 * @returns {Array<{ text: string, strong: boolean, emphasis?: boolean }>}
 */
export function parseInlineStrong(value) {
  const text = String(value ?? '');
  const segments = [];
  let cursor = 0;

  while (cursor < text.length) {
    const strongStart = text.indexOf('**', cursor);
    const emphasisStart = text.indexOf('*', cursor);

    let start = -1;
    let marker = '';
    let strong = false;

    if (strongStart !== -1 && (emphasisStart === -1 || strongStart <= emphasisStart)) {
      start = strongStart;
      marker = '**';
      strong = true;
    } else if (emphasisStart !== -1) {
      start = emphasisStart;
      marker = '*';
    }

    if (start === -1) {
      segments.push({ text: text.slice(cursor), strong: false });
      break;
    }

    const end = text.indexOf(marker, start + marker.length);

    if (end === -1) {
      segments.push({ text: text.slice(cursor), strong: false });
      break;
    }

    if (start > cursor) {
      segments.push({ text: text.slice(cursor, start), strong: false });
    }

    if (end === start + marker.length) {
      segments.push({
        text: marker + marker,
        strong: false
      });
    } else if (strong) {
      segments.push({
        text: text.slice(start + marker.length, end),
        strong: true
      });
    } else {
      segments.push({
        text: text.slice(start + marker.length, end),
        strong: false,
        emphasis: true
      });
    }

    cursor = end + marker.length;
  }

  return segments;
}

/**
 * Remove matched inline-formatting markers while preserving their text.
 * Useful for metadata, alt text and accessible names that cannot contain HTML.
 *
 * @param {unknown} value
 * @returns {string}
 */
export function stripInlineStrong(value) {
  return parseInlineStrong(value).map((segment) => segment.text).join('');
}
