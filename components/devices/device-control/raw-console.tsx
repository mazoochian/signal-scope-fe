'use client';

import { useState } from 'react';
import { Lock, Terminal } from 'lucide-react';
import { Panel } from '@/components/ui/panel';
import { submitRawCommand, DeviceControlApiError, type DeviceActionResult } from '@/lib/device-control-client';

interface HistoryEntry {
  id: number;
  line: string;
  result?: DeviceActionResult;
  error?: string;
}

export function RawConsole({ deviceId, canExecuteRaw, onSubmitted }: { deviceId: number; canExecuteRaw: boolean; onSubmitted?: () => void }) {
  const [line, setLine] = useState('');
  const [busy, setBusy] = useState(false);
  const [history, setHistory] = useState<HistoryEntry[]>([]);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const trimmed = line.trim();
    if (!trimmed) return;
    if (!window.confirm(`Send this literal command to the device?\n\n${trimmed}`)) return;

    setBusy(true);
    const id = Date.now();
    try {
      const result = await submitRawCommand(deviceId, trimmed);
      setHistory((h) => [{ id, line: trimmed, result }, ...h].slice(0, 25));
      setLine('');
    } catch (err) {
      const message = err instanceof DeviceControlApiError ? err.message : err instanceof Error ? err.message : 'Request failed';
      setHistory((h) => [{ id, line: trimmed, error: message }, ...h].slice(0, 25));
    } finally {
      setBusy(false);
      onSubmitted?.();
    }
  }

  return (
    <Panel title="Raw CLI passthrough" subtitle="A literal typed command, sanitized then sent as-is" actions={<Terminal className="h-3.5 w-3.5 text-muted-foreground" />}>
      {!canExecuteRaw && (
        <p className="mb-3 flex items-center gap-1.5 text-[11px] text-muted-foreground">
          <Lock className="h-3 w-3" /> Raw commands require admin/superadmin — your role can view this device&apos;s audit log below instead.
        </p>
      )}

      <form onSubmit={handleSubmit} className="flex gap-2">
        <input
          className="field-input font-mono"
          placeholder="show interfaces status"
          value={line}
          onChange={(e) => setLine(e.target.value)}
          disabled={!canExecuteRaw}
          maxLength={500}
        />
        <button
          type="submit"
          disabled={!canExecuteRaw || busy || !line.trim()}
          className="inline-flex h-8 shrink-0 items-center rounded-md bg-primary px-3 text-xs font-medium text-primary-foreground disabled:opacity-50"
        >
          {busy ? 'Sending…' : 'Send'}
        </button>
      </form>

      {history.length > 0 && (
        <ol className="mt-3 space-y-2 border-t border-border pt-3">
          {history.map((entry) => (
            <li key={entry.id} className="rounded-md border border-border bg-elevated p-2 font-mono text-[10.5px]">
              <div className="text-foreground/90">$ {entry.line}</div>
              {entry.result?.readback && <div className="mt-0.5 whitespace-pre-wrap text-muted-foreground">{entry.result.readback}</div>}
              {entry.result?.error && <div className="mt-0.5 text-[var(--color-critical)]">{entry.result.error}</div>}
              {entry.error && <div className="mt-0.5 text-[var(--color-critical)]">{entry.error}</div>}
            </li>
          ))}
        </ol>
      )}
    </Panel>
  );
}
