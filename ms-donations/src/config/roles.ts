// src/config/roles.ts

/**
 * Default role names matching ms-security database conventions.
 * Can be overridden at runtime via environment variables:
 * - ROLE_ADMIN
 * - ROLE_REVISOR_FISCAL
 * - ROLE_DONANTE
 * - ROLE_CACHE_TTL_MS (default: 300000 ms = 5 minutes)
 */
export const DEFAULT_ROLE_ADMIN = 'ADMINISTRADOR';
export const DEFAULT_ROLE_REVISOR_FISCAL = 'REVISOR_FISCAL';
export const DEFAULT_ROLE_DONANTE = 'DONANTE';
export const DEFAULT_ROLE_CACHE_TTL_MS = 5 * 60 * 1000; // 5 minutes (300,000 ms)

/**
 * Normalizes a role string for case-insensitive comparison.
 */
export function normalizeRoleName(role: string): string {
  return role.trim().toUpperCase();
}

/**
 * Parses a role environment variable that may contain a single role name
 * or a comma-separated list of role aliases (e.g. "REVISOR_FISCAL,CONTADOR").
 */
export function parseRoleEnvValue(rawValue: string | undefined, fallback: string): string[] {
  const source = rawValue && rawValue.trim().length > 0 ? rawValue : fallback;
  return source
    .split(',')
    .map((r) => normalizeRoleName(r))
    .filter((r) => r.length > 0);
}

/**
 * Returns the configured Administrator role name(s) from process.env.ROLE_ADMIN.
 */
export function getAdminRoles(): string[] {
  return parseRoleEnvValue(process.env['ROLE_ADMIN'], DEFAULT_ROLE_ADMIN);
}

/**
 * Returns the primary Administrator role label.
 */
export function getAdminRoleName(): string {
  return getAdminRoles()[0] ?? DEFAULT_ROLE_ADMIN;
}

/**
 * Returns the configured Revisor Fiscal / Contador role name(s) from process.env.ROLE_REVISOR_FISCAL.
 */
export function getRevisorFiscalRoles(): string[] {
  return parseRoleEnvValue(
    process.env['ROLE_REVISOR_FISCAL'],
    DEFAULT_ROLE_REVISOR_FISCAL
  );
}

/**
 * Returns the primary Revisor Fiscal role label.
 */
export function getRevisorFiscalRoleName(): string {
  return getRevisorFiscalRoles()[0] ?? DEFAULT_ROLE_REVISOR_FISCAL;
}

/**
 * Returns the configured Donor role name(s) from process.env.ROLE_DONANTE.
 */
export function getDonorRoles(): string[] {
  return parseRoleEnvValue(process.env['ROLE_DONANTE'], DEFAULT_ROLE_DONANTE);
}

/**
 * Returns the primary Donor role label.
 */
export function getDonorRoleName(): string {
  return getDonorRoles()[0] ?? DEFAULT_ROLE_DONANTE;
}

/**
 * Returns the configured role/profile cache TTL in milliseconds from process.env.ROLE_CACHE_TTL_MS.
 * Defaults to 5 minutes (300,000 ms).
 */
export function getRoleCacheTtlMs(): number {
  const raw = process.env['ROLE_CACHE_TTL_MS'];
  if (raw !== undefined && raw.trim() !== '') {
    const parsed = Number(raw);
    if (!Number.isNaN(parsed) && parsed >= 0) {
      return parsed;
    }
  }
  return DEFAULT_ROLE_CACHE_TTL_MS;
}

/**
 * Extracts all normalized roles assigned to a user profile returned by ms-security.
 */
export function extractUserRoles(user: {
  rol?: string | undefined;
  roles?: unknown[] | undefined;
}): string[] {
  const roleSet = new Set<string>();

  if (typeof user.rol === 'string' && user.rol.trim().length > 0) {
    roleSet.add(normalizeRoleName(user.rol));
  }

  if (Array.isArray(user.roles)) {
    for (const item of user.roles) {
      if (typeof item === 'string' && item.trim().length > 0) {
        roleSet.add(normalizeRoleName(item));
      } else if (item && typeof item === 'object') {
        const roleObj = item as Record<string, unknown>;
        const rawName = roleObj['nombre_rol'] ?? roleObj['rol'] ?? roleObj['name'];
        if (typeof rawName === 'string' && rawName.trim().length > 0) {
          roleSet.add(normalizeRoleName(rawName));
        }
      }
    }
  }

  return Array.from(roleSet);
}

/**
 * Checks whether the given user has at least one of the allowed roles.
 */
export function hasAnyRole(
  user: { rol?: string | undefined; roles?: unknown[] | undefined } | null | undefined,
  allowedRoles: string[]
): boolean {
  if (!user) return false;
  const userRoles = extractUserRoles(user);
  if (userRoles.length === 0) return false;

  const normalizedAllowed = new Set(
    allowedRoles
      .flatMap((r) => r.split(','))
      .map((r) => normalizeRoleName(r))
      .filter(Boolean)
  );

  return userRoles.some((r) => normalizedAllowed.has(r));
}
