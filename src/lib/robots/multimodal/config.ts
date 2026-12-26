/**
 * Server-only, fail-closed feature flags for robot multimodal capabilities.
 * All flags default to false. A capability is active only when both the
 * master switch and its individual switch are explicitly enabled.
 */

import "server-only";

export interface RobotMultimodalConfig {
  enabled: boolean;
  heygenRender: boolean;
  hyperframes: boolean;
  liveAvatar: boolean;
  webRtc: boolean;
  nvidiaAce: boolean;
  nvidiaRivaAsr: boolean;
  nvidiaRivaTts: boolean;
  nvidiaTao: boolean;
}

function isTrue(value: string | undefined): boolean {
  return value === "true";
}

export function getRobotMultimodalConfig(
  env: Record<string, string | undefined> = process.env
): RobotMultimodalConfig {
  const enabled = isTrue(env.ROBOT_MULTIMODAL_ENABLED);

  return {
    enabled,
    heygenRender: enabled && isTrue(env.ROBOT_HEYGEN_RENDER_ENABLED),
    hyperframes: enabled && isTrue(env.ROBOT_HYPERFRAMES_ENABLED),
    liveAvatar: enabled && isTrue(env.ROBOT_LIVE_AVATAR_ENABLED),
    webRtc: enabled && isTrue(env.ROBOT_WEBRTC_ENABLED),
    nvidiaAce: enabled && isTrue(env.ROBOT_NVIDIA_ACE_ENABLED),
    nvidiaRivaAsr: enabled && isTrue(env.ROBOT_NVIDIA_RIVA_ASR_ENABLED),
    nvidiaRivaTts: enabled && isTrue(env.ROBOT_NVIDIA_RIVA_TTS_ENABLED),
    nvidiaTao: enabled && isTrue(env.ROBOT_TAO_PIPELINE_ENABLED)
  };
}

export function getRobotMultimodalPublicStatus() {
  const config = getRobotMultimodalConfig();

  return {
    enabled: config.enabled,
    capabilities: {
      heygenRender: config.heygenRender,
      hyperframes: config.hyperframes,
      liveAvatar: config.liveAvatar,
      webRtc: config.webRtc,
      nvidiaAce: config.nvidiaAce,
      nvidiaRivaAsr: config.nvidiaRivaAsr,
      nvidiaRivaTts: config.nvidiaRivaTts,
      nvidiaTao: config.nvidiaTao
    }
  };
}
