import assert from 'node:assert/strict';
import {
  MIN_ROUTINE_START_DATE,
  evaluateOverdueAndCompletedDates,
  getAnchorDate,
  getNextOccurrenceDates,
  isScheduledForDate,
  parseCustomInterval,
} from '../domain/medications/scheduleUtils';

function runScheduleTests() {
  console.log('\n=== [Schedule Utils Suite] Validando Agendamento, Atrasos & Limites ===');

  assert.equal(MIN_ROUTINE_START_DATE, '2025-01-01');
  assert.equal(
    getAnchorDate({ startDate: '2020-05-10', createdAt: Date.now() }),
    '2025-01-01'
  );
  assert.equal(
    getAnchorDate({ startDate: '2025-03-15', createdAt: Date.now() }),
    '2025-03-15'
  );

  // Custom interval parsing (pt-BR / en-US / es-ES)
  assert.deepEqual(parseCustomInterval('custom:A cada 6 semanas'), {
    interval: 6,
    unit: 'weeks',
  });
  assert.deepEqual(parseCustomInterval('custom:Every 3 days'), {
    interval: 3,
    unit: 'days',
  });
  assert.deepEqual(parseCustomInterval('custom:Cada 2 meses'), {
    interval: 2,
    unit: 'months',
  });

  const base = {
    startDate: '2026-12-01',
    createdAt: Date.parse('2026-12-01T08:00:00Z'),
  };

  // Every 4 weeks (28 days)
  assert.equal(
    isScheduledForDate({ ...base, frequency: 'every_four_weeks' }, '2026-12-01'),
    true
  );
  assert.equal(
    isScheduledForDate({ ...base, frequency: 'every_four_weeks' }, '2026-12-15'),
    false
  );
  assert.equal(
    isScheduledForDate({ ...base, frequency: 'every_four_weeks' }, '2026-12-29'),
    true
  );
  // Preserves days that already have a saved log
  assert.equal(
    isScheduledForDate({ ...base, frequency: 'every_four_weeks' }, '2026-12-15', true),
    true
  );

  // Custom 6 weeks & 2 months
  assert.equal(
    isScheduledForDate({ ...base, frequency: 'custom:A cada 6 semanas' }, '2027-01-12'),
    true
  );
  assert.equal(
    isScheduledForDate({ ...base, frequency: 'custom:A cada 6 semanas' }, '2027-01-05'),
    false
  );
  assert.equal(
    isScheduledForDate({ ...base, frequency: 'custom:A cada 2 meses' }, '2027-02-01'),
    true
  );
  assert.equal(
    isScheduledForDate({ ...base, frequency: 'custom:A cada 2 meses' }, '2027-01-01'),
    false
  );

  // Next occurrence dates
  assert.deepEqual(
    getNextOccurrenceDates({ ...base, frequency: 'weekly' }, '2026-12-01', 3),
    ['2026-12-01', '2026-12-08', '2026-12-15']
  );

  // Overdue & completed date detection
  const meds = [
    {
      id: 'med_1',
      name: 'Rotina Diaria',
      dosage: '1x',
      frequency: 'daily' as const,
      times: ['09:00'],
      startDate: '2026-12-23',
      active: true,
      createdAt: Date.parse('2026-12-23T09:00:00Z'),
    },
  ];
  const logs = [
    {
      id: 'mlog_1',
      medicationId: 'med_1',
      date: '2026-12-23',
      doseIndex: 0,
      status: 'taken' as const,
      takenAt: Date.parse('2026-12-23T09:05:00Z'),
    },
  ];
  const overdueRes = evaluateOverdueAndCompletedDates(meds, logs, '2026-12-26', 30);
  assert.equal(overdueRes.completedDates.has('2026-12-23'), true);
  assert.equal(overdueRes.overdueDates.has('2026-12-24'), true);
  assert.equal(overdueRes.overdueDates.has('2026-12-25'), true);
  assert.equal(overdueRes.overdueDates.has('2026-12-23'), false);
  assert.equal(overdueRes.overdueCount, 2);
  assert.equal(overdueRes.latestOverdueDate, '2026-12-25');

  // Lower bound 2025-01-01 clamp in overdue check
  const boundedRes = evaluateOverdueAndCompletedDates(
    [
      {
        id: 'med_old',
        name: 'Antigo',
        dosage: '1x',
        frequency: 'daily',
        times: ['08:00'],
        startDate: '2020-01-01',
        active: true,
        createdAt: Date.now(),
      },
    ],
    [],
    '2025-01-04'
  );
  assert.equal(boundedRes.overdueCount, 3);

  console.log('✔ Todos os testes de Schedule Utils (intervalos, atrasos e limites) passaram!');
}

runScheduleTests();
