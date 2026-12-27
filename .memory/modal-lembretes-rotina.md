# Modal: Gerenciador & Cadastro de Lembretes da Rotina (Compartilhado)
Descrição: Bottom Sheet de gerenciamento de lembretes ativos/inativos e modal de criação/edição com frequências e múltiplos horários, compartilhados entre Hoje e Histórico. Consulte ANTES de alterar MedicationManagerBottomSheet, MedicationModal, useMedicationStore ou medicationRepository.

## Regras de Negócio e Contratos
- **Reuso entre Telas:** Abertos tanto pela Tela Hoje (`DailyLogScreen`) quanto pela Tela Histórico (`HistoryScreen`), compartilhando o mesmo estado global em `useMedicationStore`.
- **Posicionamento & Copy (Google Play Conta PF):**
  - Toda a interface deve usar linguagem de **Cuidados & Rotina Diária / Hábitos** (ícone `CalendarCheck`, nunca `Pill`).
  - **Sugestões Rápidas:** Qualquer lista de sugestões pré-prontas no modal de cadastro **deve conter apenas hábitos neutros de bem-estar** (ex.: hidratação, pausas, suplemento/rotina pessoal) — **NUNCA** nomes de medicamentos controlados. O usuário pode digitar livremente o nome que desejar no campo de texto.
- **Frequências & Horários Múltiplos:**
  - Frequências válidas (`MedicationFrequency`): `daily`, `twice_daily`, `three_times_daily`, `weekly` (7d), `biweekly` (14d), `every_four_weeks` (28d), `every_eight_weeks` (56d), `custom` (armazenando intervalo estruturado como `custom:A cada <N> <unidade>`, `startDate` como âncora e múltiplos horários em `times`). Manter ciclos periódicos baseados em semanas (sem chip separado de "mensal fixo").
  - Ao alterar frequência em `MedicationModal`, `getDefaultTimesForFrequency` gera os horários padrão (`1`, `2` ou `3` horários). Horários são salvos como JSON em `times` (mantendo `time = times[0]` por retrocompatibilidade).
- **Marcação Retroativa & UX da Data de Início (Contrato Brainstorm):**
  - No `MedicationModal`, incluir checkbox **"Marcar dias anteriores"** (habilitando a seleção de `startDate` mesmo para itens diários) com chips **Hoje** / **Personalizado** (input `DD-MM-AAAA` com limite mínimo `2025-01-01` e máximo hoje) e checkbox **"Marcar todos os dias anteriores como concluídos"** quando em modo personalizado (preenchendo `medication_logs` agendados entre `startDate` e ontem).
  - Incluir checkbox opcional **"Já concluí a dose de hoje"** ao criar um novo item, gravando automaticamente o `medication_log` na data atual ao salvar.
- **Detecção de Atrasos & Lembrete de Segurança:**
  - Função pura em `scheduleUtils.ts` (`getOverdueRoutineDates` / `evaluateDayRoutineStatus`): compara dias passados (`startDate <= d < today`) onde `isScheduledForDate(med, d)` é `true` contra `medication_logs` (`status === 'taken'`).
  - Se houver pendência em dias anteriores, exibe **banner de lembrete de segurança/atenção** no início da aba Hoje (`DailyLogScreen`) com atalho para revisar/regularizar no Histórico.
- **Agendamento & Notificações:** `scheduleUtils.ts` (`isScheduledForDate`, `getNextOccurrenceDates`) filtra `getDailyItems(date)` por intervalo de dias e alimenta `notificationService.ts` (`expo-notifications` no Android/iOS, no-op na Web); `MedicationManagerBottomSheet` exibe aviso se a permissão de notificação estiver negada (com botão para ativar/abrir ajustes) ou nota informativa na Web.
- **Gerenciamento (`MedicationManagerBottomSheet`):**
  - Separa visualmente lembretes ativos (`active === true`) e pausados (`active === false`).
  - Permite alternar ativo/pausado (`toggleActive`), editar (`openEditModal`) ou excluir (`deleteMedication` com confirmação inline na Web e `Alert.alert` no Android/iOS, removendo antes `medication_logs` relacionados).
- **Optimistic UI & Data Selecionada:**
  - `toggleTaken` aplica atualização otimista em `dailyItems` e faz rollback em erro.
  - Mutações (`saveMedication`, `toggleActive`, `deleteMedication`) devem recarregar `dailyItems` usando a `selectedDate` ativa no app.

## Mapa de Arquivos (To-Do de Implementação)
- `src/domain/medications/scheduleUtils.ts` -> Adicionar `evaluateDayRoutineStatus(meds, logs, date)` e `getOverdueRoutineItems(meds, logs, todayStr)`.
- `src/__tests__/schedule_utils.test.ts` -> Suíte de testes unitários para intervalos, atrasos e limite `2025-01-01`.
- `src/components/medications/MedicationModal.tsx` -> Checkbox "Marcar dias anteriores", chips rápidos (`Hoje`/`Ontem`) para `startDate`, checkbox "Já concluí hoje" e remoção de fármacos em `COMMON_SUGGESTIONS`.
- `src/components/medications/MedicationManagerBottomSheet.tsx` -> Lista de lembretes ativos/inativos, toggle, exclusão e banner de permissão.
- `src/components/history/FloCalendar.tsx` -> Suporte à 2ª bolinha `X` (pendente/atrasado) além da bolinha `✓` (concluído).
- `src/components/history/DayDetailCard.tsx` -> Checklist interativo de Cuidados & Rotina do Dia selecionado (permitindo marcar/desmarcar dias anteriores).
- `src/screens/DailyLogScreen.tsx` -> Banner de lembrete de segurança no topo quando houver atrasos em dias anteriores.
- `src/store/useMedicationStore.ts` -> Estado global (`medications`, `dailyItems`, `overdueCount`, modais e ações CRUD).
- `src/storage/medicationRepository.ts` -> Persistência SQLite (`medications` e `medication_logs`) e `getDefaultTimesForFrequency`.
- `src/locales/{pt-BR,en-US,es-ES}/{medications,history,dailyLog}.json` -> Chaves i18n com 100% de paridade e copy neutra (Conta PF).
