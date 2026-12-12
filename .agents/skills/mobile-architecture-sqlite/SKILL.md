---
name: mobile-architecture-sqlite
description: >-
  Padrões de engenharia React Native, Expo SDK 58, Zustand, Drizzle ORM + expo-sqlite
  (Local-First), migrações defensivas, biometria e exportação de arquivos no RCU Acompanhamento.
  Use ao implementar features, corrigir bugs, alterar schemas SQLite ou stores Zustand.
---

# Skill: Mobile Architecture & SQLite Local-First

Guia técnico de implementação para o stack real do **RCU Acompanhamento** (Expo SDK 58 + React 19.3 + React Native 0.88 + TypeScript strict).

## 1. Camadas e Responsabilidades
- **Telas (`src/screens/`):** Orquestração de estado, modais e layout. Evitar queries SQL diretas nas telas (usar stores ou repositórios).
- **Estado Global (`src/store/`):** Zustand (`useSymptomStore`, `useMedicationStore`).
  - Ao mutar lembretes ou registros, recarregar usando a `selectedDate` ativa (não hardcodar `today` quando o usuário pode estar visualizando outra data).
- **Persistência (`src/storage/`):**
  - `schema.ts`: definição Drizzle das 3 tabelas (`daily_symptom_logs`, `medications`, `medication_logs`).
  - `database.ts`: inicialização síncrona via `SQLite.openDatabaseSync('rcu_tracker.db')` + `CREATE TABLE IF NOT EXISTS` + array `migrations` com `ALTER TABLE` em `try/catch` para upgrades sem perda de dados.
  - `symptomRepository.ts` e `medicationRepository.ts`: encapsulam todas as queries Drizzle e mapeamento de tipos.
- **Segurança (`src/security/biometricService.ts`):** `expo-local-authentication` + `expo-secure-store` (com fallback seguro na Web).

## 2. Regras de Banco de Dados & Backup
1. **Enums Neutros:** Armazenar valores estáveis em inglês (`type_4`, `mild_activity`, `taken`), nunca strings traduzidas.
2. **Migrações Defensivas:** Toda nova coluna em `schema.ts` deve ser adicionada tanto no `CREATE TABLE IF NOT EXISTS` quanto no array `migrations` em `src/storage/database.ts`.
3. **Wipe Completo (LGPD):** Qualquer ação de apagar todos os dados deve limpar **todas as tabelas** (`daily_symptom_logs`, `medications`, `medication_logs`) e resetar o estado em memória das stores.
4. **Backup/Restore Local-First:** Backups JSON devem ser versionados (`schemaVersion`), incluir todas as tabelas relevantes, usar `expo-file-system` + `expo-sharing` no mobile (e Blob download na Web) e validar o JSON antes de restaurar.

## 3. Compatibilidade Expo SDK 58
- Consultar https://docs.expo.dev/versions/v58.0.0/ antes de adicionar ou usar módulos nativos.
- Manter `eas.json` com Node `>= 22.13` (`22.14.0`) e validar alterações de dependências com `npx expo-doctor@latest`.

## 4. Validação Pós-Implementação & Memória Viva
- Antes de editar `src/`, siga a Fase 1–3 de `living-memory` (`ls .memory/` + `head -n 2` + Mapa de Arquivos).
- Ao concluir alterações estruturais ou de regras de negócio, atualize a *Domain Sub-skill* correspondente em `.memory/` (Fase 5 — *Semantic GC*).
```bash
npx tsc --noEmit
npm test
```
