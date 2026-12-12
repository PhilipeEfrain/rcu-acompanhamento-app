import { create } from 'zustand';
import {
  Medication,
  DailyMedicationDoseItem,
  MedicationFrequency,
  MedicationPhaseType,
} from '../domain/medications/types';
import { medicationRepository } from '../storage/medicationRepository';
import { getLocalDateString } from '../domain/health/dateUtils';
import { syncRoutineNotifications } from '../services/routineNotificationService';

interface MedicationState {
  medications: Medication[];
  dailyItems: DailyMedicationDoseItem[];
  activeDate: string;
  isLoading: boolean;
  isModalOpen: boolean;
  isManagerOpen: boolean;
  editingMedication: Medication | null;

  // Actions
  loadMedications: () => Promise<void>;
  loadDailyItems: (date: string) => Promise<void>;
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
    instructions?: string;
    active?: boolean;
    startDate?: string;
    phaseType?: MedicationPhaseType;
    durationDays?: number | null;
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
  isLoading: false,
  isModalOpen: false,
  isManagerOpen: false,
  editingMedication: null,

  loadMedications: async () => {
    set({ isLoading: true });
    try {
      const all = await medicationRepository.getAllMedications();
      set({ medications: all });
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
    } catch {
      // Rollback on error
      await get().loadDailyItems(date);
    }
  },

  saveMedication: async (data) => {
    set({ isLoading: true });
    try {
      await medicationRepository.saveMedication({
        id: data.id,
        name: data.name,
        dosage: data.dosage,
        frequency: data.frequency,
        times: data.times || (data.time ? [data.time] : ['08:00']),
        time: data.time || (data.times && data.times[0]) || '08:00',
        instructions: data.instructions,
        active: data.active !== undefined ? data.active : true,
        startDate: data.startDate,
        phaseType: data.phaseType,
        durationDays: data.durationDays,
      });

      const targetDate = get().activeDate || getLocalDateString();
      await get().loadMedications();
      await get().loadDailyItems(targetDate);
      syncRoutineNotifications(get().medications);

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
      const targetDate = get().activeDate || getLocalDateString();
      await get().loadMedications();
      await get().loadDailyItems(targetDate);
      syncRoutineNotifications(get().medications);
    } catch {
      // Fallback
    }
  },

  deleteMedication: async (id: string) => {
    try {
      await medicationRepository.deleteMedication(id);
      const targetDate = get().activeDate || getLocalDateString();
      await get().loadMedications();
      await get().loadDailyItems(targetDate);
      syncRoutineNotifications(get().medications);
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
