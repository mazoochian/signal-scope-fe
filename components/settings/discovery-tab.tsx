import { Panel } from '@/components/ui/panel';

// Deliberate redirect stub, not a gap: discovery has its own dedicated
// page (/discovery) with real read data behind it; this tab exists so
// "Settings" is a complete map of the admin surface without duplicating
// that page's rendering here. See app/settings/page.tsx's comment on the
// L5 split for why this was safe to extract on its own.
export function DiscoveryTab() {
  return (
    <div className="space-y-4">
      <Panel title="Discovery Agents" subtitle="Scan ranges, credentials, scheduling">
        <div className="py-8 text-center">
          <p className="text-sm text-muted-foreground">
            Discovery is managed on the dedicated page.
          </p>
          <a
            href="/discovery"
            className="mt-3 inline-flex h-8 items-center gap-1.5 rounded-md bg-primary px-3 text-xs font-medium text-primary-foreground hover:opacity-90"
          >
            Open Discovery →
          </a>
        </div>
      </Panel>
    </div>
  );
}
