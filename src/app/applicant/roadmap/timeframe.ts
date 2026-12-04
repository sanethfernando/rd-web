import { RoadmapRequest } from '../../core/models/api.models';

export type TimeframeUnit = RoadmapRequest['timeframeUnit'];

export const MAX_WEEKS = 52;
export const MAX_HOURS = 60;

/** The backend counts one month as four weeks. */
export function toWeeks(value: number, unit: TimeframeUnit): number {
  return unit === 'months' ? value * 4 : value;
}

/** Same slot rule as the backend: up to 6 weeks → 1-week phases, up to 16 → 2-week, else 4-week. */
export function phasePlan(weeks: number): { size: number; count: number } {
  const size = weeks <= 6 ? 1 : weeks <= 16 ? 2 : 4;
  return { size, count: Math.ceil(weeks / size) };
}

/** Returns an error message, or null when the request is valid. */
export function validateTimeframe(request: RoadmapRequest): string | null {
  const { timeframeValue, timeframeUnit, hoursPerWeek } = request;
  const weeks = toWeeks(timeframeValue, timeframeUnit);
  if (!Number.isInteger(timeframeValue) || weeks < 1 || weeks > MAX_WEEKS) {
    return 'Enter a whole number: 1–52 weeks, or 1–13 months.';
  }
  if (!Number.isInteger(hoursPerWeek) || hoursPerWeek < 1 || hoursPerWeek > MAX_HOURS) {
    return `Hours per week must be a whole number from 1 to ${MAX_HOURS}.`;
  }
  return null;
}

/** Reads "3 months" or "10 weeks" back into a request value. Falls back to the week count. */
export function parseTimeframe(label: string, weeks: number): [number, TimeframeUnit] {
  const match = /^(\d+)\s*(week|month)s?$/i.exec(label.trim());
  if (!match) return [weeks, 'weeks'];
  return [Number(match[1]), match[2].toLowerCase() === 'month' ? 'months' : 'weeks'];
}
