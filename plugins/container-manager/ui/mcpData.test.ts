import { describe, expect, it, vi } from 'vitest';
import { collectLogs, containerRow, diskUsage, imageParts, logText, maskCommand, maskEnv, pull } from './mcpData';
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

it('maskCommand hides a credential given as an option', () => {
  expect(maskCommand('redis-server --requirepass s3cret --port 6380')).toBe('redis-server --requirepass •••••••• --port 6380');
  expect(maskCommand('app --db-password="a b" --token=x --token-file --verbose')).toBe('app --db-password=•••••••• --token=•••••••• --token-file --verbose');
  expect(maskCommand('postgres -c max_connections=200')).toBe('postgres -c max_connections=200');
  expect(maskCommand(undefined)).toBeUndefined();
});

describe('imageParts', () => {
  it.each([
    ['postgres', 'postgres', 'latest'],
    ['postgres:17', 'postgres', '17'],
    ['localhost:5000/app', 'localhost:5000/app', 'latest'],
    ['ghcr.io/org/app:1.2', 'ghcr.io/org/app', '1.2'],
    ['redis@sha256:ab', 'redis', 'sha256:ab'],
  ])('%s', (given, image, tag) => expect(imageParts(given)).toEqual({ image, tag }));
});

it('diskUsage lists the largest volumes, and does without what is missing', () => {
  expect(diskUsage({ ImageUsage: { TotalCount: 3, ActiveCount: 1, TotalSize: 30, Reclaimable: 20 } }, { a: 1, b: 5 })).toEqual({
    images: { count: 3, inUse: 1, bytes: 30, freeableBytes: 20 },
    containers: { count: 0, inUse: 0, bytes: 0, freeableBytes: 0 },
    volumes: { count: 0, inUse: 0, bytes: 0, freeableBytes: 0 },
    buildCache: { count: 0, inUse: 0, bytes: 0, freeableBytes: 0 },
    largestVolumes: [{ name: 'b', bytes: 5 }, { name: 'a', bytes: 1 }],
  });
});

describe('pull', () => {
  const conn = { id: 'c1', name: 'Local', socketPath: '/x' };

  it('reports about once a second, in numbers that go up', async () => {
    let t = 0;
    const progress = vi.fn();
    const imagePull = async (_c: unknown, _i: string, _t: string, onProgress: (p: { status: string; id?: string }) => void) => {
      onProgress({ status: 'Pulling from library/x', id: '17' });
      for (const id of ['a', 'b']) onProgress({ status: 'Downloading', id });
      t = 1_000;
      onProgress({ status: 'Pull complete', id: 'a' });
    };
    await pull({ imagePull }, conn, 'x', '17', { signal: new AbortController().signal, progress }, () => t);
    expect(progress.mock.calls).toEqual([[1, undefined, 'starting'], [2, undefined, '1 of 2 layers ready']]);
  });

  it('stops waiting when the client gives up', async () => {
    const client = new AbortController();
    const waiting = pull({ imagePull: () => new Promise(() => {}) }, conn, 'x', '17', { signal: client.signal, progress: () => {} });
    client.abort();
    await expect(waiting).rejects.toThrow('may still finish');
  });
});
