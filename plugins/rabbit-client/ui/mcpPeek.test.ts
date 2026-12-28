import { describe, expect, it, vi } from 'vitest';
import { peek } from './mcpPeek';
import type { ConsumedMessage } from './types';

const message = (payload: string): ConsumedMessage => ({
  payload, exchange: '', routingKey: 'q', redelivered: false, deliveryTag: 1, correlationId: null, contentType: null, messageId: null, headers: {},
});

function queueWith(payloads: string[]) {
  const stop = vi.fn(async () => {});
  const consumeStart = vi.fn(async (_args: unknown, onMessage: (m: ConsumedMessage) => void) => {
    payloads.forEach((p) => onMessage(message(p)));
    return { stop };
  });
  return { api: { consumeStart }, stop };
}

describe('peek', () => {
  it('takes no more than asked for, acknowledges nothing and stops', async () => {
    const { api, stop } = queueWith(['a', 'b', 'c']);
    const got = await peek(api, 'c1', 'q', 2);
    expect(got.map((m) => m.payload)).toEqual(['a', 'b']);
    expect(got[0]).not.toHaveProperty('deliveryTag');
    expect(api.consumeStart.mock.calls[0][0]).toEqual({ configId: 'c1', queue: 'q', ackMode: 'peek', prefetch: 2 });
    expect(stop).toHaveBeenCalledTimes(1);
  });

  it('answers when a queue has fewer, or none', async () => {
    expect(await peek(queueWith(['a']).api, 'c1', 'q', 5)).toHaveLength(1);
    expect(await peek(queueWith([]).api, 'c1', 'q', 5)).toEqual([]);
  });

  it('lets go of the queue at once when the client gives up', async () => {
    const { api, stop } = queueWith([]);
    const client = new AbortController();
    client.abort();
    const started = Date.now();
    expect(await peek(api, 'c1', 'q', 5, client.signal)).toEqual([]);
    expect(Date.now() - started).toBeLessThan(500);
    expect(stop).toHaveBeenCalledTimes(1);
  });

  it('passes on why it could not start', async () => {
    await expect(peek({ consumeStart: async () => { throw new Error('no queue'); } }, 'c1', 'q', 5)).rejects.toThrow('no queue');
  });
});
