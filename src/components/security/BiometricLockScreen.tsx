import React, { useState } from 'react';
import { StyleSheet, View, Text, TouchableOpacity, TextInput, Platform } from 'react-native';
import { useTranslation } from 'react-i18next';
import { Fingerprint, Lock, KeyRound, Trash2 } from 'lucide-react-native';
import { webKeyManager } from '../../security/webKeyManager';
import { webCryptoStorage } from '../../storage/webCryptoStorage';

interface BiometricLockScreenProps {
  onUnlock: () => void;
  onWebWipe?: () => void;
}

export const BiometricLockScreen: React.FC<BiometricLockScreenProps> = ({
  onUnlock,
  onWebWipe,
}) => {
  const { t } = useTranslation('settings');
  const isWeb = Platform.OS === 'web';

  const [mode, setMode] = useState<'pin' | 'recovery' | 'wipe_confirm'>('pin');
  const [pin, setPin] = useState('');
  const [recoveryKey, setRecoveryKey] = useState('');
  const [newPin, setNewPin] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [isBusy, setIsBusy] = useState(false);

  const handleWebPinUnlock = async () => {
    setError(null);
    if (!pin.trim()) {
      setError(t('webPinRequired'));
      return;
    }
    setIsBusy(true);
    try {
      const ok = await webKeyManager.unlockWithPin(pin);
      if (ok) {
        setPin('');
        onUnlock();
      } else {
        setError(t('webPinInvalid'));
      }
    } finally {
      setIsBusy(false);
    }
  };

  const handleRecoveryReset = async () => {
    setError(null);
    if (newPin.trim().length < 4) {
      setError(t('webPinTooShort'));
      return;
    }
    setIsBusy(true);
    try {
      const ok = await webKeyManager.resetPinWithRecoveryKey(recoveryKey, newPin);
      if (ok) {
        setRecoveryKey('');
        setNewPin('');
        onUnlock();
      } else {
        setError(t('webRecoveryInvalid'));
      }
    } finally {
      setIsBusy(false);
    }
  };

  const handleConfirmWebWipe = async () => {
    setIsBusy(true);
    try {
      await webCryptoStorage.clearAllStores();
      webKeyManager.clearSecurityMeta();
      onWebWipe?.();
    } finally {
      setIsBusy(false);
    }
  };

  if (!isWeb) {
    return (
      <View style={styles.container}>
        <View style={styles.content}>
          <View style={styles.iconCircle}>
            <Lock size={44} color="#8E63B8" />
          </View>

          <Text style={styles.title}>{t('unlockPrompt')}</Text>
          <Text style={styles.subtitle}>{t('unlockSubtitle')}</Text>

          <TouchableOpacity
            style={styles.unlockButton}
            activeOpacity={0.85}
            onPress={onUnlock}
            accessibilityRole="button"
            accessibilityLabel={t('unlockButton')}
          >
            <Fingerprint size={22} color="#FFFFFF" />
            <Text style={styles.unlockButtonText}>{t('unlockButton')}</Text>
          </TouchableOpacity>
        </View>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <View style={styles.content}>
        <View style={styles.iconCircle}>
          {mode === 'recovery' ? (
            <KeyRound size={40} color="#8E63B8" />
          ) : mode === 'wipe_confirm' ? (
            <Trash2 size={40} color="#DC2626" />
          ) : (
            <Lock size={44} color="#8E63B8" />
          )}
        </View>

        {mode === 'pin' && (
          <>
            <Text style={styles.title}>{t('unlockPrompt')}</Text>
            <Text style={styles.subtitle}>{t('webUnlockSubtitle')}</Text>

            <TextInput
              style={styles.input}
              value={pin}
              onChangeText={setPin}
              secureTextEntry
              placeholder={t('webPinPlaceholder')}
              placeholderTextColor="#9CA3AF"
              autoCapitalize="none"
              onSubmitEditing={handleWebPinUnlock}
              accessibilityLabel={t('webPinLabel')}
            />

            {error && <Text style={styles.errorText}>{error}</Text>}

            <TouchableOpacity
              style={[styles.unlockButton, isBusy && styles.buttonDisabled]}
              activeOpacity={0.85}
              onPress={handleWebPinUnlock}
              disabled={isBusy}
              accessibilityRole="button"
            >
              <Text style={styles.unlockButtonText}>{t('unlockButton')}</Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.linkButton}
              onPress={() => {
                setError(null);
                setMode('recovery');
              }}
            >
              <Text style={styles.linkText}>{t('webForgotPin')}</Text>
            </TouchableOpacity>
          </>
        )}

        {mode === 'recovery' && (
          <>
            <Text style={styles.title}>{t('webResetPinTitle')}</Text>
            <Text style={styles.subtitle}>{t('webResetPinSubtitle')}</Text>

            <TextInput
              style={styles.input}
              value={recoveryKey}
              onChangeText={setRecoveryKey}
              placeholder={t('webRecoveryInputPlaceholder')}
              placeholderTextColor="#9CA3AF"
              autoCapitalize="characters"
            />
            <TextInput
              style={styles.input}
              value={newPin}
              onChangeText={setNewPin}
              secureTextEntry
              placeholder={t('webNewPinPlaceholder')}
              placeholderTextColor="#9CA3AF"
              autoCapitalize="none"
            />

            {error && <Text style={styles.errorText}>{error}</Text>}

            <TouchableOpacity
              style={[styles.unlockButton, isBusy && styles.buttonDisabled]}
              activeOpacity={0.85}
              onPress={handleRecoveryReset}
              disabled={isBusy}
            >
              <Text style={styles.unlockButtonText}>{t('webResetPinButton')}</Text>
            </TouchableOpacity>

            <View style={styles.footerLinks}>
              <TouchableOpacity
                style={styles.linkButton}
                onPress={() => {
                  setError(null);
                  setMode('pin');
                }}
              >
                <Text style={styles.linkText}>{t('webBackToUnlock')}</Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={styles.linkButton}
                onPress={() => {
                  setError(null);
                  setMode('wipe_confirm');
                }}
              >
                <Text style={styles.dangerLinkText}>{t('wipeDataTitle')}</Text>
              </TouchableOpacity>
            </View>
          </>
        )}

        {mode === 'wipe_confirm' && (
          <>
            <Text style={styles.title}>{t('wipeConfirmTitle')}</Text>
            <Text style={styles.subtitle}>{t('wipeConfirmMessage')}</Text>

            <TouchableOpacity
              style={[styles.dangerButton, isBusy && styles.buttonDisabled]}
              activeOpacity={0.85}
              onPress={handleConfirmWebWipe}
              disabled={isBusy}
            >
              <Text style={styles.unlockButtonText}>{t('wipeDataTitle')}</Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.linkButton}
              onPress={() => setMode('pin')}
            >
              <Text style={styles.linkText}>{t('webBackToUnlock')}</Text>
            </TouchableOpacity>
          </>
        )}
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: '#F8F9FE',
    justifyContent: 'center',
    alignItems: 'center',
    zIndex: 9999,
    paddingHorizontal: 24,
  },
  content: {
    width: '100%',
    maxWidth: 380,
    backgroundColor: '#FFFFFF',
    borderRadius: 28,
    padding: 32,
    alignItems: 'center',
    shadowColor: '#8E63B8',
    shadowOffset: { width: 0, height: 12 },
    shadowOpacity: 0.1,
    shadowRadius: 24,
    elevation: 8,
  },
  iconCircle: {
    width: 88,
    height: 88,
    borderRadius: 44,
    backgroundColor: '#F2E8FA',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 24,
  },
  title: {
    fontSize: 22,
    fontWeight: '700',
    color: '#1E202B',
    marginBottom: 8,
    textAlign: 'center',
  },
  subtitle: {
    fontSize: 14,
    color: '#6B7280',
    textAlign: 'center',
    marginBottom: 24,
    lineHeight: 20,
  },
  input: {
    width: '100%',
    minHeight: 48,
    backgroundColor: '#F9FAFB',
    borderWidth: 1,
    borderColor: '#E5E7EB',
    borderRadius: 14,
    paddingHorizontal: 14,
    fontSize: 15,
    color: '#1E202B',
    marginBottom: 12,
  },
  errorText: {
    color: '#DC2626',
    fontSize: 13,
    marginBottom: 12,
    textAlign: 'center',
  },
  unlockButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#8E63B8',
    width: '100%',
    paddingVertical: 16,
    borderRadius: 18,
    gap: 10,
    shadowColor: '#8E63B8',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.25,
    shadowRadius: 8,
    elevation: 4,
  },
  dangerButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#DC2626',
    width: '100%',
    paddingVertical: 16,
    borderRadius: 18,
  },
  buttonDisabled: {
    opacity: 0.55,
  },
  unlockButtonText: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '700',
  },
  linkButton: {
    marginTop: 14,
    paddingVertical: 6,
    paddingHorizontal: 10,
  },
  linkText: {
    fontSize: 13,
    color: '#6B7280',
    textDecorationLine: 'underline',
  },
  dangerLinkText: {
    fontSize: 13,
    color: '#DC2626',
    fontWeight: '600',
  },
  footerLinks: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    width: '100%',
    marginTop: 4,
  },
});
