---
name: rcu-domain-wellness
description: >-
  Regras de domínio de acompanhamento de rotina intestinal, escala visual de Bristol (1-7),
  agregação diária, motor de severidade e geração de resumo PDF em src/domain/health/.
  Use ao alterar evaluateCrisis.ts, reportGenerator.ts, dateUtils.ts ou tipos de domínio.
---

# Skill: Domínio de Acompanhamento & Bem-Estar (RCU)

Orienta a manutenção e evolução da lógica pura em `src/domain/health/` e `src/domain/medications/`, preservando precisão de cálculo e compatibilidade com o posicionamento de diário pessoal.

## 1. Arquitetura de Domínio
- **Tipos:** `src/domain/health/types.ts` e `src/domain/medications/types.ts` (enums neutros em inglês, independentes de idioma).
- **Motor de Classificação:** `src/domain/health/evaluateCrisis.ts`
  - `evaluateCrisis(...)`: classifica cada registro em 4 níveis (`remission`, `mild_activity`, `moderate_to_severe_flare`, `severe_emergency`) considerando consistência (Bristol 1–7), tipo de saída (`feces`, `blood_mucus_only`), presença/aspecto de sangue, coágulos, muco, urgência, nível de dor (0–10) e sinais sistêmicos (febre, tontura, cansaço extremo, taquicardia).
  - Retorna também `contextualFeedbackKey` para cenários específicos (`poolingMorning`, `tenesmusSupport`).
  - `evaluateDailySummary(date, entries)`: consolida os episódios do dia em um único resumo diário.
- **Datas & Cronologia:** `src/domain/health/dateUtils.ts`
  - Sempre usar data local (`getLocalDateString`) — nunca `toISOString().split('T')[0]` para o dia atual/intervalos locais, evitando deslocamento de fuso horário UTC.
  - Bloquear datas futuras com `isFutureDate` e inferir período automaticamente via `inferTimePeriod(HH:mm)`.
- **Relatório PDF:** `src/domain/health/reportGenerator.ts`
  - Calcula estatísticas de período (`calculateReportStats`), monta HTML light-mode forçado (`buildReportHtml`) com `escapeHtml` em todas as notas livres do usuário e compartilha via `expo-print` + `expo-sharing`.

## 2. Regras de Integridade
1. **Funções Puras:** `evaluateCrisis` e `evaluateDailySummary` não devem acessar banco de dados, UI ou estado global.
2. **Consistência dos 4 Níveis:** Qualquer tela, calendário ou estatística mensal (ex.: `symptomRepository.getMonthStats`) que agregue severidades **deve tratar todos os 4 valores de `CrisisSeverity`**, incluindo `severe_emergency`.
3. **Separação Lógica vs. Copy:** A lógica interna pode manter precisão de classificação, mas **todas as chaves de texto exibidas ao usuário** devem ser neutras, acolhedoras e sem linguagem de diagnóstico/prescrição (consultar skill `writer-i18n`).

## 3. Validação
- Sempre atualizar ou adicionar cenários na seção 3 e 4 de `src/__tests__/qa_validation.js` e rodar `npm test`.
