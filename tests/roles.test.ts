import test from "node:test";
import assert from "node:assert/strict";
import { hasPermission } from "../src/lib/role-policy.ts";

test("learner keeps self-service learning permissions only", () => {
  assert.equal(hasPermission("learner", "learning:read"), true);
  assert.equal(hasPermission("learner", "platform:manage"), false);
  assert.equal(hasPermission("learner", "classroom:manage"), false);
});

test("teacher authoring requires a validated teacher flag", () => {
  assert.equal(hasPermission("teacher", "assessment:author"), false);
  assert.equal(hasPermission("teacher", "classroom:manage"), false);
  assert.equal(hasPermission("teacher", "assessment:author", { teacherVerified: true }), true);
  assert.equal(hasPermission("teacher", "classroom:manage", { teacherVerified: true }), true);
});

test("parent access requires a verified guardian link", () => {
  assert.equal(hasPermission("parent", "guardian:read:linked"), false);
  assert.equal(hasPermission("parent", "guardian:read:linked", { hasVerifiedGuardianLink: true }), true);
});

test("institution admin is restricted to a trusted active institution membership", () => {
  assert.equal(hasPermission("institution_admin", "institution:manage"), false);
  assert.equal(
    hasPermission("institution_admin", "institution:manage", {
      targetInstitutionId: "school-a",
      institutionMembershipIds: ["school-b"]
    }),
    false
  );
  assert.equal(
    hasPermission("institution_admin", "institution:manage", {
      targetInstitutionId: "school-a",
      institutionMembershipIds: ["school-a"]
    }),
    true
  );
});

test("platform admin retains global permissions", () => {
  assert.equal(hasPermission("platform_admin", "platform:manage"), true);
  assert.equal(hasPermission("platform_admin", "institution:manage"), true);
});
