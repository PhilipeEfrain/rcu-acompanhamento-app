import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Keyboard,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { useTranslation } from 'react-i18next';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useSymptomStore } from '../store/useSymptomStore';
import { DailyHeader } from '../components/daily-log/DailyHeader';
import { DailyTimeline } from '../components/daily-log/DailyTimeline';
import { TimePickerInput } from '../components/daily-log/TimePickerInput';
import { RepeatLastLogChip } from '../components/daily-log/RepeatLastLogChip';
import { RepeatLogModal } from '../components/daily-log/RepeatLogModal';
import { OutputTypeSelector } from '../components/daily-log/OutputTypeSelector';
import { BristolPicker } from '../components/daily-log/BristolPicker';
import { BristolGuideBottomSheet } from '../components/daily-log/BristolGuideBottomSheet';
import { BloodPresencePicker } from '../components/daily-log/BloodPresencePicker';
import { PainScaleSlider } from '../components/daily-log/PainScaleSlider';
import { NotesInput } from '../components/daily-log/NotesInput';
import { ClinicalExtrasAccordion } from '../components/daily-log/ClinicalExtrasAccordion';
import { SystemicSymptomsSelector } from '../components/daily-log/SystemicSymptomsSelector';
import { CrisisFeedbackBottomSheet } from '../components/feedback/CrisisFeedbackBottomSheet';
import { EmotionalSupportCard } from '../components/feedback/EmotionalSupportCard';
import { DailyMedicationTracker } from '../components/medications/DailyMedicationTracker';
import { MedicationModal } from '../components/medications/MedicationModal';
import { MedicationManagerBottomSheet } from '../components/medications/MedicationManagerBottomSheet';
import { useMedicationStore } from '../store/useMedicationStore';
import { AlertTriangle, HeartPulse, CheckCircle2, X } from 'lucide-react-native';

interface DailyLogScreenProps {
  onNavigateToHistory?: () => void;
}

export const DailyLogScreen: React.FC<DailyLogScreenProps> = ({ onNavigateToHistory }) => {
  const { t } = useTranslation(['dailyLog', 'common', 'medications']);
  const insets = useSafeAreaInsets();
  const [isRepeatModalOpen, setIsRepeatModalOpen] = useState(false);

  const {
    selectedDate,
    editingEntryId,
    time,
    outputType,
    bristolType,
    bloodPresence,
    painLevel,
    notes,
    stressLevel,
    hasClots,
    mucusPresence,
    urgencyLevel,
    hasFever,
    hasDizziness,
    hasExtremeFatigue,
    hasTachycardia,
    isFormOpen,
    isSaving,
    activeFeedback,
    showFeedbackModal,
    dayLogs,
    latestGlobalLog,
    dailySummary,
    setTime,
    setOutputType,
    setBristolType,
    setBloodPresence,
    setPainLevel,
    setNotes,
    setStressLevel,
    setHasClots,
    setMucusPresence,
    setUrgencyLevel,
    toggleFever,
    toggleDizziness,
    toggleExtremeFatigue,
    toggleTachycardia,
    startNewEntry,
    startEditEntry,
    cloneEntry,
    cancelForm,
    deleteEntry,
    loadDateData,
    resetToToday,
    submitDailyLog,
    submitClonedEntry,
    closeFeedbackModal,
  } = useSymptomStore();

  const {
    medications,
    dailyItems,
    overdueCount,
    latestOverdueDate,
    isModalOpen,
    isManagerOpen,
    editingMedication,
    loadMedications,
    loadDailyItems,
    toggleTaken,
    saveMedication,
    toggleActive,
    deleteMedication,
    openNewModal,
    openEditModal,
    closeModal,
    openManager,
    closeManager,
  } = useMedicationStore();

  const [isBristolGuideOpen, setIsBristolGuideOpen] = useState(false);
  const scrollViewRef = useRef<React.ComponentRef<typeof ScrollView>>(null);
  const isNotesFocusedRef = useRef(false);
  const scrollToNotesTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const scrollToNotes = useCallback((delay = 120) => {
    if (scrollToNotesTimeoutRef.current) {
      clearTimeout(scrollToNotesTimeoutRef.current);
    }
    scrollToNotesTimeoutRef.current = setTimeout(() => {
      scrollViewRef.current?.scrollToEnd({ animated: true });
    }, delay);
  }, []);

  useEffect(() => {
    const showEvent = Platform.OS === 'ios' ? 'keyboardWillShow' : 'keyboardDidShow';
    const keyboardShowSub = Keyboard.addListener(showEvent, () => {
      if (isNotesFocusedRef.current) {
        scrollToNotes(50);
      }
    });

    return () => {
      keyboardShowSub.remove();
      if (scrollToNotesTimeoutRef.current) {
        clearTimeout(scrollToNotesTimeoutRef.current);
      }
    };
  }, [scrollToNotes]);

  const handleNotesFocus = useCallback(() => {
    isNotesFocusedRef.current = true;
    scrollToNotes(150);
  }, [scrollToNotes]);

  const handleNotesBlur = useCallback(() => {
    isNotesFocusedRef.current = false;
  }, []);

  const handleNotesContentSizeChange = useCallback(() => {
    if (isNotesFocusedRef.current) {
      scrollToNotes(50);
    }
  }, [scrollToNotes]);

  useEffect(() => {
    loadDateData(selectedDate);
    loadMedications();
    loadDailyItems(selectedDate);
  }, [loadDateData, loadMedications, loadDailyItems, selectedDate]);

  const handleSubmit = async () => {
    try {
      await submitDailyLog();
    } catch (error) {
      const message = error instanceof Error ? error.message : t('dailyLog:actions.saving');
      Alert.alert(t('common:error'), message);
    }
  };

  const isEditing = Boolean(editingEntryId);
  const lastLog = dayLogs.length > 0 ? dayLogs[dayLogs.length - 1] : latestGlobalLog;

  return (
    <View style={styles.container}>
      <KeyboardAvoidingView
        style={styles.keyboardContainer}
        behavior="padding"
        keyboardVerticalOffset={insets.top}
      >
        <ScrollView
          ref={scrollViewRef}
          style={styles.scrollView}
          contentContainerStyle={[
            styles.scrollContent,
            {
              paddingTop: 8,
              paddingBottom: 28,
            },
          ]}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode={Platform.OS === 'ios' ? 'interactive' : 'on-drag'}
        >
          {/* Header */}
          <DailyHeader
            dateString={selectedDate}
            isFormOpen={isFormOpen}
            isExistingLog={isEditing}
            timeString={time}
            onResetToToday={resetToToday}
            onCancelForm={cancelForm}
          />

          {!isFormOpen ? (
            /* Timeline View (List of today's episodes & Care Support) */
            <View>
              {overdueCount > 0 && (
                <View style={styles.overdueBanner}>
                  <View style={styles.overdueBannerHeader}>
                    <AlertTriangle size={16} color="#B45309" />
                    <Text style={styles.overdueBannerTitle}>
                      {t('medications:overdue.bannerTitle', { count: overdueCount })}
                    </Text>
                  </View>
                  <Text style={styles.overdueBannerDesc}>
                    {t('medications:overdue.bannerDesc', {
                      date: latestOverdueDate || selectedDate,
                    })}
                  </Text>
                  {onNavigateToHistory && (
                    <TouchableOpacity
                      style={styles.overdueBannerBtn}
                      onPress={onNavigateToHistory}
                      activeOpacity={0.8}
                    >
                      <Text style={styles.overdueBannerBtnText}>
                        {t('medications:overdue.reviewButton')}
                      </Text>
                    </TouchableOpacity>
                  )}
                </View>
              )}
              <DailyTimeline
                date={selectedDate}
                logs={dayLogs}
                summary={dailySummary}
                onAddNew={() => startNewEntry(selectedDate)}
                onEdit={startEditEntry}
                onDelete={deleteEntry}
              />
              <DailyMedicationTracker
                date={selectedDate}
                items={dailyItems}
                onToggleTaken={(id, doseIndex, scheduledTime) =>
                  toggleTaken(id, selectedDate, doseIndex, scheduledTime)
                }
                onOpenManager={openManager}
                onAddNew={openNewModal}
                style={{ marginHorizontal: 20, marginBottom: 20 }}
              />
              <EmotionalSupportCard />
            </View>
          ) : (
            /* Form View (Single episode check-in / edit) */
            <View style={styles.formContainer}>
              <TimePickerInput time={time} onChangeTime={setTime} />

              {!isEditing && lastLog && (
                <RepeatLastLogChip
                  lastLog={lastLog}
                  onPress={() => setIsRepeatModalOpen(true)}
                />
              )}

              <OutputTypeSelector
                selectedType={outputType}
                onSelectType={setOutputType}
              />

              {outputType === 'feces' && (
                <>
                  <BristolPicker
                    selectedType={bristolType}
                    onSelectType={setBristolType}
                    onOpenGuide={() => setIsBristolGuideOpen(true)}
                  />

                  <BloodPresencePicker
                    selectedPresence={bloodPresence}
                    onSelectPresence={setBloodPresence}
                  />
                </>
              )}

              <PainScaleSlider
                painLevel={painLevel}
                onSelectPainLevel={setPainLevel}
              />

              {/* Systemic Alarm Symptoms (Issue #18) */}
              <SystemicSymptomsSelector
                hasFever={hasFever}
                hasDizziness={hasDizziness}
                hasExtremeFatigue={hasExtremeFatigue}
                hasTachycardia={hasTachycardia}
                onToggleFever={toggleFever}
                onToggleDizziness={toggleDizziness}
                onToggleExtremeFatigue={toggleExtremeFatigue}
                onToggleTachycardia={toggleTachycardia}
              />

              {/* Extended Biomarkers Accordion (Issue #9) */}
              <ClinicalExtrasAccordion
                stressLevel={stressLevel}
                hasClots={hasClots}
                mucusPresence={mucusPresence}
                urgencyLevel={urgencyLevel}
                onSelectStressLevel={setStressLevel}
                onSelectHasClots={setHasClots}
                onSelectMucusPresence={setMucusPresence}
                onSelectUrgencyLevel={setUrgencyLevel}
              />

              <NotesInput
                notes={notes}
                onChangeNotes={setNotes}
                onFocus={handleNotesFocus}
                onBlur={handleNotesBlur}
                onContentSizeChange={handleNotesContentSizeChange}
              />

              <View style={styles.submitContainer}>
                <TouchableOpacity
                  activeOpacity={0.8}
                  onPress={handleSubmit}
                  disabled={isSaving}
                  style={[
                    styles.submitButton,
                    isEditing && styles.updateButton,
                    isSaving && styles.submitButtonDisabled,
                  ]}
                >
                  {isSaving ? (
                    <ActivityIndicator color="#FFFFFF" />
                  ) : (
                    <View style={styles.buttonContent}>
                      {isEditing ? (
                        <CheckCircle2 size={20} color="#FFFFFF" />
                      ) : (
                        <HeartPulse size={20} color="#FFFFFF" />
                      )}
                      <Text style={styles.submitButtonText}>
                        {isEditing
                          ? t('dailyLog:actions.update')
                          : t('dailyLog:actions.submit')}
                      </Text>
                    </View>
                  )}
                </TouchableOpacity>

                <TouchableOpacity
                  activeOpacity={0.7}
                  onPress={cancelForm}
                  style={styles.cancelButton}
                >
                  <X size={16} color="#6B7280" />
                  <Text style={styles.cancelButtonText}>{t('dailyLog:cancelEdit')}</Text>
                </TouchableOpacity>
              </View>
            </View>
          )}
        </ScrollView>

        <RepeatLogModal
          visible={isRepeatModalOpen}
          lastLog={lastLog}
          currentTime={time}
          isSaving={isSaving}
          onClose={() => setIsRepeatModalOpen(false)}
          onSaveDirectly={async () => {
            if (lastLog) {
              try {
                await submitClonedEntry(lastLog);
                setIsRepeatModalOpen(false);
              } catch (error) {
                const message = error instanceof Error ? error.message : t('dailyLog:actions.saving');
                Alert.alert(t('common:error'), message);
              }
            }
          }}
          onContinueEditing={() => {
            if (lastLog) {
              cloneEntry(lastLog);
              setIsRepeatModalOpen(false);
            }
          }}
        />

        <BristolGuideBottomSheet
          visible={isBristolGuideOpen}
          selectedType={bristolType}
          onSelectType={setBristolType}
          onClose={() => setIsBristolGuideOpen(false)}
        />

        <CrisisFeedbackBottomSheet
          visible={showFeedbackModal}
          feedback={activeFeedback}
          onDismiss={closeFeedbackModal}
        />

        <MedicationManagerBottomSheet
          visible={isManagerOpen && !isModalOpen}
          medications={medications}
          onAddNew={openNewModal}
          onEdit={openEditModal}
          onToggleActive={toggleActive}
          onDelete={deleteMedication}
          onClose={closeManager}
        />

        <MedicationModal
          visible={isModalOpen}
          medication={editingMedication}
          onSave={saveMedication}
          onClose={closeModal}
        />
      </KeyboardAvoidingView>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#F8F9FE',
  },
  keyboardContainer: {
    flex: 1,
  },
  scrollView: {
    flex: 1,
  },
  scrollContent: {
    paddingHorizontal: 0,
  },
  formContainer: {
    marginTop: 4,
  },
  submitContainer: {
    marginTop: 16,
    paddingHorizontal: 20,
    gap: 10,
  },
  submitButton: {
    backgroundColor: '#7B61FF',
    height: 56,
    borderRadius: 24,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#7B61FF',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.25,
    shadowRadius: 12,
    elevation: 4,
  },
  updateButton: {
    backgroundColor: '#8E63B8',
    shadowColor: '#8E63B8',
  },
  submitButtonDisabled: {
    opacity: 0.6,
  },
  buttonContent: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  submitButtonText: {
    fontSize: 16,
    fontWeight: '700',
    color: '#FFFFFF',
  },
  cancelButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#FAF5FF',
    height: 48,
    borderRadius: 20,
    gap: 8,
    borderWidth: 1,
    borderColor: '#E9D8FD',
  },
  cancelButtonText: {
    fontSize: 14,
    fontWeight: '600',
    color: '#6B7280',
  },
  overdueBanner: {
    marginHorizontal: 20,
    marginBottom: 14,
    backgroundColor: '#FFFBEB',
    borderWidth: 1,
    borderColor: '#FDE68A',
    borderRadius: 16,
    padding: 14,
    gap: 6,
  },
  overdueBannerHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  overdueBannerTitle: {
    flex: 1,
    fontSize: 13.5,
    fontWeight: '700',
    color: '#92400E',
  },
  overdueBannerDesc: {
    fontSize: 12,
    color: '#78350F',
    lineHeight: 17,
  },
  overdueBannerBtn: {
    alignSelf: 'flex-start',
    marginTop: 4,
    backgroundColor: '#D97706',
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 10,
  },
  overdueBannerBtnText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#FFFFFF',
  },
});
