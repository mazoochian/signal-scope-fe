'use client';

import { useState } from 'react';
import { Lock, Send } from 'lucide-react';
import { Panel } from '@/components/ui/panel';
import {
  submitAction, DeviceControlApiError,
  type DeviceActionInput, type DeviceActionKind, type OrchestratorOutcome,
} from '@/lib/device-control-client';

type FieldKey = 'interfaceName' | 'adminStatus' | 'description' | 'vlanId' | 'vlanIds' | 'name' | 'ipAddress' | 'prefixLength' | 'destinationCidr' | 'nextHop';

interface ActionSpec {
  label: string;
  fields: { key: FieldKey; label: string; placeholder: string; kind: 'text' | 'number' | 'select' }[];
}

const ACTION_SPECS: Record<DeviceActionKind, ActionSpec> = {
  'port.setAdminStatus': {
    label: 'Set port admin status',
    fields: [
      { key: 'interfaceName', label: 'Interface', placeholder: 'GigabitEthernet0/1', kind: 'text' },
      { key: 'adminStatus', label: 'Admin status', placeholder: '', kind: 'select' },
    ],
  },
  'port.setDescription': {
    label: 'Set port description',
    fields: [
      { key: 'interfaceName', label: 'Interface', placeholder: 'GigabitEthernet0/1', kind: 'text' },
      { key: 'description', label: 'Description', placeholder: 'uplink-to-core', kind: 'text' },
    ],
  },
  'vlan.setPvid': {
    label: 'Set access VLAN (PVID)',
    fields: [
      { key: 'interfaceName', label: 'Interface', placeholder: 'GigabitEthernet0/1', kind: 'text' },
      { key: 'vlanId', label: 'VLAN ID', placeholder: '10', kind: 'number' },
    ],
  },
  'vlan.setTrunkAllowed': {
    label: 'Set trunk allowed VLANs',
    fields: [
      { key: 'interfaceName', label: 'Interface', placeholder: 'GigabitEthernet0/1', kind: 'text' },
      { key: 'vlanIds', label: 'VLAN IDs (comma-separated)', placeholder: '10,20,30', kind: 'text' },
    ],
  },
  'vlan.create': {
    label: 'Create VLAN',
    fields: [
      { key: 'vlanId', label: 'VLAN ID', placeholder: '10', kind: 'number' },
      { key: 'name', label: 'Name', placeholder: 'engineering', kind: 'text' },
    ],
  },
  'config.save': { label: 'Save running config', fields: [] },
  'interface.setIpAddress': {
    label: 'Set interface IP address',
    fields: [
      { key: 'interfaceName', label: 'Interface', placeholder: 'GigabitEthernet0/1', kind: 'text' },
      { key: 'ipAddress', label: 'IP address', placeholder: '10.0.0.1', kind: 'text' },
      { key: 'prefixLength', label: 'Prefix length', placeholder: '24', kind: 'number' },
    ],
  },
  'route.static.upsert': {
    label: 'Add/update static route',
    fields: [
      { key: 'destinationCidr', label: 'Destination CIDR', placeholder: '0.0.0.0/0', kind: 'text' },
      { key: 'nextHop', label: 'Next hop', placeholder: '10.0.0.254', kind: 'text' },
    ],
  },
};

const KIND_ORDER = Object.keys(ACTION_SPECS) as DeviceActionKind[];

interface HistoryEntry {
  id: number;
  action: DeviceActionInput;
  outcome?: OrchestratorOutcome;
  error?: string;
  at: string;
}

export function ActionConsole({ deviceId, canExecute, onSubmitted }: { deviceId: number; canExecute: boolean; onSubmitted?: () => void }) {
  const [kind, setKind] = useState<DeviceActionKind>('port.setAdminStatus');
  const [fields, setFields] = useState<Record<string, string>>({ adminStatus: 'up' });
  const [busy, setBusy] = useState(false);
  const [history, setHistory] = useState<HistoryEntry[]>([]);

  const spec = ACTION_SPECS[kind];

  function selectKind(next: DeviceActionKind) {
    setKind(next);
    setFields(next === 'port.setAdminStatus' ? { adminStatus: 'up' } : {});
  }

  function buildAction(): DeviceActionInput {
    const action: DeviceActionInput = { kind };
    if (fields.interfaceName) action.interfaceName = fields.interfaceName.trim();
    if (fields.adminStatus) action.adminStatus = fields.adminStatus as 'up' | 'down';
    if (fields.description) action.description = fields.description;
    if (fields.vlanId) action.vlanId = Number(fields.vlanId);
    if (fields.vlanIds) action.vlanIds = fields.vlanIds.split(',').map((s) => Number(s.trim())).filter((n) => !Number.isNaN(n));
    if (fields.name) action.name = fields.name;
    if (fields.ipAddress) action.ipAddress = fields.ipAddress.trim();
    if (fields.prefixLength) action.prefixLength = Number(fields.prefixLength);
    if (fields.destinationCidr) action.destinationCidr = fields.destinationCidr.trim();
    if (fields.nextHop) action.nextHop = fields.nextHop.trim();
    return action;
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const action = buildAction();
    setBusy(true);
    const id = Date.now();
    try {
      const outcome = await submitAction(deviceId, action);
      setHistory((h) => [{ id, action, outcome, at: new Date().toISOString() }, ...h].slice(0, 25));
    } catch (err) {
      const message = err instanceof DeviceControlApiError ? err.message : err instanceof Error ? err.message : 'Request failed';
      setHistory((h) => [{ id, action, error: message, at: new Date().toISOString() }, ...h].slice(0, 25));
    } finally {
      setBusy(false);
      onSubmitted?.();
    }
  }

  return (
    <Panel title="Structured actions" subtitle="Guided, sanitized commands built by the vendor's adapter">
      {!canExecute && (
        <p className="mb-3 flex items-center gap-1.5 text-[11px] text-muted-foreground">
          <Lock className="h-3 w-3" /> Your role can view this console but not submit actions.
        </p>
      )}

      <form onSubmit={handleSubmit} className="space-y-3">
        <select className="field-input" value={kind} onChange={(e) => selectKind(e.target.value as DeviceActionKind)} disabled={!canExecute}>
          {KIND_ORDER.map((k) => <option key={k} value={k}>{ACTION_SPECS[k].label}</option>)}
        </select>

        {spec.fields.length > 0 && (
          <div className="grid grid-cols-2 gap-2">
            {spec.fields.map((f) => (
              <label key={f.key} className="flex flex-col gap-1">
                <span className="text-[10px] font-medium uppercase tracking-wide text-muted-foreground">{f.label}</span>
                {f.key === 'adminStatus' ? (
                  <select className="field-input" value={fields.adminStatus ?? 'up'} onChange={(e) => setFields((s) => ({ ...s, adminStatus: e.target.value }))} disabled={!canExecute}>
                    <option value="up">up</option>
                    <option value="down">down</option>
                  </select>
                ) : (
                  <input
                    className="field-input"
                    type={f.kind === 'number' ? 'number' : 'text'}
                    placeholder={f.placeholder}
                    value={fields[f.key] ?? ''}
                    onChange={(e) => setFields((s) => ({ ...s, [f.key]: e.target.value }))}
                    disabled={!canExecute}
                  />
                )}
              </label>
            ))}
          </div>
        )}

        <button
          type="submit"
          disabled={!canExecute || busy}
          className="inline-flex h-8 items-center gap-1.5 rounded-md bg-primary px-3 text-xs font-medium text-primary-foreground disabled:opacity-50"
        >
          <Send className="h-3.5 w-3.5" /> {busy ? 'Submitting…' : 'Submit action'}
        </button>
      </form>

      {history.length > 0 && (
        <ol className="mt-4 space-y-2 border-t border-border pt-3">
          {history.map((entry) => (
            <li key={entry.id} className="rounded-md border border-border bg-elevated p-2 text-[11px]">
              <div className="flex items-center justify-between">
                <span className="font-mono text-foreground/90">{entry.action.kind}</span>
                <ResultBadge entry={entry} />
              </div>
              {entry.outcome?.mode === 'executed' && (
                <div className="mt-1 space-y-0.5 font-mono text-[10.5px] text-muted-foreground">
                  {entry.outcome.result.linesSent.map((line, i) => <div key={i}>&gt; {line}</div>)}
                  {entry.outcome.result.readback && <div className="text-foreground/70">{entry.outcome.result.readback}</div>}
                  {entry.outcome.result.error && <div className="text-[var(--color-critical)]">{entry.outcome.result.error}</div>}
                </div>
              )}
              {entry.outcome?.mode === 'queued' && (
                <div className="mt-1 font-mono text-[10.5px] text-warning">
                  Device unreachable — queued as pending change #{entry.outcome.pendingChangeId}
                </div>
              )}
              {entry.error && <div className="mt-1 font-mono text-[10.5px] text-[var(--color-critical)]">{entry.error}</div>}
            </li>
          ))}
        </ol>
      )}
    </Panel>
  );
}

function ResultBadge({ entry }: { entry: HistoryEntry }) {
  if (entry.error) return <span className="text-[10px] font-semibold uppercase text-[var(--color-critical)]">error</span>;
  if (entry.outcome?.mode === 'queued') return <span className="text-[10px] font-semibold uppercase text-warning">queued</span>;
  if (entry.outcome?.mode === 'executed' && entry.outcome.result.ok) return <span className="text-[10px] font-semibold uppercase text-success">executed</span>;
  return <span className="text-[10px] font-semibold uppercase text-[var(--color-critical)]">failed</span>;
}
