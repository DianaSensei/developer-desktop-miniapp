import { parseSave, serializeSave, type SaveData } from './model';
import { AuthError, NetworkError, SaveConflictError, type SaveRepository } from './repository';

export type FetchFn = (input: string, init?: RequestInit) => Promise<Response>;

/** Goods by item key ("crop:turnip:2", "res:log", "gold"…) → count. */
export type Goods = Record<string, number>;

export interface TradeOffer {
  id: string;
  seller: string;
  give: Goods;
  want: Goods;
  createdAt: string;
}

/** A trade the server refused (offer gone, bad goods, too many offers). */
export class TradeError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'TradeError';
  }
}

/**
 * Small client for the game server's HTTP API (reference implementation:
 * `plugins/village-rpg/server/server.mjs`). All traffic goes through
 * `sdk.http.fetch`, so the host enforces the manifest's `hosts` allowlist.
 *
 *   POST /api/register  {username, password}            → {token, username}
 *   POST /api/login     {username, password}            → {token, username}
 *   GET  /api/save                                       → {save} | 404
 *   PUT  /api/save      {save, expectedRevision}         → {save} | 409 {save}
 *   GET  /api/trades                                     → {username, offers}
 *   POST /api/trades    {give, want}                     → {offer}
 *   POST /api/trades/accept | cancel  {id}               → {offer} | 409
 *   POST /api/mail/claim                                 → {goods}
 */
export class GameApi {
  readonly baseUrl: string;

  constructor(
    baseUrl: string,
    private readonly fetchFn: FetchFn,
    private token: string | null = null,
  ) {
    this.baseUrl = normalizeServerUrl(baseUrl);
  }

  get signedIn(): boolean {
    return this.token !== null;
  }

  async register(username: string, password: string): Promise<string> {
    return this.authenticate('register', username, password);
  }

  async login(username: string, password: string): Promise<string> {
    return this.authenticate('login', username, password);
  }

  private async authenticate(kind: 'register' | 'login', username: string, password: string): Promise<string> {
    const res = await this.request(`/api/${kind}`, {
      method: 'POST',
      body: JSON.stringify({ username, password }),
    });
    if (res.status === 401) throw new AuthError('Wrong username or password.');
    if (res.status === 409) throw new AuthError('That username is already taken.');
    const body = await this.json(res);
    if (typeof body.token !== 'string') throw new NetworkError('Server did not return a session token.');
    this.token = body.token;
    return body.token;
  }

  async getSave(): Promise<SaveData | null> {
    const res = await this.request('/api/save', { method: 'GET' }, true);
    if (res.status === 404) return null;
    const body = await this.json(res);
    return parseSave(body.save);
  }

  async putSave(save: SaveData, expectedRevision: number): Promise<SaveData> {
    const res = await this.request(
      '/api/save',
      { method: 'PUT', body: `{"expectedRevision":${expectedRevision},"save":${serializeSave(save)}}` },
      true,
    );
    if (res.status === 409) {
      const body = await res.json().catch(() => ({}));
      throw new SaveConflictError(parseSave(body.save));
    }
    const body = await this.json(res);
    return parseSave(body.save);
  }

  async listTrades(): Promise<{ username: string; offers: TradeOffer[] }> {
    const body = await this.json(await this.request('/api/trades', { method: 'GET' }, true));
    return { username: String(body.username), offers: (body.offers as TradeOffer[]) ?? [] };
  }

  async postTrade(give: Goods, want: Goods): Promise<TradeOffer> {
    const res = await this.request('/api/trades', { method: 'POST', body: JSON.stringify({ give, want }) }, true);
    return (await this.tradeJson(res)).offer as TradeOffer;
  }

  async acceptTrade(id: string): Promise<TradeOffer> {
    const res = await this.request('/api/trades/accept', { method: 'POST', body: JSON.stringify({ id }) }, true);
    return (await this.tradeJson(res)).offer as TradeOffer;
  }

  async cancelTrade(id: string): Promise<TradeOffer> {
    const res = await this.request('/api/trades/cancel', { method: 'POST', body: JSON.stringify({ id }) }, true);
    return (await this.tradeJson(res)).offer as TradeOffer;
  }

  /** Takes everything waiting in this account's mailbox (empties it on the server). */
  async claimMail(): Promise<Goods> {
    const body = await this.json(await this.request('/api/mail/claim', { method: 'POST' }, true));
    return (body.goods as Goods) ?? {};
  }

  /** 4xx from a trade call is the server saying no: surface its reason as a TradeError. */
  private async tradeJson(res: Response): Promise<Record<string, unknown>> {
    if (res.status >= 400 && res.status < 500) {
      const body = (await res.json().catch(() => ({}))) as { error?: string };
      throw new TradeError(body.error ?? `server answered ${res.status}`);
    }
    return this.json(res);
  }

  private async request(path: string, init: RequestInit, auth = false): Promise<Response> {
    const headers: Record<string, string> = { 'Content-Type': 'application/json' };
    if (auth) {
      if (!this.token) throw new AuthError();
      headers.Authorization = `Bearer ${this.token}`;
    }
    let res: Response;
    try {
      res = await this.fetchFn(this.baseUrl + path, { ...init, headers });
    } catch (e) {
      throw new NetworkError(`Could not reach ${this.baseUrl}: ${e instanceof Error ? e.message : String(e)}`);
    }
    if (auth && res.status === 401) {
      this.token = null;
      throw new AuthError();
    }
    return res;
  }

  private async json(res: Response): Promise<Record<string, unknown>> {
    if (!res.ok) {
      const text = await res.text().catch(() => '');
      throw new NetworkError(`Server answered ${res.status}${text ? `: ${text.slice(0, 200)}` : ''}`);
    }
    try {
      return (await res.json()) as Record<string, unknown>;
    } catch {
      throw new NetworkError('Server sent a response that is not JSON.');
    }
  }
}

/** "localhost:8787/" → "http://localhost:8787". Throws on anything unusable. */
export function normalizeServerUrl(input: string): string {
  const trimmed = input.trim().replace(/\/+$/, '');
  const withScheme = /^https?:\/\//i.test(trimmed) ? trimmed : `http://${trimmed}`;
  const url = new URL(withScheme);
  return `${url.protocol}//${url.host}${url.pathname.replace(/\/+$/, '')}`;
}

/**
 * Online mode: the save lives on the server, one per account. Tracks the
 * revision it last saw so a save from a second device is detected as a
 * conflict instead of silently overwritten.
 */
export class RemoteSaveRepository implements SaveRepository {
  readonly mode = 'online' as const;
  readonly label: string;

  constructor(
    /** Also used for player trading (online only). */
    readonly api: GameApi,
    readonly username: string,
  ) {
    this.label = `${username}@${new URL(api.baseUrl).host}`;
  }

  async load(): Promise<SaveData | null> {
    return this.api.getSave();
  }

  async save(save: SaveData): Promise<SaveData> {
    return this.api.putSave(save, save.revision);
  }
}
