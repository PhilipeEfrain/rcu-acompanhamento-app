---
name: kanban-operations
description: >-
  Procedimentos opcionais do GitHub CLI (gh) para gerenciar Issues, Branches, Pull Requests
  e o Kanban no GitHub Projects (#4 - PhilipeEfrain) em fluxo de desenvolvedor solo.
  Use apenas quando o usuário solicitar operações de GitHub, Issues, PRs ou Kanban.
---

# Skill: Operações GitHub & Kanban (Projects #4 — Dev Solo)

Skill **opcional** para gerenciar o fluxo no repositório `PhilipeEfrain/rcu-acompanhamento-app` e no GitHub Projects `#4`. Não é obrigatória para alterações locais até que o usuário peça para criar Issues, abrir PRs ou atualizar o board.

## 1. Identificação do Projeto
- **Repositório:** `PhilipeEfrain/rcu-acompanhamento-app`
- **Project Number:** `4` (`https://github.com/users/PhilipeEfrain/projects/4/views/1`)

## 2. Comandos Úteis (`gh`)
1. **Criar Issue e adicionar ao Kanban:**
   ```bash
   ISSUE_URL=$(gh issue create --title "[Feature] Título" --body "Descrição..." --label "enhancement")
   gh project item-add 4 --owner PhilipeEfrain --url "$ISSUE_URL"
   ```
2. **Listar itens do board:**
   ```bash
   gh project item-list 4 --owner PhilipeEfrain
   ```
3. **Criar branch e abrir Pull Request:**
   ```bash
   git checkout -b feat/issue-<ID>-slug
   gh pr create --title "feat: #<ID> - Resumo" --body "Closes #<ID>"
   ```
4. **Merge em fluxo Dev Solo (sem auto-review):**
   > O GitHub não permite que o autor aprove o próprio PR (`gh pr review --approve` falha em contas solo). Faça o merge direto após validar `npx tsc --noEmit` e `npm test`:
   ```bash
   gh pr merge <PR_NUMBER> --squash --delete-branch
   ```
