// Reading a few messages for rabbit_peek_messages, apart from the bridge so
// that it can be tested without one.

import { clip } from '@/lib/mcp';
import type { ConsumedMessage, RabbitApi } from './types';

const MAX_PAYLOAD = 10_000;
/** A queue with fewer messages than asked for: stop when none came for this long. */
const QUIET_MS = 700;

/** Messages return to the queue once the consumer is stopped, unacknowledged. */
export async function peek(api: Pick<RabbitApi, 'consumeStart'>, configId: string, queue: string, limit: number, signal?: AbortSignal) {
  const messages: ConsumedMessage[] = [];
  let done = () => {};
  let quiet: ReturnType<typeof setTimeout> | undefined;
  const finished = new Promise<void>((resolve) => {
    done = resolve;
  });
  const wait = () => {
    clearTimeout(quiet);
    quiet = setTimeout(done, QUIET_MS);
  };

  signal?.addEventListener('abort', () => done(), { once: true });
  const subscription = await api.consumeStart({ configId, queue, ackMode: 'peek', prefetch: limit }, (message) => {
    if (messages.length < limit) messages.push(message);
    if (messages.length >= limit) done();
    else wait();
  });
  if (signal?.aborted) done();
  if (messages.length < limit) wait();
  await finished;
  clearTimeout(quiet);
  await subscription.stop();
  return messages.map(({ deliveryTag: _tag, payload, ...rest }) => ({ ...rest, payload: clip(payload, MAX_PAYLOAD) }));
}
