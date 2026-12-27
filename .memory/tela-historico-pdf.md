# Tela: Histórico, Calendário Visual, Tendência & Relatório PDF
Descrição: Aba Histórico com 4 cards de resumo mensal, calendário Flo, gráfico interativo de 15 dias, detalhes do dia selecionado e geração/compartilhamento de PDF (15/30/90 dias). Consulte ANTES de alterar HistoryScreen, components/history/*, reportGenerator.ts ou getMonthStats em symptomRepository.

## Regras de Negócio e Contratos
- **Cards de Resumo Mensal (`HistoryScreen`):** Exibe 4 métricas do mês corrente: dias estáveis (`remissionDays`), dias leves (`mildDays`), dias intensos (`flareDays` — **deve somar `moderate_to_severe_flare` + `severe_emergency`**) e `totalLoggedMovements`.
- **Calendário Visual (`FloCalendar`):** Navegação mês a mês (`handlePrevMonth`/`handleNextMonth`), cores por severidade consolidada do dia (`evaluateDailySummary`), segunda bolinha indicando status da rotina: **roxa com check (`✓`)** quando concluído (`taken`) e **vermelha/âmbar com `X`** quando havia cuidado agendado em dia passado sem conclusão (`overdue`), bloqueio de seleção futura (`isFutureDate`) e sincronização com `DayDetailCard`.
- **Gráfico de Tendência (`SymptomTrendChart`):** Exibe janela fixa dos últimos **15 dias** com tooltip interativo, legenda 100% internacionalizada e indicador de rotina por dia (`✓` roxo concluído / `X` vermelho pendente); tocar em uma barra seleciona a data correspondente.
- **Detalhes do Dia (`DayDetailCard`):** Lista os episódios de `selectedDate` e os **Cuidados & Rotina do Dia** (permitindo marcar/desmarcar retroativamente dias anteriores direto no Histórico); permite adicionar novo registro para aquela data (`startNewEntry(date)` + `onNavigateToToday`), editar (`startEditEntry` + `onNavigateToToday`) ou excluir (`deleteEntry` + reload do mês).
- **Lembretes da Rotina:** Card com ícone `CalendarCheck` mostrando contagem de lembretes ativos e abrindo `MedicationManagerBottomSheet` + `MedicationModal` (movido de Ajustes para Histórico).
- **Relatório PDF (`ExportPdfBottomSheet` + `reportGenerator.ts`):**
  - Períodos selecionáveis: `15`, `30` (padrão) ou `90` dias, exibindo prévia das estatísticas (`calculateReportStats`) antes de gerar.
  - HTML força `color-scheme: light` para legibilidade na impressão em qualquer tema do SO.
  - **Segurança (XSS):** Todas as notas livres passam por `escapeHtml()` antes da renderização.
  - **Compartilhamento:** Na Web abre janela de impressão (`window.open` + `print()`); no Android/iOS gera arquivo via `expo-print` (`printToFileAsync`) e compartilha via `expo-sharing`.
  - **i18n & Timezone:** Todos os rótulos do PDF devem respeitar o idioma ativo (`t(...)`) sem termos restritos (sem "Ansiedade") e iterar datas em fuso local.

## Divergências Conhecidas (Self-Healing Pendente)
- Nenhuma pendência estrutural registrada (UTC no gráfico e strings hardcoded do PDF corrigidos; `severe_emergency` já somado em `getMonthStats`).

## Mapa de Arquivos
- `src/screens/HistoryScreen.tsx` -> Tela principal do histórico, pull-to-refresh, cards mensais e integração dos gráficos.
- `src/components/history/FloCalendar.tsx` -> Calendário mensal colorido por severidade.
- `src/components/history/SymptomTrendChart.tsx` -> Gráfico de barras dos últimos 15 dias.
- `src/components/history/DayDetailCard.tsx` -> Card de episódios do dia selecionado.
- `src/components/history/ExportPdfBottomSheet.tsx` -> Modal de seleção de período (15/30/90d) e disparo do PDF.
- `src/domain/health/reportGenerator.ts` -> `calculateReportStats`, `buildReportHtml` e `generateAndShareClinicalReport`.
- `src/storage/symptomRepository.ts` -> `getLogsForMonth`, `getMonthDailySummaries` e `getMonthStats`.
