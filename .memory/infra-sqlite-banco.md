# Infra: Persistência SQLite Local-First & Migrações Defensivas
Descrição: Banco de dados local rcu_tracker.db (expo-sqlite + Drizzle ORM), schema das 3 tabelas, migrações incrementais sem perda de dados e contratos de repositório. Consulte ANTES de alterar schema.ts, database.ts ou queries em storage/.

## Regras de Negócio e Contratos
- **100% Local-First & Zero-Log:** Todos os dados residem exclusivamente em `rcu_tracker.db` no dispositivo via `SQLite.openDatabaseSync('rcu_tracker.db')`. Nunca logar conteúdo de registros em `console.log`.
- **Schema Oficial (3 Tabelas em `schema.ts`):**
  1. `daily_symptom_logs`: registros de episódios (`id`, `date`, `time`, `bristol_type`, `blood_presence`, `pain_level`, `notes`, `severity`, `created_at`, `output_type`, `period`, `blood_aspect`, `stress_level`, `has_clots`, `mucus_presence`, `urgency_level`, `has_fever`, `has_dizziness`, `has_extreme_fatigue`, `has_tachycardia`).
  2. `medications`: lembretes da rotina (`id`, `name`, `dosage`, `frequency`, `time`, `times`, `instructions`, `active`, `start_date`, `phase_type`, `duration_days`, `created_at`).
  3. `medication_logs`: marcações diárias de conclusão (`id`, `medication_id`, `date`, `dose_index`, `scheduled_time`, `time`, `status`, `taken_at`).
- **Enums Neutros:** Todas as colunas categóricas gravam valores em inglês estáveis (`type_1`..`type_7`, `remission`, `taken`, e para ciclos: `phase_type` em `'initial' | 'continuous'`), imunes à troca de idioma.
- **Migrações Defensivas (`database.ts`):** Toda nova coluna adicionada ao `schema.ts` **deve** constar tanto no `CREATE TABLE IF NOT EXISTS` quanto no array `migrations` (`ALTER TABLE ... ADD COLUMN ...` executado em `try/catch`).
- **Upsert Idempotente:** `symptomRepository.save`, `medicationRepository.saveMedication` e `toggleMedicationDoseTaken` usam `onConflictDoUpdate` sobre a chave primária `id`.
- **Wipe Completo (LGPD) & Restore:** Deve existir limpeza coordenada das 3 tabelas (`daily_symptom_logs`, `medications`, `medication_logs`) e suporte a leitura/upsert completo das 3 tabelas para Backup & Restauração JSON (`schemaVersion: 2`, modos `merge` e `replace`).

## Divergências Conhecidas (Self-Healing Pendente)
- `symptomRepository.getMonthStats` não soma `severe_emergency` em `flareDays`.

## Mapa de Arquivos
- `src/storage/schema.ts` -> Definição Drizzle ORM das 3 tabelas e tipos inferidos.
- `src/storage/database.ts` -> Abertura síncrona do SQLite, DDL inicial e migrações defensivas.
- `src/storage/symptomRepository.ts` -> CRUD de `daily_symptom_logs` e agregações mensais.
- `src/storage/medicationRepository.ts` -> CRUD de `medications` e `medication_logs`.
