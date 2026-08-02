// Shared types, constants, and small helpers for the Settings page and its
// per-tab components (components/settings/*). Split out of what used to be
// a single 1,769-line app/settings/page.tsx (AUDIT-REPORT.md L5) so the
// pure data-shape/constant declarations aren't mixed in with rendering
// logic. Behavior is unchanged — this is the mechanical, low-risk part of
// the split; see components/settings/ for the tabs that were safe to pull
// out without re-threading a lot of interdependent modal state (Profile,
// Discovery), and page.tsx's own comment for why OIDC/Users/Groups/
// Integrations were deliberately left in place for now.
import { API_URL } from '@/lib/api';

export type Tab = 'overview' | 'profile' | 'oidc' | 'users' | 'collectors' | 'integrations' | 'discovery' | 'permissions';

export interface GroupDto {
  id: number; name: string; description: string | null; role: string; memberCount: number;
}

export interface GroupMemberDto {
  userId: number; email: string; firstName: string | null; lastName: string | null;
}

export interface GroupForm {
  name: string; description: string; role: string;
}

export type ProviderType = 'google' | 'telegram' | 'slack' | 'oidc';

export interface AccessGrant {
  id: number; resourceType: string; resourceId: string | null; permission: string;
}

export interface ProviderForm {
  name: string; providerType: ProviderType; isEnabled: boolean;
  clientId: string; clientSecret: string; discoveryUrl: string;
  authorizationEndpoint: string; tokenEndpoint: string; userinfoEndpoint: string;
  scopes: string; botToken: string; botUsername: string; buttonText: string;
}

export interface UserForm {
  email: string; firstName: string; lastName: string;
  role: string; password: string; isActive: boolean;
}

export interface EmailIntegration {
  enabled: boolean;
  host: string;
  port: string;
  security: 'starttls' | 'ssl' | 'none';
  username: string;
  password: string;
  fromName: string;
  fromAddress: string;
}

export interface TelegramIntegration {
  enabled: boolean;
  botToken: string;
  defaultChatId: string;
}

export interface SlackIntegration {
  enabled: boolean;
  botToken: string;
  defaultChannel: string;
}

export type IntegrationKind = 'email' | 'telegram' | 'slack';

// ─── Constants ────────────────────────────────────────────────────────────────

export const TABS: { key: Tab; label: string }[] = [
  { key: 'overview',     label: 'Overview'     },
  { key: 'profile',      label: 'Profile'      },
  { key: 'oidc',         label: 'OIDC / SSO'   },
  { key: 'users',        label: 'Users & Groups' },
  { key: 'collectors',   label: 'Collectors'   },
  { key: 'integrations', label: 'Integrations' },
  { key: 'discovery',    label: 'Discovery'    },
  { key: 'permissions',  label: 'Permissions'  },
];

export const TAB_SUBTITLES: Record<Tab, string> = {
  overview:     'Authentication, RBAC, collectors, integrations, audit',
  profile:      'Your name, avatar, and security settings',
  oidc:         'Configure identity providers for single sign-on',
  users:        'Manage user accounts, groups, and access control',
  collectors:   'Distributed polling agents and their health',
  integrations: 'Notifications, webhooks, ITSM connections',
  discovery:    'Network scanning, SNMP credentials, auto-discovery rules',
  permissions:  'Role → resource → action matrix (read-only)',
};

export const PROVIDER_TYPES: { value: ProviderType; label: string }[] = [
  { value: 'oidc',     label: 'Generic OIDC' },
  { value: 'google',   label: 'Google' },
  { value: 'slack',    label: 'Slack' },
  { value: 'telegram', label: 'Telegram' },
];

export const PROVIDER_HELP: Record<ProviderType, string> = {
  oidc:     'Standard OIDC/OAuth2 provider (Authelia, Authentik, Keycloak, or any custom IdP). Enter a discovery URL or specify endpoints manually.',
  google:   'Create OAuth 2.0 credentials in Google Cloud Console. Discovery URL is set automatically.',
  slack:    'Create a Slack app with "Sign in with Slack" enabled in the OAuth & Permissions section. Discovery URL is set automatically.',
  telegram: 'Create a bot via @BotFather. Use the bot token and bot username (without @).',
};

export const GOOGLE_DISCOVERY = 'https://accounts.google.com/.well-known/openid-configuration';
export const SLACK_DISCOVERY  = 'https://slack.com/.well-known/openid-configuration';

// The backend returns this literal string in place of any secret field
// (SMTP password, bot tokens) that is currently set — never the real
// plaintext value. See AUDIT-REPORT.md H4.
export const SECRET_SENTINEL = '********';

export const ROLES = ['superadmin', 'admin', 'operator', 'troubleshooter', 'viewer'] as const;
export const RESOURCE_TYPES = ['site', 'device', 'device_role', 'interface', 'all'] as const;
export const PERMISSIONS = ['read', 'write', 'admin'] as const;

export const ROLE_COLOR: Record<string, string> = {
  superadmin:   'bg-critical/15 text-critical',
  admin:        'bg-warning/15 text-warning',
  operator:     'bg-primary/15 text-primary',
  troubleshooter: 'bg-success/15 text-success',
  viewer:       'bg-muted/40 text-muted-foreground',
};

// ─── Helpers ─────────────────────────────────────────────────────────────────

export async function apiCall(path: string, method: string, body?: unknown) {
  const res = await fetch(`${API_URL}/api${path}`, {
    method,
    headers: body ? { 'Content-Type': 'application/json' } : undefined,
    credentials: 'include',
    body: body ? JSON.stringify(body) : undefined,
  });
  if (!res.ok) {
    const e = await res.json().catch(() => ({ message: res.statusText }));
    throw new Error(e.message ?? `Request failed: ${res.status}`);
  }
  return res.json().catch(() => null);
}

export function defaultProviderForm(): ProviderForm {
  return {
    name: '', providerType: 'oidc', isEnabled: true,
    clientId: '', clientSecret: '', discoveryUrl: '',
    authorizationEndpoint: '', tokenEndpoint: '', userinfoEndpoint: '',
    scopes: 'openid email profile', botToken: '', botUsername: '',
    buttonText: 'Sign in',
  };
}

export function defaultUserForm(): UserForm {
  return { email: '', firstName: '', lastName: '', role: 'viewer', password: '', isActive: true };
}

export function defaultEmailForm(): EmailIntegration {
  return { enabled: false, host: '', port: '587', security: 'starttls', username: '', password: '', fromName: 'SignalScope NMS', fromAddress: '' };
}
export function defaultTelegramForm(): TelegramIntegration {
  return { enabled: false, botToken: '', defaultChatId: '' };
}
export function defaultSlackForm(): SlackIntegration {
  return { enabled: false, botToken: '', defaultChannel: '#noc-alerts' };
}

export function fileToBase64(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result as string);
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
}
