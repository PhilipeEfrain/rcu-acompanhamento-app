import { Platform } from 'react-native';
import { and, desc, eq } from 'drizzle-orm';
import { db } from './database';
import { medications, medicationLogs, InsertMedicationRow, InsertMedicationLogRow } from './schema';
import { webCryptoStorage } from './webCryptoStorage';
import { Medication, MedicationFrequency, MedicationLog, DailyMedicationDoseItem } from '../domain/medications/types';
import { isScheduledForDate } from '../domain/medications/scheduleUtils';

const isWeb = Platform.OS === 'web';

export function getDefaultTimesForFrequency(
  freq: MedicationFrequency,
  legacyTime?: string
): string[] {
  const baseTime = legacyTime || '08:00';
  switch (freq) {
    case 'twice_daily':
      return [baseTime, '20:00'];
    case 'three_times_daily':
      return [baseTime, '14:00', '20:00'];
    case 'daily':
    case 'weekly':
    case 'biweekly':
    case 'every_four_weeks':
    case 'every_eight_weeks':
    case 'custom':
    default:
      return [baseTime];
  }
}

export const medicationRepository = {
  async getAllMedications(): Promise<Medication[]> {
    if (isWeb) {
      const rows = await webCryptoStorage.getAllRecords<Medication>('medications');
      return rows.sort((a, b) => Number(b.active) - Number(a.active) || b.createdAt - a.createdAt);
    }

    const rows = await db
      .select()
      .from(medications)
      .orderBy(desc(medications.active), desc(medications.createdAt));

    return rows.map((r) => {
      let times: string[] = [];
      if (r.times) {
        try {
          times = JSON.parse(r.times);
        } catch {
          times = getDefaultTimesForFrequency(r.frequency as MedicationFrequency, r.time || undefined);
        }
      } else {
        times = getDefaultTimesForFrequency(r.frequency as MedicationFrequency, r.time || undefined);
      }

      return {
        id: r.id,
        name: r.name,
        dosage: r.dosage,
        frequency: r.frequency as MedicationFrequency,
        times,
        time: times[0] || r.time || undefined,
        startDate: r.startDate || undefined,
        instructions: r.instructions || undefined,
        active: Boolean(r.active),
        createdAt: r.createdAt,
      };
    });
  },

  async getActiveMedications(): Promise<Medication[]> {
    const all = await this.getAllMedications();
    return all.filter((m) => m.active);
  },

  async saveMedication(
    med: Omit<Medication, 'id' | 'createdAt'> & { id?: string; createdAt?: number }
  ): Promise<Medication> {
    const id = med.id || `med_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`;
    const now = med.createdAt || Date.now();

    const times =
      med.times && med.times.length > 0
        ? med.times
        : getDefaultTimesForFrequency(med.frequency, med.time);

    const saved: Medication = {
      id,
      name: med.name.trim(),
      dosage: med.dosage.trim(),
      frequency: med.frequency,
      times,
      time: times[0],
      startDate: med.startDate || undefined,
      instructions: med.instructions ? med.instructions.trim() : undefined,
      active: med.active !== undefined ? med.active : true,
      createdAt: now,
    };

    if (isWeb) {
      await webCryptoStorage.putRecord('medications', saved);
      return saved;
    }

    const row: InsertMedicationRow = {
      id,
      name: saved.name,
      dosage: saved.dosage,
      frequency: saved.frequency,
      time: times[0] || null,
      times: JSON.stringify(times),
      startDate: saved.startDate || null,
      instructions: saved.instructions || null,
      active: saved.active,
      createdAt: now,
    };

    await db.insert(medications).values(row).onConflictDoUpdate({
      target: medications.id,
      set: {
        name: row.name,
        dosage: row.dosage,
        frequency: row.frequency,
        time: row.time,
        times: row.times,
        startDate: row.startDate,
        instructions: row.instructions,
        active: row.active,
      },
    });

    return saved;
  },

  async toggleMedicationActive(id: string, active: boolean): Promise<void> {
    if (isWeb) {
      const existing = await webCryptoStorage.getRecord<Medication>('medications', id);
      if (existing) {
        await webCryptoStorage.putRecord('medications', { ...existing, active });
      }
      return;
    }
    await db.update(medications).set({ active }).where(eq(medications.id, id));
  },

  async deleteMedication(id: string): Promise<void> {
    if (isWeb) {
      const allLogs = await webCryptoStorage.getAllRecords<MedicationLog>('medication_logs');
      for (const log of allLogs) {
        if (log.medicationId === id) {
          await webCryptoStorage.deleteRecord('medication_logs', log.id);
        }
      }
      await webCryptoStorage.deleteRecord('medications', id);
      return;
    }
    await db.delete(medicationLogs).where(eq(medicationLogs.medicationId, id));
    await db.delete(medications).where(eq(medications.id, id));
  },

  async getAllMedicationLogs(): Promise<MedicationLog[]> {
    if (isWeb) {
      return webCryptoStorage.getAllRecords<MedicationLog>('medication_logs');
    }

    const rows = await db.select().from(medicationLogs);
    return rows.map((r) => ({
      id: r.id,
      medicationId: r.medicationId,
      date: r.date,
      doseIndex: r.doseIndex ?? 0,
      scheduledTime: r.scheduledTime || undefined,
      time: r.time || undefined,
      status: r.status as 'taken' | 'skipped',
      takenAt: r.takenAt,
    }));
  },

  async saveMedicationLog(log: MedicationLog): Promise<void> {
    if (isWeb) {
      await webCryptoStorage.putRecord('medication_logs', log);
      return;
    }

    const row: InsertMedicationLogRow = {
      id: log.id,
      medicationId: log.medicationId,
      date: log.date,
      doseIndex: log.doseIndex,
      scheduledTime: log.scheduledTime || null,
      time: log.time || null,
      status: log.status,
      takenAt: log.takenAt,
    };

    await db.insert(medicationLogs).values(row).onConflictDoUpdate({
      target: medicationLogs.id,
      set: {
        status: row.status,
        time: row.time,
        scheduledTime: row.scheduledTime,
        doseIndex: row.doseIndex,
        takenAt: row.takenAt,
      },
    });
  },

  async getLogsForDate(date: string): Promise<MedicationLog[]> {
    if (isWeb) {
      const all = await webCryptoStorage.getAllRecords<MedicationLog>('medication_logs');
      return all.filter((r) => r.date === date);
    }

    const rows = await db
      .select()
      .from(medicationLogs)
      .where(eq(medicationLogs.date, date));

    return rows.map((r) => ({
      id: r.id,
      medicationId: r.medicationId,
      date: r.date,
      doseIndex: r.doseIndex ?? 0,
      scheduledTime: r.scheduledTime || undefined,
      time: r.time || undefined,
      status: r.status as 'taken' | 'skipped',
      takenAt: r.takenAt,
    }));
  },

  async toggleMedicationDoseTaken(
    medicationId: string,
    date: string,
    doseIndex: number,
    scheduledTime: string | undefined,
    markTaken: boolean
  ): Promise<void> {
    const id = `mlog_${medicationId}_${date}_${doseIndex}`;

    if (markTaken) {
      const now = new Date();
      const time = now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', hour12: false });
      const log: MedicationLog = {
        id,
        medicationId,
        date,
        doseIndex,
        scheduledTime,
        time,
        status: 'taken',
        takenAt: Date.now(),
      };
      await this.saveMedicationLog(log);
    } else {
      if (isWeb) {
        await webCryptoStorage.deleteRecord('medication_logs', id);
        return;
      }
      await db
        .delete(medicationLogs)
        .where(
          and(
            eq(medicationLogs.medicationId, medicationId),
            eq(medicationLogs.date, date),
            eq(medicationLogs.doseIndex, doseIndex)
          )
        );
    }
  },

  async getDailyItems(date: string): Promise<DailyMedicationDoseItem[]> {
    const activeMeds = await this.getActiveMedications();
    const dateLogs = await this.getLogsForDate(date);

    const logMap = new Map<string, MedicationLog>();
    dateLogs.forEach((l) => logMap.set(`${l.medicationId}_${l.doseIndex}`, l));

    const result: DailyMedicationDoseItem[] = [];

    activeMeds.forEach((med) => {
      const times = med.times && med.times.length > 0
        ? med.times
        : getDefaultTimesForFrequency(med.frequency, med.time);

      const hasLogForDate = times.some((_, doseIndex) =>
        logMap.has(`${med.id}_${doseIndex}`)
      );
      if (!isScheduledForDate(med, date, hasLogForDate)) {
        return;
      }

      times.forEach((scheduledTime, doseIndex) => {
        const key = `${med.id}_${doseIndex}`;
        const log = logMap.get(key);

        result.push({
          id: key,
          medication: med,
          doseIndex,
          totalDosesForDay: times.length,
          scheduledTime,
          isTaken: log ? log.status === 'taken' : false,
          takenAtTime: log ? log.time : undefined,
          logId: log ? log.id : undefined,
        });
      });
    });

    return result;
  },

  async clearAll(): Promise<void> {
    if (isWeb) {
      await webCryptoStorage.clearStore('medications');
      await webCryptoStorage.clearStore('medication_logs');
      return;
    }
    await db.delete(medicationLogs);
    await db.delete(medications);
  },
};
