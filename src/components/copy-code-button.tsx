import { useEffect, useState } from 'react';
import { Check, Copy } from 'lucide-react';

import { Button } from '@/components/ui/button';

/** Copy the original source text, preserving its spacing and line breaks. */
export function CopyCodeButton({ path, content }: { path: string; content: string }) {
  const [status, setStatus] = useState<'idle' | 'copied' | 'failed'>('idle');

  useEffect(() => {
    if (status === 'idle') {
      return;
    }

    const timeout = setTimeout(() => setStatus('idle'), 2_000);

    return () => clearTimeout(timeout);
  }, [status]);

  async function copyCode() {
    try {
      await navigator.clipboard.writeText(content);
      setStatus('copied');
    } catch {
      setStatus('failed');
    }
  }

  const labels = {
    idle: 'Copy',
    copied: 'Copied',
    failed: 'Retry copy',
  };

  return (
    <Button
      variant="outline"
      size="sm"
      className="w-28 shrink-0"
      aria-label={`${labels[status]} ${path}`}
      onClick={() => void copyCode()}
    >
      {status === 'copied' ? <Check aria-hidden /> : <Copy aria-hidden />}
      <span role="status">{labels[status]}</span>
    </Button>
  );
}
