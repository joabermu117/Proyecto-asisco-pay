// client-app/src/features/auth/constants/roles.js

/**
 * Nombres de roles leídos desde variables de entorno (con valores por defecto alineados a ms-security).
 */
export const ROLES = {
  ADMIN: (import.meta.env?.VITE_ROLE_ADMIN || 'ADMIN,ADMINISTRADOR').trim().toUpperCase(),
  REVISOR_FISCAL: (import.meta.env?.VITE_ROLE_REVISOR_FISCAL || 'REVISOR FISCAL,REVISOR_FISCAL')
    .trim()
    .toUpperCase(),
  DONANTE: (import.meta.env?.VITE_ROLE_DONANTE || 'DONANTE').trim().toUpperCase(),
};

/**
 * Extrae todos los roles normalizados asociados a un objeto usuario de ms-security.
 */
export function extractNormalizedUserRoles(user) {
  if (!user || typeof user !== 'object') return [];
  const set = new Set();

  if (typeof user.rol === 'string' && user.rol.trim()) {
    set.add(user.rol.trim().toUpperCase());
  }

  if (Array.isArray(user.roles)) {
    user.roles.forEach((item) => {
      if (typeof item === 'string' && item.trim()) {
        set.add(item.trim().toUpperCase());
      } else if (item && typeof item === 'object') {
        const name = item.nombre_rol || item.rol || item.name;
        if (typeof name === 'string' && name.trim()) {
          set.add(name.trim().toUpperCase());
        }
      }
    });
  }

  return Array.from(set);
}

/**
 * Verifica si un usuario posee al menos uno de los roles permitidos.
 * Soporta valores separados por comas en variables de entorno (ej. "REVISOR_FISCAL,CONTADOR").
 */
export function userHasAnyRole(user, allowedRoles = []) {
  if (!user) return false;
  const userRoles = extractNormalizedUserRoles(user);
  if (userRoles.length === 0) return false;

  const list = Array.isArray(allowedRoles) ? allowedRoles : [allowedRoles];
  const normalizedAllowed = new Set(
    list
      .flatMap((r) => String(r || '').split(','))
      .map((r) => r.trim().toUpperCase())
      .filter(Boolean)
  );

  return userRoles.some((r) => normalizedAllowed.has(r));
}

export function isUserAdmin(user) {
  return userHasAnyRole(user, [ROLES.ADMIN]);
}

export function isUserRevisorFiscal(user) {
  return userHasAnyRole(user, [ROLES.REVISOR_FISCAL]);
}
