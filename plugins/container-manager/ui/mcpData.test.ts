import { describe, expect, it, vi } from 'vitest';
import { collectLogs, containerRow, logText, maskEnv } from './mcpData';
import type { LogLine } from './types';

it('maskEnv hides what looks like a credential and nothing else', () => {
  expect(maskEnv([
    'POSTGRES_PASSWORD=pw', 'API_KEY=k', 'AWS_SECRET_ACCESS_KEY=s', 'GITHUB_TOKEN=t', 'DATABASE_URL=postgres://app:pw@db:5432/app',
    'POSTGRES_PASSWORD_FILE=/run/secrets/pg', 'PATH=/bin', 'KEYCLOAK_PORT=8080', 'EMPTY_PASSWORD=', 'HOME_PAGE=https://example.com/a',
  ])).toEqual([
    'POSTGRES_PASSWORD=••••••••', 'API_KEY=••••••••', 'AWS_SECRET_ACCESS_KEY=••••••••', 'GITHUB_TOKEN=••••••••', 'DATABASE_URL=postgres://app:••••••••@db:5432/app',
    'POSTGRES_PASSWORD_FILE=/run/secrets/pg', 'PATH=/bin', 'KEYCLOAK_PORT=8080', 'EMPTY_PASSWORD=', 'HOME_PAGE=https://example.com/a',
  ]);
});

it('containerRow keeps what tells containers apart', () => {
  expect(containerRow({
    Id: 'abcdef0123456789', Names: ['/shop-web-1'], Image: 'nginx', State: 'running', Status: 'Up',
    // IPv4 and IPv6 bindings of one port.
    Ports: [{ IP: '0.0.0.0', PrivatePort: 80, PublicPort: 8080, Type: 'tcp' }, { IP: '::', PrivatePort: 80, PublicPort: 8080, Type: 'tcp' }, { PrivatePort: 443, Type: 'tcp' }],
    Labels: { 'com.docker.compose.project': 'shop', 'com.docker.compose.service': 'web', other: 'x' },
  })).toEqual({
    id: 'abcdef012345', name: 'shop-web-1', image: 'nginx', state: 'running', status: 'Up',
    ports: ['8080->80/tcp', '443/tcp'], networks: [], composeProject: 'shop', composeService: 'web',
  });
});

describe('logs', () => {
  const o = { containerId: 'c', tail: '100', since: 0, until: 0, timestamps: false };
  const config = { id: 'c1', name: 'Local', socketPath: '/s' };

  it('ends once nothing more comes, and stops the stream', async () => {
    const stop = vi.fn(async () => {});
    const lines = await collectLogs({
      logsStart: async (...a) => {
        a[6]({ stream: 'stdout', message: 'one' });
        setTimeout(() => a[6]({ stream: 'stderr', message: 'two' }), 50);
        return { stop };
      },
    }, config, o);
    expect(lines.map((l) => l.message)).toEqual(['one', 'two']);
    expect(stop).toHaveBeenCalledTimes(1);
  });

  it('says why there is no log', async () => {
    await expect(collectLogs({ logsStart: async () => { throw new Error('No such container'); } }, config, o)).rejects.toThrow('No such container');
  });

  it('is text, filtered, and keeps the newest when it is long', () => {
    const lines: LogLine[] = [{ stream: 'stdout', message: 'GET /a\n' }, { stream: 'stderr', message: 'Boom', timestamp: 'T1' }];
    expect(logText(lines)).toEqual({ log: 'GET /a\nstderr| T1 Boom', lines: 2 });
    expect(logText(lines, 'boom')).toEqual({ log: 'stderr| T1 Boom', lines: 1 });
    const long = logText(Array.from({ length: 100 }, (_, i) => ({ stream: 'stdout', message: `${i} ${'x'.repeat(1_000)}` })));
    expect(long.log.endsWith(`99 ${'x'.repeat(1_000)}`)).toBe(true);
    expect(long.olderLinesLeftOut).toBeGreaterThan(30);
  });
});
