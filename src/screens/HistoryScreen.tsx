import React, { useState, useEffect, useCallback } from 'react';
import { StyleSheet, View, Text, ScrollView, RefreshControl, TouchableOpacity } from 'react-native';
import { useTranslation } from 'react-i18next';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ShieldAlert, Sparkles, AlertCircle, Activity, FileSpreadsheet, Check } from 'lucide-react-native';
import { symptomRepository, MonthlyStats } from '../storage/symptomRepository';
import { medicationRepository } from '../storage/medicationRepository';
import { DailySymptomEntry } from '../domain/health/types';
import { Medication } from '../domain/medications/types';
import { shiftLocalDate } from '../domain/medications/evolutionCalculator';
import { FloCalendar } from '../components/history/FloCalendar';
import { DayDetailCard } from '../components/history/DayDetailCard';
import { EmotionalSupportCard } from '../components/feedback/EmotionalSupportCard';
import { ExportPdfBottomSheet } from '../components/history/ExportPdfBottomSheet';
import { SymptomTrendChart } from '../components/history/SymptomTrendChart';
import { RoutineEvolutionCard } from '../components/history/RoutineEvolutionCard';
import { useSymptomStore } from '../store/useSymptomStore';
import { getLocalDateString } from '../domain/health/dateUtils';

interface HistoryScreenProps {
  onNavigateToToday: () => void;
}

export const HistoryScreen: React.FC<HistoryScreenProps> = ({ onNavigateToToday }) => {
  const { t } = useTranslation(['history', 'clinicalReport']);
  const insets = useSafeAreaInsets();
  const [currentDate, setCurrentDate] = useState(new Date());
  const [selectedDate, setSelectedDate] = useState(() => getLocalDateString());
  const [monthlyLogs, setMonthlyLogs] = useState<DailySymptomEntry[]>([]);
  const [allLogs, setAllLogs] = useState<DailySymptomEntry[]>([]);
  const [medications, setMedications] = useState<Medication[]>([]);
  const [routineDates, setRoutineDates] = useState<Set<string>>(() => new Set());
  const [selectedDayLogs, setSelectedDayLogs] = useState<DailySymptomEntry[]>([]);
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
      const [logs, monthStats, fullLogs, meds, takenDates] = await Promise.all([
        symptomRepository.getLogsForMonth(year, month),
        symptomRepository.getMonthStats(year, month),
        symptomRepository.getAllLogs(),
        medicationRepository.getAllMedications(),
        medicationRepository.getTakenDatesForMonth(year, month),
      ]);

      setMonthlyLogs(logs);
      setStats(monthStats);
      setAllLogs(fullLogs);
      setMedications(meds);

      // Build set of dates with routine taken logs OR active cycle coverage in this month
      const datesSet = new Set<string>(takenDates);
      const todayStr = getLocalDateString();
      const daysInMonth = new Date(year, month, 0).getDate();
      const monthStr = month < 10 ? `0${month}` : `${month}`;

      const activeTrackedMeds = meds.filter((m) => m.active && Boolean(m.startDate));
      for (const med of activeTrackedMeds) {
        if (!med.startDate) continue;
        const cycleEnd =
          med.durationDays && med.durationDays > 0
            ? shiftLocalDate(med.startDate, med.durationDays - 1)
            : todayStr;
        const effectiveEnd = cycleEnd < todayStr ? cycleEnd : todayStr;

        for (let d = 1; d <= daysInMonth; d++) {
          const dayStr = d < 10 ? `0${d}` : `${d}`;
          const iso = `${year}-${monthStr}-${dayStr}`;
          if (iso >= med.startDate && iso <= effectiveEnd) {
            datesSet.add(iso);
          }
        }
      }
      setRoutineDates(datesSet);

      // Filter logs for currently selected date
      const activeLogs = logs.filter((l) => l.date === selectedDate);
      setSelectedDayLogs(activeLogs);
    } catch {
      // Graceful fallback
    }
  }, [selectedDate]);

  useEffect(() => {
    loadMonthData(currentDate);
  }, [currentDate, loadMonthData]);

  // When selected date changes, filter logs for that day
  useEffect(() => {
    const activeLogs = monthlyLogs.filter((l) => l.date === selectedDate);
    setSelectedDayLogs(activeLogs);
  }, [selectedDate, monthlyLogs]);

  const handlePrevMonth = () => {
    setCurrentDate((prev) => new Date(prev.getFullYear(), prev.getMonth() - 1, 1));
  };

  const handleNextMonth = () => {
    setCurrentDate((prev) => new Date(prev.getFullYear(), prev.getMonth() + 1, 1));
  };

  const onRefresh = async () => {
    setRefreshing(true);
    await loadMonthData(currentDate);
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
          routineDates={routineDates}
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
              <Text style={styles.legendText}>{t('legend.routineTaken')}</Text>
            </View>
          </View>
        </View>

        {/* Daily Frequency & Severity Trend Chart */}
        <SymptomTrendChart
          logs={monthlyLogs}
          days={15}
          selectedDate={selectedDate}
          onSelectDate={setSelectedDate}
          style={{ marginBottom: 16 }}
        />

        {/* Routine Cycles & Before vs After Evolution Card */}
        <RoutineEvolutionCard medications={medications} allLogs={allLogs} />

        {/* Selected Day Details with multiple bowel movement episodes */}
        <DayDetailCard
          date={selectedDate}
          logs={selectedDayLogs}
          onAddNewForDay={handleAddNewForDay}
          onEditEntry={handleEditEntry}
          onDeleteEntry={handleDeleteEntry}
        />

        {/* Emotional & Holistic Support Card (Issue #11) */}
        <EmotionalSupportCard unpadded style={{ marginTop: 16 }} />
      </ScrollView>

      <ExportPdfBottomSheet
        visible={isExportOpen}
        onClose={() => setIsExportOpen(false)}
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
    borderRadius: 7,
    backgroundColor: '#7B61FF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  legendText: {
    fontSize: 12,
    color: '#4B5563',
    fontWeight: '500',
  },
});
