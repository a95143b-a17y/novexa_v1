import { describe, expect, it } from "vitest";
import { calculateNvidiaCostMicrousd } from "../../src/lib/nvidia/cost";

describe("NVIDIA cost calculation", () => {
  it("calculates input and output charges in integer microUSD", () => {
    expect(calculateNvidiaCostMicrousd({
      inputTokens: 1_000_000,
      outputTokens: 500_000,
      inputMicrousdPerMillion: BigInt(2_000_000),
      outputMicrousdPerMillion: BigInt(8_000_000)
    })).toBe(BigInt(6_000_000));
  });

  it("rounds upward to avoid understating fractional microUSD", () => {
    expect(calculateNvidiaCostMicrousd({
      inputTokens: 1,
      outputTokens: 0,
      inputMicrousdPerMillion: BigInt(1),
      outputMicrousdPerMillion: BigInt(0)
    })).toBe(BigInt(1));
  });

  it("returns zero for zero tokens", () => {
    expect(calculateNvidiaCostMicrousd({
      inputTokens: 0,
      outputTokens: 0,
      inputMicrousdPerMillion: BigInt(5_000_000),
      outputMicrousdPerMillion: BigInt(10_000_000)
    })).toBe(BigInt(0));
  });

  it("supports large rates without floating-point precision loss", () => {
    expect(calculateNvidiaCostMicrousd({
      inputTokens: 2_000_000,
      outputTokens: 0,
      inputMicrousdPerMillion: BigInt(9_000_000_000_000),
      outputMicrousdPerMillion: BigInt(0)
    })).toBe(BigInt(18_000_000_000_000));
  });

  it("rejects invalid token counts and non-BigInt rates", () => {
    expect(() => calculateNvidiaCostMicrousd({
      inputTokens: -1,
      outputTokens: 0,
      inputMicrousdPerMillion: BigInt(1),
      outputMicrousdPerMillion: BigInt(1)
    })).toThrow(TypeError);
    expect(() => calculateNvidiaCostMicrousd({
      inputTokens: Number.NaN,
      outputTokens: 0,
      inputMicrousdPerMillion: BigInt(1),
      outputMicrousdPerMillion: BigInt(1)
    })).toThrow(TypeError);
    expect(() => calculateNvidiaCostMicrousd({
      inputTokens: 1,
      outputTokens: 1,
      inputMicrousdPerMillion: 1 as unknown as bigint,
      outputMicrousdPerMillion: BigInt(1)
    })).toThrow(TypeError);
  });
});
