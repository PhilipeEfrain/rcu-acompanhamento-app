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
- **Optimistic UI & Data Selecionada:**
  - `toggleTaken` aplica atualização otimista em `dailyItems` e faz rollback em erro.
  - Mutações (`saveMedication`, `toggleActive`, `deleteMedication`) devem recarregar `dailyItems` usando a `selectedDate` ativa no app.

## Divergências Conhecidas (Self-Healing Pendente)
- **[CRÍTICO — Google Play PF]** `MedicationModal.tsx` (linhas 32–69) ainda possui `COMMON_SUGGESTIONS` hardcoded com nomes de fármacos controlados (`Mesalazina`, `Azatioprina`, `Infliximabe`, `Vedolizumabe`, `Prednisona`). Substituir por sugestões neutras de hábitos ou remover na v1.0.7.
- `MedicationModal.tsx` (linha 334) possui string `'Salvando...'` hardcoded em pt-BR.
- `useMedicationStore.ts` (linhas 117, 132, 143) recarrega `loadDailyItems(today)` em vez da `selectedDate` ativa.

## Mapa de Arquivos
- `src/components/medications/MedicationManagerBottomSheet.tsx` -> Lista de lembretes ativos/inativos, toggle e exclusão.
- `src/components/medications/MedicationModal.tsx` -> Formulário de criação/edição de lembrete e horários.
- `src/store/useMedicationStore.ts` -> Store Zustand (`medications`, `dailyItems`, modais e ações CRUD).
- `src/storage/medicationRepository.ts` -> Persistência SQLite (`medications` e `medication_logs`) e `getDefaultTimesForFrequency`.
- `src/domain/medications/types.ts` -> Tipos `Medication`, `MedicationFrequency`, `MedicationLog`, `DailyMedicationDoseItem`.
