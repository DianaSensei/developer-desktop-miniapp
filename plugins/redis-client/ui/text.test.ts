import { describe, expect, it } from 'vitest';
import { hasRawBytes, visibleText } from './text';

describe('raw bytes', () => {
  it('are written out, text is left alone', () => {
    expect(visibleText('\uF7AC\uF7ED\u0005key')).toBe('\\xAC\\xED\u0005key');
    expect(visibleText('khoá:1')).toBe('khoá:1');
    expect(hasRawBytes('a\uF780')).toBe(true);
    // Asked twice: a global regex must not remember where it was.
    expect(hasRawBytes('a\uF780')).toBe(true);
    expect(hasRawBytes('khoá')).toBe(false);
  });
});
