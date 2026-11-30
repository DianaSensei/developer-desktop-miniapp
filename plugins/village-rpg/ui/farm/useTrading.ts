import { useCallback, useEffect, useRef, useState } from 'react';
import { RemoteSaveRepository, TradeError, type Goods, type TradeOffer } from '../data/remoteRepository';
import type { SaveRepository } from '../data/repository';
import type { VillageApi } from './useVillage';

/** How often the mailbox is checked while playing online. */
const MAIL_EVERY_MS = 20_000;

export interface Trading {
  /** Player trading needs the game server (online mode). */
  available: boolean;
  me: string | null;
  offers: TradeOffer[];
  loading: boolean;
  error: string | null;
  refresh(): Promise<void>;
  post(give: Goods, want: Goods): Promise<boolean>;
  accept(offer: TradeOffer): Promise<boolean>;
  cancel(offer: TradeOffer): Promise<boolean>;
}

const message = (e: unknown) => (e instanceof TradeError ? `Chợ từ chối: ${e.message}` : e instanceof Error ? e.message : String(e));

/**
 * Player-to-player trading over the game server's offer board and mailbox.
 *
 * Order of operations keeps goods from being duplicated: goods leave the save
 * first (`escrow`), then the server is asked; if it refuses or cannot be
 * reached, they come straight back (`receive`). Whatever a trade sends this
 * player arrives through the mailbox, claimed on a timer and after each trade.
 */
export function useTrading(repo: SaveRepository, village: VillageApi, onReceived: (goods: Goods) => void): Trading {
  const remote = repo instanceof RemoteSaveRepository ? repo : null;
  const [offers, setOffers] = useState<TradeOffer[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const received = useRef(onReceived);
  received.current = onReceived;

  const claim = useCallback(async () => {
    if (!remote) return;
    try {
      const goods = await remote.api.claimMail();
      if (!Object.keys(goods).length) return;
      const r = village.perform({ kind: 'receive', goods });
      if (r.ok) received.current(goods);
    } catch {
      // Offline for a moment: the mailbox keeps the goods until the next try.
    }
  }, [remote, village]);

  useEffect(() => {
    if (!remote) return;
    void claim();
    const id = setInterval(() => {
      if (document.visibilityState === 'visible') void claim();
    }, MAIL_EVERY_MS);
    return () => clearInterval(id);
  }, [remote, claim]);

  const refresh = useCallback(async () => {
    if (!remote) return;
    setLoading(true);
    try {
      setOffers((await remote.api.listTrades()).offers);
      setError(null);
    } catch (e) {
      setError(message(e));
    } finally {
      setLoading(false);
    }
  }, [remote]);

  /** Escrows `goods`, runs `call`; refunds on failure. */
  const withEscrow = useCallback(
    async (goods: Goods, call: () => Promise<unknown>): Promise<boolean> => {
      if (!remote) return false;
      const out = village.perform({ kind: 'escrow', goods });
      if (!out.ok) {
        setError(out.reason);
        return false;
      }
      try {
        await call();
        setError(null);
        return true;
      } catch (e) {
        village.perform({ kind: 'receive', goods });
        setError(message(e));
        return false;
      } finally {
        await claim();
        await refresh();
      }
    },
    [remote, village, claim, refresh],
  );

  const post = useCallback((give: Goods, want: Goods) => withEscrow(give, () => remote!.api.postTrade(give, want)), [withEscrow, remote]);
  const accept = useCallback((offer: TradeOffer) => withEscrow(offer.want, () => remote!.api.acceptTrade(offer.id)), [withEscrow, remote]);
  const cancel = useCallback(
    async (offer: TradeOffer) => {
      if (!remote) return false;
      try {
        await remote.api.cancelTrade(offer.id);
        setError(null);
        return true;
      } catch (e) {
        setError(message(e));
        return false;
      } finally {
        await claim();
        await refresh();
      }
    },
    [remote, claim, refresh],
  );

  return { available: !!remote, me: remote?.username ?? null, offers, loading, error, refresh, post, accept, cancel };
}
