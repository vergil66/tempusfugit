
import {
  validatePlan,
  type ClassPlan,
  type Session
} from './model';

export const RECOVERY_KEY = 'tempusfugit-session-v1';

export interface Recovery {
  version: 1;
  savedAt: number;
  plan: ClassPlan;
  session: Session;
  student: boolean;
}

/**
 * A tab-local snapshot, valid for twelve hours.
 * Running timestamps remain absolute.
 */
export function readRecovery(
  raw: string | null,
  now: number
): Recovery | null {
  try {
    if (!raw) return null;

    const r = JSON.parse(raw) as Recovery;

    if (
      r.version !== 1 ||
      !Number.isFinite(r.savedAt) ||
      r.savedAt > now ||
      now - r.savedAt > 12 * 60 * 60 * 1000 ||
      typeof r.student !== 'boolean'
    ) return null;

    const plan = validatePlan(r.plan);
    const s = r.session;

    if (
      !s ||
      !Number.isInteger(s.index) ||
      s.index < 0 ||
      s.index >= plan.movements.length ||
      typeof s.complete !== 'boolean'
    ) return null;

    if (
      ![s.elapsed, s.movementElapsed].every(
        n => Number.isFinite(n) && n >= 0
      ) ||
      s.movementElapsed > s.elapsed
    ) return null;

    if (
      s.startedAt !== null &&
      (
        !Number.isFinite(s.startedAt) ||
        s.startedAt < 0 ||
        s.startedAt > r.savedAt
      )
    ) return null;

    if (
      s.complete &&
      (
        s.startedAt !== null ||
        s.index !== plan.movements.length - 1
      )
    ) return null;

    // Validate optional live duration adjustments.
    const adjustments = s.durationAdjustments;

    if (adjustments !== undefined) {
      if (
        !adjustments ||
        typeof adjustments !== 'object' ||
        Array.isArray(adjustments)
      ) return null;

      const allowedIds = new Set(
        plan.movements.map(m => m.id)
      );

      for (const [id, adjustment] of Object.entries(adjustments)) {
        if (!allowedIds.has(id)) return null;

        const movement = plan.movements.find(
          m => m.id === id
        )!;

        const adjustedDuration =
          movement.minutes + adjustment;

        if (
          !Number.isInteger(adjustment) ||
          !Number.isInteger(adjustedDuration) ||
          adjustedDuration < 1 ||
          adjustedDuration > 240
        ) return null;
      }
    }

    // Restore the session without losing adjustments.
    return {
      version: 1,
      savedAt: r.savedAt,
      plan,
      session: {
        index: s.index,
        elapsed: s.elapsed,
        movementElapsed: s.movementElapsed,
        startedAt: s.startedAt,
        complete: s.complete,
        ...(adjustments !== undefined
          ? { durationAdjustments: { ...adjustments } }
          : {})
      },
      student: r.student
    };

  } catch {
    return null;
  }
}
