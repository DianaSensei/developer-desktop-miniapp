/** What a refused promise says, for showing to the user: without the HTTP
 *  status and the 64-character ids that Docker puts around the reason. */
export const reasonOf = (e: unknown) => String(e instanceof Error ? e.message : e)
  .replace(/Docker responded with status code \d+: /, '')
  .replace(/ \([0-9a-f]{64}\)/g, '');

/**
 * One line about an action that ran on several items: how many failed, which
 * ones, and the first reason. Null when all of them worked.
 */
export function bulkFailure(results: PromiseSettledResult<unknown>[], names: string[]): string | null {
  const failed = results.flatMap((r, i) => (r.status === 'rejected' ? [{ name: names[i], reason: reasonOf(r.reason) }] : []));
  if (failed.length === 0) return null;
  const shown = failed.slice(0, 3).map((f) => f.name).join(', ');
  const more = failed.length > 3 ? ` and ${failed.length - 3} more` : '';
  return `${failed.length} of ${results.length} failed (${shown}${more}): ${failed[0].reason}`;
}
