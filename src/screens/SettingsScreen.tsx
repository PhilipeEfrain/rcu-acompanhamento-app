import React, { useState, useEffect } from 'react';
import {
  StyleSheet,
  View,
  Text,
  ScrollView,
  TouchableOpacity,
  Switch,
  Alert,
  Platform,
} from 'react-native';
import { useTranslation } from 'react-i18next';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import {
  Globe,
  Shield,
  Fingerprint,
  EyeOff,
  Download,
  Upload,
  Trash2,
  Heart,
  CheckCircle,
  FileSpreadsheet,
  CalendarCheck,
  BookOpen,
  Sparkles,
  AlertTriangle,
} from 'lucide-react-native';
import { Modal } from 'react-native';
import { biometricService } from '../security/biometricService';
import { webKeyManager } from '../security/webKeyManager';
import { symptomRepository } from '../storage/symptomRepository';
import { medicationRepository } from '../storage/medicationRepository';
import { webCryptoStorage } from '../storage/webCryptoStorage';
import { shouldSuggestBackup } from '../storage/backupService';
import { BackupRestoreModal } from '../components/settings/BackupRestoreModal';
import { ExportPdfBottomSheet } from '../components/history/ExportPdfBottomSheet';
import { MedicationManagerBottomSheet } from '../components/medications/MedicationManagerBottomSheet';
import { MedicationModal } from '../components/medications/MedicationModal';
import { CareGuideBottomSheet } from '../components/care-guide/CareGuideBottomSheet';
import { BristolGuideBottomSheet } from '../components/daily-log/BristolGuideBottomSheet';
import { TipJarBottomSheet } from '../components/support/TipJarBottomSheet';
import { useMedicationStore } from '../store/useMedicationStore';

export const SettingsScreen: React.FC = () => {
  const { t, i18n } = useTranslation(['settings', 'clinicalReport', 'medications', 'careGuide', 'bristolGuide', 'tipJar']);
  const insets = useSafeAreaInsets();
  const [biometricsEnabled, setBiometricsEnabled] = useState(false);
  const [biometricsAvailable, setBiometricsAvailable] = useState(false);
  const [isExportPdfOpen, setIsExportPdfOpen] = useState(false);
  const [isCareGuideOpen, setIsCareGuideOpen] = useState(false);
  const [isBristolGuideOpen, setIsBristolGuideOpen] = useState(false);
  const [isTipJarOpen, setIsTipJarOpen] = useState(false);
  const [backupModalMode, setBackupModalMode] = useState<'export' | 'restore' | null>(null);
  const [showBackupNudge, setShowBackupNudge] = useState(false);
  const [isWipeConfirmOpen, setIsWipeConfirmOpen] = useState(false);

  const {
    medications,
    isModalOpen,
    isManagerOpen,
    editingMedication,
    loadMedications,
    saveMedication,
    toggleActive,
    deleteMedication,
    openNewModal,
    openEditModal,
    closeModal,
    openManager,
    closeManager,
  } = useMedicationStore();

  const refreshBackupNudge = React.useCallback(async () => {
    try {
      const logs = await symptomRepository.getAllLogs();
      setShowBackupNudge(shouldSuggestBackup(logs.length));
    } catch {
      setShowBackupNudge(false);
    }
  }, []);

  useEffect(() => {
    loadMedications();
    refreshBackupNudge();
  }, [loadMedications, refreshBackupNudge]);

  useEffect(() => {
    async function loadBiometricsState() {
      const available = await biometricService.isHardwareAvailable();
      setBiometricsAvailable(available);
      const enabled = await biometricService.isBiometricsEnabled();
      setBiometricsEnabled(enabled);
    }
    loadBiometricsState();
  }, []);

  const handleLanguageChange = (lang: 'pt-BR' | 'en-US' | 'es-ES') => {
    i18n.changeLanguage(lang);
  };

  const handleToggleBiometrics = async (value: boolean) => {
    if (value) {
      const authenticated = await biometricService.authenticate(t('biometricsTitle'));
      if (authenticated) {
        await biometricService.setBiometricsEnabled(true);
        setBiometricsEnabled(true);
        Alert.alert(t('common:success', { defaultValue: 'Sucesso' }), t('biometricsEnabledAlert'));
      } else {
        setBiometricsEnabled(false);
      }
    } else {
      await biometricService.setBiometricsEnabled(false);
      setBiometricsEnabled(false);
      Alert.alert(t('common:success', { defaultValue: 'Sucesso' }), t('biometricsDisabledAlert'));
    }
  };

  const handleExportData = () => {
    setBackupModalMode('export');
  };

  const handleRestoreData = () => {
    setBackupModalMode('restore');
  };

  const executeWipeAllData = async () => {
    await symptomRepository.clearAll();
    await medicationRepository.clearAll();
    if (Platform.OS === 'web') {
      await webCryptoStorage.clearAllStores();
      webKeyManager.clearSecurityMeta();
    }
    await loadMedications();
    setShowBackupNudge(false);
    setIsWipeConfirmOpen(false);
    if (Platform.OS !== 'web') {
      Alert.alert(t('common:success', { defaultValue: 'Sucesso' }), t('wipeSuccess'));
    }
  };

  const handleWipeData = () => {
    if (Platform.OS === 'web') {
      setIsWipeConfirmOpen(true);
      return;
    }
    Alert.alert(
      t('wipeConfirmTitle'),
      t('wipeConfirmMessage'),
      [
        { text: t('common:cancel', { defaultValue: 'Cancelar' }), style: 'cancel' },
        {
          text: t('wipeDataTitle'),
          style: 'destructive',
          onPress: executeWipeAllData,
        },
      ]
    );
  };

  const currentLang = i18n.language || 'pt-BR';
  const isPt = currentLang.startsWith('pt');
  const isEs = currentLang.startsWith('es');
  const isEn = !isPt && !isEs;

  return (
    <View style={styles.container}>
      <ScrollView
        style={styles.scrollView}
        contentContainerStyle={[
          styles.contentContainer,
          {
            paddingTop: 12,
            paddingBottom: 28,
          },
        ]}
        showsVerticalScrollIndicator={false}
      >
        {/* Header */}
        <View style={styles.header}>
          <Text style={styles.title}>{t('title')}</Text>
          <Text style={styles.subtitle}>{t('subtitle')}</Text>
        </View>

        {/* Section: Language */}
        <View style={styles.sectionCard}>
          <View style={styles.sectionHeader}>
            <Globe size={20} color="#8E63B8" />
            <Text style={styles.sectionTitle}>{t('languageSection')}</Text>
          </View>
          <Text style={styles.sectionDesc}>{t('languageDesc')}</Text>

          <View style={styles.languageButtonsRow}>
            <TouchableOpacity
              style={[styles.langButton, isPt && styles.langButtonActive]}
              onPress={() => handleLanguageChange('pt-BR')}
              activeOpacity={0.8}
            >
              <Text style={[styles.langButtonText, isPt && styles.langButtonTextActive]}>
                🇧🇷 Português (BR)
              </Text>
              {isPt && <CheckCircle size={16} color="#8E63B8" />}
            </TouchableOpacity>

            <TouchableOpacity
              style={[styles.langButton, isEn && styles.langButtonActive]}
              onPress={() => handleLanguageChange('en-US')}
              activeOpacity={0.8}
            >
              <Text style={[styles.langButtonText, isEn && styles.langButtonTextActive]}>
                🇺🇸 English (US)
              </Text>
              {isEn && <CheckCircle size={16} color="#8E63B8" />}
            </TouchableOpacity>

            <TouchableOpacity
              style={[styles.langButton, isEs && styles.langButtonActive]}
              onPress={() => handleLanguageChange('es-ES')}
              activeOpacity={0.8}
            >
              <Text style={[styles.langButtonText, isEs && styles.langButtonTextActive]}>
                🇪🇸 Español (ES)
              </Text>
              {isEs && <CheckCircle size={16} color="#8E63B8" />}
            </TouchableOpacity>
          </View>
        </View>

        {/* Section: Security & Privacy */}
        <View style={styles.sectionCard}>
          <View style={styles.sectionHeader}>
            <Shield size={20} color="#8E63B8" />
            <Text style={styles.sectionTitle}>{t('securitySection')}</Text>
          </View>

          {/* Biometrics Toggle */}
          <View style={styles.settingRow}>
            <View style={styles.settingInfo}>
              <View style={styles.settingLabelRow}>
                <Fingerprint size={18} color="#2D3142" />
                <Text style={styles.settingLabel}>{t('biometricsTitle')}</Text>
              </View>
              <Text style={styles.settingSubLabel}>
                {biometricsAvailable ? t('biometricsDesc') : t('biometricsNotAvailable')}
              </Text>
            </View>
            <Switch
              value={biometricsEnabled}
              onValueChange={handleToggleBiometrics}
              disabled={!biometricsAvailable}
              trackColor={{ false: '#E2E8F0', true: '#D6BCFA' }}
              thumbColor={biometricsEnabled ? '#8E63B8' : '#CBD5E1'}
            />
          </View>

          {/* Privacy Shield Info */}
          <View style={[styles.settingRow, { borderBottomWidth: 0, paddingBottom: 0 }]}>
            <View style={styles.settingInfo}>
              <View style={styles.settingLabelRow}>
                <EyeOff size={18} color="#2D3142" />
                <Text style={styles.settingLabel}>{t('privacyShieldTitle')}</Text>
              </View>
              <Text style={styles.settingSubLabel}>{t('privacyShieldDesc')}</Text>
            </View>
            <View style={styles.statusPill}>
              <Text style={styles.statusPillText}>{t('privacyShieldActive')}</Text>
            </View>
          </View>
        </View>

        {/* Section: Continuous Medications / Routine Reminders */}
        <View style={styles.sectionCard}>
          <View style={styles.sectionHeader}>
            <CalendarCheck size={20} color="#7B61FF" />
            <Text style={styles.sectionTitle}>{t('medications:title')}</Text>
          </View>
          <Text style={styles.sectionDesc}>{t('medications:subtitle')}</Text>

          <TouchableOpacity
            style={[styles.actionRow, { borderBottomWidth: 0, paddingBottom: 0 }]}
            onPress={openManager}
            activeOpacity={0.7}
          >
            <View style={styles.actionInfo}>
              <Text style={[styles.actionTitle, { color: '#7B61FF', fontWeight: '700' }]}>
                {t('medications:manager.title')}
              </Text>
              <Text style={styles.actionDesc}>
                {t('medications:manager.activeList', { count: medications.filter(m => m.active).length })}
              </Text>
            </View>
            <CalendarCheck size={18} color="#7B61FF" />
          </TouchableOpacity>
        </View>

        {/* Section: Clinical Guides & Rights */}
        <View style={styles.sectionCard}>
          <View style={styles.sectionHeader}>
            <BookOpen size={20} color="#7B61FF" />
            <Text style={styles.sectionTitle}>{t('settings:guidesSection')}</Text>
          </View>
          <Text style={styles.sectionDesc}>{t('settings:guidesDesc')}</Text>

          {/* Care Guide & SUS Access */}
          <TouchableOpacity
            style={styles.actionRow}
            onPress={() => setIsCareGuideOpen(true)}
            activeOpacity={0.7}
          >
            <View style={styles.actionInfo}>
              <Text style={[styles.actionTitle, { color: '#7B61FF', fontWeight: '700' }]}>
                {t('settings:careGuideLinkTitle')}
              </Text>
              <Text style={styles.actionDesc}>
                {t('settings:careGuideLinkDesc')}
              </Text>
            </View>
            <BookOpen size={18} color="#7B61FF" />
          </TouchableOpacity>

          {/* Bristol Stool Chart Guide */}
          <TouchableOpacity
            style={[styles.actionRow, { borderBottomWidth: 0, paddingBottom: 0 }]}
            onPress={() => setIsBristolGuideOpen(true)}
            activeOpacity={0.7}
          >
            <View style={styles.actionInfo}>
              <Text style={styles.actionTitle}>
                {t('settings:bristolGuideLinkTitle')}
              </Text>
              <Text style={styles.actionDesc}>
                {t('settings:bristolGuideLinkDesc')}
              </Text>
            </View>
            <Sparkles size={18} color="#8E63B8" />
          </TouchableOpacity>
        </View>

        {/* Section: Data Management (LGPD / HIPAA) */}
        <View style={styles.sectionCard}>
          <View style={styles.sectionHeader}>
            <Download size={20} color="#8E63B8" />
            <Text style={styles.sectionTitle}>{t('settings:dataSection')}</Text>
          </View>

          {showBackupNudge && (
            <TouchableOpacity
              style={styles.nudgeBanner}
              onPress={handleExportData}
              activeOpacity={0.8}
            >
              <AlertTriangle size={16} color="#92400E" />
              <Text style={styles.nudgeBannerText}>{t('settings:backupNudgeText')}</Text>
            </TouchableOpacity>
          )}

          {/* Export Clinical PDF */}
          <TouchableOpacity
            style={styles.actionRow}
            onPress={() => setIsExportPdfOpen(true)}
            activeOpacity={0.7}
          >
            <View style={styles.actionInfo}>
              <Text style={[styles.actionTitle, { color: '#7B61FF', fontWeight: '700' }]}>
                {t('clinicalReport:title')}
              </Text>
              <Text style={styles.actionDesc}>
                {t('clinicalReport:subtitle')}
              </Text>
            </View>
            <FileSpreadsheet size={18} color="#7B61FF" />
          </TouchableOpacity>

          {/* Export Backup (JSON / Encrypted) */}
          <TouchableOpacity
            style={styles.actionRow}
            onPress={handleExportData}
            activeOpacity={0.7}
          >
            <View style={styles.actionInfo}>
              <Text style={styles.actionTitle}>{t('settings:exportDataTitle')}</Text>
              <Text style={styles.actionDesc}>{t('settings:exportDataDesc')}</Text>
            </View>
            <Download size={18} color="#8E63B8" />
          </TouchableOpacity>

          {/* Restore Backup */}
          <TouchableOpacity
            style={styles.actionRow}
            onPress={handleRestoreData}
            activeOpacity={0.7}
          >
            <View style={styles.actionInfo}>
              <Text style={styles.actionTitle}>{t('settings:restoreDataTitle')}</Text>
              <Text style={styles.actionDesc}>{t('settings:restoreDataDesc')}</Text>
            </View>
            <Upload size={18} color="#8E63B8" />
          </TouchableOpacity>

          {/* Wipe Data */}
          <TouchableOpacity
            style={[styles.actionRow, { borderBottomWidth: 0, paddingBottom: 0 }]}
            onPress={handleWipeData}
            activeOpacity={0.7}
          >
            <View style={styles.actionInfo}>
              <Text style={[styles.actionTitle, { color: '#E53E3E' }]}>{t('settings:wipeDataTitle')}</Text>
              <Text style={styles.actionDesc}>{t('settings:wipeDataDesc')}</Text>
            </View>
            <Trash2 size={18} color="#E53E3E" />
          </TouchableOpacity>
        </View>

        {/* Section: Support & Ethical Donation (Tip Jar) */}
        <View style={[styles.sectionCard, { borderColor: '#E9D5FF', backgroundColor: '#FAF5FF' }]}>
          <View style={styles.sectionHeader}>
            <Heart size={20} color="#7B61FF" fill="#EDE9FE" />
            <Text style={[styles.sectionTitle, { color: '#6B21A8' }]}>{t('settings:tipJarSection')}</Text>
          </View>

          <TouchableOpacity
            style={[styles.actionRow, { borderBottomWidth: 0, paddingBottom: 0 }]}
            onPress={() => setIsTipJarOpen(true)}
            activeOpacity={0.7}
          >
            <View style={styles.actionInfo}>
              <Text style={[styles.actionTitle, { color: '#6B21A8', fontWeight: '700' }]}>
                {t('settings:tipJarLinkTitle')}
              </Text>
              <Text style={[styles.actionDesc, { color: '#7E22CE' }]}>
                {t('settings:tipJarLinkDesc')}
              </Text>
            </View>
            <Sparkles size={18} color="#7B61FF" />
          </TouchableOpacity>
        </View>

        {/* Section: About */}
        <View style={styles.aboutCard}>
          <View style={styles.aboutHeader}>
            <Heart size={20} color="#D85A7F" />
            <Text style={styles.aboutTitle}>RCU Acompanhamento</Text>
          </View>
          <Text style={styles.aboutText}>{t('settings:aboutDesc')}</Text>
        </View>
      </ScrollView>

      <ExportPdfBottomSheet
        visible={isExportPdfOpen}
        onClose={() => setIsExportPdfOpen(false)}
      />

      <BackupRestoreModal
        visible={backupModalMode !== null}
        initialMode={backupModalMode ?? 'export'}
        onClose={() => setBackupModalMode(null)}
        onDataChanged={() => {
          loadMedications();
          refreshBackupNudge();
        }}
      />

      <Modal
        visible={isWipeConfirmOpen}
        transparent
        animationType="fade"
        onRequestClose={() => setIsWipeConfirmOpen(false)}
      >
        <View style={styles.wipeModalBackdrop}>
          <View style={styles.wipeModalCard}>
            <Text style={styles.wipeModalTitle}>{t('wipeConfirmTitle')}</Text>
            <Text style={styles.wipeModalDesc}>{t('wipeConfirmMessage')}</Text>
            <View style={styles.wipeModalActions}>
              <TouchableOpacity
                style={styles.wipeModalCancel}
                onPress={() => setIsWipeConfirmOpen(false)}
              >
                <Text style={styles.wipeModalCancelText}>
                  {t('common:cancel', { defaultValue: 'Cancelar' })}
                </Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={styles.wipeModalConfirm}
                onPress={executeWipeAllData}
              >
                <Text style={styles.wipeModalConfirmText}>{t('wipeDataTitle')}</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

      <TipJarBottomSheet
        visible={isTipJarOpen}
        onClose={() => setIsTipJarOpen(false)}
      />

      <CareGuideBottomSheet
        visible={isCareGuideOpen}
        onClose={() => setIsCareGuideOpen(false)}
      />

      <BristolGuideBottomSheet
        visible={isBristolGuideOpen}
        onClose={() => setIsBristolGuideOpen(false)}
      />

      <MedicationModal
        visible={isModalOpen}
        medication={editingMedication}
        onSave={saveMedication}
        onClose={closeModal}
      />

      <MedicationManagerBottomSheet
        visible={isManagerOpen}
        medications={medications}
        onAddNew={openNewModal}
        onEdit={openEditModal}
        onToggleActive={toggleActive}
        onDelete={deleteMedication}
        onClose={closeManager}
      />
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#F8F9FE',
  },
  scrollView: {
    flex: 1,
  },
  contentContainer: {
    paddingHorizontal: 20,
  },
  header: {
    marginBottom: 20,
  },
  title: {
    fontSize: 26,
    fontWeight: '800',
    color: '#1E202B',
    letterSpacing: -0.5,
  },
  subtitle: {
    fontSize: 14,
    color: '#6B7280',
    marginTop: 4,
  },
  sectionCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 20,
    padding: 18,
    marginBottom: 16,
    shadowColor: '#8E63B8',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.05,
    shadowRadius: 10,
    elevation: 2,
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 6,
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: '#2D3142',
  },
  sectionDesc: {
    fontSize: 13,
    color: '#6B7280',
    marginBottom: 14,
    lineHeight: 18,
  },
  languageButtonsRow: {
    gap: 10,
  },
  langButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#F8F9FC',
    borderWidth: 1.5,
    borderColor: '#EDF2F7',
    paddingVertical: 12,
    paddingHorizontal: 16,
    borderRadius: 14,
  },
  langButtonActive: {
    borderColor: '#8E63B8',
    backgroundColor: '#FAF5FF',
  },
  langButtonText: {
    fontSize: 14,
    fontWeight: '600',
    color: '#4B5563',
  },
  langButtonTextActive: {
    color: '#8E63B8',
    fontWeight: '700',
  },
  settingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 14,
    borderBottomWidth: 1,
    borderBottomColor: '#F0EFF5',
  },
  settingInfo: {
    flex: 1,
    marginRight: 16,
  },
  settingLabelRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 4,
  },
  settingLabel: {
    fontSize: 14,
    fontWeight: '600',
    color: '#2D3142',
  },
  settingSubLabel: {
    fontSize: 12,
    color: '#8E94A0',
    lineHeight: 16,
  },
  statusPill: {
    backgroundColor: '#E6F9F0',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 10,
  },
  statusPillText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#276749',
  },
  actionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 14,
    borderBottomWidth: 1,
    borderBottomColor: '#F0EFF5',
  },
  actionInfo: {
    flex: 1,
    marginRight: 16,
  },
  actionTitle: {
    fontSize: 14,
    fontWeight: '600',
    color: '#2D3142',
    marginBottom: 2,
  },
  actionDesc: {
    fontSize: 12,
    color: '#8E94A0',
    lineHeight: 16,
  },
  aboutCard: {
    backgroundColor: '#FFF5F8',
    borderRadius: 20,
    padding: 18,
    marginBottom: 24,
    borderWidth: 1,
    borderColor: '#FFE4EE',
  },
  aboutHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 6,
  },
  aboutTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: '#D85A7F',
  },
  aboutText: {
    fontSize: 13,
    color: '#702459',
    lineHeight: 18,
  },
  nudgeBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: '#FEF3C7',
    borderWidth: 1,
    borderColor: '#FDE68A',
    borderRadius: 12,
    padding: 12,
    marginBottom: 12,
  },
  nudgeBannerText: {
    flex: 1,
    fontSize: 12,
    color: '#92400E',
    lineHeight: 17,
    fontWeight: '500',
  },
  wipeModalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(17, 24, 39, 0.45)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },
  wipeModalCard: {
    width: '100%',
    maxWidth: 400,
    backgroundColor: '#FFFFFF',
    borderRadius: 22,
    padding: 22,
  },
  wipeModalTitle: {
    fontSize: 18,
    fontWeight: '700',
    color: '#1E202B',
    marginBottom: 8,
  },
  wipeModalDesc: {
    fontSize: 14,
    color: '#6B7280',
    lineHeight: 20,
    marginBottom: 20,
  },
  wipeModalActions: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    gap: 10,
  },
  wipeModalCancel: {
    paddingVertical: 10,
    paddingHorizontal: 16,
    borderRadius: 12,
    backgroundColor: '#F3F4F6',
  },
  wipeModalCancelText: {
    fontSize: 14,
    fontWeight: '600',
    color: '#374151',
  },
  wipeModalConfirm: {
    paddingVertical: 10,
    paddingHorizontal: 16,
    borderRadius: 12,
    backgroundColor: '#DC2626',
  },
  wipeModalConfirmText: {
    fontSize: 14,
    fontWeight: '700',
    color: '#FFFFFF',
  },
});
