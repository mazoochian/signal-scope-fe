'use client';

import { useEffect, useState } from 'react';
import { Check, Lock, Plug, RefreshCw } from 'lucide-react';
import { Panel } from '@/components/ui/panel';
import {
  getConnection, listVendorProfiles, setVendorProfile, setConnectionTarget, setCredential,
  type CredentialKind, type DeviceConnectionInfo, type Transport, type VendorProfile,
} from '@/lib/device-control-client';

const DEVICE_CLASSES = ['switch', 'router', 'ap', 'firewall', 'other'] as const;
const CONNECTION_KINDS = ['docker-simulator', 'eve-ng', 'real', 'planned'] as const;
const TRANSPORTS: Transport[] = ['ssh', 'telnet', 'snmp'];
const CREDENTIAL_KINDS: { value: CredentialKind; label: string; needsUsername: boolean }[] = [
  { value: 'ssh_password', label: 'SSH password', needsUsername: true },
  { value: 'ssh_key', label: 'SSH private key', needsUsername: true },
  { value: 'telnet_password', label: 'Telnet password', needsUsername: true },
  { value: 'enable_secret', label: 'Enable secret', needsUsername: false },
  { value: 'snmp_v2c_community', label: 'SNMP v2c community', needsUsername: false },
  { value: 'snmpv3_auth', label: 'SNMPv3 auth passphrase', needsUsername: true },
  { value: 'snmpv3_priv', label: 'SNMPv3 priv passphrase', needsUsername: true },
  { value: 'api_token', label: 'API token', needsUsername: false },
];

export function ConnectionSetup({ deviceId, canManage }: { deviceId: number; canManage: boolean }) {
  const [info, setInfo] = useState<DeviceConnectionInfo | null>(null);
  const [profiles, setProfiles] = useState<VendorProfile[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [profileId, setProfileId] = useState('');
  const [deviceClass, setDeviceClass] = useState<(typeof DEVICE_CLASSES)[number]>('switch');
  const [busyProfile, setBusyProfile] = useState(false);

  const [transport, setTransport] = useState<Transport>('ssh');
  const [host, setHost] = useState('');
  const [port, setPort] = useState('22');
  const [kind, setKind] = useState<(typeof CONNECTION_KINDS)[number]>('docker-simulator');
  const [busyTarget, setBusyTarget] = useState(false);

  const [credKind, setCredKind] = useState<CredentialKind>('ssh_password');
  const [credUsername, setCredUsername] = useState('');
  const [credSecret, setCredSecret] = useState('');
  const [busyCred, setBusyCred] = useState(false);
  const [credSaved, setCredSaved] = useState(false);

  const load = async () => {
    try {
      const [connInfo, vendorProfiles] = await Promise.all([getConnection(deviceId), listVendorProfiles()]);
      setInfo(connInfo);
      setProfiles(vendorProfiles);
      if (connInfo.device.vendorProfileId) setProfileId(connInfo.device.vendorProfileId);
      if (connInfo.target) {
        setTransport(connInfo.target.transport);
        setHost(connInfo.target.host);
        setPort(String(connInfo.target.port));
        setKind(connInfo.target.kind);
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Failed to load connection info');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { load(); }, [deviceId]);

  async function handleSaveProfile(e: React.FormEvent) {
    e.preventDefault();
    if (!profileId) return;
    setBusyProfile(true);
    setError(null);
    try {
      await setVendorProfile(deviceId, profileId, deviceClass);
      await load();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Failed to save vendor profile');
    } finally {
      setBusyProfile(false);
    }
  }

  async function handleSaveTarget(e: React.FormEvent) {
    e.preventDefault();
    if (!host.trim() || !port.trim()) return;
    setBusyTarget(true);
    setError(null);
    try {
      await setConnectionTarget(deviceId, { transport, host: host.trim(), port: Number(port), kind });
      await load();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Failed to save connection target');
    } finally {
      setBusyTarget(false);
    }
  }

  async function handleSaveCredential(e: React.FormEvent) {
    e.preventDefault();
    if (!credSecret.trim()) return;
    setBusyCred(true);
    setError(null);
    setCredSaved(false);
    try {
      await setCredential(deviceId, credKind, credSecret, credUsername.trim() || undefined);
      setCredSecret('');
      setCredSaved(true);
      await load();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Failed to save credential');
    } finally {
      setBusyCred(false);
    }
  }

  if (loading) {
    return (
      <Panel title="Connection" subtitle="Vendor, transport, and credentials">
        <div className="flex items-center gap-2 text-xs text-muted-foreground">
          <RefreshCw className="h-3.5 w-3.5 animate-spin" /> Loading…
        </div>
      </Panel>
    );
  }

  const credKindMeta = CREDENTIAL_KINDS.find((c) => c.value === credKind)!;
  const storedKinds = new Set((info?.credentials ?? []).map((c) => c.kind));

  return (
    <Panel
      title="Connection"
      subtitle={canManage ? 'Vendor, transport, and credentials' : 'Vendor, transport, and credentials (read-only)'}
      actions={<Plug className="h-3.5 w-3.5 text-muted-foreground" />}
    >
      <div className="space-y-4">
        {error && <p className="text-xs text-[var(--color-critical)]">{error}</p>}

        <div className="grid grid-cols-3 gap-3 text-xs">
          <div>
            <div className="text-[10px] uppercase tracking-wide text-muted-foreground">Vendor profile</div>
            <div className="font-mono">{info?.device.vendorProfileId ?? 'unset (generic-snmp fallback)'}</div>
          </div>
          <div>
            <div className="text-[10px] uppercase tracking-wide text-muted-foreground">Connection kind</div>
            <div className="font-mono">{info?.device.connectionKind}</div>
          </div>
          <div>
            <div className="text-[10px] uppercase tracking-wide text-muted-foreground">Target</div>
            <div className="font-mono">
              {info?.target ? `${info.target.transport}://${info.target.host}:${info.target.port}` : 'none configured'}
            </div>
          </div>
        </div>

        {(info?.credentials?.length ?? 0) > 0 && (
          <div className="flex flex-wrap gap-1.5">
            {info!.credentials.map((c) => (
              <span key={c.kind} className="inline-flex items-center gap-1 rounded-full border border-border bg-elevated px-2 py-0.5 text-[10px] font-mono text-muted-foreground">
                <Check className="h-2.5 w-2.5 text-success" /> {c.kind}
              </span>
            ))}
          </div>
        )}

        {!canManage && (
          <p className="flex items-center gap-1.5 text-[11px] text-muted-foreground">
            <Lock className="h-3 w-3" /> Only admins can change vendor profile, connection target, or credentials.
          </p>
        )}

        {canManage && (
          <div className="grid grid-cols-1 gap-4 md:grid-cols-3 border-t border-border pt-3">
            <form onSubmit={handleSaveProfile} className="space-y-2">
              <div className="text-[10px] font-medium uppercase tracking-wide text-muted-foreground">Vendor profile</div>
              <select className="field-input" value={profileId} onChange={(e) => setProfileId(e.target.value)}>
                <option value="" disabled>Select vendor…</option>
                {profiles.map((p) => <option key={p.id} value={p.id}>{p.displayName}</option>)}
              </select>
              <select className="field-input" value={deviceClass} onChange={(e) => setDeviceClass(e.target.value as typeof deviceClass)}>
                {DEVICE_CLASSES.map((c) => <option key={c} value={c}>{c}</option>)}
              </select>
              <button type="submit" disabled={busyProfile || !profileId} className="inline-flex h-7 w-full items-center justify-center rounded-md bg-primary text-[11px] font-medium text-primary-foreground disabled:opacity-50">
                {busyProfile ? 'Saving…' : 'Save profile'}
              </button>
            </form>

            <form onSubmit={handleSaveTarget} className="space-y-2">
              <div className="text-[10px] font-medium uppercase tracking-wide text-muted-foreground">Connection target</div>
              <div className="flex gap-1.5">
                <select className="field-input" value={transport} onChange={(e) => setTransport(e.target.value as Transport)}>
                  {TRANSPORTS.map((t) => <option key={t} value={t}>{t}</option>)}
                </select>
                <select className="field-input" value={kind} onChange={(e) => setKind(e.target.value as typeof kind)}>
                  {CONNECTION_KINDS.map((k) => <option key={k} value={k}>{k}</option>)}
                </select>
              </div>
              <div className="flex gap-1.5">
                <input className="field-input" placeholder="host or IP" value={host} onChange={(e) => setHost(e.target.value)} />
                <input className="field-input w-20" placeholder="port" value={port} onChange={(e) => setPort(e.target.value)} />
              </div>
              <button type="submit" disabled={busyTarget} className="inline-flex h-7 w-full items-center justify-center rounded-md bg-primary text-[11px] font-medium text-primary-foreground disabled:opacity-50">
                {busyTarget ? 'Saving…' : 'Save target'}
              </button>
            </form>

            <form onSubmit={handleSaveCredential} className="space-y-2">
              <div className="text-[10px] font-medium uppercase tracking-wide text-muted-foreground">Store credential</div>
              <select className="field-input" value={credKind} onChange={(e) => setCredKind(e.target.value as CredentialKind)}>
                {CREDENTIAL_KINDS.map((c) => (
                  <option key={c.value} value={c.value}>
                    {c.label}{storedKinds.has(c.value) ? ' (on file)' : ''}
                  </option>
                ))}
              </select>
              {credKindMeta.needsUsername && (
                <input className="field-input" placeholder="username" value={credUsername} onChange={(e) => setCredUsername(e.target.value)} />
              )}
              <input className="field-input" type="password" placeholder="secret" value={credSecret} onChange={(e) => { setCredSecret(e.target.value); setCredSaved(false); }} />
              <button type="submit" disabled={busyCred || !credSecret.trim()} className="inline-flex h-7 w-full items-center justify-center rounded-md bg-primary text-[11px] font-medium text-primary-foreground disabled:opacity-50">
                {busyCred ? 'Saving…' : credSaved ? 'Saved ✓' : 'Save credential'}
              </button>
            </form>
          </div>
        )}
      </div>
    </Panel>
  );
}
