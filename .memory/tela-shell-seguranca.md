# Tela: App Shell, Navegação por Abas, Ações Rápidas do Sistema & Segurança de Sessão
Descrição: Container raiz, barras de SafeArea opacas, navegação inferior (Hoje/Histórico/Ajustes), cortina de privacidade, bloqueio biométrico e pontos de entrada externos (App Shortcuts via expo-quick-actions e Android Quick Settings Tile). Consulte ANTES de alterar App.tsx, BottomTabBar, BiometricLockScreen, PrivacyShieldOverlay, biometricService, quickActions ou plugins/modules nativos de atalhos.

## Regras de Negócio e Contratos
- **Abas Principais (`AppTab`):** Exatamente 3 abas (`today`, `history`, `settings`), iniciando sempre em `today` (`DailyLogScreen`). A aba `history` recebe `onNavigateToToday` para redirecionar o usuário ao adicionar/editar um episódio de uma data selecionada.
- **SafeArea Sólida:** `topSafeAreaFill` e `bottomSafeAreaFill` devem ser 100% opacos (`#F8F9FE`, `zIndex: 999`) para evitar sobreposição de conteúdo com a status bar ou gestos do sistema.
- **Cortina de Privacidade (`PrivacyShieldOverlay`):** Ativa automaticamente (`visible = true`) sempre que `AppState` muda para `inactive` ou `background`, ocultando dados sensíveis na prévia de apps recentes. Desativa ao retornar para `active`.
- **Bloqueio Biométrico (`BiometricLockScreen`):**
  - Ao abrir o app, verifica `biometricService.isBiometricsEnabled()` (no `expo-secure-store`; `localStorage` na Web). Se ativo, inicia bloqueado (`isLocked = true`).
  - Ao ir para `inactive`/`background` com biometria ativa, rebloqueia o app imediatamente.
  - O desbloqueio usa `LocalAuthentication.authenticateAsync` com `disableDeviceFallback: false` (permite senha/PIN do aparelho).
- **i18n na Segurança:** Todos os textos da tela de bloqueio, cortina e prompt nativo de biometria devem usar chaves traduzidas (`pt-BR`, `en-US`, `es-ES`).
- **Ações Rápidas do Sistema (Android & iOS):**
  - **1. App Shortcuts (`expo-quick-actions` — Android & iOS):**
    - Dois atalhos dinâmicos registrados na inicialização e atualizados ao trocar o idioma (`i18n.on('languageChanged')`), com títulos discretos/neutros (`common:quickActions.*`) compatíveis com Google Play Conta PF e privacidade fora do app:
      1. `quick_new_entry`: redireciona para a aba `today`, seleciona a data de hoje (`getLocalDateString()`) e abre o formulário vazio (`startNewEntry`), com o chip `RepeatLastLogChip` disponível lá dentro.
      2. `quick_repeat_last`: redireciona para a aba `today`, busca o **último registro global** no SQLite (`symptomRepository.getLatestLog()`, mesmo de dias anteriores) e executa salvamento direto (`submitQuickRepeatLatest` -> `submitClonedEntry`) com **data e horário atuais**, recalculando período (`inferTimePeriod`) e severidade (`evaluateCrisis`), exibindo `CrisisFeedbackBottomSheet` sem abrir o formulário. **Fallback:** se não existir nenhum registro no histórico SQLite, abre o formulário vazio (`startNewEntry`).
    - Trata *cold start* (`QuickActions.initial` + `Linking.getInitialURL()`) e *warm start* (`QuickActions.addListener` + `Linking.addEventListener('url')`), com no-op seguro no Expo Go / Web.
  - **2. Android Quick Settings Tile (`QuickLogTileService` — exclusivo Android):**
    - Registrado via Config Plugin `plugins/withQuickSettingsTile.js` com ícone monocromático neutro (`ic_quick_log_tile.xml`) e rótulos localizados (`values`/`values-pt`/`values-es`).
    - Ao tocar no bloco, dispara deep link `rcu-acompanhamento://quick-action/new-entry` (`startActivityAndCollapse` com `PendingIntent` no Android 14+ e `Intent` no Android 7–13), abrindo o app na aba `today` com o formulário vazio (`startNewEntry`).
  - **3. Invariante de Segurança (Fila Pós-Biometria):**
    - `App.tsx` só consome `pendingQuickAction` quando `isAuthChecked && !isLocked`, impedindo execução ou gravação antes do desbloqueio biométrico (com consumo único/idempotente).
  - **4. Requisito de Build:** Requer **Development Build / EAS Build** para testar App Shortcuts e Quick Settings Tile no dispositivo (fallback seguro no Expo Go).

## Divergências Conhecidas (Self-Healing Pendente)
- `App.tsx` (linha 52) passa `'Desbloquear RCU Acompanhamento'` hardcoded em pt-BR para `biometricService.authenticate(...)`.
- `biometricService.ts` (linhas 50–51) define `cancelLabel: 'Cancelar'` e `fallbackLabel: 'Usar Senha'` hardcoded em pt-BR.

## Mapa de Arquivos
- `App.tsx` -> Root (`SafeAreaProvider`, `GestureHandlerRootView`), estado de abas, `AppState` listener, Privacy Shield e Biometric Lock.
- `src/components/navigation/BottomTabBar.tsx` -> Barra inferior de 3 abas (`today`, `history`, `settings`).
- `src/components/security/BiometricLockScreen.tsx` -> Overlay de desbloqueio biométrico.
- `src/components/security/PrivacyShieldOverlay.tsx` -> Cortina de privacidade ao minimizar o app.
- `src/security/biometricService.ts` -> Integração com `expo-local-authentication` e `expo-secure-store`.
- `src/services/quickActionsService.ts` -> Registro dos 2 App Shortcuts traduzidos (`quick_new_entry`, `quick_repeat_last`), parser de deep link e captura de *cold/warm start*.
- `plugins/withQuickSettingsTile.js` -> Config Plugin Expo que gera `QuickLogTileService.kt`, `ic_quick_log_tile.xml`, `quick_log_tile_strings.xml` (`en`/`pt`/`es`) e registra o `<service>` `BIND_QUICK_SETTINGS_TILE` no `AndroidManifest.xml`.
- `app.json` -> Define `scheme: "rcu-acompanhamento"` e registra os plugins `expo-quick-actions` e `./plugins/withQuickSettingsTile`.
- `src/locales/{pt-BR,en-US,es-ES}/common.json` -> Chaves i18n `quickActions.*` com 100% de paridade.
