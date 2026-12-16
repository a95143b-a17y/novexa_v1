# NVIDIA quota policy governance

## Roles

Only a session whose Better Auth role is `platform_admin` may read or propose quota policies through the admin API.

## Two-person approval

- A platform administrator may create a policy in `draft` state.
- Draft creation writes an `audit_events` proposal with `requires_human_approval = true`.
- A different platform administrator must activate the draft.
- The creator cannot approve their own policy.
- Activation archives the previously active policy for the same scope in the same PostgreSQL transaction.
- The active-policy partial unique index remains the final concurrency guard.
- Activation is recorded in `audit_events` with the approving administrator and timestamp.

## Supported scopes

- `plan`: currently only `level_2` and `level_3`.
- `user`: a NOVEXA profile ID.
- `institution`: an institution UUID.

A user override controls the individual allowance before plan fallback. An institution policy is an additional pooled ceiling, not a replacement for the personal ceiling.

## Operational constraints

- No default quota values are seeded.
- Policies must be proposed from verified commercial and provider cost assumptions.
- No policy write endpoint accepts a price or a browser-provided subscription entitlement.
- The API is not enabled until migration `0011_nvidia_institution_quotas.sql` is reviewed and applied to the intended non-production database.
- The API is not a substitute for role review, audit review, backup, or deployment approval.
