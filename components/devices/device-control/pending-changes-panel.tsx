'use client';

import { useEffect, useState } from 'react';
import { Clock } from 'lucide-react';
import { Panel } from '@/components/ui/panel';
import { listPendingChanges, type PendingChange } from '@/lib/device-control-client';

const STATUS_COLOR: Record<string, string> = {
  queued: 'text-warning',
  in_flight: 'text-primary',
  applied: 'text-success',
  failed: 'text-[var(--color-critical)]',
  conflict: 'text-[var(--color-critical)]',
};

export function PendingChangesPanel({ deviceId, refreshKey }: { deviceId: number; refreshKey: number }) {
  const [changes, setChanges] = useState<PendingChange[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    listPendingChanges(deviceId)
      .then((rows) => { if (!cancelled) setChanges(rows); })
      .catch(() => { if (!cancelled) setChanges([]); })
      .finally(() => { if (!cancelled) setLoading(false); });
    return () => { cancelled = true; };
  }, [deviceId, refreshKey]);

  return (
    <Panel title="Pending changes" subtitle="Queued while the device was offline; drains automatically on reconnect" actions={<Clock className="h-3.5 w-3.5 text-muted-foreground" />}>
      {loading ? (
        <p className="text-xs text-muted-foreground">Loading…</p>
      ) : changes.length === 0 ? (
        <p className="text-xs text-muted-foreground">No pending changes for this device.</p>
      ) : (
        <table className="w-full text-[11px]">
          <thead className="text-[10px] uppercase tracking-wide text-muted-foreground border-b border-border">
            <tr>
              {['Requested', 'Action', 'Status', 'Attempts', 'Last error'].map((h) => (
                <th key={h} className="px-2 py-1.5 text-left font-medium">{h}</th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {changes.map((c) => (
              <tr key={c.id}>
                <td className="px-2 py-1.5 font-mono text-muted-foreground">{new Date(c.requested_at).toLocaleString()}</td>
                <td className="px-2 py-1.5 font-mono">{c.action_key}</td>
                <td className={`px-2 py-1.5 font-semibold uppercase ${STATUS_COLOR[c.status] ?? ''}`}>{c.status}</td>
                <td className="px-2 py-1.5">{c.attempts}</td>
                <td className="px-2 py-1.5 text-muted-foreground truncate max-w-[240px]">{c.last_error ?? '—'}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </Panel>
  );
}
