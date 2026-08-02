'use client';

import { useEffect, useState } from 'react';
import { Loader2, RefreshCw, ShieldCheck } from 'lucide-react';
import { Panel } from '@/components/ui/panel';
import { apiCall, ROLES } from '@/app/settings/types';
import { getMe } from '@/lib/auth-client';

interface MatrixRow { role: string; resource: string; action: string }

const ACTION_LABEL: Record<string, string> = {
  manage: 'Manage', delete: 'Delete', write: 'Write', execute: 'Execute', read: 'Read',
};

// The role → resource → action RBAC matrix (permissions.service.ts's
// SATISFIES table, database-driven and cached — see
// AUDIT-REPORT.md's "what's actually good" note on this design) had no
// admin UI at all before this: GET /permissions existed but nothing in
// the frontend called it, and POST /permissions/reload (for picking up a
// direct DB edit without restarting the API) had no button anywhere.
// This is read-only by design tonight — there's no backend write
// endpoint for role_permissions (only read + reload), and adding one is
// a deliberate security-boundary decision that needs sign-off rather
// than something to improvise. See this file's PR description / the
// gap-analysis plan for the reasoning.
//
// Fetches the current user's role itself (via getMe()) rather than
// taking it as a prop — keeps this tab fully self-contained instead of
// threading another value through SettingsPage's already-large state,
// consistent with why Profile/Discovery were the only two tabs pulled
// out of page.tsx tonight.
export function PermissionsTab() {
  const [rows, setRows] = useState<MatrixRow[] | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [reloading, setReloading] = useState(false);
  const [reloadedAt, setReloadedAt] = useState<Date | null>(null);
  const [role, setRole] = useState<string | undefined>(undefined);
  const [roleLoaded, setRoleLoaded] = useState(false);

  const canView = role === 'admin' || role === 'superadmin';
  const canReload = role === 'superadmin';

  const fetchMatrix = (): Promise<void> =>
    apiCall('/permissions', 'GET')
      .then((data) => { setRows(data ?? []); setError(null); })
      .catch((e) => setError(e instanceof Error ? e.message : 'Failed to load permissions'));

  useEffect(() => {
    getMe()
      .then((me) => setRole(me.role))
      .catch(() => setRole(undefined))
      .finally(() => setRoleLoaded(true));
  }, []);

  useEffect(() => {
    if (!roleLoaded) return;
    (canView ? fetchMatrix() : Promise.resolve()).finally(() => setLoading(false));
  }, [roleLoaded, canView]);

  function reload() {
    setReloading(true);
    setError(null);
    apiCall('/permissions/reload', 'POST')
      .then(() => fetchMatrix())
      .then(() => setReloadedAt(new Date()))
      .catch((e) => setError(e instanceof Error ? e.message : 'Reload failed'))
      .finally(() => setReloading(false));
  }

  if (!roleLoaded) {
    return (
      <Panel title="Permission Matrix">
        <div className="flex items-center justify-center py-12 text-sm text-muted-foreground">
          <Loader2 className="mr-2 h-5 w-5 animate-spin" /> Loading…
        </div>
      </Panel>
    );
  }

  if (!canView) {
    return (
      <Panel title="Permission Matrix">
        <p className="py-8 text-center text-sm text-muted-foreground">
          You need admin or superadmin access to view the permission matrix.
        </p>
      </Panel>
    );
  }

  const wildcard = (rows ?? []).filter((r) => r.resource === '*');
  const resourceRows = (rows ?? []).filter((r) => r.resource !== '*');
  const resources = Array.from(new Set(resourceRows.map((r) => r.resource))).sort();
  const cell = (resource: string, r: string): string => {
    const actions = resourceRows
      .filter((row) => row.resource === resource && row.role === r)
      .map((row) => ACTION_LABEL[row.action] ?? row.action);
    return actions.length ? actions.join(', ') : '—';
  };

  return (
    <div className="space-y-4">
      {wildcard.length > 0 && (
        <div className="flex items-center gap-2 rounded-md border border-border bg-elevated/40 px-3 py-2 text-xs text-muted-foreground">
          <ShieldCheck className="h-3.5 w-3.5 text-primary shrink-0" />
          {wildcard.map((w) => w.role).join(', ')} — unrestricted access via a wildcard grant (resource &quot;*&quot;), not shown per-resource below.
        </div>
      )}
      {error && (
        <div className="rounded-md bg-critical/10 px-3 py-2 text-xs text-critical">{error}</div>
      )}
      <Panel
        title="Permission Matrix"
        subtitle="Role → resource → action, loaded from role_permissions and cached in-process"
        actions={
          canReload ? (
            <button
              onClick={reload}
              disabled={reloading}
              className="inline-flex h-8 items-center gap-1.5 rounded-md border border-border bg-panel px-3 text-xs hover:bg-elevated disabled:opacity-50"
              title="Re-read role_permissions from the database into the running API's cache — use after editing grants directly in the database"
            >
              {reloading ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <RefreshCw className="h-3.5 w-3.5" />}
              Reload from database
            </button>
          ) : undefined
        }
      >
        {loading ? (
          <div className="flex items-center justify-center py-12 text-sm text-muted-foreground">
            <Loader2 className="mr-2 h-5 w-5 animate-spin" /> Loading…
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead className="text-[10px] uppercase tracking-wide text-muted-foreground">
                <tr className="border-b border-border">
                  <th className="px-2 py-2 text-left font-medium">Resource</th>
                  {ROLES.map((r) => (
                    <th key={r} className="px-2 py-2 text-left font-medium capitalize">{r}</th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {resources.map((resource) => (
                  <tr key={resource} className="hover:bg-elevated/40">
                    <td className="px-2 py-2 font-mono">{resource}</td>
                    {ROLES.map((r) => (
                      <td key={r} className="px-2 py-2 text-muted-foreground">{cell(resource, r)}</td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        {reloadedAt && (
          <p className="mt-3 text-[11px] text-muted-foreground">
            Reloaded at {reloadedAt.toLocaleTimeString()}.
          </p>
        )}
        <p className="mt-3 text-[11px] text-muted-foreground">
          Read-only: editing grants requires a direct database change to role_permissions today — there is
          no write endpoint yet. Use &quot;Reload from database&quot; afterward so the running API picks it up
          without a restart.
        </p>
      </Panel>
    </div>
  );
}
