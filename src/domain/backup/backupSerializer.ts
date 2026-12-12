import {
  BloodAspect,
  BloodPresence,
  BristolType,
  CrisisSeverity,
  DailySymptomEntry,
  MucusPresence,
  OutputType,
  TimePeriod,
  UrgencyLevel,
} from '../health/types';
import {
  Medication,
  MedicationFrequency,
  MedicationLog,
  MedicationPhaseType,
} from '../medications/types';
import { isValidLocalDateString } from '../medications/evolutionCalculator';

export const BACKUP_APP_ID = 'rcu-acompanhamento';
export const BACKUP_SCHEMA_VERSION = 2;

export interface BackupPayloadV2 {
  app: typeof BACKUP_APP_ID;
  schemaVersion: typeof BACKUP_SCHEMA_VERSION;
  exportedAt: string;
  data: {
    dailySymptomLogs: DailySymptomEntry[];
    medications: Medication[];
    medicationLogs: MedicationLog[];
  };
}

export interface ParsedBackupData {
  schemaVersion: number;
  exportedAt?: string;
  dailySymptomLogs: DailySymptomEntry[];
  medications: Medication[];
  medicationLogs: MedicationLog[];
}

const VALID_BRISTOL: ReadonlySet<string> = new Set([
  'type_1',
  'type_2',
  'type_3',
  'type_4',
  'type_5',
  'type_6',
  'type_7',
]);

const VALID_BLOOD: ReadonlySet<string> = new Set(['none', 'traces', 'moderate', 'severe']);

const VALID_SEVERITY: ReadonlySet<string> = new Set([
  'remission',
  'mild_activity',
  'moderate_to_severe_flare',
  'severe_emergency',
]);

const VALID_FREQUENCIES: ReadonlySet<string> = new Set([
  'daily',
  'twice_daily',
  'three_times_daily',
  'weekly',
  'biweekly',
  'every_eight_weeks',
]);

export function createBackupPayload(
  dailySymptomLogs: DailySymptomEntry[],
  medications: Medication[],
  medicationLogs: MedicationLog[]
): BackupPayloadV2 {
  return {
    app: BACKUP_APP_ID,
    schemaVersion: BACKUP_SCHEMA_VERSION,
    exportedAt: new Date().toISOString(),
    data: {
      dailySymptomLogs,
      medications,
      medicationLogs,
    },
  };
}

function sanitizeSymptomEntry(raw: unknown): DailySymptomEntry | null {
  if (!raw || typeof raw !== 'object') return null;
  const obj = raw as Record<string, unknown>;

  if (typeof obj.date !== 'string' || !isValidLocalDateString(obj.date)) {
    return null;
  }

  const bristolType =
    typeof obj.bristolType === 'string' && VALID_BRISTOL.has(obj.bristolType)
      ? (obj.bristolType as BristolType)
      : 'type_4';

  const bloodPresence =
    typeof obj.bloodPresence === 'string' && VALID_BLOOD.has(obj.bloodPresence)
      ? (obj.bloodPresence as BloodPresence)
      : 'none';

  const painNum = typeof obj.painLevel === 'number' && Number.isFinite(obj.painLevel)
    ? Math.max(0, Math.min(10, Math.round(obj.painLevel)))
    : 0;

  const severity =
    typeof obj.severity === 'string' && VALID_SEVERITY.has(obj.severity)
      ? (obj.severity as CrisisSeverity)
      : 'remission';

  return {
    id: typeof obj.id === 'string' && obj.id.trim() ? obj.id.trim() : undefined,
    date: obj.date,
    time: typeof obj.time === 'string' ? obj.time : undefined,
    outputType: typeof obj.outputType === 'string' ? (obj.outputType as OutputType) : 'feces',
    period: typeof obj.period === 'string' ? (obj.period as TimePeriod) : undefined,
    bristolType,
    bloodPresence,
    bloodAspect: typeof obj.bloodAspect === 'string' ? (obj.bloodAspect as BloodAspect) : undefined,
    painLevel: painNum,
    notes: typeof obj.notes === 'string' ? obj.notes : undefined,
    severity,
    createdAt:
      typeof obj.createdAt === 'number' && Number.isFinite(obj.createdAt)
        ? obj.createdAt
        : Date.now(),
    stressLevel:
      typeof obj.stressLevel === 'number' && Number.isFinite(obj.stressLevel)
        ? obj.stressLevel
        : undefined,
    hasClots: typeof obj.hasClots === 'boolean' ? obj.hasClots : undefined,
    mucusPresence:
      typeof obj.mucusPresence === 'string' ? (obj.mucusPresence as MucusPresence) : undefined,
    urgencyLevel:
      typeof obj.urgencyLevel === 'string' ? (obj.urgencyLevel as UrgencyLevel) : undefined,
    hasFever: typeof obj.hasFever === 'boolean' ? obj.hasFever : undefined,
    hasDizziness: typeof obj.hasDizziness === 'boolean' ? obj.hasDizziness : undefined,
    hasExtremeFatigue:
      typeof obj.hasExtremeFatigue === 'boolean' ? obj.hasExtremeFatigue : undefined,
    hasTachycardia: typeof obj.hasTachycardia === 'boolean' ? obj.hasTachycardia : undefined,
  };
}

function sanitizeMedication(raw: unknown): Medication | null {
  if (!raw || typeof raw !== 'object') return null;
  const obj = raw as Record<string, unknown>;

  if (typeof obj.name !== 'string' || !obj.name.trim()) {
    return null;
  }

  const frequency =
    typeof obj.frequency === 'string' && VALID_FREQUENCIES.has(obj.frequency)
      ? (obj.frequency as MedicationFrequency)
      : 'daily';

  const rawTimes = Array.isArray(obj.times)
    ? obj.times.filter((item): item is string => typeof item === 'string' && item.trim().length > 0)
    : [];
  const fallbackTime = typeof obj.time === 'string' && obj.time.trim() ? obj.time.trim() : '08:00';
  const times = rawTimes.length > 0 ? rawTimes : [fallbackTime];

  const startDate =
    typeof obj.startDate === 'string' && isValidLocalDateString(obj.startDate)
      ? obj.startDate
      : undefined;

  const phaseType: MedicationPhaseType | undefined =
    obj.phaseType === 'initial' || obj.phaseType === 'continuous' ? obj.phaseType : undefined;

  const durationDays =
    typeof obj.durationDays === 'number' && Number.isFinite(obj.durationDays) && obj.durationDays > 0
      ? Math.round(obj.durationDays)
      : null;

  return {
    id:
      typeof obj.id === 'string' && obj.id.trim()
        ? obj.id.trim()
        : `med_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`,
    name: obj.name.trim(),
    dosage: typeof obj.dosage === 'string' ? obj.dosage.trim() : '',
    frequency,
    times,
    time: times[0],
    instructions: typeof obj.instructions === 'string' ? obj.instructions : undefined,
    active: typeof obj.active === 'boolean' ? obj.active : true,
    startDate,
    phaseType,
    durationDays,
    createdAt:
      typeof obj.createdAt === 'number' && Number.isFinite(obj.createdAt)
        ? obj.createdAt
        : Date.now(),
  };
}

function sanitizeMedicationLog(raw: unknown): MedicationLog | null {
  if (!raw || typeof raw !== 'object') return null;
  const obj = raw as Record<string, unknown>;

  if (
    typeof obj.medicationId !== 'string' ||
    !obj.medicationId.trim() ||
    typeof obj.date !== 'string' ||
    !isValidLocalDateString(obj.date)
  ) {
    return null;
  }

  const doseIndex =
    typeof obj.doseIndex === 'number' && Number.isFinite(obj.doseIndex) && obj.doseIndex >= 0
      ? Math.round(obj.doseIndex)
      : 0;

  return {
    id:
      typeof obj.id === 'string' && obj.id.trim()
        ? obj.id.trim()
        : `mlog_${obj.medicationId.trim()}_${obj.date}_${doseIndex}`,
    medicationId: obj.medicationId.trim(),
    date: obj.date,
    doseIndex,
    scheduledTime: typeof obj.scheduledTime === 'string' ? obj.scheduledTime : undefined,
    time: typeof obj.time === 'string' ? obj.time : undefined,
    status: obj.status === 'skipped' ? 'skipped' : 'taken',
    takenAt:
      typeof obj.takenAt === 'number' && Number.isFinite(obj.takenAt) ? obj.takenAt : Date.now(),
  };
}

export function parseBackupJson(rawJson: string): ParsedBackupData {
  let parsed: unknown;
  try {
    parsed = JSON.parse(rawJson);
  } catch {
    throw new Error('INVALID_BACKUP_FORMAT');
  }

  if (!parsed || typeof parsed !== 'object') {
    throw new Error('INVALID_BACKUP_FORMAT');
  }

  // Retrocompatibility v1: plain array of DailySymptomEntry[]
  if (Array.isArray(parsed)) {
    const logs = parsed
      .map(sanitizeSymptomEntry)
      .filter((item): item is DailySymptomEntry => item !== null);
    if (parsed.length > 0 && logs.length === 0) {
      throw new Error('INVALID_BACKUP_FORMAT');
    }
    return {
      schemaVersion: 1,
      dailySymptomLogs: logs,
      medications: [],
      medicationLogs: [],
    };
  }

  const root = parsed as Record<string, unknown>;

  // Schema v2: { app, schemaVersion: 2, exportedAt, data: { dailySymptomLogs, medications, medicationLogs } }
  if (root.data && typeof root.data === 'object' && !Array.isArray(root.data)) {
    const data = root.data as Record<string, unknown>;
    const rawLogs = Array.isArray(data.dailySymptomLogs) ? data.dailySymptomLogs : [];
    const rawMeds = Array.isArray(data.medications) ? data.medications : [];
    const rawMedLogs = Array.isArray(data.medicationLogs) ? data.medicationLogs : [];

    const hasRecognizedArray =
      Array.isArray(data.dailySymptomLogs) ||
      Array.isArray(data.medications) ||
      Array.isArray(data.medicationLogs);

    if (!hasRecognizedArray) {
      throw new Error('INVALID_BACKUP_FORMAT');
    }

    return {
      schemaVersion: typeof root.schemaVersion === 'number' ? root.schemaVersion : 2,
      exportedAt: typeof root.exportedAt === 'string' ? root.exportedAt : undefined,
      dailySymptomLogs: rawLogs
        .map(sanitizeSymptomEntry)
        .filter((item): item is DailySymptomEntry => item !== null),
      medications: rawMeds
        .map(sanitizeMedication)
        .filter((item): item is Medication => item !== null),
      medicationLogs: rawMedLogs
        .map(sanitizeMedicationLog)
        .filter((item): item is MedicationLog => item !== null),
    };
  }

  // Retrocompatibility v1 object: { logs: [...] }
  if (Array.isArray(root.logs)) {
    const logs = root.logs
      .map(sanitizeSymptomEntry)
      .filter((item): item is DailySymptomEntry => item !== null);
    if (root.logs.length > 0 && logs.length === 0) {
      throw new Error('INVALID_BACKUP_FORMAT');
    }
    return {
      schemaVersion: 1,
      exportedAt: typeof root.exportedAt === 'string' ? root.exportedAt : undefined,
      dailySymptomLogs: logs,
      medications: [],
      medicationLogs: [],
    };
  }

  throw new Error('INVALID_BACKUP_FORMAT');
}
