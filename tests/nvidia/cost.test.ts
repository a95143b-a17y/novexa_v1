import { describe, expect, it } from "vitest";
import { calculateNvidiaCostMicrousd } from "../../src/lib/nvidia/cost";

describe("NVIDIA cost calculation", () => {
  it("calculates input and output charges in integer microUSD", () => {
    expect(calculateNvidiaCostMicrousd({
      inputTokens: 1_000_000,
      outputTokens: 500_000,
      inputMicrousdPerMillion: 2_000_000n,
      outputMicrousdPerMillion: 8_000_000n
    })).toBe(6_000_000n);
  });

  it("rounds upward to avoid understating fractional microUSD", () => {
    expect(calculateNvidiaCostMicrousd({
      inputTokens: 1,
      outputTokens: 0,
      inputMicrousdPerMillion: 1n,
      outputMicrousdPerMillion: 0n
    })).toBe(1n);
  });

  it("returns zero for zero tokens", () => {
    expect(calculateNvidiaCostMicrousd({
      inputTokens: 0,
      outputTokens: 0,
      inputMicrousdPerMillion: 5_000_000n,
      outputMicrousdPerMillion: 10_000_000n
    })).toBe(0n);
  });

  it("supports large rates without floating-point precision loss", () => {
    expect(calculateNvidiaCostMicrousd({
      inputTokens: 2_000_000,
      outputTokens: 0,
      inputMicrousdPerMillion: 9_000_000_000_000n,
      outputMicrousdPerMillion: 0n
    })).toBe(18_000_000_000_000n);
  });

  it("rejects invalid token counts and non-BigInt rates", () => {
    expect(() => calculateNvidiaCostMicrousd({
      inputTokens: -1,
      outputTokens: 0,
      inputMicrousdPerMillion: 1n,
      outputMicrousdPerMillion: 1n
    })).toThrow(TypeError);
    expect(() => calculateNvidiaCostMicrousd({
      inputTokens: Number.NaN,
      outputTokens: 0,
      inputMicrousdPerMillion: 1n,
      outputMicrousdPerMillion: 1n
    })).toThrow(TypeError);
    expect(() => calculateNvidiaCostMicrousd({
      inputTokens: 1,
      outputTokens: 1,
      inputMicrousdPerMillion: 1 as unknown as bigint,
      outputMicrousdPerMillion: 1n
    })).toThrow(TypeError);
  });
});
