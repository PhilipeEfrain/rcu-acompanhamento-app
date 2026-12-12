import React, { useState, useEffect } from 'react';
import { StyleSheet, View, AppState, AppStateStatus } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { SafeAreaProvider, useSafeAreaInsets } from 'react-native-safe-area-context';
import i18n from './src/locales/i18n';

import { DailyLogScreen } from './src/screens/DailyLogScreen';
import { HistoryScreen } from './src/screens/HistoryScreen';
import { SettingsScreen } from './src/screens/SettingsScreen';
import { BottomTabBar, AppTab } from './src/components/navigation/BottomTabBar';
import { PrivacyShieldOverlay } from './src/components/security/PrivacyShieldOverlay';
import { BiometricLockScreen } from './src/components/security/BiometricLockScreen';
import { biometricService } from './src/security/biometricService';
import { useSymptomStore } from './src/store/useSymptomStore';
import { useMedicationStore } from './src/store/useMedicationStore';
import { getLocalDateString } from './src/domain/health/dateUtils';
import {
  QUICK_ACTION_IDS,
  QuickActionId,
  getInitialQuickAction,
  registerQuickActions,
  subscribeQuickActions,
} from './src/services/quickActionsService';
import {
  configureRoutineNotifications,
  subscribeRoutineNotificationResponses,
  syncRoutineNotifications,
} from './src/services/routineNotificationService';

function MainApp() {
  const insets = useSafeAreaInsets();
  const [activeTab, setActiveTab] = useState<AppTab>('today');
  const [isShieldVisible, setIsShieldVisible] = useState(false);
  const [isLocked, setIsLocked] = useState(false);
  const [isAuthChecked, setIsAuthChecked] = useState(false);
  const [pendingQuickAction, setPendingQuickAction] = useState<QuickActionId | null>(null);

  // Check biometrics lock on startup
  useEffect(() => {
    async function checkLockOnStart() {
      try {
        const isEnabled = await biometricService.isBiometricsEnabled();
        if (isEnabled) {
          setIsLocked(true);
        }
      } finally {
        setIsAuthChecked(true);
      }
    }
    checkLockOnStart();
  }, []);

  // Register App Shortcuts & listen to cold/warm quick actions (App Shortcuts + Android Quick Tile)
  useEffect(() => {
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
      configureRoutineNotifications();
      syncRoutineNotifications(useMedicationStore.getState().medications);
    };
    i18n.on('languageChanged', handleLanguageChanged);

    configureRoutineNotifications();
    const unsubscribeNotifications = subscribeRoutineNotificationResponses(async () => {
      const { activeDate, loadDailyItems } = useMedicationStore.getState();
      await loadDailyItems(activeDate || getLocalDateString());
    });

    return () => {
      isMounted = false;
      unsubscribeActions();
      unsubscribeNotifications();
      i18n.off('languageChanged', handleLanguageChanged);
    };
  }, []);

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

  // Monitor AppState for Privacy Shield & Biometric Lock on backgrounding
  useEffect(() => {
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
  }, []);

  const handleUnlock = async () => {
    const success = await biometricService.authenticate('Desbloquear RCU Acompanhamento');
    if (success) {
      setIsLocked(false);
    }
  };

  return (
    <GestureHandlerRootView style={styles.container}>
      {/* Barra de Área Segura Superior 100% Sólida e Opaca */}
      <View style={[styles.topSafeAreaFill, { height: insets.top }]} />

      <View style={styles.content}>
        {activeTab === 'today' && <DailyLogScreen />}
        {activeTab === 'history' && (
          <HistoryScreen onNavigateToToday={() => setActiveTab('today')} />
        )}
        {activeTab === 'settings' && <SettingsScreen />}
      </View>

      {/* Menu / Barra de Navegação Inferior Separada */}
      <BottomTabBar activeTab={activeTab} onTabChange={setActiveTab} />

      {/* Barra de Área Segura Inferior 100% Sólida e Opaca (Não Transparente) */}
      <View style={[styles.bottomSafeAreaFill, { height: insets.bottom }]} />

      {/* Security Privacy Shield */}
      <PrivacyShieldOverlay visible={isShieldVisible} />

      {/* Biometric Lock Screen */}
      {isLocked && <BiometricLockScreen onUnlock={handleUnlock} />}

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
});
