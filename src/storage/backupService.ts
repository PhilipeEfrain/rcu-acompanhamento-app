import { DailySymptomEntry } from '../domain/health/types';
import { Medication, MedicationLog } from '../domain/medications/types';
import {
  decryptTextWithPassphrase,
  encryptTextWithPassphrase,
} from '../security/webKeyManager';

export interface RcuBackupBundle {
  schemaVersion: 1;
  exportedAt: string;
  data: {
    daily_symptom_logs: DailySymptomEntry[];
    medications: Medication[];
    medication_logs: MedicationLog[];
  };
}

export interface RcuEncryptedBackupEnvelope {
  format: 'rcu-encrypted-backup';
  version: 1;
  salt: string;
  iterations: number;
  payload: string;
}

export interface RestoreDependencies {
  saveSymptom: (entry: DailySymptomEntry) => Promise<unknown>;
  saveMedication: (
    med: Omit<Medication, 'id' | 'createdAt'> & { id?: string; createdAt?: number }
  ) => Promise<unknown>;
  saveMedicationLog: (log: MedicationLog) => Promise<void>;
}

export interface RestoreSummary {
  symptomsCount: number;
  medicationsCount: number;
  medicationLogsCount: number;
}

const BACKUP_NUDGE_KEY = 'rcu_backup_nudge_meta_v1';
const FOURTEEN_DAYS_MS = 14 * 24 * 60 * 60 * 1000;

export function buildBackupBundle(
  symptoms: DailySymptomEntry[],
  medications: Medication[],
  medicationLogs: MedicationLog[]
): RcuBackupBundle {
  return {
    schemaVersion: 1,
    exportedAt: new Date().toISOString(),
    data: {
      daily_symptom_logs: symptoms,
      medications,
      medication_logs: medicationLogs,
    },
  };
}

export async function serializeBackup(
  bundle: RcuBackupBundle,
  passphrase?: string
): Promise<string> {
  const json = JSON.stringify(bundle, null, 2);
  if (!passphrase || !passphrase.trim()) {
    return json;
  }
  const encrypted = await encryptTextWithPassphrase(json, passphrase.trim());
  const envelope: RcuEncryptedBackupEnvelope = {
    format: 'rcu-encrypted-backup',
    version: 1,
    salt: encrypted.salt,
    iterations: encrypted.iterations,
    payload: encrypted.payload,
  };
  return JSON.stringify(envelope, null, 2);
}

export async function parseBackup(
  rawContent: string,
  passphrase?: string
): Promise<RcuBackupBundle> {
  let parsed: unknown;
  try {
    parsed = JSON.parse(rawContent);
  } catch {
    throw new Error('BACKUP_INVALID_FORMAT');
  }

  if (
    parsed &&
    typeof parsed === 'object' &&
    'format' in parsed &&
    (parsed as RcuEncryptedBackupEnvelope).format === 'rcu-encrypted-backup'
  ) {
    if (!passphrase || !passphrase.trim()) {
      throw new Error('BACKUP_PASSPHRASE_REQUIRED');
    }
    const env = parsed as RcuEncryptedBackupEnvelope;
    try {
      const decrypted = await decryptTextWithPassphrase(
        env.payload,
        passphrase.trim(),
        env.salt,
        env.iterations
      );
      parsed = JSON.parse(decrypted);
    } catch {
      throw new Error('BACKUP_INVALID_PASSPHRASE');
    }
  }

  if (Array.isArray(parsed)) {
    const isValidLegacyArray = parsed.every(
      (item) =>
        item &&
        typeof item === 'object' &&
        typeof (item as Partial<DailySymptomEntry>).date === 'string' &&
        typeof (item as Partial<DailySymptomEntry>).bristolType === 'string' &&
        typeof (item as Partial<DailySymptomEntry>).bloodPresence === 'string' &&
        typeof (item as Partial<DailySymptomEntry>).painLevel === 'number' &&
        typeof (item as Partial<DailySymptomEntry>).severity === 'string'
    );
    if (!isValidLegacyArray) {
      throw new Error('BACKUP_INVALID_FORMAT');
    }
    return {
      schemaVersion: 1,
      exportedAt: new Date().toISOString(),
      data: {
        daily_symptom_logs: parsed as DailySymptomEntry[],
        medications: [],
        medication_logs: [],
      },
    };
  }

  const candidate = parsed as Partial<RcuBackupBundle>;
  if (
    !candidate ||
    candidate.schemaVersion !== 1 ||
    !candidate.data ||
    !Array.isArray(candidate.data.daily_symptom_logs) ||
    !Array.isArray(candidate.data.medications) ||
    !Array.isArray(candidate.data.medication_logs)
  ) {
    throw new Error('BACKUP_INVALID_FORMAT');
  }

  return candidate as RcuBackupBundle;
}

export async function restoreBackupBundle(
  bundle: RcuBackupBundle,
  deps: RestoreDependencies
): Promise<RestoreSummary> {
  for (const entry of bundle.data.daily_symptom_logs) {
    await deps.saveSymptom(entry);
  }
  for (const med of bundle.data.medications) {
    await deps.saveMedication(med);
  }
  for (const log of bundle.data.medication_logs) {
    await deps.saveMedicationLog(log);
  }

  return {
    symptomsCount: bundle.data.daily_symptom_logs.length,
    medicationsCount: bundle.data.medications.length,
    medicationLogsCount: bundle.data.medication_logs.length,
  };
}

export function markBackupCompleted(): void {
  if (typeof localStorage === 'undefined') return;
  try {
    localStorage.setItem(
      BACKUP_NUDGE_KEY,
      JSON.stringify({ lastBackupAt: Date.now() })
    );
  } catch {
    // Ignore storage errors
  }
}

export function shouldSuggestBackup(totalRecords: number, now: number = Date.now()): boolean {
  if (totalRecords < 5) return false;
  if (typeof localStorage === 'undefined') return false;
  try {
    const raw = localStorage.getItem(BACKUP_NUDGE_KEY);
    if (!raw) return true;
    const parsed = JSON.parse(raw) as { lastBackupAt?: number };
    if (!parsed.lastBackupAt) return true;
    return now - parsed.lastBackupAt >= FOURTEEN_DAYS_MS;
  } catch {
    return true;
  }
}
