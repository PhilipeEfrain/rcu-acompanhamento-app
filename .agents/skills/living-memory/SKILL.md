---
name: living-memory
description: >-
  Skill Mãe da arquitetura Memória Viva (Living Memory). Orquestra o protocolo
  obrigatório de 5 fases (Triagem de Baixo Custo em .memory/, Auditoria de Conflitos,
  Injeção Cirúrgica, Self-Healing e Semantic GC no Definition of Done). Use antes
  de qualquer investigação, correção de bug ou alteração de código em src/ ou App.tsx.
---

# Skill Mãe: Living Memory (Memória Viva)

Você atua em um repositório indexado pela arquitetura de **Memória Viva**. O código-fonte (`src/`, `App.tsx`) é o **artefato de execução**; a pasta `.memory/` é o **artefato de intenção** (regras de negócio, invariantes e contratos de domínio).

Siga estritamente o protocolo de **5 fases** em todas as tarefas de engenharia:

## FASE 1: Triagem de Baixo Custo (Discovery / Search Inversion)
**NUNCA** faça buscas globais (`grep` ou leitura ampla de `src/`) antes de consultar `.memory/`.
1. Execute `ls .memory/` para listar as *Domain Sub-skills* existentes (arquivos planos em `kebab-case` prefixados por tela/domínio: `tela-`, `modal-`, `infra-`, `compliance-`).
2. Descarte arquivos irrelevantes pelo nome. Para validar candidatos, leia **apenas as 2 primeiras linhas** com `head -n 2 .memory/<arquivo>.md`.
3. Carregue o arquivo completo apenas se o gatilho das 2 primeiras linhas confirmar relevância para a tarefa.

## FASE 2: Auditoria de Conflitos (Validation)
Antes de alterar código, confronte o pedido do usuário com as **Regras de Negócio e Contratos** registrados na *Domain Sub-skill* carregada.
- Se a solicitação conflitar, violar ou modificar uma regra vigente (limites, invariantes de severidade, LGPD ou Política Google Play Conta PF), **PARE imediatamente**.
- Aponte o conflito ao usuário e pergunte **explicitamente** se ele aprova substituir a regra ou se trata de uma exceção isolada. Só avance após confirmação.

## FASE 3: Injeção Cirúrgica
Utilize a seção **Mapa de Arquivos** da *Domain Sub-skill* selecionada para abrir e editar **apenas** os arquivos de código pertinentes à demanda.

## FASE 4: Validação de Consistência e Self-Healing (Auto-Cura)
Ao abrir os arquivos indicados no *Mapa de Arquivos*:
- Confronte a implementação real em produção com as regras registradas na *Domain Sub-skill*.
- Se detectar divergências causadas por alterações manuais ou débitos técnicos (incluindo itens listados em `Divergências Conhecidas`), sinalize o desalinhamento ao desenvolvedor e reconcilie código + *Sub-skill* para manter o contrato sincronizado.

## FASE 5: Semantic GC & Consolidação (Definition of Done)
A tarefa **só está concluída** quando `.memory/` estiver sincronizada:
1. Avalie se a alteração modificou regra de negócio, contrato, fluxo, schema ou criou módulo estrutural (ajustes estritamente cosméticos/sintáticos não devem gerar ruído em `.memory/`, podendo usar `git commit --no-verify`).
2. Se relevante, atualize a *Domain Sub-skill* correspondente em `.memory/` (e remova da lista de `Divergências Conhecidas` o que tiver sido corrigido).
3. **Regra de Ouro (Update > Create):** Prefira atualizar ou fundir memórias do mesmo domínio em vez de criar arquivos redundantes ou fragmentados. Mantenha `.memory/` sem subpastas.
4. Valide `npx tsc --noEmit` e `npm test`.
