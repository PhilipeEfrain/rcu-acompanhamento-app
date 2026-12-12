# Tela: Histórico, Calendário Visual, Tendência & Relatório PDF
Descrição: Aba Histórico com 4 cards de resumo mensal, calendário Flo, gráfico interativo de 15 dias, detalhes do dia selecionado e geração/compartilhamento de PDF (15/30/90 dias). Consulte ANTES de alterar HistoryScreen, components/history/*, reportGenerator.ts ou getMonthStats em symptomRepository.

## Regras de Negócio e Contratos
- **Cards de Resumo Mensal (`HistoryScreen`):** Exibe 4 métricas do mês corrente: dias estáveis (`remissionDays`), dias leves (`mildDays`), dias intensos (`flareDays` — **deve somar `moderate_to_severe_flare` + `severe_emergency`**) e `totalLoggedMovements`.
- **Calendário Visual (`FloCalendar`):** Navegação mês a mês (`handlePrevMonth`/`handleNextMonth`), cores por severidade consolidada do dia (`evaluateDailySummary`), bloqueio de seleção futura (`isFutureDate`), sincronização com `DayDetailCard` e **bolinha secundária com ícone de check** (`routineDates`) ao lado da bolinha de severidade sinalizando dias com lembrete concluído (`medication_logs`) ou dentro do ciclo ativo (`startDate`..`durationDays`/hoje), acompanhada na legenda (`legend.routineTaken`).
- **Gráfico de Tendência (`SymptomTrendChart`):** Exibe janela fixa dos últimos **15 dias** com tooltip interativo; tocar em uma barra seleciona a data correspondente.
- **Detalhes do Dia (`DayDetailCard`):** Lista os episódios de `selectedDate`; permite adicionar novo registro para aquela data (`startNewEntry(date)` + `onNavigateToToday`), editar (`startEditEntry` + `onNavigateToToday`) ou excluir (`deleteEntry` + reload do mês).
- **Relatório PDF (`ExportPdfBottomSheet` + `reportGenerator.ts`):**
  - Períodos selecionáveis: `15`, `30` (padrão) ou `90` dias, exibindo prévia das estatísticas (`calculateReportStats`) antes de gerar.
  - HTML força `color-scheme: light` para legibilidade na impressão em qualquer tema do SO.
  - **Segurança (XSS):** Todas as notas livres e nomes livres de itens da rotina passam por `escapeHtml()` antes da renderização.
  - **Compartilhamento:** Na Web abre janela de impressão (`window.open` + `print()`); no Android/iOS gera arquivo via `expo-print` (`printToFileAsync`) e compartilha via `expo-sharing`.
  - **i18n & Timezone:** Todos os rótulos do PDF devem respeitar o idioma ativo (`t(...)`) sem termos restritos (sem "Ansiedade") e iterar datas em fuso local.
- **Card de Evolução "Antes vs. Depois" & Inclusão no PDF:**
  - **Motor Puro (`evolutionCalculator.ts`):** Para itens em `medications` que possuam `startDate`, calcula `daysSinceStart`, progresso da fase (`durationDays`) e compara os registros de `daily_symptom_logs` na janela de até 30 dias antes de `startDate` vs. janela a partir de `startDate`: média de episódios/dia, dor média e `%` de dias estáveis (`remission`).
  - **Card na `HistoryScreen` (`RoutineEvolutionCard`):** Exibe seletor dos itens com `startDate`, badge de dia/fase atual, barra de progresso e o comparativo objetivo "Antes vs. Depois" (sem diagnóstico), com estado informativo neutro quando não há registros antes da data de início.
  - **Inclusão Opcional no PDF (`ExportPdfBottomSheet` + `reportGenerator.ts`):** Toggle opcional no modal de exportação (*"Incluir acompanhamento da rotina e fases"*) para listar os itens com `startDate`, fase, dia atual e resumo comparativo no HTML do PDF (com `escapeHtml()`).

## Divergências Conhecidas (Self-Healing Pendente)
- `symptomRepository.getMonthStats` (linhas 278–283) não soma dias `severe_emergency` em `flareDays`, fazendo dias críticos sumirem do resumo mensal.
- `reportGenerator.ts` possui strings hardcoded em pt-BR (`"Sem dor"`, `"Dor intensa"`, `"Calmo"`, `"Alto / Ansiedade"`, `"Sem alterações"`, `"💨 Tenesmo"`, `"🩸 Sangue/Muco"`).
- `reportGenerator.ts` (linhas 224–228) usa `new Date(stats.startDate)` + `toISOString().split('T')[0]`, podendo deslocar datas no gráfico em fusos negativos (UTC vs local).

## Mapa de Arquivos
- `src/screens/HistoryScreen.tsx` -> Tela principal do histórico, pull-to-refresh, cards mensais e integração dos gráficos.
- `src/components/history/FloCalendar.tsx` -> Calendário mensal colorido por severidade.
- `src/components/history/SymptomTrendChart.tsx` -> Gráfico de barras dos últimos 15 dias.
- `src/components/history/DayDetailCard.tsx` -> Card de episódios do dia selecionado.
- `src/components/history/ExportPdfBottomSheet.tsx` -> Modal de seleção de período (15/30/90d) e disparo do PDF.
- `src/domain/health/reportGenerator.ts` -> `calculateReportStats`, `buildReportHtml` e `generateAndShareClinicalReport`.
- `src/storage/symptomRepository.ts` -> `getLogsForMonth`, `getMonthDailySummaries` e `getMonthStats`.
- `src/domain/medications/evolutionCalculator.ts` -> Função pura de cálculo de progresso da fase (`daysElapsed`, `currentDay`, `remainingDays`) e comparativo objetivo "Antes vs. Depois" a partir de `startDate`.
- `src/components/history/RoutineEvolutionCard.tsx` -> Card de acompanhamento de evolução e indicador de dia/fase atual exibido na `HistoryScreen`.
- `src/locales/{pt-BR,en-US,es-ES}/{history,clinicalReport}.json` -> Chaves i18n neutras para o card "Antes vs. Depois" e toggle opcional no PDF.
