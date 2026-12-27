import React, { useState, useEffect, useCallback } from 'react';
import { StyleSheet, View, Text, TouchableOpacity, AppState, AppStateStatus, Platform } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { SafeAreaProvider, useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTranslation } from 'react-i18next';
import { AlertTriangle, X } from 'lucide-react-native';
import i18n from './src/locales/i18n';

import { DailyLogScreen } from './src/screens/DailyLogScreen';
import { HistoryScreen } from './src/screens/HistoryScreen';
import { SettingsScreen } from './src/screens/SettingsScreen';
import { BottomTabBar, AppTab } from './src/components/navigation/BottomTabBar';
import { PrivacyShieldOverlay } from './src/components/security/PrivacyShieldOverlay';
import { BiometricLockScreen } from './src/components/security/BiometricLockScreen';
import { WebSecurityOnboardingModal } from './src/components/security/WebSecurityOnboardingModal';
import { biometricService } from './src/security/biometricService';
import { webKeyManager } from './src/security/webKeyManager';
import { webCryptoStorage } from './src/storage/webCryptoStorage';
import { useSymptomStore } from './src/store/useSymptomStore';
import { getLocalDateString } from './src/domain/health/dateUtils';
import {
  QUICK_ACTION_IDS,
  QuickActionId,
  getInitialQuickAction,
  registerQuickActions,
  subscribeQuickActions,
} from './src/services/quickActionsService';

const WEB_INACTIVITY_TIMEOUT_MS = 5 * 60 * 1000;
const WEB_HIDDEN_LOCK_GRACE_MS = 60 * 1000;

function MainApp() {
  const insets = useSafeAreaInsets();
  const { t } = useTranslation(['settings', 'common']);
  const isWeb = Platform.OS === 'web';

  const [activeTab, setActiveTab] = useState<AppTab>('today');
  const [isShieldVisible, setIsShieldVisible] = useState(false);
  const [isLocked, setIsLocked] = useState<boolean>(() =>
    isWeb ? webKeyManager.getSecurityMode() === 'protected' : false
  );
  const [needsWebOnboarding, setNeedsWebOnboarding] = useState<boolean>(() =>
    isWeb ? webKeyManager.getSecurityMode() === 'uninitialized' : false
  );
  const [isAuthChecked, setIsAuthChecked] = useState<boolean>(isWeb);
  const [pendingQuickAction, setPendingQuickAction] = useState<QuickActionId | null>(null);
  const [showEphemeralBanner, setShowEphemeralBanner] = useState(false);

  // Check lock on startup (Native) & ephemeral storage warning (Web)
  useEffect(() => {
    async function initSecurity() {
      if (isWeb) {
        const ephemeral = await webCryptoStorage.isLikelyEphemeralStorage();
        setShowEphemeralBanner(ephemeral);
        setIsAuthChecked(true);
        return;
      }
      try {
        const isEnabled = await biometricService.isBiometricsEnabled();
        if (isEnabled) {
          setIsLocked(true);
        }
      } finally {
        setIsAuthChecked(true);
      }
    }
    initSecurity();
  }, [isWeb]);

  // Register App Shortcuts & listen to cold/warm quick actions (App Shortcuts + Android Quick Tile)
  useEffect(() => {
    if (isWeb) return;
    let isMounted = true;
    registerQuickActions();

    getInitialQuickAction().then((initialAction) => {
      if (isMounted && initialAction) {
        setPendingQuickAction(initialAction);
      }
    });

    const unsubscribeActions = subscribeQuickActions((actionId) => {
      setPendingQuickAction(actionId);
    });

    const handleLanguageChanged = () => {
      registerQuickActions();
    };
    i18n.on('languageChanged', handleLanguageChanged);

    return () => {
      isMounted = false;
      unsubscribeActions();
      i18n.off('languageChanged', handleLanguageChanged);
    };
  }, [isWeb]);

  // Execute queued quick action ONLY after biometric check passes and app is unlocked
  useEffect(() => {
    if (!isAuthChecked || isLocked || !pendingQuickAction) {
      return;
    }

    const actionToRun = pendingQuickAction;
    setPendingQuickAction(null);
    setActiveTab('today');

    const { startNewEntry, submitQuickRepeatLatest } = useSymptomStore.getState();
    if (actionToRun === QUICK_ACTION_IDS.NEW_ENTRY) {
      startNewEntry(getLocalDateString());
    } else if (actionToRun === QUICK_ACTION_IDS.REPEAT_LAST) {
      submitQuickRepeatLatest().catch(() => {
        startNewEntry(getLocalDateString());
      });
    }
  }, [isAuthChecked, isLocked, pendingQuickAction]);

  // Monitor AppState on Native for Privacy Shield & Biometric Lock
  useEffect(() => {
    if (isWeb) return;

    const handleAppStateChange = async (nextAppState: AppStateStatus) => {
      if (nextAppState === 'inactive' || nextAppState === 'background') {
        setIsShieldVisible(true);
        const isEnabled = await biometricService.isBiometricsEnabled();
        if (isEnabled) {
          setIsLocked(true);
        }
      } else if (nextAppState === 'active') {
        setIsShieldVisible(false);
      }
    };

    const subscription = AppState.addEventListener('change', handleAppStateChange);
    return () => subscription.remove();
  }, [isWeb]);

  // Monitor visibilitychange + 5-min inactivity timer on Web
  useEffect(() => {
    if (!isWeb || typeof document === 'undefined' || typeof window === 'undefined') {
      return;
    }

    const lockIfProtected = () => {
      if (webKeyManager.getSecurityMode() === 'protected') {
        webKeyManager.lock();
        setIsLocked(true);
      }
    };

    let hiddenLockTimer: ReturnType<typeof setTimeout> | null = null;
    const handleVisibilityChange = () => {
      if (document.visibilityState === 'hidden') {
        setIsShieldVisible(true);
        if (hiddenLockTimer) clearTimeout(hiddenLockTimer);
        hiddenLockTimer = setTimeout(() => {
          lockIfProtected();
        }, WEB_HIDDEN_LOCK_GRACE_MS);
      } else {
        if (hiddenLockTimer) {
          clearTimeout(hiddenLockTimer);
          hiddenLockTimer = null;
        }
        setIsShieldVisible(false);
      }
    };

    let idleTimer: ReturnType<typeof setTimeout> | null = null;
    const resetIdleTimer = () => {
      if (idleTimer) clearTimeout(idleTimer);
      idleTimer = setTimeout(() => {
        lockIfProtected();
      }, WEB_INACTIVITY_TIMEOUT_MS);
    };

    document.addEventListener('visibilitychange', handleVisibilityChange);
    const activityEvents: Array<keyof WindowEventMap> = [
      'pointerdown',
      'keydown',
      'touchstart',
      'scroll',
    ];
    activityEvents.forEach((evt) => window.addEventListener(evt, resetIdleTimer, { passive: true }));
    resetIdleTimer();

    return () => {
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      activityEvents.forEach((evt) => window.removeEventListener(evt, resetIdleTimer));
      if (hiddenLockTimer) clearTimeout(hiddenLockTimer);
      if (idleTimer) clearTimeout(idleTimer);
    };
  }, [isWeb]);

  const handleUnlock = useCallback(async () => {
    if (isWeb) {
      if (webKeyManager.isUnlocked()) {
        setIsLocked(false);
      }
      return;
    }
    const success = await biometricService.authenticate({
      promptMessage: t('settings:unlockPrompt'),
      cancelLabel: t('common:cancel'),
      fallbackLabel: t('settings:useDevicePasscode'),
    });
    if (success) {
      setIsLocked(false);
    }
  }, [isWeb, t]);

  const handleWebWipeComplete = useCallback(() => {
    setIsLocked(false);
    setNeedsWebOnboarding(true);
  }, []);

  const canRenderAppContent = !isWeb || (!needsWebOnboarding && !isLocked);

  return (
    <GestureHandlerRootView style={[styles.container, isWeb && styles.webOuterContainer]}>
      <View style={[styles.appShell, isWeb && styles.webShell]}>
        {/* Barra de Área Segura Superior 100% Sólida e Opaca */}
        <View style={[styles.topSafeAreaFill, { height: insets.top }]} />

        {isWeb && showEphemeralBanner && canRenderAppContent && (
          <View style={styles.ephemeralBanner}>
            <AlertTriangle size={16} color="#92400E" />
            <Text style={styles.ephemeralBannerText}>{t('settings:webEphemeralWarning')}</Text>
            <TouchableOpacity
              onPress={() => setShowEphemeralBanner(false)}
              accessibilityRole="button"
              accessibilityLabel={t('common:close')}
            >
              <X size={16} color="#92400E" />
            </TouchableOpacity>
          </View>
        )}

        <View style={styles.content}>
          {canRenderAppContent && (
            <>
              {activeTab === 'today' && (
                <DailyLogScreen onNavigateToHistory={() => setActiveTab('history')} />
              )}
              {activeTab === 'history' && (
                <HistoryScreen onNavigateToToday={() => setActiveTab('today')} />
              )}
              {activeTab === 'settings' && <SettingsScreen />}
            </>
          )}
        </View>

        {/* Menu / Barra de Navegação Inferior Separada */}
        {canRenderAppContent && (
          <BottomTabBar activeTab={activeTab} onTabChange={setActiveTab} />
        )}

        {/* Barra de Área Segura Inferior 100% Sólida e Opaca (Não Transparente) */}
        <View style={[styles.bottomSafeAreaFill, { height: insets.bottom }]} />
      </View>

      {/* Security Privacy Shield */}
      <PrivacyShieldOverlay visible={isShieldVisible} />

      {/* Web First-Access Security Onboarding */}
      {isWeb && needsWebOnboarding && (
        <WebSecurityOnboardingModal
          onComplete={() => {
            setNeedsWebOnboarding(false);
            setIsLocked(false);
          }}
        />
      )}

      {/* Biometric / Web PIN Lock Screen */}
      {isLocked && !needsWebOnboarding && (
        <BiometricLockScreen onUnlock={handleUnlock} onWebWipe={handleWebWipeComplete} />
      )}

      <StatusBar style="dark" />
    </GestureHandlerRootView>
  );
}

export default function App() {
  return (
    <SafeAreaProvider>
      <MainApp />
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#F8F9FE',
  },
  webOuterContainer: {
    backgroundColor: '#EEF0F8',
  },
  appShell: {
    flex: 1,
    width: '100%',
    backgroundColor: '#F8F9FE',
  },
  webShell: {
    maxWidth: 680,
    alignSelf: 'center',
    shadowColor: '#1E202B',
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.06,
    shadowRadius: 20,
  },
  topSafeAreaFill: {
    backgroundColor: '#F8F9FE',
    width: '100%',
    zIndex: 999,
  },
  bottomSafeAreaFill: {
    backgroundColor: '#F8F9FE',
    width: '100%',
    zIndex: 999,
  },
  content: {
    flex: 1,
  },
  ephemeralBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: '#FEF3C7',
    borderBottomWidth: 1,
    borderBottomColor: '#FDE68A',
    paddingHorizontal: 14,
    paddingVertical: 10,
  },
  ephemeralBannerText: {
    flex: 1,
    fontSize: 12,
    color: '#92400E',
    lineHeight: 16,
  },
});
