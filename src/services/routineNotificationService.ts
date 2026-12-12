import { Platform } from 'react-native';
import * as Notifications from 'expo-notifications';
import i18n from '../locales/i18n';
import { Medication } from '../domain/medications/types';
import { getLocalDateString } from '../domain/health/dateUtils';
import { medicationRepository } from '../storage/medicationRepository';

export const ROUTINE_NOTIFICATION_CHANNEL = 'routine-reminders';
export const ROUTINE_NOTIFICATION_CATEGORY = 'routine_reminder_actions';
export const ROUTINE_ACTION_MARK_TAKEN = 'MARK_TAKEN';

interface RoutineNotificationPayload {
  kind?: string;
  medicationId?: string;
  doseIndex?: number;
  scheduledTime?: string;
}

const processedResponseIds = new Set<string>();

if (Platform.OS !== 'web') {
  try {
    Notifications.setNotificationHandler({
      handleNotification: async () => ({
        shouldShowBanner: true,
        shouldShowList: true,
        shouldPlaySound: true,
        shouldSetBadge: false,
      }),
    });
  } catch {
    // Graceful no-op if native module unavailable
  }
}

export function parseScheduledTime(timeStr: string): { hour: number; minute: number } | null {
  const match = /^(\d{1,2}):(\d{2})$/.exec(timeStr.trim());
  if (!match) return null;
  const hour = Number(match[1]);
  const minute = Number(match[2]);
  if (hour < 0 || hour > 23 || minute < 0 || minute > 59) return null;
  return { hour, minute };
}

export async function configureRoutineNotifications(): Promise<void> {
  if (Platform.OS === 'web') return;

  try {
    if (Platform.OS === 'android') {
      await Notifications.setNotificationChannelAsync(ROUTINE_NOTIFICATION_CHANNEL, {
        name: i18n.t('medications:notifications.channelName'),
        importance: Notifications.AndroidImportance.HIGH,
        vibrationPattern: [0, 200, 150, 200],
        lightColor: '#7B61FF',
      });
    }

    await Notifications.setNotificationCategoryAsync(ROUTINE_NOTIFICATION_CATEGORY, [
      {
        identifier: ROUTINE_ACTION_MARK_TAKEN,
        buttonTitle: i18n.t('medications:notifications.markTakenAction'),
        options: {
          opensAppToForeground: false,
        },
      },
    ]);
  } catch {
    // Graceful fallback when running in restricted environment
  }
}

export async function ensureNotificationPermission(): Promise<boolean> {
  if (Platform.OS === 'web') return false;

  try {
    const existing = await Notifications.getPermissionsAsync();
    if (existing.status === 'granted') return true;

    const requested = await Notifications.requestPermissionsAsync();
    return requested.status === 'granted';
  } catch {
    return false;
  }
}

export async function syncRoutineNotifications(medications: Medication[]): Promise<void> {
  if (Platform.OS === 'web') return;

  try {
    await configureRoutineNotifications();

    // Cancel previously scheduled routine reminders without touching unrelated notifications
    const scheduled = await Notifications.getAllScheduledNotificationsAsync();
    for (const item of scheduled) {
      const data = item.content.data as RoutineNotificationPayload | undefined;
      if (data?.kind === 'routine_reminder') {
        await Notifications.cancelScheduledNotificationAsync(item.identifier);
      }
    }

    const activeMeds = medications.filter((m) => m.active);
    if (activeMeds.length === 0) return;

    const granted = await ensureNotificationPermission();
    if (!granted) return;

    for (const med of activeMeds) {
      const times = med.times && med.times.length > 0 ? med.times : med.time ? [med.time] : [];
      for (let doseIndex = 0; doseIndex < times.length; doseIndex++) {
        const scheduledTime = times[doseIndex];
        const parsed = parseScheduledTime(scheduledTime);
        if (!parsed) continue;

        await Notifications.scheduleNotificationAsync({
          content: {
            title: i18n.t('medications:notifications.reminderTitle'),
            body: i18n.t('medications:notifications.reminderBody', {
              name: med.name,
              time: scheduledTime,
            }),
            sound: true,
            categoryIdentifier: ROUTINE_NOTIFICATION_CATEGORY,
            data: {
              kind: 'routine_reminder',
              medicationId: med.id,
              doseIndex,
              scheduledTime,
            },
          },
          trigger: {
            type: Notifications.SchedulableTriggerInputTypes.DAILY,
            hour: parsed.hour,
            minute: parsed.minute,
            ...(Platform.OS === 'android' ? { channelId: ROUTINE_NOTIFICATION_CHANNEL } : {}),
          },
        });
      }
    }
  } catch {
    // Graceful no-op if scheduling fails in unsupported runtime
  }
}

export async function handleRoutineNotificationResponse(
  response: Notifications.NotificationResponse | null,
  onMarkedTaken?: () => Promise<void> | void
): Promise<void> {
  if (!response) return;

  const notifId = response.notification.request.identifier;
  if (processedResponseIds.has(notifId)) return;

  const data = response.notification.request.content.data as RoutineNotificationPayload | undefined;
  if (data?.kind !== 'routine_reminder' || !data.medicationId) return;

  if (response.actionIdentifier === ROUTINE_ACTION_MARK_TAKEN) {
    processedResponseIds.add(notifId);
    const today = getLocalDateString();
    const doseIndex = typeof data.doseIndex === 'number' ? data.doseIndex : 0;

    try {
      await medicationRepository.toggleMedicationDoseTaken(
        data.medicationId,
        today,
        doseIndex,
        data.scheduledTime,
        true
      );
      await Notifications.dismissNotificationAsync(notifId);
      await onMarkedTaken?.();
    } catch {
      // Safe fallback
    }
  }
}

export function subscribeRoutineNotificationResponses(
  onMarkedTaken: () => Promise<void> | void
): () => void {
  if (Platform.OS === 'web') {
    return () => {};
  }

  let sub: Notifications.EventSubscription | null = null;

  try {
    Notifications.getLastNotificationResponseAsync()
      .then((lastResponse) => handleRoutineNotificationResponse(lastResponse, onMarkedTaken))
      .catch(() => {});

    sub = Notifications.addNotificationResponseReceivedListener((response) => {
      handleRoutineNotificationResponse(response, onMarkedTaken);
    });
  } catch {
    // Ignore when native module unavailable
  }

  return () => {
    sub?.remove();
  };
}
