"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import {
  Activity,
  BellRing,
  Workflow,
  GitBranch,
  FileBarChart2,
  Waves,
  ShieldCheck,
  Cog,
  Cpu,
  Server,
  LogOut,
  Radar,
  Wifi,
  Boxes,
} from "lucide-react";
import type { LucideIcon } from "lucide-react";
import { getMe, logout } from "@/lib/auth-client";
import type { UserDto } from "@/lib/auth-client";
import { API_URL } from "@/lib/api";

interface NavItem {
  href: string;
  label: string;
  icon: LucideIcon;
}

interface NavSection {
  section: string;
  items: NavItem[];
}

const nav: NavSection[] = [
  {
    section: "Observe",
    items: [
      { href: "/",         label: "Overview",          icon: Activity },
      { href: "/alerts",   label: "Alerts",            icon: BellRing },
      { href: "/services", label: "Service Assurance", icon: ShieldCheck },
    ],
  },
  {
    section: "Network",
    items: [
      { href: "/devices",    label: "Devices",    icon: Server },
      { href: "/discovery",  label: "Discovery",  icon: Radar },
      { href: "/interfaces", label: "Interfaces", icon: Waves },
      { href: "/wireless",   label: "Wireless",   icon: Wifi },
      { href: "/inventory",  label: "Inventory",  icon: Boxes },
      { href: "/telemetry",  label: "Telemetry",  icon: GitBranch },
    ],
  },
  {
    section: "Manage",
    items: [
      { href: "/configuration", label: "Configuration", icon: Workflow },
      { href: "/reports",       label: "Reports",       icon: FileBarChart2 },
    ],
  },
  {
    section: "System",
    items: [
      { href: "/settings", label: "Settings", icon: Cog },
    ],
  },
];

function initials(user: UserDto): string {
  const f = user.firstName?.[0] ?? '';
  const l = user.lastName?.[0] ?? '';
  return (f + l).toUpperCase() || user.email[0].toUpperCase();
}

export function Sidebar() {
  const pathname = usePathname();
  const router = useRouter();
  const [me, setMe] = useState<UserDto | null>(null);
  const [openAlerts, setOpenAlerts] = useState<number | null>(null);

  useEffect(() => {
    const refresh = () => getMe().then(setMe).catch(() => setMe(null));
    refresh();
    window.addEventListener('user-updated', refresh);
    return () => window.removeEventListener('user-updated', refresh);
  }, []);

  useEffect(() => {
    const refresh = () =>
      fetch(`${API_URL}/api/alerts/stats`, { credentials: 'include' })
        .then((r) => r.json())
        .then((d) => setOpenAlerts(d.open ?? 0))
        .catch(() => {});
    refresh();
    const interval = setInterval(refresh, 30_000);
    return () => clearInterval(interval);
  }, []);

  if (pathname === '/login') return null;

  return (
    <aside className="hidden md:flex w-60 shrink-0 flex-col border-r border-sidebar-border bg-sidebar text-sidebar-foreground">
      <div className="flex h-14 items-center gap-2 px-4 border-b border-sidebar-border">
        <div
          className="relative grid h-8 w-8 place-items-center rounded-md"
          style={{
            background: "var(--gradient-primary)",
            boxShadow: "var(--shadow-glow)",
          }}
        >
          <Cpu className="h-4 w-4 text-primary-foreground" />
        </div>
        <div className="leading-tight">
          <div className="text-sm font-semibold tracking-tight">SignalScope</div>
          <div className="text-[10px] uppercase tracking-[0.18em] text-muted-foreground">
            NMS · v1.0.0
          </div>
        </div>
      </div>

      <nav className="flex-1 overflow-y-auto px-2 py-3">
        {nav.map((group) => (
          <div key={group.section} className="mb-4">
            <div className="px-3 pb-1 text-[10px] font-semibold uppercase tracking-[0.16em] text-muted-foreground/70">
              {group.section}
            </div>
            <ul className="space-y-0.5">
              {group.items.map((item) => {
                const active =
                  item.href === "/"
                    ? pathname === "/"
                    : pathname.startsWith(item.href);
                const Icon = item.icon;
                return (
                  <li key={item.href}>
                    <Link
                      href={item.href}
                      className={`group relative flex items-center gap-2.5 rounded-md px-3 py-1.5 text-[13px] transition-colors ${
                        active
                          ? "bg-sidebar-accent text-sidebar-accent-foreground"
                          : "text-sidebar-foreground/80 hover:bg-sidebar-accent/60 hover:text-sidebar-accent-foreground"
                      }`}
                    >
                      {active && (
                        <span className="absolute left-0 top-1.5 bottom-1.5 w-0.5 rounded-r bg-primary" style={{ boxShadow: "var(--shadow-glow)" }} />
                      )}
                      <Icon
                        className={`h-4 w-4 ${
                          active
                            ? "text-primary"
                            : "text-muted-foreground group-hover:text-foreground"
                        }`}
                      />
                      <span className="flex-1">{item.label}</span>
                      {item.href === "/alerts" && !!openAlerts && (
                        <span className="rounded-full bg-critical/15 px-1.5 py-0.5 text-[10px] font-semibold text-critical">
                          {openAlerts}
                        </span>
                      )}
                    </Link>
                  </li>
                );
              })}
            </ul>
          </div>
        ))}
      </nav>

      <div className="border-t border-sidebar-border p-3">
        <div className="flex items-center gap-2 rounded-md bg-sidebar-accent/60 p-2">
          <Link
            href="/settings?tab=profile"
            className="flex min-w-0 flex-1 items-center gap-2 hover:opacity-80 transition-opacity"
          >
            {me?.avatarUrl ? (
              <img
                src={me.avatarUrl}
                alt="Avatar"
                className="h-7 w-7 rounded-full object-cover ring-1 ring-border shrink-0"
              />
            ) : (
              <div className="grid h-7 w-7 shrink-0 place-items-center rounded-full bg-primary/20 text-primary text-xs font-semibold">
                {me ? initials(me) : '?'}
              </div>
            )}
            <div className="min-w-0 leading-tight">
              <div className="truncate text-xs font-medium">
                {me ? (me.firstName ? `${me.firstName} ${me.lastName ?? ''}`.trim() : me.email) : '—'}
              </div>
              <div className="truncate text-[10px] text-muted-foreground capitalize">
                {me?.role ?? ''}
              </div>
            </div>
          </Link>
          <button
            onClick={() => logout()}
            title="Sign out"
            className="ml-auto shrink-0 text-muted-foreground hover:text-foreground"
          >
            <LogOut className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>
    </aside>
  );
}
