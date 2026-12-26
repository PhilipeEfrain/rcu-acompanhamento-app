# Tela: Ajustes, Privacidade, Guias & Apoio Comunitário
Descrição: Aba Ajustes com seletor de idioma (pt-BR/en-US/es-ES), biometria, Privacy Shield, acesso a Lembretes da Rotina, Guias (Bem-Estar e Bristol), Exportação PDF/JSON, Wipe LGPD e Tip Jar. Consulte ANTES de alterar SettingsScreen, CareGuideBottomSheet, TipJarBottomSheet ou appConfig.ts.

## Regras de Negócio e Contratos
- **Seleção de Idioma:** Permite alternar em tempo real entre `pt-BR`, `en-US` e `es-ES`. A escolha manual do usuário **deve persistir** entre reinicializações do app (via `SecureStore` / `localStorage`).
- **Segurança & Biometria:**
  - Verifica disponibilidade de hardware/cadastro (`biometricService.isHardwareAvailable()`); se indisponível, desabilita o `Switch`.
  - Para **ativar** biometria, exige autenticação biométrica prévia bem-sucedida antes de gravar `true` no `SecureStore`.
  - Exibe status informativo fixo do `PrivacyShieldOverlay` (sempre ativo).
- **Lembretes da Rotina:** Card com ícone `CalendarCheck` mostrando contagem de lembretes ativos e abrindo `MedicationManagerBottomSheet` + `MedicationModal`.
- **Guias de Bem-Estar & Cidadania (`CareGuideBottomSheet` & `BristolGuideBottomSheet`):**
  - `CareGuideBottomSheet` é acessível **exclusivamente** pela aba Ajustes e possui 5 abas de estilo de vida (`sus` -> *Hidratação & Rotina*, `compounding` -> *Conforto Diário*, `flareCare` -> *Dias Sensíveis*, `doctorPrep` -> *Consulta Médica*, `rights` -> *Seus Direitos*), sem termos farmacológicos, LME ou CID-10.
  - `BristolGuideBottomSheet` abre em modo consulta visual (4 filtros: `all`, `constipation`, `ideal`, `diarrhea`).
- **Gestão de Dados (LGPD):**
  - **Exportar PDF:** Abre `ExportPdfBottomSheet`.
  - **Backup JSON:** Deve exportar um arquivo `.json` real (incluindo registros + lembretes + logs de rotina no contrato `RcuBackupBundle`: `{ schemaVersion: 1, exportedAt, data: { daily_symptom_logs, medications, medication_logs } }`) tanto na Web (download) quanto no Android/iOS (arquivo + `expo-sharing`), com previsão de fluxo de Restauração (Restore). Fixture mock disponível em `src/__tests__/fixtures/rcu_care_backup_mock.json`.
  - **Apagar Todos os Dados:** Pede confirmação destrutiva (`Alert.alert`) e **deve limpar todas as 3 tabelas SQLite** (`daily_symptom_logs`, `medications`, `medication_logs`) + resetar stores em memória.
- **Apoio Comunitário (`TipJarBottomSheet`):** Copia chave PIX de `APP_CONFIG.donations.pixKey` via `expo-clipboard` com feedback visual de 3s e abre links externos (Buy Me a Coffee / GitHub Sponsors) via `Linking.openURL`.

## Divergências Conhecidas (Self-Healing Pendente)
- `handleLanguageChange` não persiste o idioma escolhido; ao reabrir o app, volta para o idioma do sistema.
- `handleExportData` no Android/iOS apenas exibe um `Alert` com a contagem de registros (não grava nem compartilha arquivo `.json`, não inclui `medications`/`medication_logs` e não há Restore).
- `handleWipeData` chama apenas `symptomRepository.clearAll()`, deixando `medications` e `medication_logs` no SQLite.
- `handleExportData` contém strings hardcoded em pt-BR (`'Backup JSON'`, `'Total de registros exportados: ...'`, `'Falha ao exportar registros.'`).

## Mapa de Arquivos
- `src/screens/SettingsScreen.tsx` -> Tela principal de ajustes, privacidade, dados, guias e apoio.
- `src/components/care-guide/CareGuideBottomSheet.tsx` -> Guia de Hábitos, Bem-Estar & Cidadania (5 abas).
- `src/components/support/TipJarBottomSheet.tsx` -> Modal de apoio voluntário (PIX + links internacionais).
- `src/config/appConfig.ts` -> Configuração centralizada de chave PIX e URLs de apoio.
- `src/components/daily-log/BristolGuideBottomSheet.tsx` -> Guia visual ilustrado da escala de consistência.
- `src/components/history/ExportPdfBottomSheet.tsx` -> Modal de exportação de resumo PDF.
- `src/__tests__/fixtures/rcu_care_backup_mock.json` -> Fixture mock de backup (`RcuBackupBundle` v1) para simulação de importação/restauração das 3 tabelas.
