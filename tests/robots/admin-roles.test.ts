import { describe, expect, it } from "vitest";
import {
  isSuperAdminRole,
  PERMISSIONS,
  roleHasPermission,
  SUPER_ADMIN_ROLE
} from "../../src/lib/roles";

describe("NOVEXA central supreme administrator", () => {
  it("uses the existing platform_admin database role as the central super-admin role", () => {
    expect(SUPER_ADMIN_ROLE).toBe("platform_admin");
    expect(isSuperAdminRole("platform_admin")).toBe(true);
    expect(isSuperAdminRole("learner")).toBe(false);
    expect(isSuperAdminRole(undefined)).toBe(false);
  });

  it("grants the central administrator every declared platform permission", () => {
    for (const permission of PERMISSIONS) {
      expect(roleHasPermission("platform_admin", permission)).toBe(true);
    }
  });

  it("does not grant central platform permissions to ordinary accounts", () => {
    expect(roleHasPermission("learner", "platform:manage")).toBe(false);
    expect(roleHasPermission("teacher", "platform:robots:manage")).toBe(false);
    expect(roleHasPermission("institution_admin", "platform:billing:manage")).toBe(false);
  });
});
