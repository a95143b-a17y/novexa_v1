import "server-only";

export interface NvidiaCostInput {
  inputTokens: number;
  outputTokens: number;
  inputMicrousdPerMillion: bigint;
  outputMicrousdPerMillion: bigint;
}

/**
 * Calculates USD cost in integer micro-dollars (1 USD = 1,000,000 microUSD).
 * Rounds upward so fractional micro-dollar costs are never understated.
 * Rates must come from an active, verified NVIDIA price version.
 */
export function calculateNvidiaCostMicrousd(input: NvidiaCostInput): bigint {
  if (
    !Number.isSafeInteger(input?.inputTokens) ||
    input.inputTokens < 0 ||
    !Number.isSafeInteger(input?.outputTokens) ||
    input.outputTokens < 0
  ) {
    throw new TypeError("Le nombre de tokens est invalide.");
  }
  if (
    typeof input.inputMicrousdPerMillion !== "bigint" ||
    input.inputMicrousdPerMillion < 0n ||
    typeof input.outputMicrousdPerMillion !== "bigint" ||
    input.outputMicrousdPerMillion < 0n
  ) {
    throw new TypeError("Les tarifs NVIDIA vérifiés sont invalides.");
  }

  const numerator =
    BigInt(input.inputTokens) * input.inputMicrousdPerMillion +
    BigInt(input.outputTokens) * input.outputMicrousdPerMillion;
  return (numerator + 999_999n) / 1_000_000n;
}
