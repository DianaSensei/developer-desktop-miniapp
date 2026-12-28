/** Enter in a one-line field submits its form; in a text area it is a new line,
 *  and while an input method is composing it picks the word. */
export function isSubmitKey(e: { key: string; target: EventTarget; nativeEvent: { isComposing: boolean } }): boolean {
  return e.key === 'Enter' && !e.nativeEvent.isComposing && e.target instanceof HTMLInputElement;
}
