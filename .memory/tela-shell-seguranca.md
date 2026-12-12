# Tela: App Shell, Navegação por Abas & Segurança de Sessão
Descrição: Container raiz, barras de SafeArea opacas, navegação inferior (Hoje/Histórico/Ajustes), cortina de privacidade em background e bloqueio biométrico. Consulte ANTES de alterar App.tsx, BottomTabBar, BiometricLockScreen, PrivacyShieldOverlay ou biometricService.

## Regras de Negócio e Contratos
- **Abas Principais (`AppTab`):** Exatamente 3 abas (`today`, `history`, `settings`), iniciando sempre em `today` (`DailyLogScreen`). A aba `history` recebe `onNavigateToToday` para redirecionar o usuário ao adicionar/editar um episódio de uma data selecionada.
- **SafeArea Sólida:** `topSafeAreaFill` e `bottomSafeAreaFill` devem ser 100% opacos (`#F8F9FE`, `zIndex: 999`) para evitar sobreposição de conteúdo com a status bar ou gestos do sistema.
- **Cortina de Privacidade (`PrivacyShieldOverlay`):** Ativa automaticamente (`visible = true`) sempre que `AppState` muda para `inactive` ou `background`, ocultando dados sensíveis na prévia de apps recentes. Desativa ao retornar para `active`.
- **Bloqueio Biométrico (`BiometricLockScreen`):**
  - Ao abrir o app, verifica `biometricService.isBiometricsEnabled()` (no `expo-secure-store`; `localStorage` na Web). Se ativo, inicia bloqueado (`isLocked = true`).
  - Ao ir para `inactive`/`background` com biometria ativa, rebloqueia o app imediatamente.
  - O desbloqueio usa `LocalAuthentication.authenticateAsync` com `disableDeviceFallback: false` (permite senha/PIN do aparelho).
- **i18n na Segurança:** Todos os textos da tela de bloqueio, cortina e prompt nativo de biometria devem usar chaves traduzidas (`pt-BR`, `en-US`, `es-ES`).

## Divergências Conhecidas (Self-Healing Pendente)
- `App.tsx` (linha 52) passa `'Desbloquear RCU Acompanhamento'` hardcoded em pt-BR para `biometricService.authenticate(...)`.
- `biometricService.ts` (linhas 50–51) define `cancelLabel: 'Cancelar'` e `fallbackLabel: 'Usar Senha'` hardcoded em pt-BR.

## Mapa de Arquivos
- `App.tsx` -> Root (`SafeAreaProvider`, `GestureHandlerRootView`), estado de abas, `AppState` listener, Privacy Shield e Biometric Lock.
- `src/components/navigation/BottomTabBar.tsx` -> Barra inferior de 3 abas (`today`, `history`, `settings`).
- `src/components/security/BiometricLockScreen.tsx` -> Overlay de desbloqueio biométrico.
- `src/components/security/PrivacyShieldOverlay.tsx` -> Cortina de privacidade ao minimizar o app.
- `src/security/biometricService.ts` -> Integração com `expo-local-authentication` e `expo-secure-store`.
