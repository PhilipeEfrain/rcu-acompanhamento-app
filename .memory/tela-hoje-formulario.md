# Tela: Hoje — Formulário de Registro (< 15s), Motor de Severidade & Feedback
Descrição: Fluxo de criação/edição/clonagem 1-tap de episódio na aba Hoje (isFormOpen), regras puras de classificação de severidade (4 níveis) e Bottom Sheet de feedback pós-registro. Consulte ANTES de alterar o formulário de DailyLogScreen, components/daily-log/*, useSymptomStore, evaluateCrisis.ts ou dateUtils.ts.

## Regras de Negócio e Contratos
- **Regra dos 15 Segundos & Clonagem 1-Tap (Issue #36 + Ações Rápidas):**
  - Quando `!isEditing` e existe `lastLog` (último do dia ou fallback para `latestGlobalLog`), exibe `RepeatLastLogChip`, que abre `RepeatLogModal` oferecendo **Salvar direto** (`submitClonedEntry`) ou **Continuar editando** (`cloneEntry`).
  - `symptomRepository.getLatestLog()` retorna o registro mais recente de todo o histórico SQLite (`ORDER BY date DESC, time DESC, created_at DESC LIMIT 1`), permitindo que tanto o atalho `quick_repeat_last` (`submitQuickRepeatLatest` com data/hora atuais + `CrisisFeedbackBottomSheet`) quanto o chip de clonagem funcionem mesmo na primeira ida do dia; se o banco estiver vazio, faz fallback para abrir o formulário em branco (`startNewEntry`).
  - Botão de envio deve exibir `"Salvar"` (em `pt-BR`) tanto na criação quanto na edição.
- **Zero Redundância na UI (Issue #34):**
  - `PeriodSelector` **não deve** existir no JSX de `DailyLogScreen`; o período (`waking_morning` 05h–11h59, `afternoon` 12h–17h59, `night` 18h–04h59) é inferido automaticamente por `inferTimePeriod(time)`.
  - `gas_bloody_false_alarm` **não deve** aparecer nas opções de `OutputTypeSelector`.
- **Regras Condicionais do Formulário:**
  - `outputType === 'feces'`: exibe `BristolPicker` (tipos 1–7 + `BristolGuideBottomSheet` com 4 abas: `all`, `constipation`, `ideal`, `diarrhea`) e `BloodPresencePicker` (`none`, `traces`, `moderate`, `severe`).
  - `outputType === 'blood_mucus_only'`: oculta `BristolPicker` e `BloodPresencePicker`, forçando `bloodPresence = 'severe'`, `bloodAspect = 'pure_blood'` e `bristolType = 'type_4'`.
  - Sempre exibe `TimePickerInput`, `PainScaleSlider` (0–10), `SystemicSymptomsSelector` (febre, tontura, cansaço extremo, taquicardia), `ClinicalExtrasAccordion` (disposição/ritmo 1/5/8 com ícone `Sun`, coágulos, muco, urgência) e `NotesInput`.
- **Ergonomia de Teclado no Formulário (`NotesInput`):**
  - `DailyLogScreen` deve usar `KeyboardAvoidingView` com `behavior="padding"` (Android e iOS) e `keyboardVerticalOffset={insets.top}`, combinado com `android.softwareKeyboardLayoutMode: "resize"` em `app.json`.
  - O `ScrollView` do formulário deve usar `keyboardShouldPersistTaps="handled"` e `keyboardDismissMode` (`interactive` no iOS, `on-drag` no Android), rolando automaticamente até o final (`scrollToEnd`) ao focar `NotesInput`, ao abrir o teclado (`keyboardWillShow`/`keyboardDidShow`) e ao crescer em múltiplas linhas (`onContentSizeChange`), impedindo que o teclado cubra o texto digitado.
- **Motor de Severidade (`evaluateCrisis.ts`) — 4 Níveis:**
  - `severe_emergency`: dor `>= 9`; sangue moderado/severo ou coágulos + sinais sistêmicos; sangue severo + dor `>= 7`; ou febre + sangue/muco/dor `>= 7`.
  - `moderate_to_severe_flare`: sangue moderado/severo, coágulos, dor `>= 7`, urgência severa, sinais sistêmicos ou Bristol 6–7 + sangue leve.
  - `mild_activity`: Bristol 1/5/6/7, sangue leve, dor 3–6, urgência moderada, muco ou `gas_bloody_false_alarm`.
  - `remission`: demais cenários.
  - Feedback contextual: `tenesmusSupport` (falso alarme) e `poolingMorning` (saída matinal com sangue/muco sem red flags).
- **Datas Futuras (`dateUtils.ts`):** `startNewEntry`, `submitDailyLog` e `submitClonedEntry` bloqueiam datas futuras fazendo fallback para `getLocalDateString()`.
- **Feedback Pós-Registro:** Ao salvar, fecha o formulário, recarrega `dayLogs` e abre `CrisisFeedbackBottomSheet` com orientações acolhedoras.

## Divergências Conhecidas (Self-Healing Pendente)
- `DailyLogScreen.tsx` usa ícone `HeartPulse` (clínico) no botão Salvar ao criar novo registro; preferir ícone neutro (`CheckCircle2`).
- `src/locales/*/crisisFeedback.json` ainda cita termos clínicos residuais (*"gastroenterologista"*, *"anti-inflamatórios comuns (AINEs)"*, *"prescrito pelo seu médico"*).

## Mapa de Arquivos
- `src/screens/DailyLogScreen.tsx` -> Formulário (`isFormOpen`), submissão e modais de clone/guia/feedback.
- `src/store/useSymptomStore.ts` -> Estado do formulário, `latestGlobalLog`, `startNewEntry`, `startEditEntry`, `cloneEntry`, `submitDailyLog`, `submitClonedEntry` e `submitQuickRepeatLatest`.
- `src/storage/symptomRepository.ts` -> `getLatestLog()` para consulta do registro mais recente do histórico completo.
- `src/domain/health/evaluateCrisis.ts` -> Funções puras `evaluateCrisis` e `evaluateDailySummary`.
- `src/domain/health/dateUtils.ts` -> `getLocalDateString`, `isFutureDate`, `inferTimePeriod`.
- `src/domain/health/types.ts` -> Tipos e enums neutros de domínio.
- `src/components/daily-log/` -> `TimePickerInput`, `RepeatLastLogChip`, `RepeatLogModal`, `OutputTypeSelector`, `BristolPicker`, `BristolGuideBottomSheet`, `BloodPresencePicker`, `PainScaleSlider`, `SystemicSymptomsSelector`, `ClinicalExtrasAccordion`, `NotesInput`.
- `src/components/feedback/CrisisFeedbackBottomSheet.tsx` -> Modal de feedback pós-registro.
