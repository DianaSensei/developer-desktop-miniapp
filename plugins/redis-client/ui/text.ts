/** One byte of a key or value that is not text; see sidecar/src/text.rs. */
const RAW_BYTE = /[\uF780-\uF7FF]/g;

export function hasRawBytes(s: string): boolean {
  return s.search(RAW_BYTE) !== -1;
}

/** For display only: raw bytes as `\xAC`. The string itself is what names the key. */
export function visibleText(s: string): string {
  return s.replace(RAW_BYTE, (c) => `\\x${(c.charCodeAt(0) - 0xf700).toString(16).toUpperCase()}`);
}
