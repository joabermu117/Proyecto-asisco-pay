// src/config/permissions.config.ts

/**
 * Matriz de Permisos Local (RBAC).
 * Resuelve la ausencia de tabla de permisos en ms-security asignando capacidades operativas
 * a cada rol retornado en el JWT.
 */
export const ROLE_PERMISSIONS: Record<string, string[]> = {
  ADMINISTRADOR: [
    'notifications:send:email',
    'notifications:send:push',
    'notifications:broadcast',
    'notifications:metrics:view',
  ],
  ADMIN: [
    'notifications:send:email',
    'notifications:send:push',
    'notifications:broadcast',
    'notifications:metrics:view',
  ],
  REVISOR_FISCAL: [
    'notifications:send:tax-certificate',
    'notifications:metrics:view',
  ],
  CONTADOR: [
    'notifications:send:tax-certificate',
    'notifications:metrics:view',
  ],
  DOCENTE: [
    'notifications:send:push-pedagogical',
  ],
  DONANTE: [],
};

/**
 * Verifica si alguno de los roles provistos posee el permiso solicitado.
 */
export function hasPermission(roles: string[] | string | undefined, requiredPermission: string): boolean {
  if (!roles) return false;
  const roleList = Array.isArray(roles) ? roles : [roles];
  return roleList.some((r) => {
    const normalized = r.trim().toUpperCase();
    return ROLE_PERMISSIONS[normalized]?.includes(requiredPermission) ?? false;
  });
}
