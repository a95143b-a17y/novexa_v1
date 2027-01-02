import type { AccountRole, Permission } from "./roles";

export type AuthorizationContext = {
  /** True only after NOVEXA has validated the teacher's credentials. */
  teacherVerified?: boolean;
  /** Active institution membership IDs loaded from trusted server-side data. */
  institutionMembershipIds?: readonly string[];
  /** Institution whose resources are being accessed. */
  targetInstitutionId?: string;
  /** True only when a parent/guardian link has been verified and is active. */
  hasVerifiedGuardianLink?: boolean;
};

/**
 * Policy-level authorization. This does not replace authentication, ownership
 * checks, tenant-scoped SQL/RLS, or server-side loading of trusted context.
 */
export function hasPermission(
  role: AccountRole,
  permission: Permission,
  context: AuthorizationContext = {}
): boolean {
  const rolePermissions: readonly Permission[] = ROLE_PERMISSIONS[role];
  if (!rolePermissions.includes(permission)) return false;

  if (role === "platform_admin") return true;

  if (
    role === "teacher" &&
    (permission === "assessment:author" || permission === "classroom:manage")
  ) {
    return context.teacherVerified === true;
  }

  if (role === "parent" && permission === "guardian:read:linked") {
    return context.hasVerifiedGuardianLink === true;
  }

  if (
    role === "institution_admin" &&
    (permission === "classroom:manage" ||
      permission === "learners:manage" ||
      permission === "institution:manage")
  ) {
    return Boolean(
      context.targetInstitutionId &&
      context.institutionMembershipIds?.includes(context.targetInstitutionId)
    );
  }

  return true;
}

import { ROLE_PERMISSIONS } from "./roles";
