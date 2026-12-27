import { Platform } from 'react-native';
import { desc, eq, like, asc } from 'drizzle-orm';
import { db } from './database';
import { dailySymptomLogs, DailySymptomLogRow, InsertDailySymptomLog } from './schema';
import { webCryptoStorage } from './webCryptoStorage';
import {
  BloodAspect,
  BloodPresence,
  BristolType,
  CrisisSeverity,
  DailyAggregatedSummary,
  DailySymptomEntry,
  MucusPresence,
  OutputType,
  TimePeriod,
  UrgencyLevel,
} from '../domain/health/types';
import { evaluateDailySummary } from '../domain/health/evaluateCrisis';

export interface MonthlyStats {
  totalLoggedMovements: number;
  totalDaysRecorded: number;
  remissionDays: number;
  mildDays: number;
  flareDays: number;
}

const isWeb = Platform.OS === 'web';

function mapRowToEntry(r: DailySymptomLogRow): DailySymptomEntry {
  return {
    id: r.id,
    date: r.date,
    time: r.time || undefined,
    bristolType: r.bristolType as BristolType,
    bloodPresence: r.bloodPresence as BloodPresence,
    painLevel: r.painLevel,
    notes: r.notes || undefined,
    severity: r.severity as CrisisSeverity,
    createdAt: r.createdAt,
    outputType: (r.outputType as OutputType) || undefined,
    period: (r.period as TimePeriod) || undefined,
    bloodAspect: (r.bloodAspect as BloodAspect) || undefined,
    stressLevel: r.stressLevel ?? undefined,
    hasClots: r.hasClots ?? undefined,
    mucusPresence: (r.mucusPresence as MucusPresence) || undefined,
    urgencyLevel: (r.urgencyLevel as UrgencyLevel) || undefined,
    hasFever: r.hasFever ?? undefined,
    hasDizziness: r.hasDizziness ?? undefined,
    hasExtremeFatigue: r.hasExtremeFatigue ?? undefined,
    hasTachycardia: r.hasTachycardia ?? undefined,
  };
}

export const symptomRepository = {
  async save(entry: DailySymptomEntry): Promise<DailySymptomEntry> {
    const id = entry.id || `bm_${entry.date}_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`;
    const now = Date.now();
    const time = entry.time || new Date(now).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', hour12: false });
    const createdAt = entry.createdAt || now;

    if (isWeb) {
      const saved: DailySymptomEntry & { id: string } = {
        ...entry,
        id,
        time,
        createdAt,
        outputType: entry.outputType || 'feces',
      };
      await webCryptoStorage.putRecord('daily_symptom_logs', saved);
      return saved;
    }

    const row: InsertDailySymptomLog = {
      id,
      date: entry.date,
      time,
      bristolType: entry.bristolType,
      bloodPresence: entry.bloodPresence,
      painLevel: entry.painLevel,
      notes: entry.notes || null,
      severity: entry.severity,
      createdAt,
      outputType: entry.outputType || 'feces',
      period: entry.period || null,
      bloodAspect: entry.bloodAspect || null,
      stressLevel: entry.stressLevel !== undefined ? entry.stressLevel : null,
      hasClots: entry.hasClots !== undefined ? entry.hasClots : null,
      mucusPresence: entry.mucusPresence || null,
      urgencyLevel: entry.urgencyLevel || null,
      hasFever: entry.hasFever !== undefined ? entry.hasFever : null,
      hasDizziness: entry.hasDizziness !== undefined ? entry.hasDizziness : null,
      hasExtremeFatigue: entry.hasExtremeFatigue !== undefined ? entry.hasExtremeFatigue : null,
      hasTachycardia: entry.hasTachycardia !== undefined ? entry.hasTachycardia : null,
    };

    await db.insert(dailySymptomLogs).values(row).onConflictDoUpdate({
      target: dailySymptomLogs.id,
      set: {
        date: row.date,
        time: row.time,
        bristolType: row.bristolType,
        bloodPresence: row.bloodPresence,
        painLevel: row.painLevel,
        notes: row.notes,
        severity: row.severity,
        outputType: row.outputType,
        period: row.period,
        bloodAspect: row.bloodAspect,
        stressLevel: row.stressLevel,
        hasClots: row.hasClots,
        mucusPresence: row.mucusPresence,
        urgencyLevel: row.urgencyLevel,
        hasFever: row.hasFever,
        hasDizziness: row.hasDizziness,
        hasExtremeFatigue: row.hasExtremeFatigue,
        hasTachycardia: row.hasTachycardia,
      },
    });

    return {
      ...entry,
      id,
      time,
      createdAt,
    };
  },

  async deleteLog(id: string): Promise<void> {
    if (isWeb) {
      await webCryptoStorage.deleteRecord('daily_symptom_logs', id);
      return;
    }
    await db.delete(dailySymptomLogs).where(eq(dailySymptomLogs.id, id));
  },

  async getLogsForDate(date: string): Promise<DailySymptomEntry[]> {
    if (isWeb) {
      const all = await webCryptoStorage.getAllRecords<DailySymptomEntry>('daily_symptom_logs');
      return all
        .filter((r) => r.date === date)
        .sort((a, b) => (a.time || '').localeCompare(b.time || '') || a.createdAt - b.createdAt);
    }

    const rows = await db
      .select()
      .from(dailySymptomLogs)
      .where(eq(dailySymptomLogs.date, date))
      .orderBy(asc(dailySymptomLogs.time), asc(dailySymptomLogs.createdAt));

    return rows.map(mapRowToEntry);
  },

  async getLogById(id: string): Promise<DailySymptomEntry | null> {
    if (isWeb) {
      return webCryptoStorage.getRecord<DailySymptomEntry>('daily_symptom_logs', id);
    }

    const rows = await db
      .select()
      .from(dailySymptomLogs)
      .where(eq(dailySymptomLogs.id, id))
      .limit(1);

    if (rows.length === 0) return null;
    return mapRowToEntry(rows[0]);
  },

  async getDailySummary(date: string): Promise<DailyAggregatedSummary> {
    const logs = await this.getLogsForDate(date);
    return evaluateDailySummary(date, logs);
  },

  async getLatestLog(): Promise<DailySymptomEntry | null> {
    const rows = await db
      .select()
      .from(dailySymptomLogs)
      .orderBy(desc(dailySymptomLogs.date), desc(dailySymptomLogs.time), desc(dailySymptomLogs.createdAt))
      .limit(1);

    if (rows.length === 0) return null;
    const r = rows[0];
    return {
      id: r.id,
      date: r.date,
      time: r.time || undefined,
      bristolType: r.bristolType as BristolType,
      bloodPresence: r.bloodPresence as BloodPresence,
      painLevel: r.painLevel,
      notes: r.notes || undefined,
      severity: r.severity as CrisisSeverity,
      createdAt: r.createdAt,
      outputType: (r.outputType as OutputType) || undefined,
      period: (r.period as TimePeriod) || undefined,
      bloodAspect: (r.bloodAspect as BloodAspect) || undefined,
      stressLevel: r.stressLevel ?? undefined,
      hasClots: r.hasClots ?? undefined,
      mucusPresence: (r.mucusPresence as MucusPresence) || undefined,
      urgencyLevel: (r.urgencyLevel as UrgencyLevel) || undefined,
      hasFever: r.hasFever ?? undefined,
      hasDizziness: r.hasDizziness ?? undefined,
      hasExtremeFatigue: r.hasExtremeFatigue ?? undefined,
      hasTachycardia: r.hasTachycardia ?? undefined,
    };
  },

  async getRecentLogs(limit = 50): Promise<DailySymptomEntry[]> {
    if (isWeb) {
      const all = await this.getAllLogs();
      return all.slice(0, limit);
    }

    const rows = await db
      .select()
      .from(dailySymptomLogs)
      .orderBy(desc(dailySymptomLogs.date), desc(dailySymptomLogs.createdAt))
      .limit(limit);

    return rows.map(mapRowToEntry);
  },

  async getAllLogs(): Promise<DailySymptomEntry[]> {
    if (isWeb) {
      const all = await webCryptoStorage.getAllRecords<DailySymptomEntry>('daily_symptom_logs');
      return all.sort((a, b) => b.date.localeCompare(a.date) || b.createdAt - a.createdAt);
    }

    const rows = await db
      .select()
      .from(dailySymptomLogs)
      .orderBy(desc(dailySymptomLogs.date), desc(dailySymptomLogs.createdAt));

    return rows.map(mapRowToEntry);
  },

  async getLogsForMonth(year: number, month: number): Promise<DailySymptomEntry[]> {
    const monthStr = month < 10 ? `0${month}` : `${month}`;
    const prefix = `${year}-${monthStr}`;

    if (isWeb) {
      const all = await webCryptoStorage.getAllRecords<DailySymptomEntry>('daily_symptom_logs');
      return all
        .filter((r) => r.date.startsWith(prefix))
        .sort((a, b) => a.date.localeCompare(b.date) || (a.time || '').localeCompare(b.time || ''));
    }

    const pattern = `${prefix}%`;
    const rows = await db
      .select()
      .from(dailySymptomLogs)
      .where(like(dailySymptomLogs.date, pattern))
      .orderBy(asc(dailySymptomLogs.date), asc(dailySymptomLogs.time));

    return rows.map(mapRowToEntry);
  },

  async getMonthDailySummaries(year: number, month: number): Promise<Map<string, DailyAggregatedSummary>> {
    const logs = await this.getLogsForMonth(year, month);
    const dateMap = new Map<string, DailySymptomEntry[]>();

    for (const log of logs) {
      const list = dateMap.get(log.date) || [];
      list.push(log);
      dateMap.set(log.date, list);
    }

    const summaryMap = new Map<string, DailyAggregatedSummary>();
    dateMap.forEach((entries, date) => {
      summaryMap.set(date, evaluateDailySummary(date, entries));
    });

    return summaryMap;
  },

  async getMonthStats(year: number, month: number): Promise<MonthlyStats> {
    const summaries = await this.getMonthDailySummaries(year, month);
    let remissionDays = 0;
    let mildDays = 0;
    let flareDays = 0;
    let totalLoggedMovements = 0;

    summaries.forEach((summary) => {
      totalLoggedMovements += summary.totalMovements;
      if (summary.overallSeverity === 'remission') remissionDays++;
      else if (summary.overallSeverity === 'mild_activity') mildDays++;
      else if (
        summary.overallSeverity === 'moderate_to_severe_flare' ||
        summary.overallSeverity === 'severe_emergency'
      ) {
        flareDays++;
      }
    });

    return {
      totalLoggedMovements,
      totalDaysRecorded: summaries.size,
      remissionDays,
      mildDays,
      flareDays,
    };
  },

  async clearAll(): Promise<void> {
    if (isWeb) {
      await webCryptoStorage.clearStore('daily_symptom_logs');
      return;
    }
    await db.delete(dailySymptomLogs);
  },
};
