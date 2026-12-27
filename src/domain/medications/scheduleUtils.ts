import { Medication, MedicationLog } from './types';
import { getLocalDateString } from '../health/dateUtils';

export const MIN_ROUTINE_START_DATE = '2025-01-01';

export interface CustomInterval {
  interval: number;
  unit: 'days' | 'weeks' | 'months';
}

function parseYmdToUtcMidnight(dateStr: string): number | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dateStr);
  if (!match) return null;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const dt = new Date(Date.UTC(year, month - 1, day));
  if (
    dt.getUTCFullYear() !== year ||
    dt.getUTCMonth() !== month - 1 ||
    dt.getUTCDate() !== day
  ) {
    return null;
  }
  return dt.getTime();
}

export function addDaysToYmd(dateStr: string, days: number): string {
  const utc = parseYmdToUtcMidnight(dateStr);
  if (utc === null) return dateStr;
  const dt = new Date(utc + days * 86_400_000);
  return dt.toISOString().slice(0, 10);
}

export function parseCustomInterval(frequency: string): CustomInterval | null {
  if (!frequency.startsWith('custom:')) return null;
  const raw = frequency.slice('custom:'.length);
  const match = raw.match(
    /(\d+)\s*(dia|dias|day|days|d[ií]a|d[ií]as|semana|semanas|week|weeks|m[eê]s|meses|month|months)/i
  );
  if (!match) return null;
  const interval = Math.max(1, parseInt(match[1], 10) || 1);
  const unitRaw = match[2].toLowerCase();
  if (unitRaw.startsWith('d')) return { interval, unit: 'days' };
  if (unitRaw.startsWith('m')) return { interval, unit: 'months' };
  return { interval, unit: 'weeks' };
}

export function getAnchorDate(med: Pick<Medication, 'startDate' | 'createdAt'>): string {
  if (med.startDate && parseYmdToUtcMidnight(med.startDate) !== null) {
    return med.startDate < MIN_ROUTINE_START_DATE ? MIN_ROUTINE_START_DATE : med.startDate;
  }
  const createdStr = getLocalDateString(new Date(med.createdAt || Date.now()));
  return createdStr < MIN_ROUTINE_START_DATE ? MIN_ROUTINE_START_DATE : createdStr;
}

export function isDailyFrequency(frequency: string): boolean {
  return (
    frequency === 'daily' ||
    frequency === 'twice_daily' ||
    frequency === 'three_times_daily'
  );
}

export function isScheduledForDate(
  med: Pick<Medication, 'frequency' | 'startDate' | 'createdAt'>,
  targetDateStr: string,
  hasLogForDate = false
): boolean {
  if (hasLogForDate) return true;
  if (isDailyFrequency(med.frequency)) return true;

  const anchorStr = getAnchorDate(med);
  const anchorUtc = parseYmdToUtcMidnight(anchorStr);
  const targetUtc = parseYmdToUtcMidnight(targetDateStr);
  if (anchorUtc === null || targetUtc === null) return true;

  const diffDays = Math.round((targetUtc - anchorUtc) / 86_400_000);
  if (diffDays < 0) return false;

  switch (med.frequency) {
    case 'weekly':
      return diffDays % 7 === 0;
    case 'biweekly':
      return diffDays % 14 === 0;
    case 'every_four_weeks':
      return diffDays % 28 === 0;
    case 'every_eight_weeks':
      return diffDays % 56 === 0;
    case 'custom':
      return true;
    default: {
      const custom = parseCustomInterval(med.frequency);
      if (!custom) return true;
      if (custom.unit === 'days') return diffDays % custom.interval === 0;
      if (custom.unit === 'weeks') return diffDays % (custom.interval * 7) === 0;

      // Months: same day-of-month (clamped to month length) every N months
      const [ay, am, ad] = anchorStr.split('-').map(Number);
      const [ty, tm, td] = targetDateStr.split('-').map(Number);
      const monthDiff = (ty - ay) * 12 + (tm - am);
      if (monthDiff < 0 || monthDiff % custom.interval !== 0) return false;
      const daysInTargetMonth = new Date(Date.UTC(ty, tm, 0)).getUTCDate();
      const expectedDay = Math.min(ad, daysInTargetMonth);
      return td === expectedDay;
    }
  }
}

export function getNextOccurrenceDates(
  med: Pick<Medication, 'frequency' | 'startDate' | 'createdAt'>,
  fromDateStr: string,
  maxCount = 6,
  horizonDays = 365
): string[] {
  const results: string[] = [];
  for (let offset = 0; offset <= horizonDays && results.length < maxCount; offset++) {
    const candidate = addDaysToYmd(fromDateStr, offset);
    if (isScheduledForDate(med, candidate, false)) {
      results.push(candidate);
    }
  }
  return results;
}

export type DayRoutineStatus = 'completed' | 'overdue' | 'none';

export interface OverdueRoutineSummary {
  overdueDates: Set<string>;
  completedDates: Set<string>;
  overdueCount: number;
  latestOverdueDate: string | null;
}

export function evaluateOverdueAndCompletedDates(
  medications: Medication[],
  medicationLogs: MedicationLog[],
  todayStr: string = getLocalDateString(),
  lookbackDays = 730
): OverdueRoutineSummary {
  const activeMeds = medications.filter((m) => m.active);
  const takenByDateAndMed = new Map<string, Set<string>>();
  const completedDates = new Set<string>();

  for (const log of medicationLogs) {
    if (log.status !== 'taken') continue;
    completedDates.add(log.date);
    let set = takenByDateAndMed.get(log.date);
    if (!set) {
      set = new Set<string>();
      takenByDateAndMed.set(log.date, set);
    }
    set.add(`${log.medicationId}_${log.doseIndex ?? 0}`);
  }

  const overdueDates = new Set<string>();
  let latestOverdueDate: string | null = null;

  if (activeMeds.length === 0) {
    return { overdueDates, completedDates, overdueCount: 0, latestOverdueDate };
  }

  // Find earliest anchor among active meds (bounded by MIN_ROUTINE_START_DATE)
  let earliestAnchor = todayStr;
  for (const med of activeMeds) {
    const anchor = getAnchorDate(med);
    if (anchor < earliestAnchor) earliestAnchor = anchor;
  }
  if (earliestAnchor < MIN_ROUTINE_START_DATE) {
    earliestAnchor = MIN_ROUTINE_START_DATE;
  }

  // Check past days from yesterday back to earliestAnchor (or lookbackDays)
  for (let offset = 1; offset <= lookbackDays; offset++) {
    const dateStr = addDaysToYmd(todayStr, -offset);
    if (dateStr < earliestAnchor) break;
    const takenSet = takenByDateAndMed.get(dateStr);

    let hasMissingScheduled = false;
    for (const med of activeMeds) {
      const anchorStr = getAnchorDate(med);
      if (dateStr < anchorStr) continue;
      if (!isScheduledForDate(med, dateStr, false)) continue;

      const totalDoses = med.times && med.times.length > 0 ? med.times.length : 1;
      for (let doseIdx = 0; doseIdx < totalDoses; doseIdx++) {
        if (!takenSet?.has(`${med.id}_${doseIdx}`)) {
          hasMissingScheduled = true;
          break;
        }
      }
      if (hasMissingScheduled) break;
    }

    if (hasMissingScheduled) {
      overdueDates.add(dateStr);
      if (!latestOverdueDate || dateStr > latestOverdueDate) {
        latestOverdueDate = dateStr;
      }
    }
  }

  return {
    overdueDates,
    completedDates,
    overdueCount: overdueDates.size,
    latestOverdueDate,
  };
}
