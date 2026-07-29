'use client';

import { useEffect, useState } from 'react';
import { ScrollText } from 'lucide-react';
import { Panel } from '@/components/ui/panel';
import { getAudit, type AuditEntry } from '@/lib/device-control-client';

const RESULT_COLOR: Record<AuditEntry['result'], string> = {
  ok: 'text-success',
  error: 'text-[var(--color-critical)]',
  timeout: 'text-warning',
};

export function AuditLogPanel({ deviceId, refreshKey }: { deviceId: number; refreshKey: number }) {
  const [entries, setEntries] = useState<AuditEntry[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;
    getAudit(deviceId)
      .then((rows) => { if (!cancelled) setEntries(rows); })
      .catch(() => { if (!cancelled) setEntries([]); })
      .finally(() => { if (!cancelled) setLoading(false); });
    return () => { cancelled = true; };
  }, [deviceId, refreshKey]);

  return (
    <Panel title="Command audit log" subtitle="Every GUI/agent/CLI action against this device, literal text" actions={<ScrollText className="h-3.5 w-3.5 text-muted-foreground" />}>
      {loading ? (
        <p className="text-xs text-muted-foreground">Loading…</p>
      ) : entries.length === 0 ? (
        <p className="text-xs text-muted-foreground">No commands recorded yet.</p>
      ) : (
        <ol className="space-y-1 font-mono text-[10.5px] leading-relaxed max-h-96 overflow-y-auto">
          {entries.map((e) => (
            <li key={e.id} className="flex gap-2">
              <span className="shrink-0 text-muted-foreground/60">{new Date(e.issued_at).toLocaleTimeString()}</span>
              <span className={`shrink-0 uppercase ${RESULT_COLOR[e.result]}`}>{e.result}</span>
              <span className="shrink-0 text-muted-foreground">[{e.actor_kind}{e.actor_id ? `:${e.actor_id}` : ''} via {e.transport}]</span>
              <span className="truncate text-foreground/90">{e.command_text}</span>
            </li>
          ))}
        </ol>
      )}
    </Panel>
  );
}
