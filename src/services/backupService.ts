import { Platform } from 'react-native';
import { File, Paths } from 'expo-file-system';
import * as DocumentPicker from 'expo-document-picker';
import * as Sharing from 'expo-sharing';
import { symptomRepository } from '../storage/symptomRepository';
import { medicationRepository } from '../storage/medicationRepository';
import {
  createBackupPayload,
  parseBackupJson,
  ParsedBackupData,
} from '../domain/backup/backupSerializer';
import { getLocalDateString } from '../domain/health/dateUtils';
import { useSymptomStore } from '../store/useSymptomStore';
import { useMedicationStore } from '../store/useMedicationStore';
import { syncRoutineNotifications } from './routineNotificationService';

export type RestoreMode = 'merge' | 'replace';

export interface ExportBackupResult {
  fileName: string;
  counts: {
    symptoms: number;
    medications: number;
    medicationLogs: number;
  };
}

export async function exportBackupJson(dialogTitle: string): Promise<ExportBackupResult> {
  const [dailySymptomLogs, medications, medicationLogs] = await Promise.all([
    symptomRepository.getAllLogs(),
    medicationRepository.getAllMedications(),
    medicationRepository.getAllMedicationLogs(),
  ]);

  const payload = createBackupPayload(dailySymptomLogs, medications, medicationLogs);
  const jsonString = JSON.stringify(payload, null, 2);
  const today = getLocalDateString();
  const fileName = `rcu-backup-${today}.json`;

  if (Platform.OS === 'web') {
    const blob = new Blob([jsonString], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = fileName;
    a.click();
    URL.revokeObjectURL(url);
  } else {
    const cacheFile = new File(Paths.cache, fileName);
    await cacheFile.write(jsonString);

    if (await Sharing.isAvailableAsync()) {
      await Sharing.shareAsync(cacheFile.uri, {
        mimeType: 'application/json',
        UTI: 'public.json',
        dialogTitle,
      });
    }
  }

  return {
    fileName,
    counts: {
      symptoms: dailySymptomLogs.length,
      medications: medications.length,
      medicationLogs: medicationLogs.length,
    },
  };
}

export async function pickAndParseBackupFile(): Promise<ParsedBackupData | null> {
  const result = await DocumentPicker.getDocumentAsync({
    type: ['application/json', 'text/plain', '*/*'],
    copyToCacheDirectory: true,
    multiple: false,
  });

  if (result.canceled || !result.assets || result.assets.length === 0) {
    return null;
  }

  const asset = result.assets[0];
  let rawContent = '';

  if (Platform.OS === 'web') {
    if (asset.file) {
      rawContent = await asset.file.text();
    } else if (asset.uri) {
      const response = await fetch(asset.uri);
      rawContent = await response.text();
    }
  } else {
    const pickedFile = new File(asset.uri);
    rawContent = await pickedFile.text();
  }

  return parseBackupJson(rawContent);
}

export async function restoreBackupData(
  backup: ParsedBackupData,
  mode: RestoreMode
): Promise<void> {
  if (mode === 'replace') {
    await symptomRepository.clearAll();
    await medicationRepository.clearAll();
  }

  for (const med of backup.medications) {
    await medicationRepository.saveMedication({
      id: med.id,
      name: med.name,
      dosage: med.dosage,
      frequency: med.frequency,
      times: med.times,
      time: med.time,
      instructions: med.instructions,
      active: med.active,
      startDate: med.startDate,
      phaseType: med.phaseType,
      durationDays: med.durationDays,
    });
  }

  for (const medLog of backup.medicationLogs) {
    await medicationRepository.saveMedicationLog(medLog);
  }

  for (const entry of backup.dailySymptomLogs) {
    await symptomRepository.save(entry);
  }

  // Reload in-memory Zustand stores and re-sync daily notifications
  const symptomState = useSymptomStore.getState();
  const medState = useMedicationStore.getState();
  const targetDate = symptomState.selectedDate || getLocalDateString();

  await Promise.all([
    symptomState.loadDateData(targetDate),
    medState.loadMedications(),
    medState.loadDailyItems(targetDate),
  ]);

  await syncRoutineNotifications(useMedicationStore.getState().medications);
}
