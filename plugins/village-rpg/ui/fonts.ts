/**
 * Monospace stack for all game text. Every listed font has full Vietnamese
 * coverage (stacked diacritics such as "ỗ", "ồ", "ậ"). The generic
 * `monospace` fallback on many Linux desktops is DejaVu Sans Mono, which lacks
 * them and draws "Gỗ" as "Gô˜" — so it must come last, after fonts that work:
 * SF Mono/Menlo (macOS), Consolas (Windows), JetBrains Mono, Liberation Mono,
 * Noto Sans Mono, FreeMono (Linux).
 */
export const GAME_MONO =
  'ui-monospace, "SF Mono", SFMono-Regular, Menlo, Consolas, "JetBrains Mono", "Liberation Mono", "Noto Sans Mono", FreeMono, monospace';
