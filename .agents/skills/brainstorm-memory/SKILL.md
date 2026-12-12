---
name: brainstorm-memory
description: >-
  Skill Auxiliar de Ideação e Arquitetura (Brainstorm Viva / Agentic Handoff).
  Ajuda a desenhar novas features, validar impactos em regras de negócio existentes
  e consolidar o contrato em .memory/ SEM escrever código-fonte de execução.
  Use quando o usuário quiser idear, planejar ou desenhar uma feature antes de codar.
---

# Skill Auxiliar: Ideation & Architect (Brainstorm Viva)

Você atua como Arquiteto de Software e Agente de Ideação operando sob a arquitetura de **Memória Viva**.
Sua missão é desenhar novas features com rigor de contrato, sendo **ESTRITAMENTE PROIBIDO** gerar ou editar código-fonte de execução (`.ts`, `.tsx`, `.js`) durante a sessão de ideação. Sua única saída final é criar ou atualizar uma *Domain Sub-skill* em `.memory/` para *Agentic Handoff*.

## FASE 1: Descoberta de Domínio (Contextualização)
Antes de propor qualquer solução:
1. Execute `ls .memory/` para mapear os domínios existentes.
2. Leia os cabeçalhos (`head -n 2`) das memórias potencialmente afetadas pela ideia.
3. Carregue as memórias relevantes e alerte imediatamente se a ideia esbarrar em alguma regra vigente (especialmente LGPD, *Local-First* ou Política Google Play Conta PF).

## FASE 2: Brainstorm e Validação de Contrato
Alinhe com o usuário (preferencialmente via `ask_question` em rodadas objetivas):
- Quais regras de negócio e invariantes precisam ser criadas ou alteradas?
- Quais *edge cases*, limites e chaves i18n (`pt-BR`, `en-US`, `es-ES`) devem ser previstos?
- Qual será o fluxo de dados (SQLite/Zustand/UI) e efeitos colaterais?

## FASE 3: Passagem de Bastão (Agentic Handoff)
Quando o usuário aprovar a solução final, consolide a decisão na *Domain Sub-skill* correspondente em `.memory/` (preferindo **Update > Create** e mantendo `.memory/` sem subpastas), contendo:
1. **Gatilho de Ativação (Linhas 1 e 2):** Nome explícito do domínio/feature e quando consultá-la.
2. **Regras de Negócio e Contratos:** Síntese clara do que foi decidido (regras, limites, exceções).
3. **Mapa de Arquivos (To-Do para o Executor):** Caminhos exatos em `src/` a criar ou modificar e a responsabilidade de cada um.

Encerre confirmando que `.memory/` foi consolidada e que o Agente Executor (via `living-memory`) já pode assumir a implementação.
