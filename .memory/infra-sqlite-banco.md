# Infra: Persistência SQLite Local-First & Migrações Defensivas
Descrição: Banco de dados local rcu_tracker.db (expo-sqlite + Drizzle ORM), schema das 3 tabelas, migrações incrementais sem perda de dados e contratos de repositório. Consulte ANTES de alterar schema.ts, database.ts ou queries em storage/.

## Regras de Negócio e Contratos
- **100% Local-First & Zero-Log:** Todos os dados residem exclusivamente em `rcu_tracker.db` no dispositivo via `SQLite.openDatabaseSync('rcu_tracker.db')`. Nunca logar conteúdo de registros em `console.log`.
- **Schema Oficial (3 Tabelas em `schema.ts`):**
  1. `daily_symptom_logs`: registros de episódios (`id`, `date`, `time`, `bristol_type`, `blood_presence`, `pain_level`, `notes`, `severity`, `created_at`, `output_type`, `period`, `blood_aspect`, `stress_level`, `has_clots`, `mucus_presence`, `urgency_level`, `has_fever`, `has_dizziness`, `has_extreme_fatigue`, `has_tachycardia`).
  2. `medications`: lembretes da rotina (`id`, `name`, `dosage`, `frequency`, `time`, `times`, `start_date`, `instructions`, `active`, `created_at`).
  3. `medication_logs`: marcações diárias de conclusão (`id`, `medication_id`, `date`, `dose_index`, `scheduled_time`, `time`, `status`, `taken_at`).
- **Enums Neutros:** Todas as colunas categóricas gravam valores em inglês estáveis (`type_1`..`type_7`, `remission`, `taken`), imunes à troca de idioma.
- **Migrações Defensivas (`database.ts`):** Toda nova coluna adicionada ao `schema.ts` **deve** constar tanto no `CREATE TABLE IF NOT EXISTS` quanto no array `migrations` (`ALTER TABLE ... ADD COLUMN ...` executado em `try/catch`).
- **Upsert Idempotente:** `symptomRepository.save`, `medicationRepository.saveMedication` e `toggleMedicationDoseTaken` usam `onConflictDoUpdate` sobre a chave primária `id`.
- **Wipe Completo (LGPD):** Deve existir limpeza coordenada das 3 tabelas (`daily_symptom_logs`, `medications`, `medication_logs`), e na Web deve apagar também o banco `IndexedDB` e chaves/salt locais.
- **Camada Agnóstica de Plataforma (Mobile vs. Web — Planejado):**
  - **Mobile (iOS/Android):** Mantém `expo-sqlite` + Drizzle ORM (`rcu_tracker.db`) de forma síncrona/local.
  - **Web (PWA/Browser):** `database.ts` não pode chamar `SQLite.openDatabaseSync` no top-level do bundle Web. A persistência Web deve usar um adapter assíncrono em **IndexedDB criptografado** com **Web Crypto API (`AES-GCM` 256-bit + `PBKDF2`)** para as 3 coleções (`daily_symptom_logs`, `medications`, `medication_logs`), mantendo os mesmos contratos dos repositórios (`symptomRepository`, `medicationRepository`).
  - **Zero Plaintext em Repouso (Web):** Quando protegido por PIN/Senha Mestra, nenhum registro ou nota pode ser gravado em texto puro no `IndexedDB` ou `localStorage`.
  - **Persistência Garantida & Modo Efêmero (Web):** Solicitar `navigator.storage.persist()` após o primeiro registro/onboarding para reduzir risco de *storage eviction* pelo navegador; se `persist()` falhar ou o ambiente for detectado como efêmero/anônimo, sinalizar aviso discreto na UI.
  - **Portabilidade Mobile ↔ Web:** O schema das 3 tabelas é idêntico entre SQLite (Mobile) e IndexedDB (Web), permitindo importação/restore idempotente por `id` entre plataformas.

## Divergências Conhecidas (Self-Healing Pendente)
- Nenhuma divergência pendente no momento.

## Mapa de Arquivos
- `src/storage/schema.ts` -> Definição Drizzle ORM das 3 tabelas e tipos inferidos (compartilhado).
- `src/storage/database.ts` & `src/storage/database.web.ts` -> Inicialização isolada por plataforma (SQLite no Mobile; stub seguro na Web).
- `src/storage/webCryptoStorage.ts` -> Wrapper IndexedDB + criptografia `AES-GCM` em repouso usando chave em RAM.
- `src/storage/backupService.ts` -> Exportação/Restauração portátil (JSON aberto ou criptografado) e controle de *Local Nudge*.
- `src/storage/symptomRepository.ts` -> CRUD de `daily_symptom_logs` e agregações mensais (via adapter de plataforma).
- `src/storage/medicationRepository.ts` -> CRUD de `medications` e `medication_logs` (via adapter de plataforma).
