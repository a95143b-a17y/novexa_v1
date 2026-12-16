# NVIDIA NIM — usage reservations and quotas

## Scope

This module implements an atomic, per-user monthly reservation ledger for NVIDIA requests. It is an enforcement primitive, not a complete billing system.

## Data model

- `nvidia_usage_buckets`: one row per user and UTC calendar month, with request count, reserved tokens and consumed tokens.
- `nvidia_usage_reservations`: one row per attempted provider call, with reserved token estimate and a terminal state (`settled` or `released`).
- No prompt, response, course content, learner name, or provider credential is stored.

## Transaction model

1. The caller supplies the authenticated user ID, a conservative token estimate and a policy.
2. A transaction creates the monthly bucket if needed.
3. A conditional SQL update atomically checks both the request ceiling and token ceiling while reserving capacity.
4. Only after a successful reservation may the caller invoke the provider.
5. On success, the caller settles the reservation with actual token usage.
6. On provider failure, the caller releases reserved tokens. The attempt remains counted against the monthly request ceiling.

The database row update is the concurrency boundary; application-memory counters are not used.

## Policy ownership and limitations

- The caller supplies `maxRequestsPerMonth` and `maxTokensPerMonth`; this code does not invent plan quotas or provider prices.
- The caller must calculate a conservative token reservation using the selected model's tokenizer and maximum output allowance.
- Actual usage can exceed the estimate; it is recorded in full and subsequent reservations are denied when the ceiling is reached.
- The current scope is per-user. Institution-wide pooled quotas, subscription-tier policy resolution, USD cost accounting, refunds and admin override workflows are not implemented.
- The service is not yet wired to an inference route. Do not expose inference until the authenticated caller, model-aware token estimation, provider usage reconciliation and policy source are implemented and tested together.

## Migration safety

Migration `0010_nvidia_usage_quotas.sql` is additive and is not run by the application. The number 0010 deliberately follows the separate integration branch migrations 0004–0009. Apply only after the branches are reconciled, then after review, backup and explicit approval in a non-production environment first.


## Institution-level pooled quotas

Migration `0011_nvidia_institution_quotas.sql` adds:
- a policy registry with draft/active/archived states and effective dates;
- a monthly institution bucket, separate from each member's personal bucket;
- an optional institution reference on each usage reservation.

When an institution is supplied, the usage service verifies an active membership and reserves both the personal and institution allowances in the same database transaction. If either ceiling is reached, the whole reservation is rolled back. Settlement and release update both ledgers.

No policy rows are seeded. This is intentional: NOVEXA must approve real request/token limits per plan and institution before activation. The registry does not currently resolve Stripe subscriptions or set prices. The trusted server caller must supply the individual and institution policies. Institution administration screens, policy-change authorization and pooled quota reporting remain separate work.


## Active policy resolution

The server-only policy resolver uses this precedence for the individual allowance:
1. an active user-specific override;
2. otherwise, the active policy for the user's verified plan code.

When an institution is selected, an active institution policy is also required and returned as a second pooled ceiling. Effective dates are checked against database time. Missing policies and malformed stored values fail closed.

The resolver does not read subscription state itself. Its caller must derive the plan code from a verified server-side subscription/entitlement; a browser-supplied plan code is not trusted. No policy values are seeded and no admin write API is exposed yet.


## Policy-enforced chat lifecycle

The server-only `createNvidiaChatCompletionWithPolicy` orchestration:
1. resolves the active user/plan policy and optional institution policy;
2. reserves the individual and institution budgets transactionally;
3. calls the NVIDIA chat adapter only after both reservations succeed;
4. settles actual provider token usage, or the full reservation if usage metadata is absent;
5. releases reserved capacity after a provider failure.

This is an internal service, not an HTTP endpoint. It does not authenticate sessions itself. Only a server route that has verified the session, role, subscription entitlement and institution membership context may call it. The caller must provide a conservative tokenizer-based reservation estimate. No route is exposed until those checks and the relevant billing schema are integrated.


## Verified subscription entitlement

The entitlement resolver reads only Stripe subscription records synchronized by the server webhook. It requires:
- provider `stripe`;
- status `active` or `trialing`;
- a current billing period with a start no later than database time and an end later than database time;
- a supported NOVEXA plan code (`level_2` or `level_3`).

For an institution context, the user must also have an active membership and the institution must have its own active subscription. A personal subscription takes precedence for the individual plan; the institution subscription supplies access when the user has no personal subscription. Unsupported, missing or expired entitlements fail closed.

This resolver assumes the subscription rows are written only by the verified Stripe webhook. It does not activate Stripe LIVE, change checkout prices, or expose a route. The service must still be called only after a request handler validates the authenticated session and allowed role.


## Model registry and cost accounting

Migration `0012_nvidia_model_cost_registry.sql` adds:
- a capability-aware model registry with tokenizer ID, context/output limits, modalities and official documentation URL;
- versioned price records with source URL, verification timestamp and effective dates;
- optional model, price version, token breakdown and cost fields on usage reservations.

No model or price is seeded or automatically approved. A model must be checked against its current NVIDIA documentation and the price record must be verified before activation. Price rates are stored in integer microUSD per million tokens, with USD explicitly constrained in the schema.

The cost helper uses integer `BigInt` arithmetic and rounds upward to the nearest microUSD. It does not estimate tokens; token counts must come from the selected model's tokenizer or validated provider usage metadata. This prevents a placeholder tokenizer or invented price from being treated as production data.
