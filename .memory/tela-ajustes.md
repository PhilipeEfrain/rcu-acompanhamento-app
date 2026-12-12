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
  - **Backup & Restauração JSON:**
    - **Exportação Real (`backupService.exportBackupJson`):** Gera payload versionado `schemaVersion: 2` contendo todas as 3 tabelas SQLite (`dailySymptomLogs`, `medications`, `medicationLogs`) + metadados (`app: "rcu-acompanhamento"`, `exportedAt`). No Android/iOS grava arquivo `.json` no cache via `expo-file-system` (`File`/`Paths`) e compartilha via `expo-sharing`; na Web faz download direto.
    - **Importação com Prévia & Escolha (`backupService.pickAndParseBackupFile` + `restoreBackupData`):**
      - Seleciona arquivo `.json` via `expo-document-picker` (Android/iOS/Web), valida e sanitiza via `backupSerializer.ts` com retrocompatibilidade para backups v1 (array simples ou `{ logs: [...] }`), sem `console.log` de dados (LGPD).
      - Exibe prévia da contagem (*X registros, Y lembretes, Z marcações*) permitindo escolher entre **Mesclar (`merge`)** (upsert por `id` nas 3 tabelas) ou **Substituir tudo (`replace`)** (limpa as 3 tabelas e restaura exatamente o arquivo).
      - **Pós-restauração:** recarrega `useSymptomStore`, `useMedicationStore` e re-sincroniza `syncRoutineNotifications`.
    - **i18n Estrito:** Todas as mensagens em `src/locales/{pt-BR,en-US,es-ES}/settings.json`.
  - **Apagar Todos os Dados:** Pede confirmação destrutiva (`Alert.alert`) e **deve limpar todas as 3 tabelas SQLite** (`daily_symptom_logs`, `medications`, `medication_logs`) + resetar stores em memória.
- **Apoio Comunitário (`TipJarBottomSheet`):** Copia chave PIX de `APP_CONFIG.donations.pixKey` via `expo-clipboard` com feedback visual de 3s e abre links externos (Buy Me a Coffee / GitHub Sponsors) via `Linking.openURL`.

## Divergências Conhecidas (Self-Healing Pendente)
- `handleLanguageChange` não persiste o idioma escolhido; ao reabrir o app, volta para o idioma do sistema.

## Mapa de Arquivos
- `src/screens/SettingsScreen.tsx` -> Tela principal de ajustes, privacidade, dados, guias e apoio.
- `src/components/care-guide/CareGuideBottomSheet.tsx` -> Guia de Hábitos, Bem-Estar & Cidadania (5 abas).
- `src/components/support/TipJarBottomSheet.tsx` -> Modal de apoio voluntário (PIX + links internacionais).
- `src/config/appConfig.ts` -> Configuração centralizada de chave PIX e URLs de apoio.
- `src/components/daily-log/BristolGuideBottomSheet.tsx` -> Guia visual ilustrado da escala de consistência.
- `src/components/history/ExportPdfBottomSheet.tsx` -> Modal de exportação de resumo PDF.
- `src/domain/backup/backupSerializer.ts` -> Serialização/validação pura (`BackupPayloadV2`, retrocompatibilidade v1 e sanitização).
- `src/services/backupService.ts` -> Exportação real (`expo-file-system` + `expo-sharing` / Web download), seleção (`expo-document-picker`) e restauração (`merge` | `replace`) nas 3 tabelas SQLite.
- `src/storage/medicationRepository.ts` -> `getAllMedicationLogs()`, `saveMedicationLog()` e `clearAll()` para backup/restore e wipe LGPD.
- `src/locales/{pt-BR,en-US,es-ES}/settings.json` -> Chaves i18n para exportar/importar JSON, prévia de contagem, escolha `Mesclar` vs `Substituir tudo` e mensagens de validação/sucesso.
