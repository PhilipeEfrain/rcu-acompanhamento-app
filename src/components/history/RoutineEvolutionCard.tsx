import React, { useMemo, useState } from 'react';
import { ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { CalendarCheck, Sparkles } from 'lucide-react-native';
import { Medication } from '../../domain/medications/types';
import { DailySymptomEntry } from '../../domain/health/types';
import { calculateRoutineEvolution } from '../../domain/medications/evolutionCalculator';

interface RoutineEvolutionCardProps {
  medications: Medication[];
  allLogs: DailySymptomEntry[];
}

function formatDisplayDate(isoDate: string, useDayFirst: boolean): string {
  if (!useDayFirst) return isoDate;
  const parts = isoDate.split('-');
  if (parts.length !== 3) return isoDate;
  return `${parts[2]}/${parts[1]}/${parts[0]}`;
}

export const RoutineEvolutionCard: React.FC<RoutineEvolutionCardProps> = ({
  medications,
  allLogs,
}) => {
  const { t, i18n } = useTranslation(['history', 'medications']);
  const useDayFirst = !i18n.language.startsWith('en');

  const trackedMeds = useMemo(
    () => medications.filter((m) => Boolean(m.startDate)),
    [medications]
  );

  const [selectedMedId, setSelectedMedId] = useState<string | null>(null);

  const activeMed = useMemo(() => {
    if (trackedMeds.length === 0) return null;
    return trackedMeds.find((m) => m.id === selectedMedId) || trackedMeds[0];
  }, [trackedMeds, selectedMedId]);

  const evolution = useMemo(() => {
    if (!activeMed) return null;
    return calculateRoutineEvolution(activeMed, allLogs);
  }, [activeMed, allLogs]);

  if (!activeMed || !evolution) {
    return null;
  }

  const { progress, before, after, hasBeforeData, hasAfterData } = evolution;
  const phaseLabel = t(`medications:form.phases.${progress.phaseType}`);
  const progressText = progress.durationDays
    ? progress.isCompleted
      ? t('medications:progress.completed', { total: progress.durationDays })
      : t('medications:progress.dayOfTotal', {
          current: progress.currentDay,
          total: progress.durationDays,
        })
    : progress.daysElapsed === 0
      ? t('medications:progress.startedToday')
      : t('medications:progress.daysElapsed', { count: progress.daysElapsed });

  return (
    <View style={styles.card}>
      {/* Card Header */}
      <View style={styles.headerRow}>
        <View style={styles.iconCircle}>
          <CalendarCheck size={18} color="#7B61FF" />
        </View>
        <View style={styles.headerTextBox}>
          <Text style={styles.title}>{t('history:routineEvolution.title')}</Text>
          <Text style={styles.subtitle}>{t('history:routineEvolution.subtitle')}</Text>
        </View>
      </View>

      {/* Item Selector Tabs (when > 1 tracked item) */}
      {trackedMeds.length > 1 && (
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.tabsRow}
        >
          {trackedMeds.map((med) => {
            const isSelected = med.id === activeMed.id;
            return (
              <TouchableOpacity
                key={med.id}
                style={[styles.tabPill, isSelected && styles.tabPillActive]}
                onPress={() => setSelectedMedId(med.id)}
                activeOpacity={0.75}
              >
                <Text style={[styles.tabPillText, isSelected && styles.tabPillTextActive]}>
                  {med.name}
                </Text>
              </TouchableOpacity>
            );
          })}
        </ScrollView>
      )}

      {/* Selected Item Info & Phase Progress */}
      <View style={styles.itemSummaryBox}>
        <View style={styles.itemTopRow}>
          <Text style={styles.itemName}>
            {activeMed.name}
            {activeMed.dosage ? ` • ${activeMed.dosage}` : ''}
          </Text>
          <Text style={styles.startedOnText}>
            {t('history:routineEvolution.startedOn', {
              date: formatDisplayDate(progress.startDate, useDayFirst),
            })}
          </Text>
        </View>

        <View
          style={[
            styles.phasePill,
            progress.isCompleted && styles.phasePillCompleted,
          ]}
        >
          <Sparkles size={12} color={progress.isCompleted ? '#059669' : '#6D28D9'} />
          <Text
            style={[
              styles.phasePillText,
              progress.isCompleted && styles.phasePillTextCompleted,
            ]}
          >
            {progressText} • {phaseLabel}
          </Text>
        </View>

        {progress.progressPercent !== null && (
          <View style={styles.progressBarTrack}>
            <View
              style={[
                styles.progressBarFill,
                {
                  width: `${progress.progressPercent}%`,
                  backgroundColor: progress.isCompleted ? '#10B981' : '#7B61FF',
                },
              ]}
            />
          </View>
        )}
      </View>

      {/* Before vs After Comparison */}
      <View style={styles.comparisonGrid}>
        {/* Before Column */}
        <View style={styles.periodCol}>
          <Text style={styles.periodTitle}>{t('history:routineEvolution.beforeLabel')}</Text>
          {hasBeforeData ? (
            <>
              <Text style={styles.daysCountText}>
                {t('history:routineEvolution.recordedDays', { count: before.recordedDays })}
              </Text>
              <View style={styles.metricRow}>
                <Text style={styles.metricLabel}>
                  {t('history:routineEvolution.avgMovements')}
                </Text>
                <Text style={styles.metricValue}>{before.avgMovementsPerDay}</Text>
              </View>
              <View style={styles.metricRow}>
                <Text style={styles.metricLabel}>{t('history:routineEvolution.avgPain')}</Text>
                <Text style={styles.metricValue}>{before.avgPain}/10</Text>
              </View>
              <View style={styles.metricRow}>
                <Text style={styles.metricLabel}>{t('history:routineEvolution.stableDays')}</Text>
                <Text style={styles.metricValue}>{before.stableDaysPercent}%</Text>
              </View>
            </>
          ) : (
            <Text style={styles.emptyNotice}>{t('history:routineEvolution.noBeforeData')}</Text>
          )}
        </View>

        {/* After Column */}
        <View style={[styles.periodCol, styles.afterCol]}>
          <Text style={[styles.periodTitle, styles.afterTitle]}>
            {t('history:routineEvolution.afterLabel')}
          </Text>
          {hasAfterData ? (
            <>
              <Text style={styles.daysCountText}>
                {t('history:routineEvolution.recordedDays', { count: after.recordedDays })}
              </Text>
              <View style={styles.metricRow}>
                <Text style={styles.metricLabel}>
                  {t('history:routineEvolution.avgMovements')}
                </Text>
                <Text style={[styles.metricValue, styles.afterValue]}>
                  {after.avgMovementsPerDay}
                </Text>
              </View>
              <View style={styles.metricRow}>
                <Text style={styles.metricLabel}>{t('history:routineEvolution.avgPain')}</Text>
                <Text style={[styles.metricValue, styles.afterValue]}>{after.avgPain}/10</Text>
              </View>
              <View style={styles.metricRow}>
                <Text style={styles.metricLabel}>{t('history:routineEvolution.stableDays')}</Text>
                <Text style={[styles.metricValue, styles.stableValue]}>
                  {after.stableDaysPercent}%
                </Text>
              </View>
            </>
          ) : (
            <Text style={styles.emptyNotice}>{t('history:routineEvolution.noAfterData')}</Text>
          )}
        </View>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  card: {
    backgroundColor: '#FFFFFF',
    borderRadius: 20,
    padding: 16,
    marginBottom: 16,
    shadowColor: '#8E63B8',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.06,
    shadowRadius: 10,
    elevation: 2,
    gap: 12,
  },
  headerRow: {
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
  headerTextBox: {
    flex: 1,
  },
  title: {
    fontSize: 15,
    fontWeight: '700',
    color: '#1E202B',
  },
  subtitle: {
    fontSize: 12,
    color: '#64748B',
    marginTop: 1,
  },
  tabsRow: {
    gap: 8,
    paddingVertical: 2,
  },
  tabPill: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 14,
    backgroundColor: '#F1F5F9',
  },
  tabPillActive: {
    backgroundColor: '#7B61FF',
  },
  tabPillText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#475569',
  },
  tabPillTextActive: {
    color: '#FFFFFF',
  },
  itemSummaryBox: {
    backgroundColor: '#FAF5FF',
    borderRadius: 14,
    padding: 12,
    borderWidth: 1,
    borderColor: '#E9D8FD',
    gap: 8,
  },
  itemTopRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 4,
  },
  itemName: {
    fontSize: 13,
    fontWeight: '700',
    color: '#1E293B',
  },
  startedOnText: {
    fontSize: 11,
    fontWeight: '600',
    color: '#64748B',
  },
  phasePill: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    gap: 5,
    backgroundColor: '#F3E8FF',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 8,
  },
  phasePillCompleted: {
    backgroundColor: '#ECFDF5',
  },
  phasePillText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#6D28D9',
  },
  phasePillTextCompleted: {
    color: '#059669',
  },
  progressBarTrack: {
    height: 6,
    backgroundColor: '#E9D8FD',
    borderRadius: 3,
    overflow: 'hidden',
  },
  progressBarFill: {
    height: '100%',
    borderRadius: 3,
  },
  comparisonGrid: {
    flexDirection: 'row',
    gap: 10,
  },
  periodCol: {
    flex: 1,
    backgroundColor: '#F8FAFC',
    borderRadius: 14,
    padding: 12,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    gap: 6,
  },
  afterCol: {
    backgroundColor: '#F5F3FF',
    borderColor: '#DDD6FE',
  },
  periodTitle: {
    fontSize: 11,
    fontWeight: '700',
    color: '#475569',
    textTransform: 'uppercase',
    letterSpacing: 0.3,
  },
  afterTitle: {
    color: '#5B21B6',
  },
  daysCountText: {
    fontSize: 10,
    color: '#64748B',
    marginBottom: 2,
  },
  metricRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  metricLabel: {
    fontSize: 11,
    color: '#64748B',
  },
  metricValue: {
    fontSize: 12,
    fontWeight: '700',
    color: '#1E293B',
  },
  afterValue: {
    color: '#5B21B6',
  },
  stableValue: {
    color: '#059669',
  },
  emptyNotice: {
    fontSize: 11,
    color: '#64748B',
    fontStyle: 'italic',
    lineHeight: 15,
  },
});
