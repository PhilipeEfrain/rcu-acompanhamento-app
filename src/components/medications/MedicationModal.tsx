import React, { useEffect, useState } from 'react';
import {
  Alert,
  KeyboardAvoidingView,
  Modal,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { useTranslation } from 'react-i18next';
import { Calendar, CalendarCheck, ChevronLeft, ChevronRight, Clock, Sparkles, X } from 'lucide-react-native';
import {
  Medication,
  MedicationFrequency,
  MedicationPhaseType,
} from '../../domain/medications/types';
import { getDefaultTimesForFrequency } from '../../storage/medicationRepository';
import { getLocalDateString, isFutureDate } from '../../domain/health/dateUtils';
import { isValidLocalDateString, shiftLocalDate } from '../../domain/medications/evolutionCalculator';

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
    instructions?: string;
    startDate?: string;
    phaseType?: MedicationPhaseType;
    durationDays?: number | null;
  }) => Promise<void>;
  onClose: () => void;
}

type DurationUnit = 'days' | 'weeks';

function formatIsoToDisplay(isoDate: string, useDayFirst: boolean): string {
  if (!isValidLocalDateString(isoDate)) return '';
  if (!useDayFirst) return isoDate;
  const [y, m, d] = isoDate.split('-');
  return `${d}/${m}/${y}`;
}

function parseUserDateToIso(raw: string): string | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;

  if (/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) {
    return isValidLocalDateString(trimmed) ? trimmed : null;
  }

  const dmyMatch = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(trimmed);
  if (dmyMatch) {
    const [, dd, mm, yyyy] = dmyMatch;
    const iso = `${yyyy}-${mm}-${dd}`;
    return isValidLocalDateString(iso) ? iso : null;
  }

  return null;
}

function maskDateInput(raw: string, useDayFirst: boolean): string {
  const digits = raw.replace(/\D/g, '').slice(0, 8);
  if (useDayFirst) {
    if (digits.length <= 2) return digits;
    if (digits.length <= 4) return `${digits.slice(0, 2)}/${digits.slice(2)}`;
    return `${digits.slice(0, 2)}/${digits.slice(2, 4)}/${digits.slice(4)}`;
  }
  if (digits.length <= 4) return digits;
  if (digits.length <= 6) return `${digits.slice(0, 4)}-${digits.slice(4)}`;
  return `${digits.slice(0, 4)}-${digits.slice(4, 6)}-${digits.slice(6)}`;
}

function maskTimeInput(raw: string): string {
  const digits = raw.replace(/\D/g, '').slice(0, 4);
  if (digits.length === 0) return '';
  if (digits.length <= 2) {
    if (digits.length === 2) {
      const hours = Math.min(23, parseInt(digits, 10));
      return String(hours).padStart(2, '0');
    }
    return digits;
  }
  const hours = Math.min(23, parseInt(digits.slice(0, 2), 10));
  const hoursStr = String(hours).padStart(2, '0');
  const minsRaw = digits.slice(2);
  if (minsRaw.length === 1) {
    const firstMin = Math.min(5, parseInt(minsRaw, 10));
    return `${hoursStr}:${firstMin}`;
  }
  const mins = Math.min(59, parseInt(minsRaw, 10));
  return `${hoursStr}:${String(mins).padStart(2, '0')}`;
}

export const MedicationModal: React.FC<MedicationModalProps> = ({
  visible,
  medication,
  onSave,
  onClose,
}) => {
  const { t, i18n } = useTranslation(['medications', 'common', 'history']);
  const useDayFirst = !i18n.language.startsWith('en');

  const [name, setName] = useState('');
  const [dosage, setDosage] = useState('');
  const [frequency, setFrequency] = useState<MedicationFrequency>('daily');
  const [times, setTimes] = useState<string[]>(['']);
  const [instructions, setInstructions] = useState('');
  const [startDateInput, setStartDateInput] = useState('');
  const [isCalendarOpen, setIsCalendarOpen] = useState(false);
  const [calendarMonth, setCalendarMonth] = useState<Date>(() => new Date());
  const [phaseType, setPhaseType] = useState<MedicationPhaseType>('continuous');
  const [durationInput, setDurationInput] = useState('');
  const [durationUnit, setDurationUnit] = useState<DurationUnit>('days');
  const [isSaving, setIsSaving] = useState(false);

  useEffect(() => {
    setIsCalendarOpen(false);
    if (medication) {
      setName(medication.name);
      setDosage(medication.dosage);
      setFrequency(medication.frequency);
      const initialTimes =
        medication.times && medication.times.length > 0
          ? medication.times
          : getDefaultTimesForFrequency(medication.frequency, medication.time);
      setTimes(initialTimes);
      setInstructions(medication.instructions || '');
      setStartDateInput(
        medication.startDate ? formatIsoToDisplay(medication.startDate, useDayFirst) : ''
      );
      if (medication.startDate && isValidLocalDateString(medication.startDate)) {
        const [y, m] = medication.startDate.split('-').map(Number);
        setCalendarMonth(new Date(y, m - 1, 1));
      } else {
        setCalendarMonth(new Date());
      }
      setPhaseType(medication.phaseType || 'continuous');
      if (medication.durationDays && medication.durationDays > 0) {
        if (medication.durationDays % 7 === 0 && medication.durationDays >= 14) {
          setDurationUnit('weeks');
          setDurationInput(String(medication.durationDays / 7));
        } else {
          setDurationUnit('days');
          setDurationInput(String(medication.durationDays));
        }
      } else {
        setDurationUnit('days');
        setDurationInput('');
      }
    } else {
      setName('');
      setDosage('');
      setFrequency('daily');
      setTimes(['']);
      setInstructions('');
      setStartDateInput('');
      setCalendarMonth(new Date());
      setPhaseType('continuous');
      setDurationUnit('days');
      setDurationInput('');
    }
  }, [medication, visible, useDayFirst]);

  const handleFrequencyChange = (newFreq: MedicationFrequency) => {
    setFrequency(newFreq);
    const defaultTimes = getDefaultTimesForFrequency(newFreq);
    setTimes(medication ? defaultTimes : defaultTimes.map(() => ''));
  };

  const handleTimeChange = (index: number, val: string) => {
    const updated = [...times];
    updated[index] = maskTimeInput(val);
    setTimes(updated);
  };

  const handleSelectQuickStartDate = (offsetDays: number) => {
    const today = getLocalDateString();
    const targetIso = offsetDays === 0 ? today : shiftLocalDate(today, offsetDays);
    setStartDateInput(formatIsoToDisplay(targetIso, useDayFirst));
    const [y, m] = targetIso.split('-').map(Number);
    setCalendarMonth(new Date(y, m - 1, 1));
    setIsCalendarOpen(false);
  };

  const handleStartDateTextChange = (raw: string) => {
    const masked = maskDateInput(raw, useDayFirst);
    setStartDateInput(masked);
    const parsed = parseUserDateToIso(masked);
    if (parsed && !isFutureDate(parsed)) {
      const [y, m] = parsed.split('-').map(Number);
      setCalendarMonth(new Date(y, m - 1, 1));
    }
  };

  const handleSelectCalendarDay = (isoDate: string) => {
    setStartDateInput(formatIsoToDisplay(isoDate, useDayFirst));
    setIsCalendarOpen(false);
  };

  const selectedStartIso = parseUserDateToIso(startDateInput);
  const todayIso = getLocalDateString();
  const calYear = calendarMonth.getFullYear();
  const calMonth = calendarMonth.getMonth();
  const nowDate = new Date();
  const isCurrentOrFutureMonth =
    calYear > nowDate.getFullYear() ||
    (calYear === nowDate.getFullYear() && calMonth >= nowDate.getMonth());

  const monthNames = [
    t('history:months.jan'),
    t('history:months.feb'),
    t('history:months.mar'),
    t('history:months.apr'),
    t('history:months.may'),
    t('history:months.jun'),
    t('history:months.jul'),
    t('history:months.aug'),
    t('history:months.sep'),
    t('history:months.oct'),
    t('history:months.nov'),
    t('history:months.dec'),
  ];

  const weekDays = [
    t('history:weekDays.sun'),
    t('history:weekDays.mon'),
    t('history:weekDays.tue'),
    t('history:weekDays.wed'),
    t('history:weekDays.thu'),
    t('history:weekDays.fri'),
    t('history:weekDays.sat'),
  ];

  const firstDayOfWeek = new Date(calYear, calMonth, 1).getDay();
  const daysInCalMonth = new Date(calYear, calMonth + 1, 0).getDate();
  const calendarCells: (number | null)[] = [];
  for (let i = 0; i < firstDayOfWeek; i++) {
    calendarCells.push(null);
  }
  for (let d = 1; d <= daysInCalMonth; d++) {
    calendarCells.push(d);
  }

  const handleSave = async () => {
    if (!name.trim()) {
      Alert.alert(t('medications:form.addTitle'), t('medications:form.validationError'));
      return;
    }

    let normalizedStartDate: string | undefined;
    if (startDateInput.trim()) {
      const parsed = parseUserDateToIso(startDateInput);
      if (!parsed || isFutureDate(parsed)) {
        Alert.alert(t('medications:form.startDateLabel'), t('medications:form.startDateInvalid'));
        return;
      }
      normalizedStartDate = parsed;
    }

    let parsedDurationDays: number | null = null;
    if (durationInput.trim()) {
      const numeric = parseInt(durationInput.trim(), 10);
      if (Number.isFinite(numeric) && numeric > 0) {
        parsedDurationDays = durationUnit === 'weeks' ? numeric * 7 : numeric;
      }
    }

    // Clean times (fallback to default slot time if left blank)
    const defaultSlots = getDefaultTimesForFrequency(frequency);
    const cleanedTimes = times.map((timeItem, idx) => {
      const trimmed = timeItem.trim();
      if (/^\d{2}:\d{2}$/.test(trimmed)) return trimmed;
      return defaultSlots[idx] || '08:00';
    });

    setIsSaving(true);
    try {
      await onSave({
        id: medication?.id,
        name: name.trim(),
        dosage: dosage.trim(),
        frequency,
        times: cleanedTimes,
        time: cleanedTimes[0],
        instructions: instructions.trim() || undefined,
        startDate: normalizedStartDate,
        phaseType: normalizedStartDate ? phaseType : undefined,
        durationDays: normalizedStartDate ? parsedDurationDays : null,
      });
      onClose();
    } catch {
      Alert.alert(t('common:error'), t('medications:form.saveError'));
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
    { key: 'every_eight_weeks', label: t('form.frequencies.every_eight_weeks') },
  ];

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <KeyboardAvoidingView
        style={styles.overlay}
        behavior="padding"
      >
        <View style={styles.modalCard}>
          <View style={styles.dragIndicator} />

          {/* Header */}
          <View style={styles.headerRow}>
            <View style={styles.titleWithIcon}>
              <View style={styles.iconCircle}>
                <CalendarCheck size={18} color="#7B61FF" />
              </View>
              <Text style={styles.title}>
                {medication ? t('medications:form.editTitle') : t('medications:form.addTitle')}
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

          <ScrollView
            showsVerticalScrollIndicator={false}
            contentContainerStyle={styles.scrollContent}
            keyboardShouldPersistTaps="handled"
            keyboardDismissMode={Platform.OS === 'ios' ? 'interactive' : 'on-drag'}
          >
            {/* Name Input */}
            <View style={styles.inputGroup}>
              <Text style={styles.label}>{t('medications:form.nameLabel')} *</Text>
              <TextInput
                style={styles.input}
                placeholder={t('medications:form.namePlaceholder')}
                placeholderTextColor="#94A3B8"
                value={name}
                onChangeText={setName}
              />
            </View>

            {/* Dosage Input */}
            <View style={styles.inputGroup}>
              <Text style={styles.label}>{t('medications:form.dosageLabel')}</Text>
              <TextInput
                style={styles.input}
                placeholder={t('medications:form.dosagePlaceholder')}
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
                        placeholder={getDefaultTimesForFrequency(frequency)[idx] || '08:00'}
                        placeholderTextColor="#94A3B8"
                        value={timeVal}
                        onChangeText={(val) => handleTimeChange(idx, val)}
                        keyboardType="number-pad"
                        returnKeyType="done"
                        maxLength={5}
                      />
                    </View>
                  </View>
                ))}
              </View>
            </View>

            {/* Cycle & Phase Tracking (Optional) */}
            <View style={styles.cycleCard}>
              <View style={styles.labelWithIcon}>
                <Sparkles size={14} color="#7B61FF" />
                <Text style={styles.cycleTitle}>{t('medications:form.cycleSectionTitle')}</Text>
              </View>
              <Text style={styles.helperText}>{t('medications:form.cycleSectionHelper')}</Text>

              {/* Start Date */}
              <View style={styles.cycleSubGroup}>
                <View style={styles.labelWithIcon}>
                  <Calendar size={13} color="#64748B" />
                  <Text style={styles.label}>{t('medications:form.startDateLabel')}</Text>
                </View>
                <View style={styles.dateInputRow}>
                  <TextInput
                    style={[styles.input, styles.dateTextInput]}
                    placeholder={t('medications:form.startDatePlaceholder')}
                    placeholderTextColor="#94A3B8"
                    value={startDateInput}
                    onChangeText={handleStartDateTextChange}
                    keyboardType="number-pad"
                    maxLength={10}
                  />
                  <TouchableOpacity
                    style={[
                      styles.calendarToggleBtn,
                      isCalendarOpen && styles.calendarToggleBtnActive,
                    ]}
                    onPress={() => setIsCalendarOpen((prev) => !prev)}
                    activeOpacity={0.75}
                    accessibilityRole="button"
                    accessibilityLabel={t('medications:form.startDateLabel')}
                  >
                    <Calendar size={18} color={isCalendarOpen ? '#FFFFFF' : '#7B61FF'} />
                  </TouchableOpacity>
                </View>

                {/* Inline Mini Calendar Picker */}
                {isCalendarOpen && (
                  <View style={styles.miniCalendar}>
                    <View style={styles.miniCalHeader}>
                      <TouchableOpacity
                        style={styles.miniCalNavBtn}
                        onPress={() => setCalendarMonth(new Date(calYear, calMonth - 1, 1))}
                        activeOpacity={0.7}
                      >
                        <ChevronLeft size={18} color="#7B61FF" />
                      </TouchableOpacity>
                      <Text style={styles.miniCalMonthTitle}>
                        {monthNames[calMonth]} {calYear}
                      </Text>
                      <TouchableOpacity
                        style={[
                          styles.miniCalNavBtn,
                          isCurrentOrFutureMonth && styles.miniCalNavBtnDisabled,
                        ]}
                        disabled={isCurrentOrFutureMonth}
                        onPress={() => setCalendarMonth(new Date(calYear, calMonth + 1, 1))}
                        activeOpacity={0.7}
                      >
                        <ChevronRight
                          size={18}
                          color={isCurrentOrFutureMonth ? '#CBD5E1' : '#7B61FF'}
                        />
                      </TouchableOpacity>
                    </View>

                    <View style={styles.miniCalWeekRow}>
                      {weekDays.map((wd, idx) => (
                        <Text key={`wd-${idx}`} style={styles.miniCalWeekText}>
                          {wd}
                        </Text>
                      ))}
                    </View>

                    <View style={styles.miniCalGrid}>
                      {calendarCells.map((day, idx) => {
                        if (day === null) {
                          return <View key={`empty-${idx}`} style={styles.miniCalCell} />;
                        }
                        const mStr = String(calMonth + 1).padStart(2, '0');
                        const dStr = String(day).padStart(2, '0');
                        const cellIso = `${calYear}-${mStr}-${dStr}`;
                        const isFuture = isFutureDate(cellIso);
                        const isSelected = selectedStartIso === cellIso;
                        const isToday = cellIso === todayIso;

                        return (
                          <TouchableOpacity
                            key={cellIso}
                            style={[
                              styles.miniCalCell,
                              isToday && !isSelected && styles.miniCalCellToday,
                              isSelected && styles.miniCalCellSelected,
                            ]}
                            disabled={isFuture}
                            onPress={() => handleSelectCalendarDay(cellIso)}
                            activeOpacity={0.7}
                          >
                            <Text
                              style={[
                                styles.miniCalDayText,
                                isFuture && styles.miniCalDayDisabled,
                                isSelected && styles.miniCalDaySelected,
                              ]}
                            >
                              {day}
                            </Text>
                          </TouchableOpacity>
                        );
                      })}
                    </View>
                  </View>
                )}

                <View style={styles.quickDateRow}>
                  <TouchableOpacity
                    style={styles.quickDateChip}
                    onPress={() => handleSelectQuickStartDate(0)}
                    activeOpacity={0.7}
                  >
                    <Text style={styles.quickDateChipText}>
                      {t('medications:form.startDateToday')}
                    </Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    style={styles.quickDateChip}
                    onPress={() => handleSelectQuickStartDate(-7)}
                    activeOpacity={0.7}
                  >
                    <Text style={styles.quickDateChipText}>
                      {t('medications:form.startDateWeekAgo')}
                    </Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    style={styles.quickDateChip}
                    onPress={() => handleSelectQuickStartDate(-30)}
                    activeOpacity={0.7}
                  >
                    <Text style={styles.quickDateChipText}>
                      {t('medications:form.startDateMonthAgo')}
                    </Text>
                  </TouchableOpacity>
                  {startDateInput.trim().length > 0 && (
                    <TouchableOpacity
                      style={[styles.quickDateChip, styles.quickDateClearChip]}
                      onPress={() => setStartDateInput('')}
                      activeOpacity={0.7}
                    >
                      <Text style={styles.quickDateClearText}>
                        {t('medications:form.startDateClear')}
                      </Text>
                    </TouchableOpacity>
                  )}
                </View>
              </View>

              {/* Phase Selector */}
              <View style={styles.cycleSubGroup}>
                <Text style={styles.label}>{t('medications:form.phaseLabel')}</Text>
                <View style={styles.phaseRow}>
                  {(['initial', 'continuous'] as MedicationPhaseType[]).map((phase) => {
                    const isSelected = phaseType === phase;
                    return (
                      <TouchableOpacity
                        key={phase}
                        style={[
                          styles.phaseChip,
                          isSelected && styles.phaseChipSelected,
                        ]}
                        onPress={() => setPhaseType(phase)}
                        activeOpacity={0.7}
                      >
                        <Text
                          style={[
                            styles.phaseChipText,
                            isSelected && styles.phaseChipTextSelected,
                          ]}
                        >
                          {t(`medications:form.phases.${phase}`)}
                        </Text>
                      </TouchableOpacity>
                    );
                  })}
                </View>
              </View>

              {/* Optional Duration */}
              <View style={styles.cycleSubGroup}>
                <Text style={styles.label}>{t('medications:form.durationLabel')}</Text>
                <View style={styles.durationRow}>
                  <TextInput
                    style={[styles.input, styles.durationInput]}
                    placeholder={t('medications:form.durationPlaceholder')}
                    placeholderTextColor="#94A3B8"
                    value={durationInput}
                    onChangeText={(val) => setDurationInput(val.replace(/[^0-9]/g, ''))}
                    keyboardType="number-pad"
                    maxLength={4}
                  />
                  <View style={styles.unitToggle}>
                    {(['days', 'weeks'] as DurationUnit[]).map((unit) => {
                      const active = durationUnit === unit;
                      return (
                        <TouchableOpacity
                          key={unit}
                          style={[styles.unitBtn, active && styles.unitBtnActive]}
                          onPress={() => setDurationUnit(unit)}
                          activeOpacity={0.7}
                        >
                          <Text style={[styles.unitBtnText, active && styles.unitBtnTextActive]}>
                            {t(`medications:form.durationUnits.${unit}`)}
                          </Text>
                        </TouchableOpacity>
                      );
                    })}
                  </View>
                </View>
              </View>
            </View>

            {/* Instructions Input */}
            <View style={styles.inputGroup}>
              <Text style={styles.label}>{t('medications:form.instructionsLabel')}</Text>
              <TextInput
                style={[styles.input, styles.textArea]}
                placeholder={t('medications:form.instructionsPlaceholder')}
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
              <Text style={styles.cancelButtonText}>{t('medications:form.cancel')}</Text>
            </TouchableOpacity>

            <TouchableOpacity
              activeOpacity={0.85}
              onPress={handleSave}
              disabled={isSaving}
              style={[styles.saveButton, isSaving && styles.saveButtonDisabled]}
            >
              <Text style={styles.saveButtonText}>
                {isSaving ? t('medications:form.saving') : t('medications:form.saveButton')}
              </Text>
            </TouchableOpacity>
          </View>
        </View>
      </KeyboardAvoidingView>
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
  cycleCard: {
    backgroundColor: '#FAF5FF',
    borderRadius: 18,
    padding: 14,
    borderWidth: 1,
    borderColor: '#E9D8FD',
    marginBottom: 14,
    gap: 10,
  },
  cycleTitle: {
    fontSize: 13,
    fontWeight: '700',
    color: '#5B21B6',
  },
  cycleSubGroup: {
    gap: 6,
  },
  dateInputRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  dateTextInput: {
    flex: 1,
  },
  calendarToggleBtn: {
    width: 46,
    height: 46,
    borderRadius: 14,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#DDD6FE',
    alignItems: 'center',
    justifyContent: 'center',
  },
  calendarToggleBtnActive: {
    backgroundColor: '#7B61FF',
    borderColor: '#7B61FF',
  },
  miniCalendar: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 10,
    borderWidth: 1,
    borderColor: '#E9D8FD',
    marginTop: 4,
  },
  miniCalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 8,
  },
  miniCalNavBtn: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: '#F3E8FF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  miniCalNavBtnDisabled: {
    backgroundColor: '#F1F5F9',
  },
  miniCalMonthTitle: {
    fontSize: 13,
    fontWeight: '700',
    color: '#1E293B',
  },
  miniCalWeekRow: {
    flexDirection: 'row',
    marginBottom: 4,
  },
  miniCalWeekText: {
    flex: 1,
    textAlign: 'center',
    fontSize: 10,
    fontWeight: '700',
    color: '#64748B',
  },
  miniCalGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
  },
  miniCalCell: {
    width: '14.285%',
    aspectRatio: 1,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 10,
  },
  miniCalCellToday: {
    borderWidth: 1,
    borderColor: '#7B61FF',
    backgroundColor: '#FAF5FF',
  },
  miniCalCellSelected: {
    backgroundColor: '#7B61FF',
  },
  miniCalDayText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#1E293B',
  },
  miniCalDayDisabled: {
    color: '#CBD5E1',
  },
  miniCalDaySelected: {
    color: '#FFFFFF',
    fontWeight: '700',
  },
  quickDateRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
    marginTop: 2,
  },
  quickDateChip: {
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#DDD6FE',
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 12,
  },
  quickDateChipText: {
    fontSize: 11,
    fontWeight: '600',
    color: '#6D28D9',
  },
  quickDateClearChip: {
    borderColor: '#CBD5E1',
  },
  quickDateClearText: {
    fontSize: 11,
    fontWeight: '600',
    color: '#64748B',
  },
  phaseRow: {
    flexDirection: 'row',
    gap: 8,
  },
  phaseChip: {
    flex: 1,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    paddingVertical: 10,
    paddingHorizontal: 12,
    borderRadius: 14,
    alignItems: 'center',
  },
  phaseChipSelected: {
    backgroundColor: '#7B61FF',
    borderColor: '#7B61FF',
  },
  phaseChipText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#475569',
  },
  phaseChipTextSelected: {
    color: '#FFFFFF',
  },
  durationRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  durationInput: {
    flex: 1,
  },
  unitToggle: {
    flexDirection: 'row',
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    padding: 3,
  },
  unitBtn: {
    paddingHorizontal: 10,
    paddingVertical: 8,
    borderRadius: 10,
  },
  unitBtnActive: {
    backgroundColor: '#7B61FF',
  },
  unitBtnText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#64748B',
  },
  unitBtnTextActive: {
    color: '#FFFFFF',
  },
});
