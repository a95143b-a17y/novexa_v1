# NOVEXA — Robot Multimodal Layer
## Technical integration specification

- Date: 2026-12-26
- Status: isolated implementation specification; providers remain disabled until credentials, contracts, infrastructure and tests are approved.
- Target branch: `feat/robot-multimodal-layer`
- Scope: shared capability layer for NOVEXA educational and administrative robots.
- Related specifications: `NVIDIA_MULTIMODAL_API_CONTRACTS.md`, `NVIDIA_MULTIMODAL_ARCHITECTURE.md`.

## 1. Scope and non-goals

This layer adds a common orchestration boundary for text, speech, real-time audio/video, rendered avatar video and optional 3D animation. It does not make every provider mandatory and does not imply that a provider account, GPU cluster, licence or paid entitlement exists.

Explicit non-goals:
- no face recognition, face matching, biometric identity verification or emotion inference from a user's face;
- no GPS/location collection for identity verification;
- no always-on camera or microphone;
- no recording of a session by default;
- no autonomous activation of paid providers or production endpoints;
- no production database migration or deployment in this phase;
- no religion inference or mandatory religion field for promotion targeting;
- no unrestricted administrator access to every personal or sensitive user field.

## 2. Shared architecture

All robot clients call the NOVEXA Multimodal Gateway. They never call HeyGen, NVIDIA or a WebRTC vendor directly.

```mermaid
flowchart TD
  UI[Robot UI: web / mobile] --> CONSENT[Consent & Permission Gate]
  CONSENT --> SESSION[Session Orchestrator]
  SESSION --> GW[Multimodal Gateway]
  GW --> ASR[Speech-to-Text Adapter]
  GW --> LLM[Robot Intelligence / Policy]
  LLM --> TTS[Text-to-Speech Adapter]
  GW --> RTC[WebRTC Session Provider]
  GW --> AVATAR[Avatar Runtime Adapter]
  AVATAR --> LIVE[Live Avatar Provider]
  AVATAR --> NVIDIA[NVIDIA ACE / Audio2Face]
  GW --> VIDEO[Video Render Queue]
  VIDEO --> HEYGEN[HeyGen Render Adapter]
  VIDEO --> HF[HyperFrames Composer]
  GW --> SAFETY[Safety, Audit & Retention]
```

Core services:
1. **Capability Registry** — provider, capability, supported locales, deployment mode, status, version, licence review, cost dimension and feature flags.
2. **Consent & Permission Gate** — user/parent consent, role permissions, camera/microphone permissions and session purpose.
3. **Session Orchestrator** — session lifecycle, timeouts, reconnects, provider routing and fallback.
4. **Multimodal Gateway** — provider-neutral request/response contracts and server-side credentials.
5. **Media Job Queue** — asynchronous render/transcription/processing jobs; no long-running media render in a web request.
6. **Usage Ledger** — separate metering for text tokens, audio seconds, generated video seconds, frames and provider-specific units.
7. **Safety & Audit** — access events, consent changes, provider errors, deletion requests and administrative approvals.

## 3. Provider responsibilities and boundaries

| Capability | Candidate technology | Responsibility | Required proof before activation |
|---|---|---|---|
| Prepared avatar lessons | HeyGen | Avatar video generation | Workspace entitlement, API contract, pricing and sample render |
| Video composition | HyperFrames | Timeline, captions, overlays and final render | Supported render environment, fonts/assets licensing and export test |
| Live avatar conversation | HeyGen LiveAvatar | Interactive avatar session | Separate entitlement/API, supported locales, latency and billing tests |
| Real-time media transport | WebRTC + selected SFU | Encrypted audio/video transport | Provider/hosting choice, TURN/STUN, auth, mobile/browser interoperability |
| 3D avatar animation | NVIDIA ACE + Audio2Face-3D | Facial animation and lip synchronization | Supported SDK/runtime, GPU profile, licence and measured latency |
| Speech recognition | NVIDIA Riva or approved alternative | ASR/transcription | Exact model, languages, endpoint mode, licence, GPU and unit pricing |
| Speech generation | NVIDIA Riva or approved alternative | TTS | Exact voice/model, language quality, rights, latency and pricing |
| Conversation model | NOVEXA-approved model via provider-neutral adapter | Robot reasoning and response | Model card, safety evaluation, entitlement, quotas and cost |
| Vision model adaptation | NVIDIA TAO | Train/adapt approved non-biometric vision models | Specific use case, dataset rights, GPU and validation benchmark |
| Agent procedures | NVIDIA Agent Skills | Developer/agent workflow guidance | Read skill instructions, inspect scripts/dependencies/licence before use |
| Data-centre acceleration | NVIDIA DOCA | BlueField/ConnectX infrastructure offload | Actual compatible hardware and measured infrastructure need |

Important:
- HeyGen video rendering and LiveAvatar are separate capability paths. Do not assume the standard video-generation entitlement includes real-time sessions.
- HyperFrames is a composition/rendering component, not a WebRTC server.
- NVIDIA ACE/Audio2Face is an avatar animation path, not a substitute for identity authentication or a complete meeting service.
- TAO is not a live avatar engine.
- DOCA is optional infrastructure work and is not a browser-app dependency.
- Riva and self-hosted NIM endpoints must not be assumed available through the hosted NVIDIA API hostname. Confirm the deployment mode for every model.

## 4. Provider-neutral interfaces

Define server-only interfaces before implementing vendor adapters:

- `AvatarRenderProvider.render(input): RenderJob`
- `LiveAvatarProvider.createSession(input): LiveSession`
- `RealtimeMediaProvider.createRoom(input): RoomCredentials`
- `SpeechRecognitionProvider.transcribe(input): Transcript`
- `SpeechSynthesisProvider.synthesize(input): AudioArtifact`
- `AvatarAnimationProvider.animate(input): AnimationStream`
- `VideoComposerProvider.compose(input): RenderJob`

Every adapter must:
- validate input and output schemas;
- use server-side secrets only;
- apply bounded timeouts, response-size limits and retry policy;
- reject unexpected redirects and unapproved hosts;
- normalize provider errors without leaking credentials or internal URLs;
- return provider request IDs for support without storing raw media;
- report provider usage only when the provider supplies trustworthy measurements;
- support a disabled state and a provider-level circuit breaker.

No browser-supplied provider name, model ID, price, role or subscription level is trusted. The server resolves capability, entitlement, quota and model selection.

## 5. Session lifecycle and proposed API

All endpoints are authenticated server routes. Exact route placement must follow the repository's existing routing conventions during implementation.

- `POST /api/robots/sessions` — create a session after permission and entitlement checks.
- `POST /api/robots/sessions/:id/consent` — record the user's consent choices.
- `POST /api/robots/sessions/:id/live-avatar` — request a provider session after consent.
- `POST /api/robots/sessions/:id/end` — close the provider session and revoke ephemeral credentials.
- `POST /api/robots/video-jobs` — enqueue a prepared video render.
- `GET /api/robots/video-jobs/:id` — return job status and safe artifact metadata.
- `DELETE /api/robots/sessions/:id/media` — initiate deletion of retained media artifacts where any were explicitly created.

Session states:
`created → awaiting_consent → ready → connecting → active → ending → ended`.
Exceptional states: `denied`, `expired`, `provider_error`, `revoked`.

A live session must expire automatically. Provider room credentials must be short-lived and scoped to one room/session. A user must be able to end the session immediately.

## 6. Data contracts (logical, not a migration)

### RobotMultimodalSession
- id, user_id, robot_id, tenant_id (when applicable)
- purpose, locale, age_mode
- state, provider, provider_session_id
- created_at, started_at, ended_at, expires_at
- consent_version, consented_at, revoked_at
- retention_policy_id
- no face template, face embedding, biometric identity or GPS field

### RobotSessionConsent
- session_id, user_id, consent_type
- granted, policy_version, captured_at, revoked_at
- consent types: `camera`, `microphone`, `live_avatar`, `transcription`, `recording`
- recording defaults to false and is not required for a live session

### RobotMediaJob
- id, owner_id, robot_id, job_type, provider
- status, provider_job_id, created_at, completed_at, expires_at
- artifact reference, content type, size, deletion status
- no public artifact URL until authorization and signed URL generation

### RobotUsageEvent
- session_id, provider, capability, model_version
- unit_type, quantity, verified_cost, currency, price_version
- occurred_at, reconciliation_status
- unit types remain separate: text tokens, audio seconds, characters, rendered video seconds, frames, OCR pages and provider-specific units

These are design contracts only. Do not add a database migration until the actual ORM/schema, tenant isolation, retention rules and migration ordering have been inspected.

## 7. Consent, child safety and privacy

- Camera and microphone are off until the user explicitly enables them in the current session.
- Show a persistent camera/microphone active indicator and a clear end-session control.
- Offer audio-only and text-only alternatives.
- Do not compare the live face to a profile photo. Do not infer identity or emotions from a face.
- Authenticate through NOVEXA account/session controls and, where required, a non-biometric verification step.
- For children, require the applicable parental authorization and account-level controls before enabling live media.
- Junior mode uses age-appropriate language, short turns, patient explanations and positive educational encouragement. It must not impersonate a parent or claim human feelings.
- No voice cloning or reference-voice feature for minors.
- No external contact, sharing or recording unless separately authorized and disclosed.
- Transcripts, if enabled, are optional, access-controlled and subject to a defined retention/deletion policy.
- Treat audio/video as sensitive content; do not log raw media or transcripts in application logs.
- Provide deletion workflows and document any provider-side retention that NOVEXA cannot control.
- Complete a privacy impact assessment and legal review before enabling processing of children's live audio/video.

## 8. Emotional expression and Junior mode

Emotional expression is a configurable presentation layer, not a claim that the robot has human feelings.

Supported expression intents:
- `encourage`, `celebrate`, `explain_calmly`, `show_curiosity`, `acknowledge_confusion`, `neutral`.

Each intent maps to permitted avatar expression, voice prosody and UI animation. The mapping must be deterministic, tested and adjustable for accessibility. Avoid guilt, possessiveness, emotional pressure or language suggesting the child owes the robot attention.

Junior mode profile:
- simpler vocabulary and one instruction at a time;
- brief explanations and concrete examples;
- optional playful animation and short knowledge checks;
- no manipulative reward loops or pressure;
- parent/teacher controls for session duration and feature availability;
- escalation to a responsible adult when the child asks for help outside the robot's educational scope.

## 9. Reliability, observability and cost controls

Measure separately:
- session start time and connection success rate;
- end-to-end speech response latency (p50/p95);
- ASR word error rate by language and accent;
- TTS intelligibility and pronunciation quality;
- lip-sync offset and avatar frame rate;
- WebRTC packet loss, jitter and reconnect rate;
- render queue time and render failure rate;
- provider usage and verified cost by unit;
- fallback rate and provider availability.

Fallback sequence:
1. live avatar unavailable → audio-only;
2. audio unavailable → text conversation;
3. 3D animation unavailable → static avatar;
4. video connection unstable → reduce resolution/frame rate or end video safely.

Use quotas, per-session duration limits, provider circuit breakers and budget alerts. Do not invent prices or convert one usage unit into another. Reconcile only provider-reported usage against a dated, verified price record.

## 10. Feature flags and safe defaults

All new capabilities remain disabled until each provider has been tested and approved:

- `ROBOT_MULTIMODAL_ENABLED=false`
- `ROBOT_LIVE_AVATAR_ENABLED=false`
- `ROBOT_WEBRTC_ENABLED=false`
- `ROBOT_HEYGEN_RENDER_ENABLED=false`
- `ROBOT_HYPERFRAMES_ENABLED=false`
- `ROBOT_NVIDIA_ACE_ENABLED=false`
- `ROBOT_NVIDIA_RIVA_ASR_ENABLED=false`
- `ROBOT_NVIDIA_RIVA_TTS_ENABLED=false`
- `ROBOT_TAO_PIPELINE_ENABLED=false`
- `ROBOT_DOCA_ENABLED=false`

These are proposed names, not active environment variables. Provider credentials must be stored in the deployment secret manager and must never be committed to Git.

## 11. Implementation sequence and acceptance gates

### Phase 0 — repository and provider audit
- Inspect actual framework, route conventions, authentication, tenant model, storage and job queue.
- Confirm HeyGen LiveAvatar entitlement and API contract separately from render APIs.
- Confirm HyperFrames execution environment and licensing of assets/fonts.
- Choose WebRTC SFU/hosting and TURN/STUN strategy.
- Confirm NVIDIA model availability, deployment mode, supported locales, GPU and licence.
- Confirm cost dimensions and retention terms.

Exit gate: provider decision record with verified documentation, account entitlements and cost model.

### Phase 1 — provider-neutral contracts
- Add TypeScript interfaces, validators and normalized error types.
- Add feature-flag resolution and disabled-by-default provider registry.
- Add unit tests with mocked providers only.
- No database migration or external API calls.

Exit gate: typecheck and unit tests pass; no secret or provider call is required.

### Phase 2 — prepared video pipeline
- Add asynchronous job orchestration.
- Integrate HeyGen render adapter and HyperFrames composer independently.
- Test one non-personal sample asset.
- Add artifact access control, expiration and deletion.

Exit gate: render output validated, cost reconciled and artifact access tested.

### Phase 3 — real-time session prototype
- Implement consent and session state machine.
- Integrate WebRTC with short-lived room credentials.
- Integrate LiveAvatar only after entitlement verification.
- Test desktop, iOS Safari and Android browsers.
- Confirm audio-only/text fallback.

Exit gate: no camera/microphone activation before consent; end-session revokes credentials; latency and cost measured.

### Phase 4 — voice and avatar animation
- Benchmark Riva ASR/TTS against the selected alternative by language.
- Integrate ACE/Audio2Face only if runtime and GPU requirements are satisfied.
- Measure lip-sync and response latency.
- Keep provider-specific usage metering separate.

Exit gate: quality, latency, rights and cost meet documented thresholds.

### Phase 5 — Junior and emotional presentation
- Add expression intents and Junior profile.
- Complete age-appropriate safety and accessibility testing.
- Obtain required parental/guardian approvals and privacy review.

Exit gate: no manipulative emotional behavior, no biometric processing and parental controls verified.

### Phase 6 — controlled rollout
- Internal test accounts only, then limited Preview cohort.
- Human approval for each feature flag.
- Monitor cost, latency, incidents and provider errors.
- Document rollback and disable switches.
- Production rollout requires separate explicit approval.

## 12. Identity assurance without face recognition

A profile photograph is a display avatar only. It is not proof that the person in front of the robot owns the account. NOVEXA must not compare a live camera image with the profile image, generate face embeddings, perform face matching or silently infer identity.

Identity assurance is provided by the authenticated account session and risk-based, non-biometric checks:
- normal session: verify the authenticated NOVEXA session and its expiry;
- new device, suspicious activity or high-risk action: require a passkey or one-time code through a verified channel;
- child account: use the parent/guardian approval and account controls applicable to the action;
- unresolved support case: use a documented manual review that does not require face recognition.

The live avatar feature must be unavailable until the session is authenticated and the user has separately consented to camera/microphone access. Camera permission is for the live conversation only, not for identity verification. Do not request GPS coordinates as an identity factor. Store the verification method, status, timestamps and policy version only; do not store face images or biometric templates for this purpose.

## 13. Administrator command centre and data access

The platform owner needs a comprehensive operational view, but "administrator" must not mean unrestricted access to every personal field. Apply least privilege, purpose limitation and auditable access.

### Global operational dashboard
The owner-level dashboard may aggregate:
- total accounts, active accounts and account lifecycle states;
- subscription tier, payment state and billing events needed for support;
- robot/session availability, errors, latency, usage and provider costs;
- security alerts, suspicious login events and account recovery status;
- support cases, consent status and data-retention/deletion workflow status;
- aggregated promotion reach, event opt-ins and campaign performance.

### Account detail view
A restricted account detail view may show only fields needed for a defined operational purpose, such as account ID, display name, verified contact status, role, tenant, subscription state, locale, country selected in the account, security status and recent audit events. Mask contact details by default where possible.

### Sensitive data boundary
- Do not expose passwords, authentication tokens, passkeys, recovery secrets, raw identity documents, raw audio/video, private message content or full transcripts in the general admin dashboard.
- Do not expose a user's religious belief or other special-category data in general account lists.
- Support access to a specific user's content only for a documented support/security case, with a reason, narrowly scoped permissions, time limit and audit record.
- Sensitive-data access must be exceptional, separately approved, time-limited and logged. No silent impersonation of users.
- Every admin read of a restricted record must record actor, target, purpose/reason, timestamp and correlation ID.
- Provide role separation: platform owner, security operator, billing operator, support operator and technical operator. Each role receives only the permissions it needs.
- Require strong MFA for privileged accounts and re-authentication for high-risk actions.
- Provide access reviews, export controls, retention limits and a break-glass procedure with post-event review.

The owner dashboard should provide complete operational oversight and the ability to investigate incidents, not unrestricted plaintext visibility into every user's private or sensitive information.

## 14. Holiday and cultural promotion preferences

NOVEXA must support users whose interests span multiple national, cultural and religious calendars. A French account may opt into the French national calendar, including 14 July, and also choose Eid al-Fitr and Eid al-Adha. These choices must coexist; selecting one must never exclude another.

Preferred design:
- Ask users which events or calendars they want to follow, not "what is your religion?".
- Let users select individual events, cultural calendars, national holidays and religious observances independently.
- A user may select events from multiple traditions and countries, subject to the promotion's country/account eligibility rules.
- Store selected event IDs and the country used for promotion eligibility. Do not derive or infer a religion from name, language, location, purchases, selected events or behavior.
- Do not require a religion field to receive a promotion. Event selection is optional and editable at any time.
- Use explicit opt-in for promotional notifications, with separate controls for in-app, email and push channels.
- Do not expose individual event selections in general admin dashboards. Use aggregated campaign statistics; access to an individual preference requires a documented support purpose and restricted permission.
- Do not use event preferences for unrelated profiling, advertising or eligibility decisions.
- Provide clear controls to review, change and delete event preferences.

If NOVEXA ever considers collecting religious affiliation as a separate optional profile attribute, that is a distinct special-category-data processing purpose. It requires a separate legal assessment, explicit consent where applicable, a clear explanation, strict access controls, retention/deletion rules and additional safeguards—especially for children. It must not be implemented as a prerequisite for holiday promotions.

## 15. Current execution status

Implemented on this branch:
- provider-neutral TypeScript contracts for robot sessions, consent, usage, media artifacts and normalized provider errors;
- server-only feature-flag resolution with a master switch and individual switches, all disabled by default;
- unit tests covering disabled defaults, fail-closed behavior and selective activation;
- an example environment file with no credentials;
- a CI workflow path update intended to run typecheck and unit tests for these files;
- TypeScript contracts for non-biometric identity assurance, administrator permissions/audit events and user-selected holiday/event preferences.
- Existing `platform_admin` role explicitly designated as the Administrateur suprême central; it receives every declared platform-management permission without changing the existing PostgreSQL enum.
- Central dashboard labels updated and an operational overview API added for aggregate user, verified-email, institution, subscription and recent-audit counts.
- User directory API remains restricted to `platform_admin`, now includes preferred language/timezone and logs directory reads to `audit_events`.
- Unit tests added for central administrator role recognition and permission coverage.
- CI workflow path filters expanded to include the central admin authorization and account-management files.

Specification additions:
- profile photo explicitly defined as a display avatar, never identity proof;
- non-biometric account/session verification flow documented;
- global admin observability separated from restricted personal/sensitive data access;
- optional event selection supports multiple national, cultural and religious observances without requiring or inferring religion;
- special-category data protections and child-safety constraints documented.

Verification still pending:
- GitHub Actions has not yet returned a test/typecheck run for this branch;
- the Vercel Preview deployment for the latest commit has not been confirmed Ready;
- no external provider adapter has been connected or called;
- no HeyGen LiveAvatar entitlement, HyperFrames runtime, WebRTC SFU/TURN service or NVIDIA GPU deployment has been verified;
- no database migration, production secret, paid provider activation or production deployment has been performed;
- the new robot contracts are still type definitions only; they do not yet create multimodal session routes, provider adapters or working identity-verification flows.
- the admin overview endpoint and dashboard UI are implemented against the existing schema, but they require the NOVEXA migrations and Better Auth tables to be present in the target database.
- the central administrator role is defined in application code and the existing enum as `platform_admin`; the actual owner account still needs to be promoted through the controlled admin-promotion process.
- the latest Vercel Preview is still building; the earlier build failed on a TypeScript ProcessEnv typing issue, which has since been corrected in the latest branch commit.

The next step is to inspect the repository's actual authentication, authorization, tenant and data model, then implement the consent/session and preference services against those verified foundations. Do not implement guessed routes or schema names before inspecting the relevant source files.
