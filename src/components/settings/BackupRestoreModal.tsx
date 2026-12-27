import React, { useState } from 'react';
import {
  StyleSheet,
  View,
  Text,
  Modal,
  TouchableOpacity,
  TextInput,
  ScrollView,
  Platform,
  Share,
} from 'react-native';
import { useTranslation } from 'react-i18next';
import { X, Download, Upload, Lock, CheckCircle } from 'lucide-react-native';
import { symptomRepository } from '../../storage/symptomRepository';
import { medicationRepository } from '../../storage/medicationRepository';
import {
  buildBackupBundle,
  markBackupCompleted,
  parseBackup,
  restoreBackupBundle,
  serializeBackup,
} from '../../storage/backupService';

interface BackupRestoreModalProps {
  visible: boolean;
  initialMode: 'export' | 'restore';
  onClose: () => void;
  onDataChanged?: () => void;
}

export const BackupRestoreModal: React.FC<BackupRestoreModalProps> = ({
  visible,
  initialMode,
  onClose,
  onDataChanged,
}) => {
  const { t } = useTranslation(['settings', 'common']);
  const [mode, setMode] = useState<'export' | 'restore'>(initialMode);
  const [passphrase, setPassphrase] = useState('');
  const [restoreText, setRestoreText] = useState('');
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [isBusy, setIsBusy] = useState(false);

  React.useEffect(() => {
    if (visible) {
      setMode(initialMode);
      setStatusMessage(null);
      setErrorMessage(null);
    }
  }, [visible, initialMode]);

  const handleExport = async () => {
    setErrorMessage(null);
    setStatusMessage(null);
    setIsBusy(true);
    try {
      const [logs, meds, medLogs] = await Promise.all([
        symptomRepository.getAllLogs(),
        medicationRepository.getAllMedications(),
        medicationRepository.getAllMedicationLogs(),
      ]);

      const bundle = buildBackupBundle(logs, meds, medLogs);
      const serialized = await serializeBackup(bundle, passphrase);
      const dateStr = new Date().toISOString().split('T')[0];

      if (Platform.OS === 'web' && typeof document !== 'undefined') {
        const blob = new Blob([serialized], { type: 'application/json' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = passphrase.trim()
          ? `rcu_backup_encrypted_${dateStr}.json`
          : `rcu_care_backup_${dateStr}.json`;
        a.click();
        URL.revokeObjectURL(url);
      } else {
        await Share.share({
          title: t('settings:exportDataTitle'),
          message: serialized,
        });
      }

      markBackupCompleted();
      setStatusMessage(
        t('settings:backupExportSuccess', {
          count: logs.length + meds.length,
        })
      );
      onDataChanged?.();
    } catch {
      setErrorMessage(t('settings:backupExportError'));
    } finally {
      setIsBusy(false);
    }
  };

  const handlePickWebFile = () => {
    if (Platform.OS !== 'web' || typeof document === 'undefined') return;
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = '.json,.rcu,.txt,application/json';
    input.onchange = () => {
      const file = input.files?.[0];
      if (!file) return;
      const reader = new FileReader();
      reader.onload = () => {
        if (typeof reader.result === 'string') {
          setRestoreText(reader.result);
          setErrorMessage(null);
        }
      };
      reader.readAsText(file);
    };
    input.click();
  };

  const handleRestore = async () => {
    setErrorMessage(null);
    setStatusMessage(null);
    if (!restoreText.trim()) {
      setErrorMessage(t('settings:backupRestoreEmpty'));
      return;
    }

    setIsBusy(true);
    try {
      const bundle = await parseBackup(restoreText, passphrase);
      try {
        const summary = await restoreBackupBundle(bundle, {
          saveSymptom: (entry) => symptomRepository.save(entry),
          saveMedication: (med) => medicationRepository.saveMedication(med),
          saveMedicationLog: (log) => medicationRepository.saveMedicationLog(log),
        });

        setStatusMessage(
          t('settings:backupRestoreSuccess', {
            symptoms: summary.symptomsCount,
            medications: summary.medicationsCount,
          })
        );
        setRestoreText('');
        onDataChanged?.();
      } catch (storageErr) {
        const msg = storageErr instanceof Error ? storageErr.message : '';
        if (/locked/i.test(msg)) {
          setErrorMessage(t('settings:backupStorageLocked'));
        } else {
          setErrorMessage(t('settings:backupRestoreError'));
        }
      }
    } catch (err) {
      const code = err instanceof Error ? err.message : '';
      if (code === 'BACKUP_PASSPHRASE_REQUIRED') {
        setErrorMessage(t('settings:backupPassphraseRequired'));
      } else if (code === 'BACKUP_INVALID_PASSPHRASE') {
        setErrorMessage(t('settings:backupInvalidPassphrase'));
      } else {
        setErrorMessage(t('settings:backupInvalidFormat'));
      }
    } finally {
      setIsBusy(false);
    }
  };

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <View style={styles.backdrop}>
        <View style={styles.card}>
          <View style={styles.header}>
            <Text style={styles.title}>
              {mode === 'export' ? t('settings:exportDataTitle') : t('settings:restoreDataTitle')}
            </Text>
            <TouchableOpacity onPress={onClose} accessibilityRole="button">
              <X size={20} color="#6B7280" />
            </TouchableOpacity>
          </View>

          <View style={styles.tabRow}>
            <TouchableOpacity
              style={[styles.tabButton, mode === 'export' && styles.tabButtonActive]}
              onPress={() => {
                setMode('export');
                setErrorMessage(null);
                setStatusMessage(null);
              }}
            >
              <Download size={15} color={mode === 'export' ? '#FFFFFF' : '#6B7280'} />
              <Text style={[styles.tabText, mode === 'export' && styles.tabTextActive]}>
                {t('settings:backupTabExport')}
              </Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={[styles.tabButton, mode === 'restore' && styles.tabButtonActive]}
              onPress={() => {
                setMode('restore');
                setErrorMessage(null);
                setStatusMessage(null);
              }}
            >
              <Upload size={15} color={mode === 'restore' ? '#FFFFFF' : '#6B7280'} />
              <Text style={[styles.tabText, mode === 'restore' && styles.tabTextActive]}>
                {t('settings:backupTabRestore')}
              </Text>
            </TouchableOpacity>
          </View>

          <ScrollView showsVerticalScrollIndicator={false}>
            <Text style={styles.description}>
              {mode === 'export'
                ? t('settings:backupExportModalDesc')
                : t('settings:backupRestoreModalDesc')}
            </Text>

            <View style={styles.labelRow}>
              <Lock size={14} color="#8E63B8" />
              <Text style={styles.label}>{t('settings:backupPassphraseLabel')}</Text>
            </View>
            <TextInput
              style={styles.input}
              value={passphrase}
              onChangeText={setPassphrase}
              secureTextEntry
              placeholder={t('settings:backupPassphrasePlaceholder')}
              placeholderTextColor="#9CA3AF"
              autoCapitalize="none"
            />

            {mode === 'restore' && (
              <>
                {Platform.OS === 'web' && (
                  <TouchableOpacity style={styles.fileButton} onPress={handlePickWebFile}>
                    <Upload size={16} color="#8E63B8" />
                    <Text style={styles.fileButtonText}>{t('settings:backupSelectFile')}</Text>
                  </TouchableOpacity>
                )}

                <TextInput
                  style={[styles.input, styles.textArea]}
                  value={restoreText}
                  onChangeText={setRestoreText}
                  multiline
                  placeholder={t('settings:backupPastePlaceholder')}
                  placeholderTextColor="#9CA3AF"
                />
              </>
            )}

            {errorMessage && <Text style={styles.errorText}>{errorMessage}</Text>}

            {statusMessage && (
              <View style={styles.successBox}>
                <CheckCircle size={16} color="#059669" />
                <Text style={styles.successText}>{statusMessage}</Text>
              </View>
            )}

            <TouchableOpacity
              style={[styles.primaryButton, isBusy && styles.buttonDisabled]}
              onPress={mode === 'export' ? handleExport : handleRestore}
              disabled={isBusy}
            >
              <Text style={styles.primaryButtonText}>
                {mode === 'export'
                  ? t('settings:backupExportAction')
                  : t('settings:backupRestoreAction')}
              </Text>
            </TouchableOpacity>
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(17, 24, 39, 0.45)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },
  card: {
    width: '100%',
    maxWidth: 440,
    maxHeight: '85%',
    backgroundColor: '#FFFFFF',
    borderRadius: 24,
    padding: 22,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 14,
  },
  title: {
    fontSize: 18,
    fontWeight: '700',
    color: '#1E202B',
  },
  tabRow: {
    flexDirection: 'row',
    backgroundColor: '#F3F4F6',
    borderRadius: 12,
    padding: 4,
    marginBottom: 16,
    gap: 6,
  },
  tabButton: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 10,
    borderRadius: 10,
  },
  tabButtonActive: {
    backgroundColor: '#8E63B8',
  },
  tabText: {
    fontSize: 13,
    fontWeight: '600',
    color: '#6B7280',
  },
  tabTextActive: {
    color: '#FFFFFF',
  },
  description: {
    fontSize: 13,
    color: '#6B7280',
    lineHeight: 19,
    marginBottom: 14,
  },
  labelRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginBottom: 6,
  },
  label: {
    fontSize: 13,
    fontWeight: '600',
    color: '#374151',
  },
  input: {
    width: '100%',
    minHeight: 44,
    backgroundColor: '#F9FAFB',
    borderWidth: 1,
    borderColor: '#E5E7EB',
    borderRadius: 12,
    paddingHorizontal: 12,
    fontSize: 14,
    color: '#1E202B',
    marginBottom: 12,
  },
  textArea: {
    minHeight: 96,
    paddingTop: 10,
    textAlignVertical: 'top',
  },
  fileButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    minHeight: 44,
    borderWidth: 1,
    borderColor: '#D8B4FE',
    backgroundColor: '#FAF5FF',
    borderRadius: 12,
    marginBottom: 12,
  },
  fileButtonText: {
    fontSize: 13,
    fontWeight: '600',
    color: '#7E22CE',
  },
  errorText: {
    color: '#DC2626',
    fontSize: 13,
    marginBottom: 10,
  },
  successBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: '#ECFDF5',
    borderRadius: 10,
    padding: 10,
    marginBottom: 12,
  },
  successText: {
    flex: 1,
    fontSize: 13,
    color: '#065F46',
  },
  primaryButton: {
    minHeight: 48,
    backgroundColor: '#8E63B8',
    borderRadius: 14,
    justifyContent: 'center',
    alignItems: 'center',
    paddingVertical: 12,
  },
  buttonDisabled: {
    opacity: 0.55,
  },
  primaryButtonText: {
    color: '#FFFFFF',
    fontSize: 15,
    fontWeight: '700',
  },
});
