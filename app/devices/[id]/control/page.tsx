'use client';

import { useCallback, useEffect, useState } from 'react';
import { useParams } from 'next/navigation';
import Link from 'next/link';
import { ArrowLeft } from 'lucide-react';
import { TopBar } from '@/components/layout/top-bar';
import { StatusPill } from '@/components/ui/status-pill';
import { API_URL } from '@/lib/api';
import { getMe } from '@/lib/auth-client';
import { deviceControlAccess } from '@/lib/device-control-client';
import { ConnectionSetup } from '@/components/devices/device-control/connection-setup';
import { ActionConsole } from '@/components/devices/device-control/action-console';
import { RawConsole } from '@/components/devices/device-control/raw-console';
import { PendingChangesPanel } from '@/components/devices/device-control/pending-changes-panel';
import { AuditLogPanel } from '@/components/devices/device-control/audit-log-panel';
import type { StatusKind } from '@/types/index';

interface DeviceSummary {
  id: number; name: string; ip: string; vendor: string; model: string; status: StatusKind;
}

async function apiFetch<T>(path: string): Promise<T> {
  const res = await fetch(`${API_URL}/api${path}`, { credentials: 'include' });
  if (!res.ok) throw new Error(`${path} → ${res.status}`);
  return res.json();
}

export default function DeviceControlPage() {
  const { id } = useParams<{ id: string }>();
  const deviceId = Number(id);
  const [device, setDevice] = useState<DeviceSummary | null>(null);
  const [role, setRole] = useState<string | undefined>(undefined);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [refreshKey, setRefreshKey] = useState(0);

  const load = useCallback(async () => {
    try {
      const [devList, me] = await Promise.all([
        apiFetch<{ devices: DeviceSummary[] }>('/devices'),
        getMe().catch(() => null),
      ]);
      const dev = devList.devices.find((d) => d.id === deviceId);
      if (!dev) throw new Error('Device not found');
      setDevice(dev);
      setRole(me?.role);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Failed to load device');
    } finally {
      setLoading(false);
    }
  }, [deviceId]);

  useEffect(() => { load(); }, [load]);

  const bumpRefresh = () => setRefreshKey((k) => k + 1);

  if (loading) {
    return (
      <div className="flex flex-1 items-center justify-center">
        <div className="h-5 w-5 animate-spin rounded-full border-2 border-primary border-t-transparent" />
      </div>
    );
  }

  if (error || !device) {
    return (
      <div className="flex flex-1 flex-col items-center justify-center gap-4 text-muted-foreground">
        <p>{error ?? 'Device not found'}</p>
        <Link href="/devices" className="text-primary hover:underline text-sm">← Back to devices</Link>
      </div>
    );
  }

  const access = deviceControlAccess(role);

  return (
    <>
      <TopBar title={`${device.name} · Device Control`} />

      <main className="flex-1 px-5 py-5 space-y-4">
        <div className="flex items-center gap-3">
          <Link href={`/devices/${device.id}`} className="text-muted-foreground hover:text-foreground">
            <ArrowLeft className="h-4 w-4" />
          </Link>
          <h1 className="font-mono text-lg font-semibold">{device.name}</h1>
          <StatusPill kind={device.status}>{device.status}</StatusPill>
          <span className="text-xs text-muted-foreground">
            {device.vendor} {device.model} · <span className="font-mono">{device.ip}</span>
          </span>
        </div>

        <ConnectionSetup deviceId={deviceId} canManage={access.canManage} />

        <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
          <ActionConsole deviceId={deviceId} canExecute={access.canExecute} onSubmitted={bumpRefresh} />
          <RawConsole deviceId={deviceId} canExecuteRaw={access.canExecuteRaw} onSubmitted={bumpRefresh} />
        </div>

        <PendingChangesPanel deviceId={deviceId} refreshKey={refreshKey} />
        <AuditLogPanel deviceId={deviceId} refreshKey={refreshKey} />
      </main>
    </>
  );
}
