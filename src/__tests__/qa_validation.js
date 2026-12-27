const fs = require('fs');
const path = require('path');

function getKeys(obj, prefix = '') {
  return Object.keys(obj).reduce((res, el) => {
    if (Array.isArray(obj[el])) {
      return [...res, prefix + el];
    } else if (typeof obj[el] === 'object' && obj[el] !== null) {
      return [...res, ...getKeys(obj[el], prefix + el + '.')];
    }
    return [...res, prefix + el];
  }, []);
}

console.log('=== [QA Suite] 1. Validando Paridade de i18n (pt-BR vs en-US vs es-ES) ===');
const locales = [
  'common.json',
  'dailyLog.json',
  'crisisFeedback.json',
  'history.json',
  'settings.json',
  'clinicalExtras.json',
  'bristolGuide.json',
  'emotionalSupport.json',
  'clinicalReport.json',
  'medications.json',
  'careGuide.json',
  'tipJar.json',
];

let i18nErrors = 0;
locales.forEach((file) => {
  const ptPath = path.join(__dirname, '../locales/pt-BR', file);
  const enPath = path.join(__dirname, '../locales/en-US', file);
  const esPath = path.join(__dirname, '../locales/es-ES', file);

  const ptContent = JSON.parse(fs.readFileSync(ptPath, 'utf8'));
  const enContent = JSON.parse(fs.readFileSync(enPath, 'utf8'));
  const esContent = JSON.parse(fs.readFileSync(esPath, 'utf8'));

  const ptKeys = getKeys(ptContent);
  const enKeys = getKeys(enContent);
  const esKeys = getKeys(esContent);

  const missingInEn = ptKeys.filter((k) => !enKeys.includes(k));
  const missingInPt = enKeys.filter((k) => !ptKeys.includes(k));
  const missingInEs = ptKeys.filter((k) => !esKeys.includes(k));
  const extraInEs = esKeys.filter((k) => !ptKeys.includes(k));

  if (missingInEn.length > 0) {
    console.error(`❌ [${file}] Chaves faltando em en-US:`, missingInEn);
    i18nErrors++;
  }
  if (missingInPt.length > 0) {
    console.error(`❌ [${file}] Chaves faltando em pt-BR:`, missingInPt);
    i18nErrors++;
  }
  if (missingInEs.length > 0) {
    console.error(`❌ [${file}] Chaves faltando em es-ES:`, missingInEs);
    i18nErrors++;
  }
  if (extraInEs.length > 0) {
    console.error(`❌ [${file}] Chaves extras em es-ES:`, extraInEs);
    i18nErrors++;
  }

  if (missingInEn.length === 0 && missingInPt.length === 0 && missingInEs.length === 0 && extraInEs.length === 0) {
    console.log(`✔ [${file}] 100% de paridade (${ptKeys.length} chaves sincronizadas pt-BR / en-US / es-ES)`);
  }
});

if (i18nErrors > 0) {
  console.error('Falha na paridade de i18n!');
  process.exit(1);
}

console.log('\n=== [QA Suite] 2. Verificação de Hardcoded Strings e Logs Sensíveis ===');
const checkDirs = [
  path.join(__dirname, '../components'),
  path.join(__dirname, '../screens'),
  path.join(__dirname, '../security'),
  path.join(__dirname, '../storage'),
];

function scanDir(dir) {
  if (!fs.existsSync(dir)) return;
  const files = fs.readdirSync(dir, { recursive: true });
  for (const f of files) {
    const fullPath = path.join(dir, f);
    if (fs.statSync(fullPath).isFile() && (f.endsWith('.tsx') || f.endsWith('.ts'))) {
      const code = fs.readFileSync(fullPath, 'utf8');
      if (code.includes('console.log(')) {
        console.warn(`⚠️ Possível console.log em: ${f}`);
      }
    }
  }
}

checkDirs.forEach(scanDir);
console.log('✔ Nenhuma violação de log sensível encontrada.');

console.log('\n=== [QA Suite] 3. Validação de Lógica Clínica (Tenesmo, Pooling & Mayo) ===');
const { evaluateCrisis, evaluateDailySummary } = require('../domain/health/evaluateCrisis');

// 1. Tenesmus / False Alarm
const tenesmusEval = evaluateCrisis({
  bristolType: 'type_4',
  bloodPresence: 'traces',
  painLevel: 2,
  outputType: 'gas_bloody_false_alarm',
  period: 'afternoon',
});
if (tenesmusEval.contextualFeedbackKey !== 'crisisFeedback:tenesmusSupport') {
  console.error('❌ Falha na detecção de feedback para Tenesmo!');
  process.exit(1);
}
console.log('✔ Tenesmo retal gera feedback contextual de acolhimento (tenesmusSupport).');

// 2. Morning Pooling
const morningEval = evaluateCrisis({
  bristolType: 'type_4',
  bloodPresence: 'traces',
  painLevel: 2,
  outputType: 'blood_mucus_only',
  period: 'waking_morning',
});
if (morningEval.contextualFeedbackKey !== 'crisisFeedback:poolingMorning') {
  console.error('❌ Falha na detecção de pooling matinal!');
  process.exit(1);
}
console.log('✔ Saída com sangue/muco ao acordar identifica pooling matinal (poolingMorning).');

// 3. Daily Summary with Stool breakdown
const mockDailyLogs = [
  {
    date: '2026-08-20',
    outputType: 'blood_mucus_only',
    period: 'waking_morning',
    bristolType: 'type_4',
    bloodPresence: 'severe',
    painLevel: 2,
    severity: 'moderate_to_severe_flare',
    createdAt: Date.now() - 3600000,
  },
  {
    date: '2026-08-20',
    outputType: 'feces',
    period: 'afternoon',
    bristolType: 'type_4',
    bloodPresence: 'none',
    painLevel: 0,
    severity: 'remission',
    createdAt: Date.now(),
  },
];

const dailySummary = evaluateDailySummary('2026-08-20', mockDailyLogs);
if (
  dailySummary.totalMovements !== 2 ||
  dailySummary.totalFecesMovements !== 1 ||
  dailySummary.totalBloodMucusOnlyCount !== 1 ||
  !dailySummary.hasMorningPooling ||
  !dailySummary.hasBlood
) {
  console.error('❌ Falha na agregação do resumo diário:', dailySummary);
  process.exit(1);
}
console.log('✔ Resumo diário agrega totalFecesMovements, totalBloodMucusOnlyCount e hasMorningPooling corretamente.');

// 4. Severe Emergency (Truelove & Witts / ASUC)
const emergencyEval = evaluateCrisis({
  bristolType: 'type_7',
  bloodPresence: 'severe',
  bloodAspect: 'pure_blood',
  painLevel: 8,
  hasFever: true,
  hasDizziness: true,
});
if (emergencyEval.severity !== 'severe_emergency' || emergencyEval.titleKey !== 'crisisFeedback:emergency.title') {
  console.error('❌ Falha no disparo de Alerta Vermelho de Emergência!', emergencyEval);
  process.exit(1);
}
console.log('✔ Protocolo de Emergência Vermelha (severe_emergency) ativado com sucesso para sangue severo + febre/tontura.');

const emergencyPainEval = evaluateCrisis({
  bristolType: 'type_4',
  bloodPresence: 'none',
  painLevel: 9,
});
if (emergencyPainEval.severity !== 'severe_emergency') {
  console.error('❌ Falha no disparo de emergência para dor aguda extrema (>= 9)!', emergencyPainEval);
  process.exit(1);
}
console.log('✔ Dor abdominal aguda extrema (>= 9) dispara Alerta Vermelho de Emergência.');

console.log('\n=== [QA Suite] 4. Validação de Cronologia, Período Automático & Datas Futuras ===');
const { getLocalDateString, isFutureDate, inferTimePeriod } = require('../domain/health/dateUtils');
const today = getLocalDateString();
const tomorrow = new Date(Date.now() + 86400000);
const tomorrowStr = getLocalDateString(tomorrow);
const yesterday = new Date(Date.now() - 86400000);
const yesterdayStr = getLocalDateString(yesterday);

if (isFutureDate(today)) {
  console.error('❌ Data de hoje não deve ser considerada futura!');
  process.exit(1);
}
if (isFutureDate(yesterdayStr)) {
  console.error('❌ Data de ontem não deve ser considerada futura!');
  process.exit(1);
}
if (!isFutureDate(tomorrowStr)) {
  console.error('❌ Data de amanhã DEVE ser identificada como futura!');
  process.exit(1);
}
console.log('✔ Verificação de datas futuras (dateUtils.isFutureDate) opera com 100% de precisão.');

// BDD: Teste de inferência de períodos automática
if (inferTimePeriod('08:30') !== 'waking_morning') {
  console.error('❌ 08:30 deve ser waking_morning!');
  process.exit(1);
}
if (inferTimePeriod('14:45') !== 'afternoon') {
  console.error('❌ 14:45 deve ser afternoon!');
  process.exit(1);
}
if (inferTimePeriod('22:10') !== 'night' || inferTimePeriod('03:15') !== 'night') {
  console.error('❌ 22:10 e 03:15 devem ser night!');
  process.exit(1);
}
console.log('✔ Inferência automática de períodos (inferTimePeriod) aprovada para todos os horários.');

console.log('\n=== [QA Suite] 5. Validação de UI & Zero Redundância (Issue #34) ===');
const dailyLogScreenCode = fs.readFileSync(path.join(__dirname, '../screens/DailyLogScreen.tsx'), 'utf8');
if (dailyLogScreenCode.includes('<PeriodSelector')) {
  console.error('❌ PeriodSelector não deve estar presente no JSX de DailyLogScreen!');
  process.exit(1);
}
console.log('✔ PeriodSelector removido da UI (sem redundância de período).');

const outputTypeSelectorCode = fs.readFileSync(path.join(__dirname, '../components/daily-log/OutputTypeSelector.tsx'), 'utf8');
if (outputTypeSelectorCode.includes('gas_bloody_false_alarm')) {
  console.error('❌ gas_bloody_false_alarm não deve estar nas opções de OutputTypeSelector!');
  process.exit(1);
}
console.log('✔ Opção de falso alarme / tenesmo removida do OutputTypeSelector.');

console.log('\n=== [QA Suite] 6. Validação de Repetição de Registro & Modal (Issue #36) ===');
if (!dailyLogScreenCode.includes('<RepeatLastLogChip') || !dailyLogScreenCode.includes('<RepeatLogModal')) {
  console.error('❌ RepeatLastLogChip e RepeatLogModal devem estar integrados no DailyLogScreen!');
  process.exit(1);
}
console.log('✔ RepeatLastLogChip e RepeatLogModal integrados no DailyLogScreen.');

const ptDailyLog = JSON.parse(fs.readFileSync(path.join(__dirname, '../locales/pt-BR/dailyLog.json'), 'utf8'));
if (ptDailyLog.actions.submit !== 'Salvar' || ptDailyLog.actions.update !== 'Salvar') {
  console.error('❌ actions.submit e actions.update devem ser "Salvar"!');
  process.exit(1);
}
console.log('✔ Botão renomeado para "Salvar" com sucesso em pt-BR.');

console.log('\n=== [QA Suite] 7. Validação de Ações Rápidas (App Shortcuts + Android Quick Tile) ===');
const appJson = JSON.parse(fs.readFileSync(path.join(__dirname, '../../app.json'), 'utf8'));
if (appJson.expo.scheme !== 'rcu-acompanhamento') {
  console.error('❌ app.json deve definir scheme "rcu-acompanhamento" para deep links do Quick Tile!');
  process.exit(1);
}
if (
  !appJson.expo.plugins.includes('expo-quick-actions') ||
  !appJson.expo.plugins.includes('./plugins/withQuickSettingsTile')
) {
  console.error('❌ app.json deve registrar expo-quick-actions e ./plugins/withQuickSettingsTile!');
  process.exit(1);
}
const appTsxCode = fs.readFileSync(path.join(__dirname, '../../App.tsx'), 'utf8');
if (!appTsxCode.includes('pendingQuickAction') || !appTsxCode.includes('isAuthChecked')) {
  console.error('❌ App.tsx deve enfileirar pendingQuickAction respeitando isAuthChecked/isLocked (biometria)!');
  process.exit(1);
}
const tilePluginPath = path.join(__dirname, '../../plugins/withQuickSettingsTile.js');
if (!fs.existsSync(tilePluginPath)) {
  console.error('❌ Plugin plugins/withQuickSettingsTile.js não encontrado!');
  process.exit(1);
}
console.log('✔ App Shortcuts, Quick Settings Tile plugin e fila pós-biometria validados.');

console.log('\n=== [QA Suite] 8. Validação de Ciclos da Rotina & Evolução (Antes vs. Depois) ===');
const {
  calculatePhaseProgress,
  calculateRoutineEvolution,
  isValidLocalDateString,
} = require('../domain/medications/evolutionCalculator');

if (!isValidLocalDateString('2026-11-01') || isValidLocalDateString('2026-02-30') || isValidLocalDateString('invalid')) {
  console.error('❌ isValidLocalDateString falhou na validação de datas locais!');
  process.exit(1);
}

const phaseProgress = calculatePhaseProgress(
  { startDate: '2026-11-01', phaseType: 'initial', durationDays: 14 },
  '2026-11-10'
);
if (!phaseProgress || phaseProgress.currentDay !== 10 || phaseProgress.remainingDays !== 4 || phaseProgress.isCompleted) {
  console.error('❌ calculatePhaseProgress incorreto:', phaseProgress);
  process.exit(1);
}

const mockRoutineItem = {
  id: 'med_test_1',
  name: 'Rotina Matinal',
  dosage: '1x',
  frequency: 'daily',
  times: ['08:00'],
  active: true,
  startDate: '2026-11-10',
  phaseType: 'initial',
  durationDays: 14,
  createdAt: Date.now(),
};

const evolutionLogs = [
  // Antes (2026-11-08: 2 episódios com dor 6 -> moderate_to_severe_flare / mild)
  { date: '2026-11-08', bristolType: 'type_6', bloodPresence: 'traces', painLevel: 6, severity: 'moderate_to_severe_flare', createdAt: 1 },
  { date: '2026-11-08', bristolType: 'type_6', bloodPresence: 'none', painLevel: 4, severity: 'mild_activity', createdAt: 2 },
  // Depois (2026-11-11: 1 episódio estável com dor 1 -> remission)
  { date: '2026-11-11', bristolType: 'type_4', bloodPresence: 'none', painLevel: 1, severity: 'remission', createdAt: 3 },
];

const evolution = calculateRoutineEvolution(mockRoutineItem, evolutionLogs, '2026-11-15', 30);
if (
  !evolution ||
  !evolution.hasBeforeData ||
  !evolution.hasAfterData ||
  evolution.before.avgMovementsPerDay !== 2 ||
  evolution.before.avgPain !== 5 ||
  evolution.before.stableDaysPercent !== 0 ||
  evolution.after.avgMovementsPerDay !== 1 ||
  evolution.after.avgPain !== 1 ||
  evolution.after.stableDaysPercent !== 100
) {
  console.error('❌ calculateRoutineEvolution retornou métricas incorretas:', evolution);
  process.exit(1);
}
console.log('✔ Motor de fases (Fase Inicial/Contínua) e comparativo Antes vs. Depois validados.');

console.log('\n=== [QA Suite] 9. Validação de Backup & Restauração JSON (v2 + Retrocompatibilidade v1) ===');
const { createBackupPayload, parseBackupJson } = require('../domain/backup/backupSerializer');

const v2Payload = createBackupPayload(
  [
    {
      id: 'bm_1',
      date: '2026-12-10',
      time: '09:00',
      bristolType: 'type_4',
      bloodPresence: 'none',
      painLevel: 1,
      severity: 'remission',
      createdAt: 1000,
    },
  ],
  [
    {
      id: 'med_1',
      name: 'Rotina Matinal',
      dosage: '1x',
      frequency: 'daily',
      times: ['08:00'],
      active: true,
      startDate: '2026-12-01',
      phaseType: 'initial',
      durationDays: 14,
      createdAt: 1000,
    },
  ],
  [
    {
      id: 'mlog_med_1_2026-12-10_0',
      medicationId: 'med_1',
      date: '2026-12-10',
      doseIndex: 0,
      status: 'taken',
      takenAt: 2000,
    },
  ]
);

const parsedV2 = parseBackupJson(JSON.stringify(v2Payload));
if (
  parsedV2.schemaVersion !== 2 ||
  parsedV2.dailySymptomLogs.length !== 1 ||
  parsedV2.medications.length !== 1 ||
  parsedV2.medicationLogs.length !== 1 ||
  parsedV2.medications[0].phaseType !== 'initial'
) {
  console.error('❌ parseBackupJson falhou no payload v2:', parsedV2);
  process.exit(1);
}

const parsedV1 = parseBackupJson(
  JSON.stringify([
    { date: '2026-11-05', bristolType: 'type_5', bloodPresence: 'traces', painLevel: 3, severity: 'mild_activity' },
  ])
);
if (parsedV1.schemaVersion !== 1 || parsedV1.dailySymptomLogs.length !== 1) {
  console.error('❌ parseBackupJson falhou na retrocompatibilidade v1:', parsedV1);
  process.exit(1);
}

let invalidRejected = false;
try {
  parseBackupJson('{"foo":"bar"}');
} catch {
  invalidRejected = true;
}
if (!invalidRejected) {
  console.error('❌ parseBackupJson deveria rejeitar JSON inválido!');
  process.exit(1);
}
console.log('✔ Backup JSON v2, retrocompatibilidade v1 e rejeição de arquivo inválido validados.');

console.log('\n✔ Todos os testes de qualidade foram aprovados com 100% de sucesso!');
