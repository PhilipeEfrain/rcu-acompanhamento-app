# Tela: Hoje — Timeline Diária, Resumo & Apoio
Descrição: Visualização padrão da aba Hoje (!isFormOpen): cabeçalho dinâmico por período, lista de episódios do dia, resumo consolidado, checklist de lembretes da rotina e card de bem-estar. Consulte ANTES de alterar DailyLogScreen (modo lista), DailyHeader, DailyTimeline, BowelMovementCard, DailyMedicationTracker ou EmotionalSupportCard.

## Regras de Negócio e Contratos
- **Carregamento Inicial:** Ao montar ou mudar `selectedDate`, carrega em paralelo `loadDateData(selectedDate)`, `loadMedications()` e `loadDailyItems(selectedDate)`.
- **Cabeçalho Dinâmico (`DailyHeader`):** Exibe ícone contextual conforme período do dia (manhã, tarde, noite) e botão de retorno rápido para hoje (`onResetToToday`) quando `selectedDate !== today`.
- **Timeline Diária (`DailyTimeline` + `BowelMovementCard`):**
  - Exibe todos os episódios da data selecionada em ordem cronológica (`time ASC`, `createdAt ASC`) e o status consolidado do dia (`evaluateDailySummary`).
  - Cada card permite editar (`onEdit` → abre formulário preenchido) ou excluir (`onDelete` com `Alert.alert` de confirmação).
  - CTA principal abre novo registro (`startNewEntry(selectedDate)`), fazendo clamp automático se a data for futura.
- **Checklist da Rotina na Tela Hoje (`DailyMedicationTracker`):**
  - Exibe progresso (`takenCount / totalCount`), permite marcar/desmarcar conclusão com *Optimistic UI* (`toggleTaken`), abrir o gerenciador (`onOpenManager`) e adicionar novo lembrete (`onAddNew`).
  - **Lembrete de Segurança por Atraso:** Quando houver cuidados agendados em dias anteriores sem marcação (`overdue`), exibir um banner discreto no topo da aba Hoje alertando o usuário com atalho para revisar no Histórico.
  - **Regra Google Play Conta PF:** `DailyMedicationTracker` na Tela Hoje **NUNCA** deve exibir botão/banner para o Guia de Cuidados/SUS (prop `onOpenCareGuide` removida na v1.0.5) e deve usar ícone neutro `CalendarCheck` (nunca `Pill`).
- **Apoio Emocional (`EmotionalSupportCard`):** Card acolhedor focado em descanso, pausas e diálogo na consulta (sem termos "estresse", "psicoterapia" ou "gastroenterologista").

## Divergências Conhecidas (Self-Healing Pendente)
- Nenhuma pendência estrutural registrada.

## Mapa de Arquivos
- `src/screens/DailyLogScreen.tsx` -> Orquestração do modo timeline (`!isFormOpen`) e integração das stores.
- `src/components/daily-log/DailyHeader.tsx` -> Cabeçalho dinâmico por período e indicador de data.
- `src/components/daily-log/DailyTimeline.tsx` -> Lista de episódios do dia e resumo de severidade.
- `src/components/daily-log/BowelMovementCard.tsx` -> Card individual de episódio com ações editar/excluir.
- `src/components/medications/DailyMedicationTracker.tsx` -> Card de lembretes da rotina do dia.
- `src/components/feedback/EmotionalSupportCard.tsx` -> Card de bem-estar e acolhimento.
- `src/store/useSymptomStore.ts` -> Estado de `selectedDate`, `dayLogs`, `dailySummary`, `deleteEntry` e `resetToToday`.
