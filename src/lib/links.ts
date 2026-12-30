/** Which addresses in free text may be links: only `http` and `https`. */

const WEB_ADDRESS = /^https?:\/\//i;
/** Addresses a browser may run or open locally, and any other `scheme://`. */
const OTHER_ADDRESS = /^(javascript|data|vbscript|file):|^[a-z][a-z0-9+.-]*:\/\//i;
/** Ends at a control character too: Markdown allows none inside `<...>`. */
const WEB_ADDRESS_IN_TEXT = /(?<![a-z0-9+.-])https?:\/\/[^\s<>"\p{Cc}]+/giu;

const OPENING_BRACKETS: Record<string, string> = { ")": "(", "]": "[", "}": "{" };
const SENTENCE_PUNCTUATION = ".,;:!?'\u2019\u201d\u00bb\u2026";

const isSingleToken = (text: string) => !/\s/.test(text);

/** True when the text is one `http` or `https` address and nothing else. */
export function isWebAddress(text: string): boolean {
  return isSingleToken(text) && WEB_ADDRESS.test(text) && URL.canParse(text);
}

/** True when the text is nothing but an address that must not be saved. */
export function isUnsafeAddress(text: string): boolean {
  return isSingleToken(text) && !WEB_ADDRESS.test(text) && OTHER_ADDRESS.test(text);
}

export type TextPart = { text: string; href?: string };

/** Splits text into plain parts and links, to be rendered in order. */
export function splitLinks(text: string): TextPart[] {
  const parts: TextPart[] = [];
  let end = 0;
  for (const match of text.matchAll(WEB_ADDRESS_IN_TEXT)) {
    const href = withoutSentencePunctuation(match[0]);
    if (!URL.canParse(href)) continue;
    if (match.index > end) parts.push({ text: text.slice(end, match.index) });
    parts.push({ text: href, href });
    end = match.index + href.length;
  }
  if (end < text.length) parts.push({ text: text.slice(end) });
  return parts;
}

/** Drops trailing punctuation and unmatched brackets that belong to the surrounding sentence. */
function withoutSentencePunctuation(address: string): string {
  let result = address;
  for (;;) {
    const last = result.slice(-1);
    const opening = OPENING_BRACKETS[last];
    const unopened = opening && result.split(last).length > result.split(opening).length;
    if (!unopened && !SENTENCE_PUNCTUATION.includes(last)) return result;
    result = result.slice(0, -1);
  }
}
