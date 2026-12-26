/**
 * Référentiel central des rôles et permissions NOVEXA.
 * platform_admin est le rôle technique de l'Administrateur suprême central.
 * Il conserve l'autorité de pilotage sur tous les modules de la plateforme.
 */
export const ACCOUNT_ROLES = [
  "learner",
  "parent",
  "teacher",
  "institution_admin",
  "platform_admin"
] as const;

export type AccountRole = (typeof ACCOUNT_ROLES)[number];

export const SUPER_ADMIN_ROLE = "platform_admin" as const;
export type SuperAdminRole = typeof SUPER_ADMIN_ROLE;

export const PERMISSIONS = [
  "profile:read:self",
  "profile:update:self",
  "learning:read",
  "progress:read:self",
  "progress:update:self",
  "assessment:take",
  "assessment:author",
  "classroom:manage",
  "learners:manage",
  "institution:manage",
  "platform:manage",
  "guardian:read:linked",
  "platform:users:read",
  "platform:users:manage",
  "platform:roles:manage",
  "platform:robots:manage",
  "platform:integrations:manage",
  "platform:billing:manage",
  "platform:promotions:manage",
  "platform:security:manage",
  "platform:settings:manage",
  "platform:audit:read",
  "platform:incidents:manage",
  "platform:analytics:read",
  "platform:curriculum:manage",
  "platform:infrastructure:manage",
  "platform:data:governance"
] as const;

export type Permission = (typeof PERMISSIONS)[number];

export const ROLE_PERMISSIONS = {
  learner: [
    "profile:read:self",
    "profile:update:self",
    "learning:read",
    "progress:read:self",
    "progress:update:self",
    "assessment:take"
  ],
  parent: [
    "profile:read:self",
    "profile:update:self",
    "guardian:read:linked"
  ],
  teacher: [
    "profile:read:self",
    "profile:update:self",
    "learning:read",
    "assessment:author",
    "classroom:manage"
  ],
  institution_admin: [
    "profile:read:self",
    "profile:update:self",
    "learning:read",
    "classroom:manage",
    "learners:manage",
    "institution:manage"
  ],
  platform_admin: [...PERMISSIONS]
} as const satisfies Record<AccountRole, readonly Permission[]>;

export function isSuperAdminRole(role: unknown): role is SuperAdminRole {
  return role === SUPER_ADMIN_ROLE;
}

export function roleHasPermission(
  role: AccountRole,
  permission: Permission
): boolean {
  return (ROLE_PERMISSIONS[role] as readonly Permission[]).includes(permission);
}
