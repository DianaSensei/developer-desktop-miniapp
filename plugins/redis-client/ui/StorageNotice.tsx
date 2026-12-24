import { Lock } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Callout } from '@/components/ui/callout';
import type { StoreNotice } from './connectionStore';

/** Says when saved passwords are not in the app's vault, or can't be read. */
export function StorageNotice({ notice, onRetry }: { notice: StoreNotice | null; onRetry: () => void }) {
  if (!notice) return null;
  return (
    <Callout tone="warning" size="sm" icon={Lock}>
      <p className="break-words">{notice.message}</p>
      {notice.canRetry && (
        <Button variant="outline" size="sm" className="mt-2 h-ctl text-xs" onClick={onRetry}>
          Try again
        </Button>
      )}
    </Callout>
  );
}
