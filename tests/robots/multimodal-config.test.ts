import { describe, expect, it } from "vitest";
import { getRobotMultimodalConfig } from "../../src/lib/robots/multimodal/config";

describe("robot multimodal feature flags", () => {
  it("keeps every capability disabled when no environment flags are set", () => {
    const config = getRobotMultimodalConfig({});
    expect(config).toEqual({
      enabled: false,
      heygenRender: false,
      hyperframes: false,
      liveAvatar: false,
      webRtc: false,
      nvidiaAce: false,
      nvidiaRivaAsr: false,
      nvidiaRivaTts: false,
      nvidiaTao: false
    });
  });

  it("does not enable individual capabilities when the master switch is off", () => {
    const config = getRobotMultimodalConfig({
      ROBOT_HEYGEN_RENDER_ENABLED: "true",
      ROBOT_LIVE_AVATAR_ENABLED: "true",
      ROBOT_WEBRTC_ENABLED: "true"
    });

    expect(config.enabled).toBe(false);
    expect(config.heygenRender).toBe(false);
    expect(config.liveAvatar).toBe(false);
    expect(config.webRtc).toBe(false);
  });

  it("enables only explicitly selected capabilities behind the master switch", () => {
    const config = getRobotMultimodalConfig({
      ROBOT_MULTIMODAL_ENABLED: "true",
      ROBOT_HEYGEN_RENDER_ENABLED: "true",
      ROBOT_WEBRTC_ENABLED: "true"
    });

    expect(config.enabled).toBe(true);
    expect(config.heygenRender).toBe(true);
    expect(config.webRtc).toBe(true);
    expect(config.hyperframes).toBe(false);
    expect(config.liveAvatar).toBe(false);
    expect(config.nvidiaAce).toBe(false);
  });

  it("does not treat truthy-looking values as explicit authorization", () => {
    const config = getRobotMultimodalConfig({
      ROBOT_MULTIMODAL_ENABLED: "1",
      ROBOT_HEYGEN_RENDER_ENABLED: "yes",
      ROBOT_WEBRTC_ENABLED: "TRUE"
    });

    expect(config.enabled).toBe(false);
    expect(config.heygenRender).toBe(false);
    expect(config.webRtc).toBe(false);
  });
});
