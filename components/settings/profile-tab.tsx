import { Check, Loader2 } from 'lucide-react';
import { Panel } from '@/components/ui/panel';
import { Field } from './shared';
import { ROLE_COLOR } from '@/app/settings/types';
import type { UserDto } from '@/lib/auth-client';

export interface ProfileTabProps {
  profileError: string | null;
  profileLoading: boolean;
  profileUser: UserDto | null;
  profileForm: { firstName: string; lastName: string };
  setProfileForm: (f: { firstName: string; lastName: string }) => void;
  profileSaving: boolean;
  profileSaved: boolean;
  avatarPreview: string | null;
  saveProfile: () => void;
  handleAvatarChange: (e: React.ChangeEvent<HTMLInputElement>) => void;
}

// Self-contained (no state shared with any other tab), so this was safe to
// pull out mechanically as part of the L5 split — see app/settings/page.tsx's
// comment for why OIDC/Users/Groups/Integrations were left in place instead.
export function ProfileTab({
  profileError, profileLoading, profileUser, profileForm, setProfileForm,
  profileSaving, profileSaved, avatarPreview, saveProfile, handleAvatarChange,
}: ProfileTabProps) {
  return (
    <div className="mx-auto max-w-lg space-y-4">
      {profileError && (
        <div className="rounded-md bg-critical/10 px-3 py-2 text-xs text-critical">{profileError}</div>
      )}
      {profileLoading ? (
        <div className="flex items-center justify-center py-20 text-sm text-muted-foreground">
          <Loader2 className="mr-2 h-5 w-5 animate-spin" /> Loading…
        </div>
      ) : (
        <Panel title="My Profile" subtitle="Update your display name and avatar">
          {/* Avatar */}
          <div className="mb-6 flex items-center gap-4">
            <div className="relative">
              {avatarPreview ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={avatarPreview} alt="Avatar preview" className="h-16 w-16 rounded-full object-cover ring-2 ring-border" />
              ) : (
                <div className="grid h-16 w-16 place-items-center rounded-full bg-primary/20 text-xl font-semibold text-primary">
                  {profileUser
                    ? ((profileForm.firstName?.[0] ?? '') + (profileForm.lastName?.[0] ?? '') || profileUser.email[0]).toUpperCase()
                    : '?'}
                </div>
              )}
            </div>
            <div>
              <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-md border border-border bg-panel px-3 py-1.5 text-xs font-medium hover:bg-elevated">
                Upload photo
                <input type="file" accept="image/*" className="sr-only" onChange={handleAvatarChange} />
              </label>
              <p className="mt-1 text-[10px] text-muted-foreground">JPG, PNG or WebP · max 2 MB</p>
            </div>
          </div>

          {/* Read-only identity */}
          <div className="mb-4 space-y-3">
            <div>
              <p className="mb-1 text-[11px] font-medium uppercase tracking-wide text-muted-foreground">Username / Email</p>
              <p className="rounded-md border border-border bg-elevated/40 px-3 py-2 text-xs text-muted-foreground font-mono">
                {profileUser?.email ?? '—'}
              </p>
            </div>
            <div>
              <p className="mb-1 text-[11px] font-medium uppercase tracking-wide text-muted-foreground">Role</p>
              <p className="text-xs">
                <span className={`rounded-full px-2 py-0.5 text-[10px] font-semibold capitalize ${ROLE_COLOR[profileUser?.role ?? ''] ?? 'bg-muted/40 text-muted-foreground'}`}>
                  {profileUser?.role ?? '—'}
                </span>
              </p>
            </div>
          </div>

          {/* Editable name */}
          <div className="grid grid-cols-2 gap-3">
            <Field label="First Name">
              <input
                value={profileForm.firstName}
                onChange={(e) => setProfileForm({ ...profileForm, firstName: e.target.value })}
                className="input"
                placeholder="Jane"
              />
            </Field>
            <Field label="Last Name">
              <input
                value={profileForm.lastName}
                onChange={(e) => setProfileForm({ ...profileForm, lastName: e.target.value })}
                className="input"
                placeholder="Smith"
              />
            </Field>
          </div>

          <div className="mt-5 flex items-center gap-3">
            <button
              onClick={saveProfile}
              disabled={profileSaving}
              className="inline-flex h-8 items-center gap-1.5 rounded-md bg-primary px-4 text-xs font-medium text-primary-foreground disabled:opacity-50 hover:opacity-90"
            >
              {profileSaving && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
              <Check className="h-3.5 w-3.5" /> Save changes
            </button>
            {profileSaved && (
              <span className="text-xs text-success">Changes saved.</span>
            )}
          </div>
        </Panel>
      )}
    </div>
  );
}
