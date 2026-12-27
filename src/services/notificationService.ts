import { Linking, Platform } from 'react-native';
import * as Notifications from 'expo-notifications';
import { Medication } from '../domain/medications/types';
import { getNextOccurrenceDates, isDailyFrequency } from '../domain/medications/scheduleUtils';
import { getLocalDateString } from '../domain/health/dateUtils';
import { getDefaultTimesForFrequency } from '../storage/medicationRepository';

const ANDROID_CHANNEL_ID = 'routine-reminders';

if (Platform.OS !== 'web') {
  Notifications.setNotificationHandler({
    handleNotification: async () => ({
      shouldShowAlert: true,
      shouldPlaySound: true,
      shouldSetBadge: false,
      shouldShowBanner: true,
      shouldShowList: true,
    }),
  });
}

function parseHm(timeStr: string): { hour: number; minute: number } {
  const match = /^(\d{1,2}):(\d{2})$/.exec(timeStr.trim());
  if (!match) return { hour: 8, minute: 0 };
  const hour = Math.min(23, Math.max(0, Number(match[1])));
  const minute = Math.min(59, Math.max(0, Number(match[2])));
  return { hour, minute };
}

export type NotificationPermissionState = 'granted' | 'denied' | 'undetermined' | 'web';

export async function getNotificationPermissionStatus(): Promise<NotificationPermissionState> {
  if (Platform.OS === 'web') return 'web';
  try {
    const { status } = await Notifications.getPermissionsAsync();
    if (status === 'granted') return 'granted';
    if (status === 'denied') return 'denied';
    return 'undetermined';
  } catch {
    return 'undetermined';
  }
}

export async function requestOrOpenNotificationSettings(): Promise<boolean> {
  if (Platform.OS === 'web') return false;
  try {
    const existing = await Notifications.getPermissionsAsync();
    if (existing.status === 'granted') return true;
    if (existing.canAskAgain !== false) {
      return await ensureNotificationPermissions();
    }
    await Linking.openSettings();
    return false;
  } catch {
    return false;
  }
}

export async function ensureNotificationPermissions(): Promise<boolean> {
  if (Platform.OS === 'web') return false;
  try {
    if (Platform.OS === 'android') {
      await Notifications.setNotificationChannelAsync(ANDROID_CHANNEL_ID, {
        name: 'Rotina Diária',
        importance: Notifications.AndroidImportance.HIGH,
        vibrationPattern: [0, 250, 250, 250],
      });
    }

    const { status: existing } = await Notifications.getPermissionsAsync();
    if (existing === 'granted') return true;
    const { status } = await Notifications.requestPermissionsAsync();
    return status === 'granted';
  } catch {
    return false;
  }
}

export async function syncMedicationNotifications(
  medications: Medication[]
): Promise<void> {
  if (Platform.OS === 'web') return;
  try {
    const activeMeds = medications.filter((m) => m.active);
    await Notifications.cancelAllScheduledNotificationsAsync();
    if (activeMeds.length === 0) return;

    const granted = await ensureNotificationPermissions();
    if (!granted) return;

    const todayStr = getLocalDateString();
    const nowMs = Date.now();

    for (const med of activeMeds) {
      const times =
        med.times && med.times.length > 0
          ? med.times
          : getDefaultTimesForFrequency(med.frequency, med.time);

      const body = med.dosage ? `${med.name} • ${med.dosage}` : med.name;

      if (isDailyFrequency(med.frequency)) {
        for (const timeStr of times) {
          const { hour, minute } = parseHm(timeStr);
          await Notifications.scheduleNotificationAsync({
            content: {
              title: 'Cuidados & Rotina Diária',
              body,
              sound: true,
            },
            trigger: {
              type: Notifications.SchedulableTriggerInputTypes.DAILY,
              hour,
              minute,
              channelId: ANDROID_CHANNEL_ID,
            },
          });
        }
      } else {
        const upcomingDates = getNextOccurrenceDates(med, todayStr, 6, 365);
        for (const dateStr of upcomingDates) {
          const [y, m, d] = dateStr.split('-').map(Number);
          for (const timeStr of times) {
            const { hour, minute } = parseHm(timeStr);
            const triggerDate = new Date(y, m - 1, d, hour, minute, 0, 0);
            if (triggerDate.getTime() <= nowMs) continue;

            await Notifications.scheduleNotificationAsync({
              content: {
                title: 'Cuidados & Rotina Diária',
                body,
                sound: true,
              },
              trigger: {
                type: Notifications.SchedulableTriggerInputTypes.DATE,
                date: triggerDate,
                channelId: ANDROID_CHANNEL_ID,
              },
            });
          }
        }
      }
    }
  } catch {
    // Graceful fallback if notifications cannot be scheduled
  }
}
