import { X } from 'lucide-react';
import { Callout } from '@/components/ui/callout';
import { IconButton } from '@/components/ui/icon-button';

/**
 * A start, stop, remove or prune that failed, shown above the list. Separate
 * from "the list could not be loaded": the list is still right, and hiding it
 * would take away the thing the user has to act on next.
 */
export function ActionError({ message, onDismiss, className }: {
  message: string | null;
  onDismiss: () => void;
  className?: string;
}) {
  if (!message) return null;
  return (
    <Callout
      tone="error"
      className={className}
      actions={(
        <IconButton size="sm" title="Dismiss" onClick={onDismiss}>
          <X className="h-3.5 w-3.5" />
        </IconButton>
      )}
    >
      {message}
    </Callout>
  );
}
