import { Callout } from '@/components/ui/callout';

/** What could not be read from the cluster, so that a gap is not taken for "none". */
export function Warnings({ warnings }: { warnings: string[] }) {
  if (warnings.length === 0) return null;
  return (
    <Callout tone="warning" size="sm">
      {warnings.map((w) => <p key={w} className="break-all">{w}</p>)}
    </Callout>
  );
}
