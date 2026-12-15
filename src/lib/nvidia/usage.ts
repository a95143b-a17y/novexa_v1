import "server-only";

import { getDatabasePool } from "@/lib/database";

export interface NvidiaUsagePolicy {
  maxRequestsPerMonth: number;
  maxTokensPerMonth: number;
}

export interface ReserveNvidiaUsageInput {
  userId: string;
  reservedTokens: number;
  policy: NvidiaUsagePolicy;
  now?: Date;
}

export type NvidiaUsageReservationResult =
  | { allowed: true; reservationId: string; periodStart: string }
  | { allowed: false; reason: "QUOTA_EXCEEDED" };

const POSTGRES_INTEGER_MAX = 2_147_483_647;

function isPositiveSafeInteger(value: number): boolean {
  return Number.isSafeInteger(value) && value > 0;
}

function getUtcMonthStart(now: Date): string {
  if (!(now instanceof Date) || Number.isNaN(now.getTime())) {
    throw new TypeError("La date de référence du quota est invalide.");
  }
  return new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1))
    .toISOString()
    .slice(0, 10);
}

function validatePolicy(policy: NvidiaUsagePolicy): void {
  if (
    !policy ||
    !isPositiveSafeInteger(policy.maxRequestsPerMonth) ||
    policy.maxRequestsPerMonth > POSTGRES_INTEGER_MAX ||
    !isPositiveSafeInteger(policy.maxTokensPerMonth)
  ) {
    throw new TypeError("La politique de quota NVIDIA est invalide.");
  }
}

function validateUserId(userId: string): void {
  if (typeof userId !== "string" || !userId.trim() || userId.length > 255) {
    throw new TypeError("L'identifiant utilisateur est invalide.");
  }
}

/**
 * Atomically reserves a request and its estimated token budget for the
 * current UTC month. The policy is supplied by the caller; this module does
 * not invent prices, plan limits or tokenization rules.
 */
export async function reserveNvidiaUsage(
  input: ReserveNvidiaUsageInput
): Promise<NvidiaUsageReservationResult> {
  validateUserId(input?.userId);
  validatePolicy(input.policy);
  if (!isPositiveSafeInteger(input.reservedTokens) || input.reservedTokens > POSTGRES_INTEGER_MAX) {
    throw new TypeError("Le nombre de tokens à réserver doit être un entier PostgreSQL positif.");
  }

  const periodStart = getUtcMonthStart(input.now ?? new Date());
  const client = await getDatabasePool().connect();

  try {
    await client.query("BEGIN");
    await client.query(
      `INSERT INTO nvidia_usage_buckets (user_id, period_start)
       VALUES ($1, $2)
       ON CONFLICT (user_id, period_start) DO NOTHING`,
      [input.userId, periodStart]
    );

    const bucket = await client.query(
      `UPDATE nvidia_usage_buckets
       SET request_count = request_count + 1,
           reserved_tokens = reserved_tokens + $3,
           updated_at = NOW()
       WHERE user_id = $1
         AND period_start = $2
         AND request_count < $4
         AND reserved_tokens + consumed_tokens + $3 <= $5
       RETURNING request_count`,
      [
        input.userId,
        periodStart,
        input.reservedTokens,
        input.policy.maxRequestsPerMonth,
        input.policy.maxTokensPerMonth
      ]
    );

    if (bucket.rowCount !== 1) {
      await client.query("ROLLBACK");
      return { allowed: false, reason: "QUOTA_EXCEEDED" };
    }

    const reservation = await client.query<{ id: string }>(
      `INSERT INTO nvidia_usage_reservations
         (user_id, period_start, reserved_tokens)
       VALUES ($1, $2, $3)
       RETURNING id`,
      [input.userId, periodStart, input.reservedTokens]
    );

    const reservationId = reservation.rows[0]?.id;
    if (!reservationId) throw new Error("La réservation NVIDIA n'a pas été créée.");

    await client.query("COMMIT");
    return { allowed: true, reservationId, periodStart };
  } catch (error) {
    await client.query("ROLLBACK").catch(() => undefined);
    throw error;
  } finally {
    client.release();
  }
}

/**
 * Settles a reservation exactly once using actual provider token usage.
 * Actual usage may exceed the estimate; it is recorded in full so future
 * reservations are blocked when the monthly ceiling has been reached.
 */
export async function settleNvidiaUsage(
  reservationId: string,
  actualTokens: number
): Promise<boolean> {
  if (typeof reservationId !== "string" || !reservationId.trim() || reservationId.length > 100) {
    throw new TypeError("L'identifiant de réservation est invalide.");
  }
  if (!Number.isSafeInteger(actualTokens) || actualTokens < 0 || actualTokens > POSTGRES_INTEGER_MAX) {
    throw new TypeError("Le nombre réel de tokens est invalide.");
  }

  const client = await getDatabasePool().connect();
  try {
    await client.query("BEGIN");
    const reservation = await client.query<{
      user_id: string;
      period_start: string;
      reserved_tokens: number;
    }>(
      `SELECT user_id, period_start, reserved_tokens
       FROM nvidia_usage_reservations
       WHERE id = $1 AND status = 'reserved'
       FOR UPDATE`,
      [reservationId]
    );

    const row = reservation.rows[0];
    if (!row) {
      await client.query("ROLLBACK");
      return false;
    }

    await client.query(
      `UPDATE nvidia_usage_reservations
       SET status = 'settled', actual_tokens = $2, settled_at = NOW()
       WHERE id = $1 AND status = 'reserved'`,
      [reservationId, actualTokens]
    );
    await client.query(
      `UPDATE nvidia_usage_buckets
       SET reserved_tokens = reserved_tokens - $3,
           consumed_tokens = consumed_tokens + $4,
           updated_at = NOW()
       WHERE user_id = $1 AND period_start = $2`,
      [row.user_id, row.period_start, row.reserved_tokens, actualTokens]
    );

    await client.query("COMMIT");
    return true;
  } catch (error) {
    await client.query("ROLLBACK").catch(() => undefined);
    throw error;
  } finally {
    client.release();
  }
}

/** Releases reserved tokens after a failed provider call; the attempt count remains. */
export async function releaseNvidiaUsageReservation(reservationId: string): Promise<boolean> {
  if (typeof reservationId !== "string" || !reservationId.trim() || reservationId.length > 100) {
    throw new TypeError("L'identifiant de réservation est invalide.");
  }

  const client = await getDatabasePool().connect();
  try {
    await client.query("BEGIN");
    const reservation = await client.query<{
      user_id: string;
      period_start: string;
      reserved_tokens: number;
    }>(
      `SELECT user_id, period_start, reserved_tokens
       FROM nvidia_usage_reservations
       WHERE id = $1 AND status = 'reserved'
       FOR UPDATE`,
      [reservationId]
    );

    const row = reservation.rows[0];
    if (!row) {
      await client.query("ROLLBACK");
      return false;
    }

    await client.query(
      `UPDATE nvidia_usage_reservations
       SET status = 'released', settled_at = NOW()
       WHERE id = $1 AND status = 'reserved'`,
      [reservationId]
    );
    await client.query(
      `UPDATE nvidia_usage_buckets
       SET reserved_tokens = reserved_tokens - $3,
           updated_at = NOW()
       WHERE user_id = $1 AND period_start = $2`,
      [row.user_id, row.period_start, row.reserved_tokens]
    );

    await client.query("COMMIT");
    return true;
  } catch (error) {
    await client.query("ROLLBACK").catch(() => undefined);
    throw error;
  } finally {
    client.release();
  }
}
