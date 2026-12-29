import { useState, useEffect, useRef } from 'react';
import { usePluginSdkFor, usePluginState } from '@/platform';
import { Plus, X, CheckCircle, AlertCircle, History, RotateCcw } from 'lucide-react';
import { Spinner } from '@/components/ui/spinner';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Segmented } from '@/components/ui/segmented';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { type PartitionInfo, type BatchRecord } from './types';
import { MOD_KEY } from '@/lib/platform';
import { parseExact, reformatJson, stringifyExact } from './exactJson';
import { useKafkaApi } from './api_sdk';
import { JsonEditor, TextEditor } from '@/design-system';
import { produceDraft, type ProduceHeader as Header } from './produceDraft';
import { kafkaInputHistory } from './kafkaInputHistoryStore';
import { nextPartition, partitionForKey, splitBatch } from './partitioner';

interface RecentSend { key: string; value: string; headers: Header[]; at: number }

interface ProduceTabProps {
  brokerId: string;
  topic: string;
  partitions: PartitionInfo[];
}

export function ProduceTab({ brokerId, topic, partitions }: ProduceTabProps) {
  const sdk = usePluginSdkFor('kafka-explorer');
  const kafkaApi = useKafkaApi();
  // Seeded from the in-memory draft so the form survives tab/tool/topic switches.
  const [partitionMode, setPartitionMode] = useState<'auto' | 'manual'>(() => produceDraft.partitionMode);
  const [partition, setPartition] = useState(() => produceDraft.partition);
  const [key, setKey] = useState(() => produceDraft.key);
  const [headers, setHeaders] = useState<Header[]>(() => produceDraft.headers);
  const [value, setValue] = useState(() => produceDraft.value);
  const [valueFormat, setValueFormat] = useState<'json' | 'plain'>(() => produceDraft.valueFormat);
  const [batch, setBatch] = useState(() => produceDraft.batch);
  const [sending, setSending] = useState(false);
  const [result, setResult] = useState<{ partition: number; offset: number } | null>(null);
  const [batchResult, setBatchResult] = useState<number | null>(null);
  const [error, setError] = useState('');
  const clearTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Send-again history (per broker+topic), newest first, capped at 10.
  const [recent, setRecent] = usePluginState<RecentSend[]>(sdk, `${brokerId}:${topic}:recentSends`, [], { legacyKey: `devtool:kafka:${brokerId}:${topic}:recentSends` });

  // Preview which partition a keyed message routes to in auto mode.
  const previewPartition = (!batch && partitionMode === 'auto' && key.trim() && partitions.length > 0)
    ? partitionForKey(key.trim(), partitions.length)
    : null;

  // Clear a success after 5 s. An error stays until the next send: it is
  // read, copied and acted on, and the message is still there to correct.
  useEffect(() => {
    if (result || batchResult !== null) {
      clearTimer.current = setTimeout(() => { setResult(null); setBatchResult(null); }, 5000);
    }
    return () => { if (clearTimer.current) clearTimeout(clearTimer.current); };
  }, [result, batchResult]);

  // Mirror the form into the in-memory draft on every render so it survives remounts.
  useEffect(() => {
    Object.assign(produceDraft, { key, value, headers, batch, partitionMode, partition, valueFormat });
  });

  // Keep a manual partition selection within range when the topic changes.
  useEffect(() => { if (partition >= partitions.length) setPartition(0); }, [partitions.length]); // eslint-disable-line react-hooks/exhaustive-deps

  /** Pretty-print the value as JSON in place; no-op if it isn't valid JSON. */
  const formatValue = () => {
    try { setValue(reformatJson(value, '  ')); } catch { /* leave as typed */ }
  };

  const rememberSend = () => {
    setRecent((prev) => [
      { key, value, headers: headers.filter((h) => h.key.trim()), at: Date.now() },
      ...prev.filter((r) => !(r.key === key && r.value === value)),
    ].slice(0, 10));
  };

  const loadRecent = (r: RecentSend) => {
    setKey(r.key);
    setValue(r.value);
    setHeaders(r.headers);
    setBatch(false);
  };

  const addHeader = () => setHeaders((h) => [...h, { key: '', value: '' }]);
  const removeHeader = (i: number) => setHeaders((h) => h.filter((_, idx) => idx !== i));
  const updateHeader = (i: number, field: 'key' | 'value', val: string) =>
    setHeaders((h) => h.map((hdr, idx) => idx === i ? { ...hdr, [field]: val } : hdr));

  const handleSend = async () => {
    if (!value.trim()) { setError('Value is required'); return; }
    if (partitions.length === 0) { setError('This topic has no partitions'); return; }
    setSending(true);
    setResult(null);
    setBatchResult(null);
    setError('');
    try {
      if (batch) {
        // Value must be a JSON array of records: ["raw", {value, key?, headers?}, …]
        let parsed: unknown;
        try { parsed = parseExact(value); } catch { throw new Error('Batch value must be valid JSON'); }
        if (!Array.isArray(parsed)) throw new Error('Batch value must be a JSON array');
        const records: BatchRecord[] = parsed.map((item, i) => {
          if (typeof item === 'string') return { key: null, value: item };
          if (item && typeof item === 'object' && 'value' in item) {
            const o = item as Record<string, unknown>;
            return {
              key: o.key == null ? null : String(o.key),
              value: typeof o.value === 'string' ? o.value : stringifyExact(o.value, ''),
              headers: (o.headers && typeof o.headers === 'object')
                ? Object.fromEntries(Object.entries(o.headers as Record<string, unknown>).map(([k, v]) => [k, String(v)]))
                : undefined,
            };
          }
          throw new Error(`Item ${i} must be a string or an object with a "value"`);
        });
        if (records.length === 0) throw new Error('Batch is empty');
        const split = partitionMode === 'manual' ? new Map([[partition, records]]) : splitBatch(records, partitions.length);
        let sent = 0;
        for (const [target, group] of split) {
          try {
            sent += (await kafkaApi.produceBatch(brokerId, topic, target, group)).length;
          } catch (e) {
            const reason = e instanceof Error ? e.message : String(e);
            throw new Error(sent === 0 ? reason : `Sent ${sent} of ${records.length}, then partition ${target} failed: ${reason}`);
          }
        }
        setBatchResult(sent);
        kafkaInputHistory.add(brokerId, 'topic', topic);
      } else {
        const headersMap = Object.fromEntries(
          headers.filter((h) => h.key.trim()).map((h) => [h.key.trim(), h.value])
        );
        const target = partitionMode === 'manual' ? partition : previewPartition ?? nextPartition(partitions.length);
        const r = await kafkaApi.produce(brokerId, topic, target, key.trim() || null, value, headersMap);
        setResult(r);
        rememberSend();
        kafkaInputHistory.add(brokerId, 'topic', topic);
        if (key.trim()) kafkaInputHistory.add(brokerId, 'key', key);
      }
    } catch (e) {
      setError(String(e instanceof Error ? e.message : e));
    } finally {
      setSending(false);
    }
  };

  return (
    <div
      className="flex flex-col h-full min-h-0 overflow-y-auto"
      // Capture: the editor would otherwise take it as "new line below".
      onKeyDownCapture={(e) => {
        if (e.key !== 'Enter' || !(e.metaKey || e.ctrlKey)) return;
        e.preventDefault();
        e.stopPropagation();
        if (!sending) void handleSend();
      }}
    >
      <div className="px-4 py-4 space-y-4 max-w-2xl">
        {/* Topic label + Single/Batch */}
        <div className="flex items-center justify-between gap-3">
          <div className="text-xs text-fg-mute">
            Sending to <span className="font-mono font-medium text-fg">{topic}</span>
          </div>
          <Segmented
            value={batch ? 'batch' : 'single'}
            onValueChange={(v) => setBatch(v === 'batch')}
            size="sm"
            options={[{ value: 'single', label: 'Single' }, { value: 'batch', label: 'Batch' }]}
            aria-label="Produce mode"
          />
        </div>

        {/* Recent sends — quick "send again" */}
        {!batch && recent.length > 0 && (
          <div className="space-y-1">
            <div className="flex items-center gap-1 text-xs text-fg-mute">
              <History className="w-3 h-3" /> Recent
            </div>
            <div className="flex flex-wrap gap-1.5">
              {recent.slice(0, 6).map((r, i) => (
                <button
                  key={i}
                  onClick={() => loadRecent(r)}
                  title={r.value}
                  className="inline-flex items-center gap-1 rounded-md border border-line bg-bg-2/40 px-2 py-1 text-[11px] font-mono text-fg-mute transition-colors hover:bg-bg-2 hover:text-fg max-w-[14rem]"
                >
                  <RotateCcw className="w-2.5 h-2.5 shrink-0" />
                  <span className="truncate">{r.key ? `${r.key}: ` : ''}{r.value || '(empty)'}</span>
                </button>
              ))}
            </div>
          </div>
        )}

        {/* Partition */}
        <div className="flex items-center gap-3">
          <div>
            <Label className="text-xs">Partition</Label>
            <div className="flex rounded-sm border border-line overflow-hidden text-xs h-ctl mt-1">
              <button
                className={`px-3 py-1 transition-colors ${partitionMode === 'auto' ? 'bg-acc/15 text-acc font-medium' : 'hover:bg-bg-2'}`}
                onClick={() => setPartitionMode('auto')}
              >
                Auto
              </button>
              <button
                className={`px-3 py-1 transition-colors ${partitionMode === 'manual' ? 'bg-acc/15 text-acc font-medium' : 'hover:bg-bg-2'}`}
                onClick={() => setPartitionMode('manual')}
              >
                Manual
              </button>
            </div>
          </div>
          {partitionMode === 'manual' && (
            <div className="mt-auto">
              <Select value={String(partition)} onValueChange={(v) => setPartition(Number(v))}>
                <SelectTrigger className="h-ctl text-xs">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {partitions.map((p) => (
                    <SelectItem key={p.id} value={String(p.id)}>Partition {p.id}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          )}
          {previewPartition !== null && (
            <span className="mt-auto mb-1 text-xs text-fg-mute" title="Computed with Kafka's murmur2 default partitioner">
              key routes to <span className="font-mono font-medium text-acc">P{previewPartition}</span>
            </span>
          )}
        </div>

        {/* Key */}
        {!batch && (
        <div>
          <Label htmlFor="pk-key" className="text-xs">Key <span className="text-fg-mute font-normal">(optional)</span></Label>
          <Input
            id="pk-key"
            value={key}
            onChange={(e) => setKey(e.target.value)}
            placeholder="message key"
            className="mt-1 h-ctl text-xs font-mono"
          />
        </div>
        )}

        {/* Headers */}
        {!batch && (
        <div>
          <div className="flex items-center justify-between mb-1">
            <Label className="text-xs">Headers <span className="text-fg-mute font-normal">(optional)</span></Label>
            <button
              className="text-xs text-fg-mute hover:text-fg flex items-center gap-0.5"
              onClick={addHeader}
            >
              <Plus className="w-3 h-3" /> Add
            </button>
          </div>
          {headers.length === 0 && (
            <div className="text-xs text-fg-mute">No headers</div>
          )}
          {headers.map((h, i) => (
            <div key={i} className="flex gap-1.5 mb-1.5">
              <Input
                value={h.key}
                onChange={(e) => updateHeader(i, 'key', e.target.value)}
                placeholder="key"
                className="h-ctl text-xs font-mono flex-1"
              />
              <Input
                value={h.value}
                onChange={(e) => updateHeader(i, 'value', e.target.value)}
                placeholder="value"
                className="h-ctl text-xs font-mono flex-[2]"
              />
              <button
                className="text-fg-mute hover:text-bad px-1"
                onClick={() => removeHeader(i)}
              >
                <X className="w-3 h-3" />
              </button>
            </div>
          ))}
        </div>
        )}

        {/* Value */}
        <div>
          <div className="flex items-center justify-between mb-1">
            <Label className="text-xs">{batch ? 'Records (JSON array)' : 'Value'}</Label>
            <div className="flex items-center gap-2">
              {valueFormat === 'json' && (
                <button
                  type="button"
                  onClick={formatValue}
                  disabled={!value.trim()}
                  className="text-[11px] text-fg-mute hover:text-fg disabled:opacity-40"
                  title="Pretty-print as JSON"
                >
                  Format
                </button>
              )}
              <Segmented<'json' | 'plain'>
                value={valueFormat}
                onValueChange={setValueFormat}
                size="sm"
                aria-label="Value format"
                options={[{ value: 'json', label: 'JSON' }, { value: 'plain', label: 'Plain' }]}
              />
            </div>
          </div>
          {batch && (
            <p className="mb-1 text-[11px] text-fg-mute">
              An array of strings or <span className="font-mono">{'{ value, key?, headers? }'}</span> objects. {partitionMode === 'auto' ? 'Records with the same key go to the same partition; the rest are spread out.' : 'All go to the chosen partition.'}
            </p>
          )}
          {valueFormat === 'json' ? (
            <JsonEditor
              value={value}
              onChange={setValue}
              placeholder={batch ? '[\n  "first message",\n  { "key": "k2", "value": "second" }\n]' : '{"key": "value"}'}
              className="min-h-40"
            />
          ) : (
            <TextEditor
              value={value}
              onChange={setValue}
              placeholder={batch ? '[\n  "first message",\n  { "key": "k2", "value": "second" }\n]' : '{"key": "value"}'}
              className="min-h-40"
            />
          )}
        </div>

        {/* Send + status */}
        <div className="flex items-center gap-3">
          <Button onClick={handleSend} disabled={sending} className="gap-1.5" title={`${MOD_KEY === '⌘' ? '⌘' : 'Ctrl+'}Enter`}>
            {sending ? <Spinner size="sm" /> : null}
            {sending ? 'Sending…' : batch ? 'Send Batch' : 'Send Message'}
          </Button>

          {result && (
            <div className="flex items-center gap-1.5 text-sm text-ok">
              <CheckCircle className="w-4 h-4" />
              partition {result.partition} @ offset {result.offset.toLocaleString()}
            </div>
          )}

          {batchResult !== null && (
            <div className="flex items-center gap-1.5 text-sm text-ok">
              <CheckCircle className="w-4 h-4" />
              produced {batchResult.toLocaleString()} message{batchResult !== 1 ? 's' : ''}
            </div>
          )}

          {error && (
            <div className="flex items-start gap-1.5 text-sm text-bad">
              <AlertCircle className="w-4 h-4 mt-0.5 shrink-0" />
              <span className="break-all">{error}</span>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
