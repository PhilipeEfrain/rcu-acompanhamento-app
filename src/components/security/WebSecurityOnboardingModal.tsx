import React, { useState } from 'react';
import {
  StyleSheet,
  View,
  Text,
  TextInput,
  TouchableOpacity,
  ScrollView,
  Platform,
} from 'react-native';
import * as Clipboard from 'expo-clipboard';
import { useTranslation } from 'react-i18next';
import { ShieldCheck, KeyRound, Copy, Download, AlertTriangle, Check } from 'lucide-react-native';
import { webKeyManager } from '../../security/webKeyManager';
import { webCryptoStorage } from '../../storage/webCryptoStorage';

interface WebSecurityOnboardingModalProps {
  onComplete: () => void;
}

export const WebSecurityOnboardingModal: React.FC<WebSecurityOnboardingModalProps> = ({
  onComplete,
}) => {
  const { t } = useTranslation('settings');
  const [step, setStep] = useState<'create_pin' | 'recovery_key' | 'confirm_unprotected'>('create_pin');
  const [pin, setPin] = useState('');
  const [confirmPin, setConfirmPin] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [isBusy, setIsBusy] = useState(false);
  const [recoveryKey, setRecoveryKey] = useState('');
  const [copied, setCopied] = useState(false);
  const [savedConfirmed, setSavedConfirmed] = useState(false);

  const handleCreatePin = async () => {
    setError(null);
    if (pin.trim().length < 4) {
      setError(t('webPinTooShort'));
      return;
    }
    if (pin !== confirmPin) {
      setError(t('webPinMismatch'));
      return;
    }
    setIsBusy(true);
    try {
      const { recoveryKey: generated } = await webKeyManager.setupProtected(pin);
      await webCryptoStorage.requestPersistentStorage();
      setRecoveryKey(generated);
      setStep('recovery_key');
    } catch {
      setError(t('webPinSetupError'));
    } finally {
      setIsBusy(false);
    }
  };

  const handleCopyRecoveryKey = async () => {
    await Clipboard.setStringAsync(recoveryKey);
    setCopied(true);
    setTimeout(() => setCopied(false), 3000);
  };

  const handleDownloadRecoveryKey = () => {
    if (Platform.OS !== 'web' || typeof document === 'undefined') return;
    const content = `RCU Acompanhamento - ${t('webRecoveryKeyTitle')}\n\n${recoveryKey}\n`;
    const blob = new Blob([content], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'rcu-recovery-key.txt';
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleConfirmUnprotected = async () => {
    webKeyManager.setupUnprotected();
    await webCryptoStorage.requestPersistentStorage();
    onComplete();
  };

  return (
    <View style={styles.overlay}>
      <ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.card}>
          {step === 'create_pin' && (
            <>
              <View style={styles.iconCircle}>
                <ShieldCheck size={38} color="#8E63B8" />
              </View>
              <Text style={styles.title}>{t('webOnboardingTitle')}</Text>
              <Text style={styles.subtitle}>{t('webOnboardingSubtitle')}</Text>

              <Text style={styles.label}>{t('webPinLabel')}</Text>
              <TextInput
                nativeID="web-pin-input"
                style={styles.input}
                value={pin}
                onChangeText={setPin}
                secureTextEntry
                placeholder={t('webPinPlaceholder')}
                placeholderTextColor="#9CA3AF"
                autoCapitalize="none"
                accessibilityLabel={t('webPinLabel')}
              />

              <Text style={styles.label}>{t('webPinConfirmLabel')}</Text>
              <TextInput
                nativeID="web-pin-confirm-input"
                style={styles.input}
                value={confirmPin}
                onChangeText={setConfirmPin}
                secureTextEntry
                placeholder={t('webPinConfirmPlaceholder')}
                placeholderTextColor="#9CA3AF"
                autoCapitalize="none"
                accessibilityLabel={t('webPinConfirmLabel')}
              />

              {error && <Text style={styles.errorText}>{error}</Text>}

              <TouchableOpacity
                style={[styles.primaryButton, isBusy && styles.buttonDisabled]}
                onPress={handleCreatePin}
                disabled={isBusy}
                activeOpacity={0.85}
                accessibilityRole="button"
              >
                <Text style={styles.primaryButtonText}>{t('webCreatePinButton')}</Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={styles.secondaryLink}
                onPress={() => setStep('confirm_unprotected')}
                accessibilityRole="button"
              >
                <Text style={styles.secondaryLinkText}>{t('webUseWithoutProtection')}</Text>
              </TouchableOpacity>
            </>
          )}

          {step === 'recovery_key' && (
            <>
              <View style={styles.iconCircle}>
                <KeyRound size={36} color="#8E63B8" />
              </View>
              <Text style={styles.title}>{t('webRecoveryKeyTitle')}</Text>
              <Text style={styles.subtitle}>{t('webRecoveryKeyDesc')}</Text>

              <View style={styles.recoveryBox}>
                <Text style={styles.recoveryText} selectable>
                  {recoveryKey}
                </Text>
              </View>

              <View style={styles.actionRow}>
                <TouchableOpacity
                  style={styles.outlineButton}
                  onPress={handleCopyRecoveryKey}
                  accessibilityRole="button"
                >
                  {copied ? (
                    <Check size={16} color="#10B981" />
                  ) : (
                    <Copy size={16} color="#8E63B8" />
                  )}
                  <Text style={styles.outlineButtonText}>
                    {copied ? t('webRecoveryCopied') : t('webRecoveryCopy')}
                  </Text>
                </TouchableOpacity>

                <TouchableOpacity
                  style={styles.outlineButton}
                  onPress={handleDownloadRecoveryKey}
                  accessibilityRole="button"
                >
                  <Download size={16} color="#8E63B8" />
                  <Text style={styles.outlineButtonText}>{t('webRecoveryDownload')}</Text>
                </TouchableOpacity>
              </View>

              <TouchableOpacity
                style={styles.checkboxRow}
                onPress={() => setSavedConfirmed((prev) => !prev)}
                accessibilityRole="checkbox"
                accessibilityState={{ checked: savedConfirmed }}
              >
                <View style={[styles.checkbox, savedConfirmed && styles.checkboxChecked]}>
                  {savedConfirmed && <Check size={14} color="#FFFFFF" />}
                </View>
                <Text style={styles.checkboxLabel}>{t('webRecoverySavedCheck')}</Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={[styles.primaryButton, !savedConfirmed && styles.buttonDisabled]}
                onPress={onComplete}
                disabled={!savedConfirmed}
                activeOpacity={0.85}
                accessibilityRole="button"
              >
                <Text style={styles.primaryButtonText}>{t('webContinueToApp')}</Text>
              </TouchableOpacity>
            </>
          )}

          {step === 'confirm_unprotected' && (
            <>
              <View style={[styles.iconCircle, styles.warningCircle]}>
                <AlertTriangle size={36} color="#D97706" />
              </View>
              <Text style={styles.title}>{t('webUnprotectedWarningTitle')}</Text>
              <Text style={styles.subtitle}>{t('webUnprotectedWarningDesc')}</Text>

              <TouchableOpacity
                style={styles.primaryButton}
                onPress={() => setStep('create_pin')}
                activeOpacity={0.85}
                accessibilityRole="button"
              >
                <Text style={styles.primaryButtonText}>{t('webBackToPinSetup')}</Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={styles.secondaryLink}
                onPress={handleConfirmUnprotected}
                accessibilityRole="button"
              >
                <Text style={styles.warningLinkText}>{t('webConfirmUnprotected')}</Text>
              </TouchableOpacity>
            </>
          )}
        </View>
      </ScrollView>
    </View>
  );
};

const styles = StyleSheet.create({
  overlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: '#F8F9FE',
    zIndex: 9999,
  },
  scrollContent: {
    flexGrow: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 24,
  },
  card: {
    width: '100%',
    maxWidth: 420,
    backgroundColor: '#FFFFFF',
    borderRadius: 28,
    padding: 28,
    alignItems: 'center',
    shadowColor: '#8E63B8',
    shadowOffset: { width: 0, height: 12 },
    shadowOpacity: 0.1,
    shadowRadius: 24,
    elevation: 8,
  },
  iconCircle: {
    width: 76,
    height: 76,
    borderRadius: 38,
    backgroundColor: '#F2E8FA',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 18,
  },
  warningCircle: {
    backgroundColor: '#FEF3C7',
  },
  title: {
    fontSize: 20,
    fontWeight: '700',
    color: '#1E202B',
    textAlign: 'center',
    marginBottom: 8,
  },
  subtitle: {
    fontSize: 14,
    color: '#6B7280',
    textAlign: 'center',
    lineHeight: 20,
    marginBottom: 20,
  },
  label: {
    alignSelf: 'flex-start',
    fontSize: 13,
    fontWeight: '600',
    color: '#374151',
    marginBottom: 6,
  },
  input: {
    width: '100%',
    minHeight: 46,
    backgroundColor: '#F9FAFB',
    borderWidth: 1,
    borderColor: '#E5E7EB',
    borderRadius: 14,
    paddingHorizontal: 14,
    fontSize: 15,
    color: '#1E202B',
    marginBottom: 14,
  },
  errorText: {
    color: '#DC2626',
    fontSize: 13,
    marginBottom: 12,
    textAlign: 'center',
  },
  primaryButton: {
    width: '100%',
    minHeight: 48,
    backgroundColor: '#8E63B8',
    borderRadius: 16,
    justifyContent: 'center',
    alignItems: 'center',
    paddingVertical: 14,
    marginTop: 4,
  },
  buttonDisabled: {
    opacity: 0.5,
  },
  primaryButtonText: {
    color: '#FFFFFF',
    fontSize: 15,
    fontWeight: '700',
  },
  secondaryLink: {
    marginTop: 16,
    paddingVertical: 8,
    paddingHorizontal: 12,
  },
  secondaryLinkText: {
    fontSize: 13,
    color: '#6B7280',
    textDecorationLine: 'underline',
  },
  warningLinkText: {
    fontSize: 13,
    color: '#B45309',
    fontWeight: '600',
  },
  recoveryBox: {
    width: '100%',
    backgroundColor: '#FAF5FF',
    borderWidth: 1,
    borderColor: '#E9D5FF',
    borderRadius: 14,
    padding: 16,
    marginBottom: 14,
    alignItems: 'center',
  },
  recoveryText: {
    fontSize: 15,
    fontWeight: '700',
    color: '#5B21B6',
    letterSpacing: 1,
    textAlign: 'center',
  },
  actionRow: {
    flexDirection: 'row',
    gap: 10,
    width: '100%',
    marginBottom: 16,
  },
  outlineButton: {
    flex: 1,
    minHeight: 44,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    borderWidth: 1,
    borderColor: '#D8B4FE',
    borderRadius: 12,
    paddingVertical: 10,
    backgroundColor: '#FFFFFF',
  },
  outlineButtonText: {
    fontSize: 13,
    fontWeight: '600',
    color: '#7E22CE',
  },
  checkboxRow: {
    flexDirection: 'row',
    alignItems: 'center',
    width: '100%',
    gap: 10,
    marginBottom: 16,
  },
  checkbox: {
    width: 22,
    height: 22,
    borderRadius: 6,
    borderWidth: 2,
    borderColor: '#8E63B8',
    justifyContent: 'center',
    alignItems: 'center',
  },
  checkboxChecked: {
    backgroundColor: '#8E63B8',
  },
  checkboxLabel: {
    flex: 1,
    fontSize: 13,
    color: '#374151',
    lineHeight: 18,
  },
});
