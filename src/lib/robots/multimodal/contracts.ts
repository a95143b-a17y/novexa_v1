/**
 * Provider-neutral contracts for NOVEXA robot multimodal capabilities.
 * These types contain no provider credentials and are safe to share between
 * server-side orchestration modules. Do not import provider SDKs here.
 */

export type RobotMultimodalCapability =
  | "prepared-avatar-video"
  | "video-composition"
  | "live-avatar"
  | "realtime-media"
  | "speech-recognition"
  | "speech-synthesis"
  | "avatar-animation"
  | "vision-adaptation";

export type RobotMultimodalProvider =
  | "heygen-render"
  | "hyperframes"
  | "heygen-liveavatar"
  | "webrtc"
  | "nvidia-ace"
  | "nvidia-riva-asr"
  | "nvidia-riva-tts"
  | "nvidia-tao";

export type RobotSessionState =
  | "created"
  | "awaiting_consent"
  | "ready"
  | "connecting"
  | "active"
  | "ending"
  | "ended"
  | "denied"
  | "expired"
  | "provider_error"
  | "revoked";

export type RobotConsentType =
  | "camera"
  | "microphone"
  | "live_avatar"
  | "transcription"
  | "recording";

export interface RobotConsentGrant {
  type: RobotConsentType;
  granted: boolean;
  policyVersion: string;
  capturedAt: string;
  revokedAt?: string;
}

export interface CreateRobotSessionInput {
  robotId: string;
  purpose: "lesson" | "tutoring" | "accessibility" | "support";
  locale: string;
  ageMode: "junior" | "standard";
  requestedCapabilities: RobotMultimodalCapability[];
}

export interface RobotSessionDescriptor {
  id: string;
  robotId: string;
  state: RobotSessionState;
  createdAt: string;
  expiresAt: string;
}

export type RobotUsageUnit =
  | "text_input_tokens"
  | "text_output_tokens"
  | "audio_seconds"
  | "characters"
  | "rendered_video_seconds"
  | "processed_frames"
  | "ocr_pages"
  | "provider_units";

export interface RobotProviderUsage {
  unit: RobotUsageUnit;
  quantity: number;
  providerReported: boolean;
  priceVersion?: string;
  verifiedCostMicros?: number;
  currency?: string;
}

export interface RobotMediaArtifact {
  id: string;
  contentType: string;
  byteSize: number;
  expiresAt: string;
  // Access must be granted by an authenticated server route. Never store a
  // public provider URL in this contract.
}

export type RobotProviderErrorCode =
  | "DISABLED"
  | "NOT_CONFIGURED"
  | "INVALID_INPUT"
  | "UNAUTHORIZED"
  | "QUOTA_EXCEEDED"
  | "TIMEOUT"
  | "UPSTREAM_ERROR"
  | "INVALID_RESPONSE"
  | "UNAVAILABLE";

export class RobotProviderError extends Error {
  constructor(
    message: string,
    public readonly code: RobotProviderErrorCode,
    public readonly retryable = false
  ) {
    super(message);
    this.name = "RobotProviderError";
  }
}

export interface AvatarRenderRequest {
  script: string;
  locale: string;
  avatarId: string;
  outputAspectRatio?: "16:9" | "9:16" | "1:1";
}

export interface LiveAvatarSessionRequest {
  sessionId: string;
  locale: string;
  avatarId: string;
  allowAudio: boolean;
  allowVideo: boolean;
}

export interface LiveAvatarSession {
  providerSessionId: string;
  expiresAt: string;
  // Short-lived room/session credentials are returned only to an authorized
  // server handler and must never be logged or persisted in plaintext.
  clientConnectionData: Record<string, string>;
}

export interface SpeechRecognitionRequest {
  sessionId: string;
  locale: string;
  audioReference: string;
}

export interface SpeechSynthesisRequest {
  text: string;
  locale: string;
  voiceId: string;
}

export interface RobotProviderAdapter {
  readonly provider: RobotMultimodalProvider;
  readonly capabilities: readonly RobotMultimodalCapability[];
}

/**
 * Identity assurance is account/session based. A profile image is a display
 * avatar only and must never be used for face matching or biometric proof.
 */
export type IdentityVerificationMethod =
  | "authenticated_account_session"
  | "passkey"
  | "email_one_time_code"
  | "phone_one_time_code"
  | "guardian_approval"
  | "manual_support_review";

export type IdentityVerificationStatus =
  | "not_required"
  | "pending"
  | "verified"
  | "expired"
  | "revoked"
  | "failed";

export interface IdentityVerificationRecord {
  userId: string;
  method: IdentityVerificationMethod;
  status: IdentityVerificationStatus;
  verifiedAt?: string;
  expiresAt?: string;
  policyVersion: string;
  // Never add face images, face embeddings, biometric templates or GPS here.
}

/**
 * Admin access is permission-scoped and audited, not an unrestricted
 * "view every field" capability. Sensitive access requires a separate,
 * time-limited, reasoned approval and is unavailable by default.
 */
export type AdminPermission =
  | "dashboard:read"
  | "accounts:read_limited"
  | "security:review"
  | "billing:read"
  | "support:case_access"
  | "audit:read"
  | "sensitive_data:temporary_access";

export interface AdminAccessGrant {
  adminUserId: string;
  permission: AdminPermission;
  grantedAt: string;
  expiresAt?: string;
  approvalId?: string;
  reason?: string;
}

export interface AdminAuditEvent {
  actorUserId: string;
  action: string;
  targetType: "account" | "session" | "billing" | "security" | "preference";
  targetId: string;
  reason?: string;
  occurredAt: string;
  correlationId: string;
}

/**
 * Promotion targeting uses user-selected event interests, never an inferred
 * religion or other sensitive belief. Store event identifiers, not a faith
 * label. Users can change or clear these preferences at any time.
 */
export interface HolidayPromotionPreferences {
  countryCode: string;
  selectedEventIds: string[];
  source: "user_selected";
  updatedAt: string;
  marketingNotificationsEnabled: boolean;
}

export interface UpdateHolidayPromotionPreferencesInput {
  countryCode?: string;
  selectedEventIds: string[];
  marketingNotificationsEnabled: boolean;
}
