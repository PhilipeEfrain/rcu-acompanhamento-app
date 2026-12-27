import i18n from 'i18next';
import { initReactI18next } from 'react-i18next';
import { Platform } from 'react-native';
import * as Localization from 'expo-localization';
import * as SecureStore from 'expo-secure-store';

import ptBRCommon from './pt-BR/common.json';
import ptBRDailyLog from './pt-BR/dailyLog.json';
import ptBRCrisisFeedback from './pt-BR/crisisFeedback.json';
import ptBRHistory from './pt-BR/history.json';
import ptBRSettings from './pt-BR/settings.json';
import ptBRClinicalExtras from './pt-BR/clinicalExtras.json';
import ptBRBristolGuide from './pt-BR/bristolGuide.json';
import ptBREmotionalSupport from './pt-BR/emotionalSupport.json';
import ptBRClinicalReport from './pt-BR/clinicalReport.json';
import ptBRMedications from './pt-BR/medications.json';
import ptBRCareGuide from './pt-BR/careGuide.json';
import ptBRTipJar from './pt-BR/tipJar.json';

import enUSCommon from './en-US/common.json';
import enUSDailyLog from './en-US/dailyLog.json';
import enUSCrisisFeedback from './en-US/crisisFeedback.json';
import enUSHistory from './en-US/history.json';
import enUSSettings from './en-US/settings.json';
import enUSClinicalExtras from './en-US/clinicalExtras.json';
import enUSBristolGuide from './en-US/bristolGuide.json';
import enUSEmotionalSupport from './en-US/emotionalSupport.json';
import enUSClinicalReport from './en-US/clinicalReport.json';
import enUSMedications from './en-US/medications.json';
import enUSCareGuide from './en-US/careGuide.json';
import enUSTipJar from './en-US/tipJar.json';

import esESCommon from './es-ES/common.json';
import esESDailyLog from './es-ES/dailyLog.json';
import esESCrisisFeedback from './es-ES/crisisFeedback.json';
import esESHistory from './es-ES/history.json';
import esESSettings from './es-ES/settings.json';
import esESClinicalExtras from './es-ES/clinicalExtras.json';
import esESBristolGuide from './es-ES/bristolGuide.json';
import esESEmotionalSupport from './es-ES/emotionalSupport.json';
import esESClinicalReport from './es-ES/clinicalReport.json';
import esESMedications from './es-ES/medications.json';
import esESCareGuide from './es-ES/careGuide.json';
import esESTipJar from './es-ES/tipJar.json';

const resources = {
  'pt-BR': {
    common: ptBRCommon,
    dailyLog: ptBRDailyLog,
    crisisFeedback: ptBRCrisisFeedback,
    history: ptBRHistory,
    settings: ptBRSettings,
    clinicalExtras: ptBRClinicalExtras,
    bristolGuide: ptBRBristolGuide,
    emotionalSupport: ptBREmotionalSupport,
    clinicalReport: ptBRClinicalReport,
    medications: ptBRMedications,
    careGuide: ptBRCareGuide,
    tipJar: ptBRTipJar,
  },
  'en-US': {
    common: enUSCommon,
    dailyLog: enUSDailyLog,
    crisisFeedback: enUSCrisisFeedback,
    history: enUSHistory,
    settings: enUSSettings,
    clinicalExtras: enUSClinicalExtras,
    bristolGuide: enUSBristolGuide,
    emotionalSupport: enUSEmotionalSupport,
    clinicalReport: enUSClinicalReport,
    medications: enUSMedications,
    careGuide: enUSCareGuide,
    tipJar: enUSTipJar,
  },
  'es-ES': {
    common: esESCommon,
    dailyLog: esESDailyLog,
    crisisFeedback: esESCrisisFeedback,
    history: esESHistory,
    settings: esESSettings,
    clinicalExtras: esESClinicalExtras,
    bristolGuide: esESBristolGuide,
    emotionalSupport: esESEmotionalSupport,
    clinicalReport: esESClinicalReport,
    medications: esESMedications,
    careGuide: esESCareGuide,
    tipJar: esESTipJar,
  },
};

export type SupportedLanguage = 'pt-BR' | 'en-US' | 'es-ES';
const LANGUAGE_STORAGE_KEY = 'rcu_user_language';

function isSupportedLanguage(val: string | null): val is SupportedLanguage {
  return val === 'pt-BR' || val === 'en-US' || val === 'es-ES';
}

function getWebSavedLanguage(): SupportedLanguage | null {
  if (Platform.OS !== 'web' || typeof localStorage === 'undefined') return null;
  try {
    const saved = localStorage.getItem(LANGUAGE_STORAGE_KEY);
    return isSupportedLanguage(saved) ? saved : null;
  } catch {
    return null;
  }
}

export async function persistLanguage(lang: SupportedLanguage): Promise<void> {
  if (Platform.OS === 'web') {
    if (typeof localStorage !== 'undefined') {
      try {
        localStorage.setItem(LANGUAGE_STORAGE_KEY, lang);
      } catch {
        // Ignore storage errors
      }
    }
    return;
  }
  try {
    await SecureStore.setItemAsync(LANGUAGE_STORAGE_KEY, lang);
  } catch {
    // Ignore storage errors
  }
}

const systemLocales = Localization.getLocales();
const deviceLanguage = systemLocales && systemLocales.length > 0 ? systemLocales[0].languageTag : 'pt-BR';
const detectedLanguage: SupportedLanguage = deviceLanguage.startsWith('es')
  ? 'es-ES'
  : (deviceLanguage.startsWith('en') ? 'en-US' : 'pt-BR');
const initialLanguage: SupportedLanguage = getWebSavedLanguage() ?? detectedLanguage;

i18n.use(initReactI18next).init({
  resources,
  lng: initialLanguage,
  fallbackLng: 'pt-BR',
  defaultNS: 'common',
  ns: [
    'common',
    'dailyLog',
    'crisisFeedback',
    'history',
    'settings',
    'clinicalExtras',
    'bristolGuide',
    'emotionalSupport',
    'clinicalReport',
    'medications',
    'careGuide',
    'tipJar',
  ],
  interpolation: {
    escapeValue: false,
  },
});

if (Platform.OS !== 'web') {
  SecureStore.getItemAsync(LANGUAGE_STORAGE_KEY)
    .then((saved) => {
      if (isSupportedLanguage(saved) && saved !== i18n.language) {
        void i18n.changeLanguage(saved);
      }
    })
    .catch(() => {});
}

export default i18n;
