# RCU Acompanhamento — Diretrizes Globais (`AGENTS.md`)

## 1. Protocolo Obrigatório: Memória Viva (`.memory/`)
Este repositório utiliza a arquitetura **Living Memory (Memória Viva)**. O código-fonte (`src/`, `App.tsx`) é o artefato de execução; `.memory/` é o artefato de intenção.
- **FASE 1 (Antes de qualquer busca global ou edição):** Execute `ls .memory/` e leia apenas `head -n 2 .memory/<candidato>.md` para triagem de baixo custo antes de abrir arquivos em `src/`.
- **FASE 2 (Auditoria de Conflitos):** Se um pedido violar uma regra registrada em `.memory/`, pare e peça confirmação explícita antes de editar código.
- **FASE 3–5 (Injeção Cirúrgica, Self-Healing & DoD):** Use o *Mapa de Arquivos* de `.memory/`, reconcilie divergências encontradas e atualize a *Domain Sub-skill* correspondente no *Definition of Done* (**Update > Create**, sem subpastas em `.memory/`). Consulte a skill `living-memory` para o protocolo completo (e `brainstorm-memory` para ideação sem código).
- **Hard Lock:** O hook `.githooks/pre-commit` bloqueia commits em `src/`/`App.tsx` sem sincronia em `.memory/` (use `git commit --no-verify` apenas para ajustes estritamente cosméticos).

## 2. Documentação Expo (Obrigatório)
- **Expo SDK 58:** Leia a documentação versionada exata em https://docs.expo.dev/versions/v58.0.0/ antes de escrever ou alterar código que utilize módulos Expo.

## 3. Stack Real do Projeto
- **Runtime:** Expo SDK 58 (`^58.0.0`), React 19.3, React Native 0.88, TypeScript strict (zero `any`).
- **UI & Estado:** `StyleSheet` nativo (sem NativeWind), `lucide-react-native`, `@gorhom/bottom-sheet`, Zustand 5.
- **Dados:** 100% *Local-First* via `expo-sqlite` + Drizzle ORM (`src/storage/`). Sem backend, sem telemetria, sem anúncios.
- **i18n:** `i18next` + `react-i18next` em 3 idiomas obrigatórios (`pt-BR`, `en-US`, `es-ES`).

## 4. Guardrail Google Play — Conta Pessoal (Sempre Ativo)
O app é publicado sob **Conta Pessoal (Pessoa Física)** como **Diário Pessoal de Bem-Estar, Hábitos & Rotina**.
- **NUNCA** introduzir na UI, nos textos de loja ou em novos componentes: diagnóstico médico, triagem hospitalar, prescrição, nomes de medicamentos controlados (ex.: mesalazina, imunobiológicos), referências a SUS/LME/CID-10 ou especialidades médicas (ex.: gastroenterologista).
- **SEMPRE** usar terminologia de hábitos/rotina/bem-estar e ícones neutros (`CalendarCheck`, `Sun`, `Droplets`, `Sparkles`) em vez de ícones clínicos (`Pill`, `Brain`, `Stethoscope`).

## 5. Privacidade (LGPD) & Zero Strings Hardcoded
- **Zero-Log:** Nunca registrar dados de sintomas, notas ou rotina em `console.log`.
- **i18n Estrito:** Todo texto visível ao usuário deve usar chaves em `src/locales/{pt-BR,en-US,es-ES}/` com 100% de paridade.
- **Validação Obrigatória:** Após alterações de código ou tradução, validar com `npx tsc --noEmit` e `npm test`.
