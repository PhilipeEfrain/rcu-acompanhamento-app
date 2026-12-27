import React, { useEffect, useState } from 'react';
import {
  Alert,
  Modal,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { useTranslation } from 'react-i18next';
import { CalendarCheck, Check, Clock, Plus, Sparkles, X } from 'lucide-react-native';
import { Medication, MedicationFrequency } from '../../domain/medications/types';
import { getDefaultTimesForFrequency } from '../../storage/medicationRepository';
import { getLocalDateString } from '../../domain/health/dateUtils';
import {
  addDaysToYmd,
  getAnchorDate,
  isDailyFrequency,
  MIN_ROUTINE_START_DATE,
} from '../../domain/medications/scheduleUtils';

function ymdToDmy(ymd: string): string {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(ymd);
  return m ? `${m[3]}-${m[2]}-${m[1]}` : '';
}

function dmyToYmd(dmy: string): string | null {
  const m = /^(\d{2})-(\d{2})-(\d{4})$/.exec(dmy.trim());
  if (!m) return null;
  const day = Number(m[1]);
  const month = Number(m[2]);
  const year = Number(m[3]);
  const dt = new Date(Date.UTC(year, month - 1, day));
  if (
    dt.getUTCFullYear() !== year ||
    dt.getUTCMonth() !== month - 1 ||
    dt.getUTCDate() !== day
  ) {
    return null;
  }
  return `${m[3]}-${m[2]}-${m[1]}`;
}

function formatDmyInput(raw: string): string {
  const digits = raw.replace(/\D/g, '').slice(0, 8);
  if (digits.length <= 2) return digits;
  if (digits.length <= 4) return `${digits.slice(0, 2)}-${digits.slice(2)}`;
  return `${digits.slice(0, 2)}-${digits.slice(2, 4)}-${digits.slice(4)}`;
}

interface MedicationModalProps {
  visible: boolean;
  medication: Medication | null;
  onSave: (data: {
    id?: string;
    name: string;
    dosage: string;
    frequency: MedicationFrequency;
    times: string[];
    time?: string;
    startDate?: string;
    markTodayTaken?: boolean;
    markAllPastDaysTaken?: boolean;
    instructions?: string;
  }) => Promise<void>;
  onClose: () => void;
}

const COMMON_SUGGESTIONS: Array<{
  key: string;
  frequency: MedicationFrequency;
  times: string[];
}> = [
  { key: 'hydration', frequency: 'daily', times: ['08:00'] },
  { key: 'dailyRoutine', frequency: 'daily', times: ['09:00'] },
  { key: 'breaks', frequency: 'three_times_daily', times: ['08:00', '14:00', '20:00'] },
  { key: 'weeklyCare', frequency: 'weekly', times: ['08:00'] },
  { key: 'fourWeeksCare', frequency: 'every_four_weeks', times: ['08:00'] },
  { key: 'eightWeeksCare', frequency: 'every_eight_weeks', times: ['08:00'] },
];

export const MedicationModal: React.FC<MedicationModalProps> = ({
  visible,
  medication,
  onSave,
  onClose,
}) => {
  const { t } = useTranslation('medications');

  const [name, setName] = useState('');
  const [dosage, setDosage] = useState('');
  const [frequency, setFrequency] = useState<MedicationFrequency>('daily');
  const [customInterval, setCustomInterval] = useState('1');
  const [customUnit, setCustomUnit] = useState<'days' | 'weeks' | 'months'>('weeks');
  const [startDateMode, setStartDateMode] = useState<'today' | 'custom'>('today');
  const [customStartDateText, setCustomStartDateText] = useState(() =>
    ymdToDmy(getLocalDateString())
  );
  const [allowPastDays, setAllowPastDays] = useState(false);
  const [markTodayTaken, setMarkTodayTaken] = useState(false);
  const [markAllPastDaysTaken, setMarkAllPastDaysTaken] = useState(false);
  const [times, setTimes] = useState<string[]>(['08:00']);
  const [instructions, setInstructions] = useState('');
  const [isSaving, setIsSaving] = useState(false);

  useEffect(() => {
    if (medication) {
      setName(medication.name);
      setDosage(medication.dosage);
      if (medication.frequency.startsWith('custom:')) {
        setFrequency('custom');
        const raw = medication.frequency.slice('custom:'.length);
        const match = raw.match(/(\d+)\s*(dia|dias|day|days|semana|semanas|week|weeks|m[eê]s|meses|month|months)/i);
        if (match) {
          setCustomInterval(match[1]);
          const u = match[2].toLowerCase();
          if (u.startsWith('d')) setCustomUnit('days');
          else if (u.startsWith('m')) setCustomUnit('months');
          else setCustomUnit('weeks');
        } else {
          setCustomInterval('1');
          setCustomUnit('weeks');
        }
      } else {
        setFrequency(medication.frequency);
        setCustomInterval('1');
        setCustomUnit('weeks');
      }
      const initialTimes =
        medication.times && medication.times.length > 0
          ? medication.times
          : getDefaultTimesForFrequency(medication.frequency, medication.time);
      setTimes(initialTimes);
      const todayStr = getLocalDateString();
      const existingStart =
        medication.startDate || getLocalDateString(new Date(medication.createdAt));
      const isTodayStart = existingStart === todayStr;
      setStartDateMode(isTodayStart ? 'today' : 'custom');
      setCustomStartDateText(ymdToDmy(existingStart));
      setAllowPastDays(
        Boolean(medication.startDate) || !isDailyFrequency(medication.frequency)
      );
      setMarkTodayTaken(false);
      setMarkAllPastDaysTaken(false);
      setInstructions(medication.instructions || '');
    } else {
      setName('');
      setDosage('');
      setFrequency('daily');
      setCustomInterval('1');
      setCustomUnit('weeks');
      setStartDateMode('today');
      setCustomStartDateText(ymdToDmy(getLocalDateString()));
      setAllowPastDays(false);
      setMarkTodayTaken(false);
      setMarkAllPastDaysTaken(false);
      setTimes(['08:00']);
      setInstructions('');
    }
  }, [medication, visible]);

  const handleFrequencyChange = (newFreq: MedicationFrequency) => {
    setFrequency(newFreq);
    if (newFreq === 'custom') {
      if (times.length === 0) setTimes(['08:00']);
      return;
    }
    const defaultTimes = getDefaultTimesForFrequency(newFreq, times[0]);
    setTimes(defaultTimes);
  };

  const handleTimeChange = (index: number, val: string) => {
    const updated = [...times];
    updated[index] = val;
    setTimes(updated);
  };

  const handleAddTime = () => {
    setTimes([...times, '12:00']);
  };

  const handleRemoveTime = (index: number) => {
    if (times.length <= 1) return;
    setTimes(times.filter((_, idx) => idx !== index));
  };

  const handleApplySuggestion = (sug: (typeof COMMON_SUGGESTIONS)[number]) => {
    setName(t(`form.suggestions.${sug.key}.name`));
    setDosage(t(`form.suggestions.${sug.key}.dosage`));
    setFrequency(sug.frequency);
    setTimes(sug.times);
  };

  const handleSave = async () => {
    if (!name.trim()) {
      Alert.alert(t('form.addTitle'), t('form.validationError'));
      return;
    }

    // Clean times
    const cleanedTimes = times.map((t) => t.trim() || '08:00');
    const parsedInterval = Math.max(1, parseInt(customInterval, 10) || 1);
    const customLabel = t('form.customSummary', {
      count: parsedInterval,
      unit: t(`form.customUnits.${customUnit}`),
    });
    const resolvedFrequency: MedicationFrequency =
      frequency === 'custom'
        ? (`custom:${customLabel}` as MedicationFrequency)
        : frequency;

    const todayStr = getLocalDateString();
    let parsedCustomStart =
      startDateMode === 'custom' ? dmyToYmd(customStartDateText) || todayStr : todayStr;
    if (parsedCustomStart < MIN_ROUTINE_START_DATE) {
      parsedCustomStart = MIN_ROUTINE_START_DATE;
    } else if (parsedCustomStart > todayStr) {
      parsedCustomStart = todayStr;
    }
    const resolvedStartDate =
      allowPastDays || !isDailyFrequency(resolvedFrequency)
        ? parsedCustomStart
        : undefined;

    setIsSaving(true);
    try {
      await onSave({
        id: medication?.id,
        name: name.trim(),
        dosage: dosage.trim(),
        frequency: resolvedFrequency,
        times: cleanedTimes,
        time: cleanedTimes[0],
        startDate: resolvedStartDate,
        markTodayTaken: !medication && markTodayTaken,
        markAllPastDaysTaken:
          (allowPastDays || !isDailyFrequency(resolvedFrequency)) &&
          startDateMode === 'custom' &&
          markAllPastDaysTaken,
        instructions: instructions.trim() || undefined,
      });
      onClose();
    } catch {
      Alert.alert(t('common:error', { defaultValue: 'Erro' }), t('form.saveError'));
    } finally {
      setIsSaving(false);
    }
  };

  const frequencyOptions: { key: MedicationFrequency; label: string }[] = [
    { key: 'daily', label: t('form.frequencies.daily') },
    { key: 'twice_daily', label: t('form.frequencies.twice_daily') },
    { key: 'three_times_daily', label: t('form.frequencies.three_times_daily') },
    { key: 'weekly', label: t('form.frequencies.weekly') },
    { key: 'biweekly', label: t('form.frequencies.biweekly') },
    { key: 'every_four_weeks', label: t('form.frequencies.every_four_weeks') },
    { key: 'every_eight_weeks', label: t('form.frequencies.every_eight_weeks') },
    { key: 'custom', label: t('form.frequencies.custom') },
  ];

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <View style={styles.overlay}>
        <View style={styles.modalCard}>
          <View style={styles.dragIndicator} />

          {/* Header */}
          <View style={styles.headerRow}>
            <View style={styles.titleWithIcon}>
              <View style={styles.iconCircle}>
                <CalendarCheck size={18} color="#7B61FF" />
              </View>
              <Text style={styles.title}>
                {medication ? t('form.editTitle') : t('form.addTitle')}
              </Text>
            </View>
            <TouchableOpacity
              activeOpacity={0.7}
              onPress={onClose}
              style={styles.closeButton}
            >
              <X size={18} color="#64748B" />
            </TouchableOpacity>
          </View>

          <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.scrollContent}>
            {/* Quick Suggestions */}
            {!medication && (
              <View style={styles.suggestionsContainer}>
                <View style={styles.suggestionHeader}>
                  <Sparkles size={13} color="#7B61FF" />
                  <Text style={styles.suggestionTitle}>
                    {t('form.quickSuggestions')}
                  </Text>
                </View>
                <View style={styles.suggestionChips}>
                  {COMMON_SUGGESTIONS.map((sug, idx) => (
                    <TouchableOpacity
                      key={`sug-${idx}`}
                      style={styles.suggestionChip}
                      onPress={() => handleApplySuggestion(sug)}
                      activeOpacity={0.7}
                    >
                      <Text style={styles.suggestionChipText}>
                        {t(`form.suggestions.${sug.key}.name`)}{' '}
                        {t(`form.suggestions.${sug.key}.dosage`)} ({sug.times.length}x)
                      </Text>
                    </TouchableOpacity>
                  ))}
                </View>
              </View>
            )}

            {/* Name Input */}
            <View style={styles.inputGroup}>
              <Text style={styles.label}>{t('form.nameLabel')} *</Text>
              <TextInput
                style={styles.input}
                placeholder={t('form.namePlaceholder')}
                placeholderTextColor="#94A3B8"
                value={name}
                onChangeText={setName}
              />
            </View>

            {/* Dosage Input */}
            <View style={styles.inputGroup}>
              <Text style={styles.label}>{t('form.dosageLabel')}</Text>
              <TextInput
                style={styles.input}
                placeholder={t('form.dosagePlaceholder')}
                placeholderTextColor="#94A3B8"
                value={dosage}
                onChangeText={setDosage}
              />
            </View>

            {/* Frequency Selection */}
            <View style={styles.inputGroup}>
              <Text style={styles.label}>{t('form.frequencyLabel')}</Text>
              <View style={styles.frequencyGrid}>
                {frequencyOptions.map((opt) => {
                  const isSelected = frequency === opt.key;
                  return (
                    <TouchableOpacity
                      key={opt.key}
                      style={[
                        styles.frequencyChip,
                        isSelected && styles.frequencyChipSelected,
                      ]}
                      onPress={() => handleFrequencyChange(opt.key)}
                      activeOpacity={0.7}
                    >
                      <Text
                        style={[
                          styles.frequencyChipText,
                          isSelected && styles.frequencyChipTextSelected,
                        ]}
                      >
                        {opt.label}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </View>

              {frequency === 'custom' && (
                <View style={styles.customFreqBox}>
                  <Text style={styles.customFreqLabel}>{t('form.customIntervalLabel')}</Text>
                  <View style={styles.customIntervalRow}>
                    <Text style={styles.customPrefixText}>{t('form.customEveryPrefix')}</Text>
                    <TextInput
                      style={styles.customNumberInput}
                      keyboardType="numeric"
                      value={customInterval}
                      onChangeText={(val) => setCustomInterval(val.replace(/[^0-9]/g, ''))}
                      maxLength={3}
                      placeholder="1"
                      placeholderTextColor="#94A3B8"
                    />
                    <View style={styles.customUnitRow}>
                      {(['days', 'weeks', 'months'] as const).map((unit) => {
                        const active = customUnit === unit;
                        return (
                          <TouchableOpacity
                            key={unit}
                            style={[
                              styles.customUnitChip,
                              active && styles.customUnitChipSelected,
                            ]}
                            onPress={() => setCustomUnit(unit)}
                            activeOpacity={0.7}
                          >
                            <Text
                              style={[
                                styles.customUnitText,
                                active && styles.customUnitTextSelected,
                              ]}
                            >
                              {t(`form.customUnits.${unit}`)}
                            </Text>
                          </TouchableOpacity>
                        );
                      })}
                    </View>
                  </View>
                </View>
              )}

              <TouchableOpacity
                style={styles.checkboxRow}
                onPress={() => setAllowPastDays((prev) => !prev)}
                activeOpacity={0.7}
                accessibilityRole="checkbox"
                accessibilityState={{ checked: allowPastDays }}
              >
                <View style={[styles.checkboxBox, allowPastDays && styles.checkboxBoxChecked]}>
                  {allowPastDays && <Check size={12} color="#FFFFFF" strokeWidth={3} />}
                </View>
                <Text style={styles.checkboxLabel}>{t('form.allowPastDaysLabel')}</Text>
              </TouchableOpacity>

              {(allowPastDays || !isDailyFrequency(frequency)) && (
                <View style={styles.startDateBox}>
                  <Text style={styles.customFreqLabel}>{t('form.startDateLabel')}</Text>
                  <View style={styles.quickDateRow}>
                    <TouchableOpacity
                      style={[
                        styles.quickDateChip,
                        startDateMode === 'today' && styles.quickDateChipActive,
                      ]}
                      onPress={() => setStartDateMode('today')}
                      activeOpacity={0.7}
                    >
                      <Text
                        style={[
                          styles.quickDateText,
                          startDateMode === 'today' && styles.quickDateTextActive,
                        ]}
                      >
                        {t('form.todayChip')}
                      </Text>
                    </TouchableOpacity>
                    <TouchableOpacity
                      style={[
                        styles.quickDateChip,
                        startDateMode === 'custom' && styles.quickDateChipActive,
                      ]}
                      onPress={() => setStartDateMode('custom')}
                      activeOpacity={0.7}
                    >
                      <Text
                        style={[
                          styles.quickDateText,
                          startDateMode === 'custom' && styles.quickDateTextActive,
                        ]}
                      >
                        {t('form.customDateChip')}
                      </Text>
                    </TouchableOpacity>
                  </View>
                  {startDateMode === 'custom' && (
                    <>
                      <TextInput
                        style={styles.input}
                        placeholder={t('form.startDatePlaceholder')}
                        placeholderTextColor="#94A3B8"
                        keyboardType="numeric"
                        value={customStartDateText}
                        onChangeText={(val) => setCustomStartDateText(formatDmyInput(val))}
                        maxLength={10}
                      />
                      <TouchableOpacity
                        style={styles.checkboxRow}
                        onPress={() => setMarkAllPastDaysTaken((prev) => !prev)}
                        activeOpacity={0.7}
                        accessibilityRole="checkbox"
                        accessibilityState={{ checked: markAllPastDaysTaken }}
                      >
                        <View
                          style={[
                            styles.checkboxBox,
                            markAllPastDaysTaken && styles.checkboxBoxChecked,
                          ]}
                        >
                          {markAllPastDaysTaken && (
                            <Check size={12} color="#FFFFFF" strokeWidth={3} />
                          )}
                        </View>
                        <Text style={styles.checkboxLabel}>
                          {t('form.markAllPastDaysTakenLabel')}
                        </Text>
                      </TouchableOpacity>
                    </>
                  )}
                </View>
              )}

              {!medication && (
                <TouchableOpacity
                  style={styles.checkboxRow}
                  onPress={() => setMarkTodayTaken((prev) => !prev)}
                  activeOpacity={0.7}
                  accessibilityRole="checkbox"
                  accessibilityState={{ checked: markTodayTaken }}
                >
                  <View style={[styles.checkboxBox, markTodayTaken && styles.checkboxBoxChecked]}>
                    {markTodayTaken && <Check size={12} color="#FFFFFF" strokeWidth={3} />}
                  </View>
                  <Text style={styles.checkboxLabel}>{t('form.markTodayTakenLabel')}</Text>
                </TouchableOpacity>
              )}
            </View>

            {/* Multiple Scheduled Dose Times (Issue #6 Update) */}
            <View style={styles.inputGroup}>
              <View style={styles.labelWithIcon}>
                <Clock size={14} color="#7B61FF" />
                <Text style={styles.label}>{t('form.timesLabel')}</Text>
              </View>
              <Text style={styles.helperText}>
                {t('form.doseCountDesc', { count: times.length })}
              </Text>

              <View style={styles.timesContainer}>
                {times.map((timeVal, idx) => (
                  <View key={`time-${idx}`} style={styles.timeInputRow}>
                    <View style={styles.doseNumberBadge}>
                      <Text style={styles.doseNumberText}>{idx + 1}ª</Text>
                    </View>
                    <View style={styles.timeFieldWrapper}>
                      <Text style={styles.timeFieldLabel}>
                        {t('form.doseTime', { index: idx + 1 })}
                      </Text>
                      <TextInput
                        style={styles.timeInput}
                        placeholder="08:00"
                        placeholderTextColor="#94A3B8"
                        value={timeVal}
                        onChangeText={(val) => handleTimeChange(idx, val)}
                        maxLength={5}
                      />
                    </View>
                    {frequency === 'custom' && times.length > 1 && (
                      <TouchableOpacity
                        activeOpacity={0.7}
                        onPress={() => handleRemoveTime(idx)}
                        style={styles.removeTimeButton}
                      >
                        <X size={14} color="#EF4444" />
                      </TouchableOpacity>
                    )}
                  </View>
                ))}
                {frequency === 'custom' && (
                  <TouchableOpacity
                    activeOpacity={0.7}
                    onPress={handleAddTime}
                    style={styles.addTimeButton}
                  >
                    <Plus size={14} color="#7B61FF" />
                    <Text style={styles.addTimeText}>{t('form.addTime')}</Text>
                  </TouchableOpacity>
                )}
              </View>
            </View>

            {/* Instructions Input */}
            <View style={styles.inputGroup}>
              <Text style={styles.label}>{t('form.instructionsLabel')}</Text>
              <TextInput
                style={[styles.input, styles.textArea]}
                placeholder={t('form.instructionsPlaceholder')}
                placeholderTextColor="#94A3B8"
                value={instructions}
                onChangeText={setInstructions}
                multiline
                numberOfLines={3}
              />
            </View>
          </ScrollView>

          {/* Action Buttons */}
          <View style={styles.footer}>
            <TouchableOpacity
              activeOpacity={0.7}
              onPress={onClose}
              style={styles.cancelButton}
            >
              <Text style={styles.cancelButtonText}>{t('form.cancel')}</Text>
            </TouchableOpacity>

            <TouchableOpacity
              activeOpacity={0.85}
              onPress={handleSave}
              disabled={isSaving}
              style={[styles.saveButton, isSaving && styles.saveButtonDisabled]}
            >
              <Text style={styles.saveButtonText}>
                {isSaving ? t('form.saving') : t('form.saveButton')}
              </Text>
            </TouchableOpacity>
          </View>
        </View>
      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.6)',
    justifyContent: 'flex-end',
  },
  modalCard: {
    backgroundColor: '#FFFFFF',
    borderTopLeftRadius: 32,
    borderTopRightRadius: 32,
    paddingTop: 12,
    paddingBottom: 24,
    paddingHorizontal: 20,
    maxHeight: '90%',
  },
  dragIndicator: {
    width: 40,
    height: 4,
    borderRadius: 2,
    backgroundColor: '#CBD5E1',
    alignSelf: 'center',
    marginBottom: 14,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 16,
  },
  titleWithIcon: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  iconCircle: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: '#F3E8FF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  title: {
    fontSize: 17,
    fontWeight: '700',
    color: '#1E202B',
  },
  closeButton: {
    padding: 6,
    borderRadius: 16,
    backgroundColor: '#F1F5F9',
  },
  scrollContent: {
    paddingBottom: 16,
    gap: 14,
  },
  suggestionsContainer: {
    backgroundColor: '#FAF5FF',
    borderRadius: 14,
    padding: 12,
    borderWidth: 1,
    borderColor: '#E9D8FD',
  },
  suggestionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginBottom: 8,
  },
  suggestionTitle: {
    fontSize: 11,
    fontWeight: '700',
    color: '#4C1D95',
  },
  suggestionChips: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
  },
  suggestionChip: {
    backgroundColor: '#FFFFFF',
    paddingHorizontal: 8,
    paddingVertical: 5,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#E9D8FD',
  },
  suggestionChipText: {
    fontSize: 11,
    fontWeight: '600',
    color: '#7B61FF',
  },
  inputGroup: {
    gap: 6,
  },
  label: {
    fontSize: 12,
    fontWeight: '700',
    color: '#334155',
  },
  labelWithIcon: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  helperText: {
    fontSize: 11,
    color: '#64748B',
    marginBottom: 4,
  },
  input: {
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    borderRadius: 14,
    paddingHorizontal: 14,
    paddingVertical: 10,
    fontSize: 14,
    color: '#1E293B',
  },
  textArea: {
    height: 70,
    textAlignVertical: 'top',
  },
  frequencyGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
  },
  frequencyChip: {
    backgroundColor: '#F8FAFC',
    paddingHorizontal: 10,
    paddingVertical: 8,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  frequencyChipSelected: {
    backgroundColor: '#7B61FF',
    borderColor: '#7B61FF',
  },
  frequencyChipText: {
    fontSize: 11,
    fontWeight: '600',
    color: '#64748B',
  },
  frequencyChipTextSelected: {
    color: '#FFFFFF',
    fontWeight: '700',
  },
  timesContainer: {
    gap: 8,
  },
  timeInputRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#F8F9FE',
    borderWidth: 1,
    borderColor: '#E9D8FD',
    borderRadius: 14,
    padding: 10,
    gap: 10,
  },
  doseNumberBadge: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: '#7B61FF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  doseNumberText: {
    fontSize: 11,
    fontWeight: '800',
    color: '#FFFFFF',
  },
  timeFieldWrapper: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  timeFieldLabel: {
    fontSize: 12,
    fontWeight: '600',
    color: '#475569',
  },
  timeInput: {
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#CBD5E1',
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 6,
    fontSize: 13,
    fontWeight: '700',
    color: '#1E293B',
    textAlign: 'center',
    width: 76,
  },
  customFreqBox: {
    marginTop: 10,
    backgroundColor: '#F8F9FE',
    borderWidth: 1,
    borderColor: '#E9D8FD',
    borderRadius: 14,
    padding: 12,
  },
  startDateBox: {
    marginTop: 10,
  },
  checkboxRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginTop: 12,
  },
  checkboxBox: {
    width: 20,
    height: 20,
    borderRadius: 6,
    borderWidth: 1.5,
    borderColor: '#CBD5E1',
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  checkboxBoxChecked: {
    backgroundColor: '#7B61FF',
    borderColor: '#7B61FF',
  },
  checkboxLabel: {
    flex: 1,
    fontSize: 13,
    fontWeight: '600',
    color: '#334155',
  },
  quickDateRow: {
    flexDirection: 'row',
    gap: 8,
    marginBottom: 8,
  },
  quickDateChip: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 10,
    backgroundColor: '#F1F5F9',
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  quickDateChipActive: {
    backgroundColor: '#F3E8FF',
    borderColor: '#7B61FF',
  },
  quickDateText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#475569',
  },
  quickDateTextActive: {
    color: '#7B61FF',
    fontWeight: '700',
  },
  customFreqLabel: {
    fontSize: 12,
    fontWeight: '600',
    color: '#475569',
    marginBottom: 8,
  },
  customIntervalRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 8,
  },
  customPrefixText: {
    fontSize: 13,
    fontWeight: '600',
    color: '#475569',
  },
  customNumberInput: {
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#CBD5E1',
    borderRadius: 10,
    paddingHorizontal: 10,
    paddingVertical: 6,
    fontSize: 14,
    fontWeight: '700',
    color: '#1E293B',
    textAlign: 'center',
    width: 54,
  },
  customUnitRow: {
    flexDirection: 'row',
    gap: 6,
    flexWrap: 'wrap',
  },
  customUnitChip: {
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#CBD5E1',
    borderRadius: 10,
    paddingHorizontal: 10,
    paddingVertical: 6,
  },
  customUnitChipSelected: {
    backgroundColor: '#7B61FF',
    borderColor: '#7B61FF',
  },
  customUnitText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#475569',
  },
  customUnitTextSelected: {
    color: '#FFFFFF',
  },
  removeTimeButton: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: '#FEE2E2',
    alignItems: 'center',
    justifyContent: 'center',
  },
  addTimeButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 10,
    borderRadius: 14,
    borderWidth: 1,
    borderStyle: 'dashed',
    borderColor: '#C4B5FD',
    backgroundColor: '#FAF5FF',
  },
  addTimeText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#7B61FF',
  },
  footer: {
    flexDirection: 'row',
    gap: 10,
    paddingTop: 10,
  },
  cancelButton: {
    flex: 1,
    paddingVertical: 14,
    borderRadius: 18,
    backgroundColor: '#F1F5F9',
    alignItems: 'center',
    justifyContent: 'center',
  },
  cancelButtonText: {
    fontSize: 14,
    fontWeight: '700',
    color: '#64748B',
  },
  saveButton: {
    flex: 2,
    paddingVertical: 14,
    borderRadius: 18,
    backgroundColor: '#7B61FF',
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#7B61FF',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.25,
    shadowRadius: 8,
    elevation: 2,
  },
  saveButtonDisabled: {
    opacity: 0.6,
  },
  saveButtonText: {
    fontSize: 14,
    fontWeight: '700',
    color: '#FFFFFF',
  },
});
