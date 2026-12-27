import { Linking, Platform } from 'react-native';
import * as QuickActions from 'expo-quick-actions';
import i18n from '../locales/i18n';

export const QUICK_ACTION_IDS = {
  NEW_ENTRY: 'quick_new_entry',
  REPEAT_LAST: 'quick_repeat_last',
} as const;

export type QuickActionId = (typeof QUICK_ACTION_IDS)[keyof typeof QUICK_ACTION_IDS];

export const QUICK_ACTION_SCHEME = 'rcu-acompanhamento';

export const QUICK_ACTION_URLS = {
  NEW_ENTRY: `${QUICK_ACTION_SCHEME}://quick-action/new-entry`,
  REPEAT_LAST: `${QUICK_ACTION_SCHEME}://quick-action/repeat-last`,
} as const;

export function parseQuickActionId(id: string | null | undefined): QuickActionId | null {
  if (id === QUICK_ACTION_IDS.NEW_ENTRY || id === QUICK_ACTION_IDS.REPEAT_LAST) {
    return id;
  }
  return null;
}

export function parseQuickActionFromUrl(url: string | null | undefined): QuickActionId | null {
  if (!url) return null;
  const normalized = url.trim().toLowerCase();

  if (
    normalized.includes('quick-action/new-entry') ||
    normalized.includes(`action=${QUICK_ACTION_IDS.NEW_ENTRY}`)
  ) {
    return QUICK_ACTION_IDS.NEW_ENTRY;
  }

  if (
    normalized.includes('quick-action/repeat-last') ||
    normalized.includes(`action=${QUICK_ACTION_IDS.REPEAT_LAST}`)
  ) {
    return QUICK_ACTION_IDS.REPEAT_LAST;
  }

  return null;
}

export async function registerQuickActions(): Promise<void> {
  if (Platform.OS === 'web') return;

  try {
    const supported = await QuickActions.isSupported();
    if (!supported) return;

    await QuickActions.setItems([
      {
        id: QUICK_ACTION_IDS.NEW_ENTRY,
        title: i18n.t('common:quickActions.newEntryTitle'),
        subtitle: i18n.t('common:quickActions.newEntrySubtitle'),
        icon: Platform.OS === 'ios' ? 'add' : 'ic_launcher',
        params: { action: QUICK_ACTION_IDS.NEW_ENTRY },
      },
      {
        id: QUICK_ACTION_IDS.REPEAT_LAST,
        title: i18n.t('common:quickActions.repeatLastTitle'),
        subtitle: i18n.t('common:quickActions.repeatLastSubtitle'),
        icon: Platform.OS === 'ios' ? 'update' : 'ic_launcher',
        params: { action: QUICK_ACTION_IDS.REPEAT_LAST },
      },
    ]);
  } catch {
    // Graceful no-op in environments without native ExpoQuickActions (e.g., Expo Go)
  }
}

export async function getInitialQuickAction(): Promise<QuickActionId | null> {
  try {
    const fromShortcut = parseQuickActionId(QuickActions.initial?.id);
    if (fromShortcut) {
      return fromShortcut;
    }
  } catch {
    // Ignore when native module is unavailable
  }

  try {
    const initialUrl = await Linking.getInitialURL();
    return parseQuickActionFromUrl(initialUrl);
  } catch {
    return null;
  }
}

export function subscribeQuickActions(onAction: (actionId: QuickActionId) => void): () => void {
  let quickActionSub: { remove: () => void } | null = null;

  if (Platform.OS !== 'web') {
    try {
      quickActionSub = QuickActions.addListener((action) => {
        const parsed = parseQuickActionId(action?.id);
        if (parsed) {
          onAction(parsed);
        }
      });
    } catch {
      // Graceful fallback when native module is unavailable
    }
  }

  const linkingSub = Linking.addEventListener('url', ({ url }) => {
    const parsed = parseQuickActionFromUrl(url);
    if (parsed) {
      onAction(parsed);
    }
  });

  return () => {
    quickActionSub?.remove();
    linkingSub.remove();
  };
}
