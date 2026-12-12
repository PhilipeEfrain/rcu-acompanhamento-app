---
name: product-discovery
description: >-
  Conduz descoberta de produto, priorização de valor, especificação de User Stories,
  critérios de aceite em BDD (Dado/Quando/Então) e mapeamento prévio de chaves i18n
  para o RCU Acompanhamento. Use ao planejar novas features, refinar requisitos ou
  desenhar jornadas do usuário.
---

# Skill: Product Discovery & BDD Specification

Esta skill consolida o papel de estratégia de produto e refinamento funcional para evoluir o **RCU Acompanhamento** como um diário pessoal acolhedor, rápido e 100% *Local-First*.

## 1. Princípios de Produto
- **Regra dos 15 Segundos:** Qualquer fluxo de registro diário deve ser completável em menos de 15 segundos com mínimo esforço cognitivo.
- **Posicionamento Conta PF:** Toda nova feature deve se encaixar em **Diário Pessoal de Hábitos, Bem-Estar & Rotina** (nunca como dispositivo médico, triagem ou prescritor).
- **Privacidade por Padrão:** Nenhum dado do usuário sai do dispositivo sem ação explícita (exportação PDF/JSON).

## 2. Procedimento de Especificação
Ao especificar uma nova feature ou melhoria:

1. **Problema & Valor:** Descrever em 2–3 linhas qual dor do dia a dia a mudança resolve e qual tela/fluxo impacta (`DailyLogScreen`, `HistoryScreen` ou `SettingsScreen`).
2. **Escopo Enxuto (MVP):** Listar explicitamente o que entra e o que fica fora da entrega.
3. **Critérios de Aceite em BDD:**
   ```gherkin
   Dado que <contexto inicial>
   Quando <ação do usuário>
   Então <resultado observável na UI ou no SQLite>
   ```
4. **Contrato de Dados & Impacto i18n:**
   - Indicar se há impacto nas tabelas SQLite (`daily_symptom_logs`, `medications`, `medication_logs`) ou em `SecureStore`.
   - Listar as novas chaves de tradução necessárias nos 3 idiomas (`pt-BR`, `en-US`, `es-ES`) antes da implementação.
5. **Edge Cases Obrigatórios:** Considerar estado vazio (0 registros), datas passadas/futuras, troca de idioma em tempo real e funcionamento 100% offline.

## 3. Validação & Handoff (Memória Viva)
- Confirmar que nenhum requisito viola o guardrail da Google Play (Conta PF) definido em `AGENTS.md` e em `.memory/compliance-play-store-i18n.md`.
- Ao fechar a especificação, consolidar as decisões e o *Mapa de Arquivos* na *Domain Sub-skill* correspondente em `.memory/` seguindo a skill `brainstorm-memory` (*Agentic Handoff*).
- Garantir que os critérios BDD possam ser validados manualmente no Expo Go e/ou via `src/__tests__/qa_validation.js`.
