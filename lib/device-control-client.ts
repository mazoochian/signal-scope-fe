'use client';

import { API_URL } from './api';

export type ConnectionKind = 'real' | 'eve-ng' | 'docker-simulator' | 'planned';
export type Transport = 'ssh' | 'telnet' | 'snmp';
export type CredentialKind =
  | 'ssh_password' | 'ssh_key' | 'telnet_password' | 'enable_secret'
  | 'snmp_v2c_community' | 'snmpv3_auth' | 'snmpv3_priv' | 'api_token';

export type DeviceActionKind =
  | 'port.setAdminStatus'
  | 'port.setDescription'
  | 'vlan.setPvid'
  | 'vlan.setTrunkAllowed'
  | 'vlan.create'
  | 'config.save'
  | 'interface.setIpAddress'
  | 'route.static.upsert';

export interface DeviceActionInput {
  kind: DeviceActionKind;
  interfaceName?: string;
  adminStatus?: 'up' | 'down';
  description?: string;
  vlanId?: number;
  vlanIds?: number[];
  name?: string;
  ipAddress?: string;
  prefixLength?: number;
  destinationCidr?: string;
  nextHop?: string;
}

export interface DeviceActionResult {
  ok: boolean;
  usedTransport: Transport;
  linesSent: string[];
  readback?: string;
  error?: string;
  lastAuditId?: number;
  parsedState?: unknown;
}

export type OrchestratorOutcome =
  | { mode: 'executed'; result: DeviceActionResult }
  | { mode: 'queued'; pendingChangeId: number };

export interface VendorProfile {
  id: string;
  displayName: string;
  defaultTransport: Transport;
  supportsCandidateConfig: boolean;
}

export interface ConnectionTargetDto {
  id: number;
  deviceId: number;
  transport: Transport;
  host: string;
  port: number;
  kind: ConnectionKind;
  proxyDeviceId: number | null;
  proxySelector: string | null;
}

export interface DeviceConnectionInfo {
  device: { id: number; vendorProfileId: string | null; connectionKind: string; status: string };
  target: ConnectionTargetDto | null;
  credentials: { kind: CredentialKind; username: string | null; rotatedAt: string | null }[];
}

export interface PendingChange {
  id: number;
  device_id: number;
  requested_by: string;
  requested_at: string;
  change_type: string;
  action_key: string;
  payload: DeviceActionInput;
  status: string;
  attempts: number;
  last_error: string | null;
  target_state_description: string | null;
}

export interface AuditEntry {
  id: number;
  session_id: string | null;
  actor_kind: string;
  actor_id: string | null;
  transport: Transport;
  command_text: string;
  raw_response: string | null;
  result: 'ok' | 'error' | 'timeout';
  issued_at: string;
}

class DeviceControlApiError extends Error {
  status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

async function req<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(`${API_URL}/api/device-control${path}`, {
    credentials: 'include',
    headers: { 'Content-Type': 'application/json' },
    ...init,
  });
  if (!res.ok) {
    const body = await res.json().catch(() => ({ message: res.statusText }));
    throw new DeviceControlApiError(res.status, body.message ?? `Request failed: ${res.status}`);
  }
  return res.json();
}

export { DeviceControlApiError };

export function listVendorProfiles(): Promise<VendorProfile[]> {
  return req('/vendor-profiles');
}

export function getConnection(deviceId: number): Promise<DeviceConnectionInfo> {
  return req(`/${deviceId}/connection`);
}

export function setVendorProfile(deviceId: number, vendorProfileId: string, deviceClass: string): Promise<{ ok: true }> {
  return req(`/${deviceId}/vendor-profile`, { method: 'POST', body: JSON.stringify({ vendorProfileId, deviceClass }) });
}

export function setConnectionTarget(deviceId: number, target: {
  transport: Transport; host: string; port: number; kind: ConnectionKind;
  proxyDeviceId?: number; proxySelector?: string;
}): Promise<{ ok: true }> {
  return req(`/${deviceId}/connection-target`, { method: 'POST', body: JSON.stringify(target) });
}

export function setCredential(deviceId: number, kind: CredentialKind, secret: string, username?: string): Promise<{ ok: true }> {
  return req(`/${deviceId}/credentials`, { method: 'POST', body: JSON.stringify({ kind, secret, username }) });
}

export function submitAction(deviceId: number, action: DeviceActionInput): Promise<OrchestratorOutcome> {
  return req(`/${deviceId}/actions`, { method: 'POST', body: JSON.stringify(action) });
}

export function submitRawCommand(deviceId: number, line: string): Promise<DeviceActionResult> {
  return req(`/${deviceId}/raw-command`, { method: 'POST', body: JSON.stringify({ line }) });
}

export function listPendingChanges(deviceId: number): Promise<PendingChange[]> {
  return req(`/${deviceId}/pending-changes`);
}

export function getAudit(deviceId: number): Promise<AuditEntry[]> {
  return req(`/${deviceId}/audit`);
}

/** Mirrors migration 021_device_control_permissions.sql — a static, client-side mirror of the server's rank-based RBAC used only to decide what to show, never to enforce; the backend's PermissionsGuard is the real gate. */
export function deviceControlAccess(role: string | undefined) {
  const isAdmin = role === 'admin' || role === 'superadmin';
  const isOperator = isAdmin || role === 'operator';
  return {
    canManage: isAdmin,       // vendor profile / connection target / credentials
    canExecute: isOperator,   // structured actions
    canExecuteRaw: isAdmin,   // raw CLI passthrough — operator only has 'read' on device-control-raw
    canRead: role != null,    // pending changes / audit log
  };
}
