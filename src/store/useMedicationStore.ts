import { create } from 'zustand';
import { Medication, DailyMedicationDoseItem, MedicationFrequency } from '../domain/medications/types';
import { medicationRepository } from '../storage/medicationRepository';
import { getLocalDateString } from '../domain/health/dateUtils';
import {
  addDaysToYmd,
  evaluateOverdueAndCompletedDates,
  getAnchorDate,
  isScheduledForDate,
} from '../domain/medications/scheduleUtils';
import { syncMedicationNotifications } from '../services/notificationService';

interface MedicationState {
  medications: Medication[];
  dailyItems: DailyMedicationDoseItem[];
  activeDate: string;
  overdueCount: number;
  latestOverdueDate: string | null;
  isLoading: boolean;
  isModalOpen: boolean;
  isManagerOpen: boolean;
  editingMedication: Medication | null;

  // Actions
  loadMedications: () => Promise<void>;
  loadDailyItems: (date: string) => Promise<void>;
  refreshOverdueStatus: () => Promise<void>;
  toggleTaken: (
    medicationId: string,
    date: string,
    doseIndex?: number,
    scheduledTime?: string
  ) => Promise<void>;
  saveMedication: (data: {
    id?: string;
    name: string;
    dosage: string;
    frequency: MedicationFrequency;
    times?: string[];
    time?: string;
    startDate?: string;
    markTodayTaken?: boolean;
    markAllPastDaysTaken?: boolean;
    instructions?: string;
    active?: boolean;
  }) => Promise<void>;
  toggleActive: (id: string, active: boolean) => Promise<void>;
  deleteMedication: (id: string) => Promise<void>;

  openNewModal: () => void;
  openEditModal: (medication: Medication) => void;
  closeModal: () => void;
  openManager: () => void;
  closeManager: () => void;
}

export const useMedicationStore = create<MedicationState>((set, get) => ({
  medications: [],
  dailyItems: [],
  activeDate: getLocalDateString(),
  overdueCount: 0,
  latestOverdueDate: null,
  isLoading: false,
  isModalOpen: false,
  isManagerOpen: false,
  editingMedication: null,

  refreshOverdueStatus: async () => {
    try {
      const [meds, allLogs] = await Promise.all([
        medicationRepository.getAllMedications(),
        medicationRepository.getAllMedicationLogs(),
      ]);
      const summary = evaluateOverdueAndCompletedDates(meds, allLogs);
      set({
        overdueCount: summary.overdueCount,
        latestOverdueDate: summary.latestOverdueDate,
      });
    } catch {
      // Fallback securely
    }
  },

  loadMedications: async () => {
    set({ isLoading: true });
    try {
      const all = await medicationRepository.getAllMedications();
      set({ medications: all });
      await get().refreshOverdueStatus();
    } catch {
      // Fallback securely
    } finally {
      set({ isLoading: false });
    }
  },

  loadDailyItems: async (date: string) => {
    set({ activeDate: date });
    try {
      const items = await medicationRepository.getDailyItems(date);
      set({ dailyItems: items });
    } catch {
      // Fallback securely
    }
  },

  toggleTaken: async (medicationId: string, date: string, doseIndex = 0, scheduledTime?: string) => {
    const { dailyItems } = get();
    const currentItem = dailyItems.find(
      (i) => i.medication.id === medicationId && i.doseIndex === doseIndex
    );
    const newStatus = !currentItem?.isTaken;

    // Optimistic UI update
    set({
      dailyItems: dailyItems.map((i) =>
        i.medication.id === medicationId && i.doseIndex === doseIndex
          ? { ...i, isTaken: newStatus }
          : i
      ),
    });

    try {
      await medicationRepository.toggleMedicationDoseTaken(
        medicationId,
        date,
        doseIndex,
        scheduledTime,
        newStatus
      );
      await get().loadDailyItems(date);
      await get().refreshOverdueStatus();
    } catch {
      // Rollback on error
      await get().loadDailyItems(date);
    }
  },

  saveMedication: async (data) => {
    set({ isLoading: true });
    try {
      const saved = await medicationRepository.saveMedication({
        id: data.id,
        name: data.name,
        dosage: data.dosage,
        frequency: data.frequency,
        times: data.times || (data.time ? [data.time] : ['08:00']),
        time: data.time || (data.times && data.times[0]) || '08:00',
        startDate: data.startDate,
        instructions: data.instructions,
        active: data.active !== undefined ? data.active : true,
      });

      const today = getLocalDateString();
      if (data.markAllPastDaysTaken) {
        const anchorStr = getAnchorDate(saved);
        const existingLogs = await medicationRepository.getAllMedicationLogs();
        const takenKeys = new Set(
          existingLogs
            .filter((l) => l.medicationId === saved.id && l.status === 'taken')
            .map((l) => `${l.date}_${l.doseIndex ?? 0}`)
        );
        const medTimes =
          saved.times && saved.times.length > 0
            ? saved.times
            : [saved.time || '08:00'];

        for (let offset = 1; offset <= 730; offset++) {
          const pastDate = addDaysToYmd(today, -offset);
          if (pastDate < anchorStr) break;
          if (!isScheduledForDate(saved, pastDate, false)) continue;

          for (let doseIdx = 0; doseIdx < medTimes.length; doseIdx++) {
            if (takenKeys.has(`${pastDate}_${doseIdx}`)) continue;
            await medicationRepository.saveMedicationLog({
              id: `mlog_${saved.id}_${pastDate}_${doseIdx}`,
              medicationId: saved.id,
              date: pastDate,
              doseIndex: doseIdx,
              scheduledTime: medTimes[doseIdx],
              time: medTimes[doseIdx],
              status: 'taken',
              takenAt: Date.now(),
            });
          }
        }
      }

      if (!data.id && data.markTodayTaken) {
        const scheduled = saved.times?.[0] || saved.time || '08:00';
        await medicationRepository.toggleMedicationDoseTaken(
          saved.id,
          today,
          0,
          scheduled,
          true
        );
      }

      await get().loadMedications();
      await get().loadDailyItems(get().activeDate || today);
      void syncMedicationNotifications(get().medications);

      set({ isModalOpen: false, editingMedication: null });
    } catch (error) {
      throw error;
    } finally {
      set({ isLoading: false });
    }
  },

  toggleActive: async (id: string, active: boolean) => {
    try {
      await medicationRepository.toggleMedicationActive(id, active);
      const today = getLocalDateString();
      await get().loadMedications();
      await get().loadDailyItems(get().activeDate || today);
      void syncMedicationNotifications(get().medications);
    } catch {
      // Fallback
    }
  },

  deleteMedication: async (id: string) => {
    try {
      await medicationRepository.deleteMedication(id);
      const today = getLocalDateString();
      await get().loadMedications();
      await get().loadDailyItems(get().activeDate || today);
      void syncMedicationNotifications(get().medications);
    } catch {
      // Fallback
    }
  },

  openNewModal: () => set({ isModalOpen: true, editingMedication: null }),
  openEditModal: (medication: Medication) => set({ isModalOpen: true, editingMedication: medication }),
  closeModal: () => set({ isModalOpen: false, editingMedication: null }),
  openManager: () => set({ isManagerOpen: true }),
  closeManager: () => set({ isManagerOpen: false }),
}));
