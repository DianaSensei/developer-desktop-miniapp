import { useCallback, useEffect, useState } from 'react';
import { useLiveConnection, usePluginMcpBridgeActive, usePluginSdkFor, usePluginState } from '@/platform';
import { Database, Plug } from 'lucide-react';
import { Callout } from '@/components/ui/callout';
import { Spinner } from '@/components/ui/spinner';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import { type RedisConnection } from './types';
import { useRedisApi } from './api';
import type { StoreNotice } from './connectionStore';
import { useRedisState } from './useRedisState';
import { useMcpBridge } from './mcpBridge';
import { LeftPanel } from './LeftPanel';
import { OverviewView } from './OverviewView';
import { KeysListView } from './KeysListView';
import { KeyDetailView } from './KeyDetailView';
import { CliConsole } from './CliConsole';
import { PubSubView } from './PubSubView';
import { AdminView } from './AdminView';

const LEFT_MIN = 200;
const LEFT_MAX = 480;
const LEFT_DEFAULT = 240;

// Cached at module scope so a remount (the tool is lazy-loaded and remounts on
// every tab switch) renders instantly instead of flashing an empty state while
// the connection list reloads — same pattern as RabbitMQ/Kafka.
let cachedConnections: RedisConnection[] | null = null;
let cachedNotice: StoreNotice | null = null;

export function RedisClient() {
  const redisApi = useRedisApi();
  // No shared context here: this component is the only mount point for
  // `useRedisState()` now that Redis Client is a route-scoped installable
  // plugin (see mcpBridge.ts's header comment) — there is no app-root
  // background bridge instance to keep in sync with.
  const redisState = useRedisState();
  const {
    selectedConnId, setSelectedConnId, connectedConnId, setConnectedConnId,
    db, setDb, view, selectedKey,
    showOverview, showKeys, showCli, showPubSub, showAdmin, selectKey,
    refreshKey, refresh,
  } = redisState;

  const sdk = usePluginSdkFor('redis-client');
  const mcpBridgeActive = usePluginMcpBridgeActive(sdk);
  // NOTE: `usePluginMcpBridgeActive` also returns false when the user has
  // the app-wide "answer in background" setting on, on the assumption that
  // an app-root background bridge covers this tool while it's off screen —
  // true for API Client/Mock Server, but there is no such background bridge
  // for this route-scoped installable plugin (see mcpBridge.ts's header
  // comment). So with that setting on, `redis_*` MCP calls go unanswered
  // even while this tool IS on screen. Left as-is here since fixing it means
  // changing `usePluginMcpBridgeActive` itself, in the host app, for all
  // four moved plugins at once — not a per-plugin fix.
  // Also skipped outright when the per-tool MCP toggle is off for Redis Client.
  useMcpBridge(redisState, mcpBridgeActive);

  const [connections, setConnections] = useState<RedisConnection[]>(cachedConnections ?? []);
  const [storageNotice, setStorageNotice] = useState<StoreNotice | null>(cachedNotice);
  const [connLoading, setConnLoading] = useState(cachedConnections === null);
  const [connecting, setConnecting] = useState(false);
  const [connectError, setConnectError] = useState<string | null>(null);

  const loadConnections = useCallback(() => {
    return redisApi.listConfigs()
      .then(async (c) => {
        cachedConnections = c;
        setConnections(c);
        cachedNotice = await redisApi.storageNotice();
        setStorageNotice(cachedNotice);
      })
      .catch((e) => {
        cachedConnections = cachedConnections ?? [];
        // Without this, a file that can't be read looks like no connections.
        setStorageNotice({ message: `The saved connections can't be read. ${e instanceof Error ? e.message : String(e)}`, canRetry: true });
      })
      .finally(() => setConnLoading(false));
  }, []);

  useEffect(() => { loadConnections(); }, [loadConnections]);

  const retryStorage = () => {
    redisApi.retryStorage();
    setConnectError(null);
    // What is on screen may be the error from before.
    void loadConnections().then(refresh);
  };

  const conn = connections.find((c) => c.id === selectedConnId) ?? null;
  const isConnected = !!conn && connectedConnId === conn.id;

  useLiveConnection(sdk, isConnected);

  const handleConnect = useCallback(async () => {
    if (!conn) return;
    setConnecting(true);
    setConnectError(null);
    try {
      await redisApi.testConnection(conn);
      setConnectedConnId(conn.id);
    } catch (e) {
      setConnectError(String(e instanceof Error ? e.message : e));
    } finally {
      setConnecting(false);
    }
  }, [conn, setConnectedConnId]);

  const handleDisconnect = useCallback(() => {
    setConnectError(null);
    setConnectedConnId('');
  }, [setConnectedConnId]);

  const [leftWidth, setLeftWidth] = usePluginState(sdk, 'leftPanelWidth', LEFT_DEFAULT, { legacyKey: 'devtool:redis:leftPanelWidth' });
  const [isResizing, setIsResizing] = useState(false);

  const handleResizeStart = (e: React.MouseEvent) => {
    e.preventDefault();
    const startX = e.clientX;
    const startWidth = leftWidth;
    setIsResizing(true);
    const onMouseMove = (ev: MouseEvent) => {
      setLeftWidth(Math.min(Math.max(startWidth + ev.clientX - startX, LEFT_MIN), LEFT_MAX));
    };
    const onMouseUp = () => {
      setIsResizing(false);
      window.removeEventListener('mousemove', onMouseMove);
      window.removeEventListener('mouseup', onMouseUp);
    };
    window.addEventListener('mousemove', onMouseMove);
    window.addEventListener('mouseup', onMouseUp);
  };

  return (
    <div className={cn('flex h-full min-h-0 overflow-hidden', isResizing && 'select-none cursor-col-resize')}>
      <div className="shrink-0 flex flex-col h-full overflow-hidden" style={{ width: leftWidth }}>
        <LeftPanel
          connections={connections}
          connectionsLoading={connLoading}
          selectedConnId={selectedConnId}
          onSelectConn={setSelectedConnId}
          onConnectionsChanged={loadConnections}
          storageNotice={storageNotice}
          onRetryStorage={retryStorage}
          connected={isConnected}
          connecting={connecting}
          onConnect={handleConnect}
          onDisconnect={handleDisconnect}
          db={db}
          onSelectDb={setDb}
          view={view}
          onShowOverview={showOverview}
          onShowKeys={showKeys}
          onShowCli={showCli}
          onShowPubSub={showPubSub}
          onShowAdmin={showAdmin}
        />
      </div>

      <div
        className="relative shrink-0 w-[5px] cursor-col-resize group z-10"
        onMouseDown={handleResizeStart}
        onDoubleClick={() => setLeftWidth(LEFT_DEFAULT)}
        title="Drag to resize · Double-click to reset"
      >
        <div className={cn(
          'absolute inset-y-0 left-[2px] w-px bg-line transition-all duration-100',
          'group-hover:w-[3px] group-hover:left-[1px] group-hover:bg-acc/50',
          isResizing && 'w-[3px] left-[1px] bg-acc/70',
        )} />
      </div>

      <div className="flex-1 flex flex-col min-w-0 overflow-hidden">
        {!conn ? (
          connLoading ? (
            <div className="h-full" />
          ) : (
            <div className="flex flex-col items-center justify-center h-full text-fg-mute gap-2">
              <Database className="w-ctl h-ctl opacity-30" />
              <p className="text-sm">Add a connection to get started</p>
            </div>
          )
        ) : !isConnected ? (
          <DisconnectedPanel conn={conn} connecting={connecting} error={connectError} onConnect={handleConnect} />
        ) : view === 'key' && selectedKey != null ? (
          <KeyDetailView
            key={`${conn.id}:${db}:${selectedKey}`}
            conn={conn}
            db={db}
            keyName={selectedKey}
            onBack={showKeys}
            onDeleted={showKeys}
            onRenamed={(newKey) => { refresh(); selectKey(newKey); }}
          />
        ) : view === 'keys' ? (
          <KeysListView conn={conn} db={db} refreshKey={refreshKey} onRefresh={refresh} onSelectKey={selectKey} />
        ) : view === 'cli' ? (
          <CliConsole conn={conn} db={db} />
        ) : view === 'pubsub' ? (
          <PubSubView conn={conn} />
        ) : view === 'admin' ? (
          <AdminView conn={conn} />
        ) : (
          <OverviewView conn={conn} db={db} refreshKey={refreshKey} onRefresh={refresh} />
        )}
      </div>
    </div>
  );
}

function DisconnectedPanel({ conn, connecting, error, onConnect }: {
  conn: RedisConnection; connecting: boolean; error: string | null; onConnect: () => void;
}) {
  return (
    <div className="flex flex-col items-center justify-center h-full gap-4 px-8 text-center">
      <div className="flex h-14 w-14 items-center justify-center rounded-full bg-bg-2/30">
        <Plug className="h-ctl w-ctl text-fg-mute/50" />
      </div>
      <div className="space-y-1">
        <p className="text-sm font-medium">{conn.name}</p>
        <p className="text-xs text-fg-mute font-mono">{conn.host}:{conn.port}</p>
      </div>
      <Button onClick={onConnect} disabled={connecting}>
        {connecting ? <Spinner className="mr-1.5" /> : <Plug className="h-4 w-4 mr-1.5" />}
        {connecting ? 'Connecting…' : 'Connect'}
      </Button>
      {error && <Callout tone="error" className="max-w-md text-left">{error}</Callout>}
    </div>
  );
}
