import * as LocalAuthentication from 'expo-local-authentication';
import * as SecureStore from 'expo-secure-store';
import { Platform } from 'react-native';
import { webKeyManager } from './webKeyManager';

const BIOMETRICS_ENABLED_KEY = 'rcu_biometrics_enabled';

export interface AuthenticateLabels {
  promptMessage: string;
  cancelLabel?: string;
  fallbackLabel?: string;
}

export const biometricService = {
  async isHardwareAvailable(): Promise<boolean> {
    try {
      if (Platform.OS === 'web') {
        return typeof globalThis.crypto !== 'undefined' && typeof globalThis.crypto.subtle !== 'undefined';
      }
      const hasHardware = await LocalAuthentication.hasHardwareAsync();
      const isEnrolled = await LocalAuthentication.isEnrolledAsync();
      return hasHardware && isEnrolled;
    } catch {
      return false;
    }
  },

  async isBiometricsEnabled(): Promise<boolean> {
    try {
      if (Platform.OS === 'web') {
        return webKeyManager.getSecurityMode() === 'protected';
      }
      const val = await SecureStore.getItemAsync(BIOMETRICS_ENABLED_KEY);
      return val === 'true';
    } catch {
      return false;
    }
  },

  async setBiometricsEnabled(enabled: boolean): Promise<void> {
    try {
      if (Platform.OS === 'web') {
        if (!enabled) {
          webKeyManager.setupUnprotected();
        }
        return;
      }
      await SecureStore.setItemAsync(BIOMETRICS_ENABLED_KEY, enabled ? 'true' : 'false');
    } catch {
      // Secure fallback
    }
  },

  async authenticate(labels: string | AuthenticateLabels): Promise<boolean> {
    try {
      if (Platform.OS === 'web') {
        // Never bypass authentication on Web; unlock must happen via webKeyManager.unlockWithPin
        return webKeyManager.isUnlocked();
      }
      const config = typeof labels === 'string' ? { promptMessage: labels } : labels;
      const result = await LocalAuthentication.authenticateAsync({
        promptMessage: config.promptMessage,
        cancelLabel: config.cancelLabel,
        fallbackLabel: config.fallbackLabel,
        disableDeviceFallback: false,
      });
      return result.success;
    } catch {
      return false;
    }
  },
};
