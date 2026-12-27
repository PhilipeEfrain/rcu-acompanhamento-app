import React, { useState, useEffect, useCallback } from 'react';
import { StyleSheet, View, Text, ScrollView, RefreshControl, TouchableOpacity } from 'react-native';
import { useTranslation } from 'react-i18next';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ShieldAlert, Sparkles, AlertCircle, Activity, FileSpreadsheet, CalendarCheck, Check, X } from 'lucide-react-native';
import { symptomRepository, MonthlyStats } from '../storage/symptomRepository';
import { medicationRepository } from '../storage/medicationRepository';
import { DailySymptomEntry } from '../domain/health/types';
import { DailyMedicationDoseItem } from '../domain/medications/types';
import { evaluateOverdueAndCompletedDates } from '../domain/medications/scheduleUtils';
import { FloCalendar } from '../components/history/FloCalendar';
import { DayDetailCard } from '../components/history/DayDetailCard';
import { EmotionalSupportCard } from '../components/feedback/EmotionalSupportCard';
import { ExportPdfBottomSheet } from '../components/history/ExportPdfBottomSheet';
import { SymptomTrendChart } from '../components/history/SymptomTrendChart';
import { MedicationManagerBottomSheet } from '../components/medications/MedicationManagerBottomSheet';
import { MedicationModal } from '../components/medications/MedicationModal';
import { useSymptomStore } from '../store/useSymptomStore';
import { useMedicationStore } from '../store/useMedicationStore';
import { getLocalDateString } from '../domain/health/dateUtils';

interface HistoryScreenProps {
  onNavigateToToday: () => void;
}

export const HistoryScreen: React.FC<HistoryScreenProps> = ({ onNavigateToToday }) => {
  const { t } = useTranslation(['history', 'clinicalReport', 'medications']);
  const insets = useSafeAreaInsets();
  const {
    medications,
    isModalOpen,
    isManagerOpen,
    editingMedication,
    loadMedications,
    saveMedication,
    toggleActive,
    deleteMedication,
    openNewModal,
    openEditModal,
    closeModal,
    openManager,
    closeManager,
  } = useMedicationStore();
  const [currentDate, setCurrentDate] = useState(new Date());
  const [selectedDate, setSelectedDate] = useState(() => getLocalDateString());
  const [monthlyLogs, setMonthlyLogs] = useState<DailySymptomEntry[]>([]);
  const [selectedDayLogs, setSelectedDayLogs] = useState<DailySymptomEntry[]>([]);
  const [selectedDayRoutineItems, setSelectedDayRoutineItems] = useState<DailyMedicationDoseItem[]>([]);
  const [routineCompletedDates, setRoutineCompletedDates] = useState<Set<string>>(new Set());
  const [routineOverdueDates, setRoutineOverdueDates] = useState<Set<string>>(new Set());
  const [isExportOpen, setIsExportOpen] = useState(false);
  const [stats, setStats] = useState<MonthlyStats>({
    totalLoggedMovements: 0,
    totalDaysRecorded: 0,
    remissionDays: 0,
    mildDays: 0,
    flareDays: 0,
  });
  const [refreshing, setRefreshing] = useState(false);

  const loadMonthData = useCallback(async (date: Date) => {
    const year = date.getFullYear();
    const month = date.getMonth() + 1;

    try {
      const [logs, monthStats, allMeds, allMedLogs, dayRoutine] = await Promise.all([
        symptomRepository.getLogsForMonth(year, month),
        symptomRepository.getMonthStats(year, month),
        medicationRepository.getAllMedications(),
        medicationRepository.getAllMedicationLogs(),
        medicationRepository.getDailyItems(selectedDate),
      ]);

      setMonthlyLogs(logs);
      setStats(monthStats);
      setSelectedDayRoutineItems(dayRoutine);

      const summary = evaluateOverdueAndCompletedDates(allMeds, allMedLogs);
      setRoutineCompletedDates(summary.completedDates);
      setRoutineOverdueDates(summary.overdueDates);

      // Filter logs for currently selected date
      const activeLogs = logs.filter((l) => l.date === selectedDate);
      setSelectedDayLogs(activeLogs);
    } catch {
      // Graceful fallback
    }
  }, [selectedDate]);

  useEffect(() => {
    loadMonthData(currentDate);
    loadMedications();
  }, [currentDate, loadMonthData, loadMedications]);

  // When selected date changes, filter logs and load routine items for that day
  useEffect(() => {
    const activeLogs = monthlyLogs.filter((l) => l.date === selectedDate);
    setSelectedDayLogs(activeLogs);
    medicationRepository
      .getDailyItems(selectedDate)
      .then(setSelectedDayRoutineItems)
      .catch(() => {});
  }, [selectedDate, monthlyLogs, medications]);

  const handlePrevMonth = () => {
    setCurrentDate((prev) => new Date(prev.getFullYear(), prev.getMonth() - 1, 1));
  };

  const handleNextMonth = () => {
    setCurrentDate((prev) => new Date(prev.getFullYear(), prev.getMonth() + 1, 1));
  };

  const onRefresh = async () => {
    setRefreshing(true);
    await Promise.all([loadMonthData(currentDate), loadMedications()]);
    setRefreshing(false);
  };

  const handleAddNewForDay = (date: string) => {
    useSymptomStore.getState().startNewEntry(date);
    onNavigateToToday();
  };

  const handleEditEntry = (entry: DailySymptomEntry) => {
    useSymptomStore.getState().startEditEntry(entry);
    onNavigateToToday();
  };

  const handleDeleteEntry = async (id: string) => {
    await useSymptomStore.getState().deleteEntry(id);
    await loadMonthData(currentDate);
  };

  const handleToggleRoutineItem = async (
    medicationId: string,
    doseIndex: number,
    scheduledTime?: string
  ) => {
    await useMedicationStore
      .getState()
      .toggleTaken(medicationId, selectedDate, doseIndex, scheduledTime);
    await loadMonthData(currentDate);
  };

  return (
    <View style={styles.container}>
      <ScrollView
        style={styles.scrollView}
        contentContainerStyle={[
          styles.contentContainer,
          {
            paddingTop: 12,
            paddingBottom: 28,
          },
        ]}
        showsVerticalScrollIndicator={false}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor="#8E63B8" />}
      >
        {/* Header with Export CTA */}
        <View style={styles.header}>
          <View style={styles.headerTopRow}>
            <View style={styles.headerTitleBox}>
              <Text style={styles.title}>{t('history:title')}</Text>
              <Text style={styles.subtitle}>{t('history:subtitle')}</Text>
            </View>
            <TouchableOpacity
              activeOpacity={0.8}
              onPress={() => setIsExportOpen(true)}
              style={styles.exportButton}
            >
              <FileSpreadsheet size={16} color="#7B61FF" />
              <Text style={styles.exportButtonText}>
                {t('clinicalReport:title')}
              </Text>
            </TouchableOpacity>
          </View>
        </View>

        {/* Monthly Summary Cards */}
        <View style={styles.summaryContainer}>
          <View style={[styles.summaryCard, { backgroundColor: '#E6F9F0' }]}>
            <View style={styles.summaryIconBox}>
              <Sparkles size={15} color="#276749" />
            </View>
            <Text style={[styles.summaryCount, { color: '#276749' }]}>{stats.remissionDays}</Text>
            <Text style={[styles.summaryLabel, { color: '#276749' }]}>{t('remissionDays')}</Text>
          </View>

          <View style={[styles.summaryCard, { backgroundColor: '#FEF3C7' }]}>
            <View style={styles.summaryIconBox}>
              <AlertCircle size={15} color="#B45309" />
            </View>
            <Text style={[styles.summaryCount, { color: '#B45309' }]}>{stats.mildDays}</Text>
            <Text style={[styles.summaryLabel, { color: '#B45309' }]}>{t('mildDays')}</Text>
          </View>

          <View style={[styles.summaryCard, { backgroundColor: '#FEE2E2' }]}>
            <View style={styles.summaryIconBox}>
              <ShieldAlert size={15} color="#991B1B" />
            </View>
            <Text style={[styles.summaryCount, { color: '#991B1B' }]}>{stats.flareDays}</Text>
            <Text style={[styles.summaryLabel, { color: '#991B1B' }]}>{t('flareDays')}</Text>
          </View>

          <View style={[styles.summaryCard, { backgroundColor: '#FAF5FF' }]}>
            <View style={styles.summaryIconBox}>
              <Activity size={15} color="#8E63B8" />
            </View>
            <Text style={[styles.summaryCount, { color: '#8E63B8' }]}>{stats.totalLoggedMovements}</Text>
            <Text style={[styles.summaryLabel, { color: '#8E63B8' }]}>{t('totalMovements')}</Text>
          </View>
        </View>

        {/* Flo Calendar */}
        <FloCalendar
          currentDate={currentDate}
          selectedDate={selectedDate}
          logs={monthlyLogs}
          routineCompletedDates={routineCompletedDates}
          routineOverdueDates={routineOverdueDates}
          onSelectDate={setSelectedDate}
          onPrevMonth={handlePrevMonth}
          onNextMonth={handleNextMonth}
        />

        {/* Legend */}
        <View style={styles.legendCard}>
          <Text style={styles.legendTitle}>{t('legend.title')}</Text>
          <View style={styles.legendGrid}>
            <View style={styles.legendItem}>
              <View style={[styles.legendDot, { backgroundColor: '#48BB78' }]} />
              <Text style={styles.legendText}>{t('legend.remission')}</Text>
            </View>
            <View style={styles.legendItem}>
              <View style={[styles.legendDot, { backgroundColor: '#ED8936' }]} />
              <Text style={styles.legendText}>{t('legend.mild')}</Text>
            </View>
            <View style={styles.legendItem}>
              <View style={[styles.legendDot, { backgroundColor: '#D85A7F' }]} />
              <Text style={styles.legendText}>{t('legend.flare')}</Text>
            </View>
            <View style={styles.legendItem}>
              <View style={styles.legendCheckDot}>
                <Check size={8} color="#FFFFFF" strokeWidth={3} />
              </View>
              <Text style={styles.legendText}>{t('legend.routineCompleted')}</Text>
            </View>
            <View style={styles.legendItem}>
              <View style={styles.legendOverdueDot}>
                <X size={8} color="#FFFFFF" strokeWidth={3} />
              </View>
              <Text style={styles.legendText}>{t('legend.routineOverdue')}</Text>
            </View>
          </View>
        </View>

        {/* Daily Frequency & Severity Trend Chart */}
        <SymptomTrendChart
          logs={monthlyLogs}
          days={15}
          selectedDate={selectedDate}
          routineCompletedDates={routineCompletedDates}
          routineOverdueDates={routineOverdueDates}
          onSelectDate={setSelectedDate}
          style={{ marginBottom: 16 }}
        />

        {/* Selected Day Details with multiple bowel movement episodes */}
        <DayDetailCard
          date={selectedDate}
          logs={selectedDayLogs}
          routineItems={selectedDayRoutineItems}
          onToggleRoutineItem={handleToggleRoutineItem}
          onAddNewForDay={handleAddNewForDay}
          onEditEntry={handleEditEntry}
          onDeleteEntry={handleDeleteEntry}
        />

        {/* Routine Reminders / Lembretes da Rotina */}
        <View style={styles.routineCard}>
          <View style={styles.routineHeader}>
            <CalendarCheck size={20} color="#7B61FF" />
            <Text style={styles.routineTitle}>{t('medications:title')}</Text>
          </View>
          <Text style={styles.routineDesc}>{t('medications:subtitle')}</Text>

          <TouchableOpacity
            style={styles.routineActionRow}
            onPress={openManager}
            activeOpacity={0.7}
          >
            <View style={styles.routineActionInfo}>
              <Text style={styles.routineActionTitle}>
                {t('medications:manager.title')}
              </Text>
              <Text style={styles.routineActionSub}>
                {t('medications:manager.activeList', {
                  count: medications.filter((m) => m.active).length,
                })}
              </Text>
            </View>
            <CalendarCheck size={18} color="#7B61FF" />
          </TouchableOpacity>
        </View>

        {/* Emotional & Holistic Support Card (Issue #11) */}
        <EmotionalSupportCard unpadded style={{ marginVertical: 0 }} />
      </ScrollView>

      <ExportPdfBottomSheet
        visible={isExportOpen}
        onClose={() => setIsExportOpen(false)}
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
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#F8F9FE',
  },
  scrollView: {
    flex: 1,
  },
  contentContainer: {
    paddingHorizontal: 20,
  },
  header: {
    marginBottom: 20,
  },
  headerTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  headerTitleBox: {
    flex: 1,
  },
  exportButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: '#F3E8FF',
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#E9D8FD',
    flexShrink: 0,
  },
  exportButtonText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#7B61FF',
  },
  title: {
    fontSize: 26,
    fontWeight: '800',
    color: '#1E202B',
    letterSpacing: -0.5,
  },
  subtitle: {
    fontSize: 14,
    color: '#6B7280',
    marginTop: 4,
  },
  summaryContainer: {
    flexDirection: 'row',
    gap: 8,
    marginBottom: 18,
  },
  summaryCard: {
    flex: 1,
    borderRadius: 16,
    padding: 10,
    alignItems: 'center',
  },
  summaryIconBox: {
    marginBottom: 4,
  },
  summaryCount: {
    fontSize: 18,
    fontWeight: '800',
  },
  summaryLabel: {
    fontSize: 9,
    fontWeight: '700',
    textAlign: 'center',
    marginTop: 2,
    lineHeight: 12,
  },
  legendCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 18,
    padding: 14,
    marginBottom: 16,
    shadowColor: '#8E63B8',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.04,
    shadowRadius: 8,
    elevation: 2,
  },
  legendTitle: {
    fontSize: 12,
    fontWeight: '700',
    color: '#8E94A0',
    textTransform: 'uppercase',
    letterSpacing: 0.5,
    marginBottom: 10,
  },
  legendGrid: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    flexWrap: 'wrap',
    gap: 8,
  },
  legendItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  legendDot: {
    width: 10,
    height: 10,
    borderRadius: 5,
  },
  legendCheckDot: {
    width: 13,
    height: 13,
    borderRadius: 6.5,
    backgroundColor: '#7B61FF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  legendOverdueDot: {
    width: 13,
    height: 13,
    borderRadius: 6.5,
    backgroundColor: '#EF4444',
    alignItems: 'center',
    justifyContent: 'center',
  },
  legendText: {
    fontSize: 12,
    color: '#4B5563',
    fontWeight: '500',
  },
  routineCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 20,
    padding: 18,
    marginTop: -8,
    marginBottom: 16,
    borderWidth: 1,
    borderColor: '#E8EAF0',
    shadowColor: '#8E63B8',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.04,
    shadowRadius: 8,
    elevation: 2,
  },
  routineHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 4,
  },
  routineTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: '#1E202B',
  },
  routineDesc: {
    fontSize: 13,
    color: '#6B7280',
    lineHeight: 19,
    marginBottom: 12,
  },
  routineActionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: '#F3F4F6',
  },
  routineActionInfo: {
    flex: 1,
    paddingRight: 12,
  },
  routineActionTitle: {
    fontSize: 15,
    fontWeight: '700',
    color: '#7B61FF',
  },
  routineActionSub: {
    fontSize: 12,
    color: '#6B7280',
    marginTop: 2,
  },
});
