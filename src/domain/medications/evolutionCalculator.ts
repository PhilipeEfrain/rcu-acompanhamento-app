import { DailySymptomEntry } from '../health/types';
import { evaluateDailySummary } from '../health/evaluateCrisis';
import { getLocalDateString } from '../health/dateUtils';
import { Medication, MedicationPhaseType } from './types';

export interface PhaseProgress {
  startDate: string;
  phaseType: MedicationPhaseType;
  daysElapsed: number;
  currentDay: number;
  durationDays: number | null;
  remainingDays: number | null;
  progressPercent: number | null;
  isCompleted: boolean;
}

export interface PeriodWindowStats {
  startDate: string;
  endDate: string;
  recordedDays: number;
  totalMovements: number;
  avgMovementsPerDay: number;
  avgPain: number;
  stableDaysPercent: number;
}

export interface RoutineEvolutionSummary {
  medication: Medication;
  progress: PhaseProgress;
  before: PeriodWindowStats;
  after: PeriodWindowStats;
  hasBeforeData: boolean;
  hasAfterData: boolean;
}

export function isValidLocalDateString(dateStr: string | undefined | null): dateStr is string {
  if (!dateStr || !/^\d{4}-\d{2}-\d{2}$/.test(dateStr)) {
    return false;
  }
  const [y, m, d] = dateStr.split('-').map(Number);
  const parsed = new Date(y, m - 1, d, 12, 0, 0);
  return (
    parsed.getFullYear() === y &&
    parsed.getMonth() === m - 1 &&
    parsed.getDate() === d
  );
}

export function parseLocalDateNoon(dateStr: string): Date {
  const [y, m, d] = dateStr.split('-').map(Number);
  return new Date(y, m - 1, d, 12, 0, 0);
}

export function shiftLocalDate(dateStr: string, offsetDays: number): string {
  const date = parseLocalDateNoon(dateStr);
  date.setDate(date.getDate() + offsetDays);
  return getLocalDateString(date);
}

export function diffCalendarDays(startDateStr: string, endDateStr: string): number {
  const start = parseLocalDateNoon(startDateStr);
  const end = parseLocalDateNoon(endDateStr);
  const msPerDay = 24 * 60 * 60 * 1000;
  return Math.round((end.getTime() - start.getTime()) / msPerDay);
}

export function calculatePhaseProgress(
  medication: Pick<Medication, 'startDate' | 'phaseType' | 'durationDays'>,
  referenceDate: string = getLocalDateString()
): PhaseProgress | null {
  if (!isValidLocalDateString(medication.startDate)) {
    return null;
  }

  const daysElapsed = Math.max(0, diffCalendarDays(medication.startDate, referenceDate));
  const currentDay = daysElapsed + 1;
  const durationDays =
    typeof medication.durationDays === 'number' && medication.durationDays > 0
      ? Math.round(medication.durationDays)
      : null;

  const remainingDays = durationDays !== null ? Math.max(0, durationDays - currentDay) : null;
  const isCompleted = durationDays !== null ? currentDay > durationDays : false;
  const progressPercent =
    durationDays !== null ? Math.min(100, Math.round((currentDay / durationDays) * 100)) : null;

  return {
    startDate: medication.startDate,
    phaseType: medication.phaseType || 'continuous',
    daysElapsed,
    currentDay,
    durationDays,
    remainingDays,
    progressPercent,
    isCompleted,
  };
}

function aggregateWindow(
  logs: DailySymptomEntry[],
  startDate: string,
  endDate: string
): PeriodWindowStats {
  const filtered = logs.filter((log) => log.date >= startDate && log.date <= endDate);
  const byDate = new Map<string, DailySymptomEntry[]>();

  for (const log of filtered) {
    const list = byDate.get(log.date) || [];
    list.push(log);
    byDate.set(log.date, list);
  }

  const recordedDays = byDate.size;
  const totalMovements = filtered.length;

  if (recordedDays === 0) {
    return {
      startDate,
      endDate,
      recordedDays: 0,
      totalMovements: 0,
      avgMovementsPerDay: 0,
      avgPain: 0,
      stableDaysPercent: 0,
    };
  }

  let stableDays = 0;
  byDate.forEach((entries, date) => {
    const summary = evaluateDailySummary(date, entries);
    if (summary.overallSeverity === 'remission') {
      stableDays++;
    }
  });

  const totalPain = filtered.reduce((acc, log) => acc + log.painLevel, 0);
  const avgMovementsPerDay = Math.round((totalMovements / recordedDays) * 10) / 10;
  const avgPain = Math.round((totalPain / totalMovements) * 10) / 10;
  const stableDaysPercent = Math.round((stableDays / recordedDays) * 100);

  return {
    startDate,
    endDate,
    recordedDays,
    totalMovements,
    avgMovementsPerDay,
    avgPain,
    stableDaysPercent,
  };
}

export function calculateRoutineEvolution(
  medication: Medication,
  allLogs: DailySymptomEntry[],
  referenceDate: string = getLocalDateString(),
  windowDays = 30
): RoutineEvolutionSummary | null {
  const progress = calculatePhaseProgress(medication, referenceDate);
  if (!progress) {
    return null;
  }

  const beforeStart = shiftLocalDate(progress.startDate, -windowDays);
  const beforeEnd = shiftLocalDate(progress.startDate, -1);

  const before = aggregateWindow(allLogs, beforeStart, beforeEnd);
  const after = aggregateWindow(allLogs, progress.startDate, referenceDate);

  return {
    medication,
    progress,
    before,
    after,
    hasBeforeData: before.recordedDays > 0,
    hasAfterData: after.recordedDays > 0,
  };
}
