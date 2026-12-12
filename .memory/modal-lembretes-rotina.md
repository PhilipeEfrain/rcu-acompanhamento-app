# Modal: Gerenciador & Cadastro de Lembretes da Rotina (Compartilhado)
Descrição: Bottom Sheet de gerenciamento de lembretes ativos/inativos e modal de criação/edição com frequências e múltiplos horários, compartilhados entre Hoje e Ajustes. Consulte ANTES de alterar MedicationManagerBottomSheet, MedicationModal, useMedicationStore ou medicationRepository.

## Regras de Negócio e Contratos
- **Reuso entre Telas:** Abertos tanto pela Tela Hoje (`DailyLogScreen`) quanto pela Tela Ajustes (`SettingsScreen`), compartilhando o mesmo estado global em `useMedicationStore`.
- **Posicionamento & Copy (Google Play Conta PF):**
  - Toda a interface deve usar linguagem de **Lembretes da Rotina / Hábitos** (ícone `CalendarCheck`, nunca `Pill`).
  - **Sugestões Rápidas:** Qualquer lista de sugestões pré-prontas no modal de cadastro **deve conter apenas hábitos neutros de bem-estar** (ex.: hidratação, pausas, suplemento/rotina pessoal) — **NUNCA** nomes de medicamentos controlados.
- **Frequências & Horários Múltiplos:**
  - Frequências válidas (`MedicationFrequency`): `daily`, `twice_daily`, `three_times_daily`, `weekly`, `biweekly`, `every_eight_weeks`.
  - Ao alterar frequência em `MedicationModal`, `getDefaultTimesForFrequency` gera os horários padrão (`1`, `2` ou `3` horários). Horários são salvos como JSON em `times` (mantendo `time = times[0]` por retrocompatibilidade).
- **Gerenciamento (`MedicationManagerBottomSheet`):**
  - Separa visualmente lembretes ativos (`active === true`) e pausados (`active === false`).
  - Permite alternar ativo/pausado (`toggleActive`), editar (`openEditModal`) ou excluir (`deleteMedication` com confirmação em `Alert.alert`, removendo antes `medication_logs` relacionados).
- **Ciclos, Data de Início & Fases:**
  - `medications` suporta campos opcionais retrocompatíveis:
    - `startDate` (`YYYY-MM-DD`, opcional): aceita **datas retroativas** (anteriores à data atual) e hoje; bloqueia datas futuras (`isFutureDate`).
    - `phaseType` (`'initial' | 'continuous'`, opcional): modelo por fase em cada item (permite cadastrar itens distintos para cada fase). Na UI usa exclusivamente **terminologia neutra** (Google Play Conta PF): `"Fase Inicial"` e `"Fase Contínua"` em `pt-BR`, `en-US` e `es-ES`.
    - `durationDays` (`number | null`, opcional): prazo previsto em dias (com seletor dias/semanas no `MedicationModal`; `null` = uso contínuo/indeterminado).
  - **Indicador de Progresso:** Itens com `startDate` exibem badge objetivo de acompanhamento em `MedicationManagerBottomSheet` (ex.: *"Dia 14 de 56 • Fase Inicial"* ou *"Há 30 dias • Fase Contínua"*).
  - `MedicationModal` utiliza ícone neutro `CalendarCheck`, `KeyboardAvoidingView`, input de data com máscara + mini-calendário inline, zero sugestões de fármacos controlados e 100% i18n.
- **Notificações Diárias Interativas (`routineNotificationService.ts` + `expo-notifications`):**
  - Agenda automaticamente notificações locais diárias (`SchedulableTriggerInputTypes.DAILY`) para cada horário (`times`) dos lembretes ativos sempre que um item é salvo, ativado/pausado, excluído ou quando o idioma muda.
  - Registra a categoria `routine_reminder_actions` com botão de ação rápida `MARK_TAKEN` (*"Marcar como concluído"*, `opensAppToForeground: false`), permitindo marcar o item como concluído diretamente pela notificação (gravando em `medication_logs` e atualizando `useMedicationStore`).
- **Optimistic UI & Data Selecionada:**
  - `toggleTaken` aplica atualização otimista em `dailyItems` e faz rollback em erro.
  - Mutações (`saveMedication`, `toggleActive`, `deleteMedication`) devem recarregar `dailyItems` usando a `selectedDate` ativa no app.

## Divergências Conhecidas (Self-Healing Pendente)
- Nenhuma divergência pendente neste domínio (sugestões hardcoded de fármacos, `'Salvando...'`, ícone `Pill` e reload de `activeDate` no `useMedicationStore` corrigidos).

## Mapa de Arquivos
- `src/components/medications/MedicationManagerBottomSheet.tsx` -> Lista de lembretes ativos/inativos, toggle e exclusão.
- `src/components/medications/MedicationModal.tsx` -> Formulário de criação/edição de lembrete e horários.
- `src/store/useMedicationStore.ts` -> Store Zustand (`medications`, `dailyItems`, modais e ações CRUD).
- `src/storage/medicationRepository.ts` -> Persistência SQLite (`medications` e `medication_logs`), `getTakenDatesForMonth`, `getDefaultTimesForFrequency` e mapeamento de `startDate`, `phaseType` e `durationDays`.
- `src/services/routineNotificationService.ts` -> Agendamento diário via `expo-notifications`, canal Android, categoria com ação `MARK_TAKEN` e listener de resposta.
- `src/domain/medications/types.ts` -> Tipos `Medication`, `MedicationFrequency`, `MedicationPhaseType` (`'initial' | 'continuous'`), `MedicationLog`, `DailyMedicationDoseItem`.
- `src/locales/{pt-BR,en-US,es-ES}/medications.json` -> Chaves i18n neutras para data de início, `"Fase Inicial"`, `"Fase Contínua"`, duração (dias/semanas) e badges de progresso.
