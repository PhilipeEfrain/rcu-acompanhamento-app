# Tela: App Shell, Navegação por Abas & Segurança de Sessão
Descrição: Container raiz, barras de SafeArea opacas, navegação inferior (Hoje/Histórico/Ajustes), cortina de privacidade em background e bloqueio biométrico. Consulte ANTES de alterar App.tsx, BottomTabBar, BiometricLockScreen, PrivacyShieldOverlay ou biometricService.

## Regras de Negócio e Contratos
- **Abas Principais (`AppTab`):** Exatamente 3 abas (`today` -> Hoje, `history` -> Histórico, `settings` -> Privacidade/Ajustes), iniciando sempre em `today` (`DailyLogScreen`). Na Web, o container principal (`webShell`) aplica `maxWidth: 680` centralizado. A aba `history` recebe `onNavigateToToday` para redirecionar o usuário ao adicionar/editar um episódio de uma data selecionada.
- **SafeArea Sólida:** `topSafeAreaFill` e `bottomSafeAreaFill` devem ser 100% opacos (`#F8F9FE`, `zIndex: 999`) para evitar sobreposição de conteúdo com a status bar ou gestos do sistema.
- **Cortina de Privacidade (`PrivacyShieldOverlay`):** Ativa automaticamente (`visible = true`) sempre que `AppState` muda para `inactive` ou `background`, ocultando dados sensíveis na prévia de apps recentes. Desativa ao retornar para `active`.
- **Bloqueio Biométrico (`BiometricLockScreen`):**
  - Ao abrir o app, verifica `biometricService.isBiometricsEnabled()` (no `expo-secure-store`; `localStorage` na Web). Se ativo, inicia bloqueado (`isLocked = true`).
  - Ao ir para `inactive`/`background` com biometria ativa, rebloqueia o app imediatamente.
  - O desbloqueio usa `LocalAuthentication.authenticateAsync` com `disableDeviceFallback: false` (permite senha/PIN do aparelho).
- **Segurança na Web (Substituição do Bypass Atual — Planejado):**
  - **Proibido Bypass (`return true`):** `biometricService.ts` na Web NÃO pode retornar `true` simulado.
  - **PIN / Senha Mestra + Key Wrapping (`DEK` + Recovery Key):**
    - No 1º acesso na Web, gerar uma Chave de Dados (`DEK` `AES-GCM` 256-bit) e envolvê-la (*Key Wrapping*) duas vezes: uma pela chave derivada do **PIN/Senha Mestra** (`PBKDF2`) e outra por uma **Chave de Recuperação** exibida no onboarding (para o usuário anotar/baixar).
    - Permitir opção explícita de *"usar sem proteção"* mediante aviso claro de risco (dados sem criptografia por senha).
  - **Auto-Lock & Privacy Shield na Web:** Além de ocultar a interface via `PrivacyShieldOverlay` no evento `visibilitychange` (troca/ocultação de aba), aplicar **grace period de 60s** ao ocultar aba (evitando bloqueio durante seletor de arquivo `<input type="file">`) e **timer de inatividade (5 min)**; em ambos os eventos de bloqueio, limpar imediatamente a `DEK` da RAM e exibir a tela de desbloqueio por PIN/Senha.
  - **Esquecimento de PIN (Local-First):** Como não há servidor, a tela de bloqueio Web deve permitir **redefinir o PIN usando a Chave de Recuperação** (preservando os dados locais) ou, caso não tenha a chave, optar por **Wipe Completo (LGPD)** / **Restaurar Backup**.
  - **Headers HTTP (Deploy Web):** Exigir HTTPS (Secure Context para `crypto.subtle`), `Content-Security-Policy` restritiva (anti-XSS), `X-Frame-Options: DENY` e `Referrer-Policy: no-referrer`.
- **i18n na Segurança:** Todos os textos da tela de bloqueio, cortina, onboarding de PIN na Web e prompt nativo de biometria devem usar chaves traduzidas (`pt-BR`, `en-US`, `es-ES`).

## Divergências Conhecidas (Self-Healing Pendente)
- Nenhuma divergência pendente no momento.

## Mapa de Arquivos
- `App.tsx` -> Root (`SafeAreaProvider`, `GestureHandlerRootView`), estado de abas, `AppState` / `visibilitychange` + timer de inatividade (5 min), Privacy Shield e Lock Screen.
- `src/components/navigation/BottomTabBar.tsx` -> Barra inferior de 3 abas (`today`, `history`, `settings`).
- `src/components/security/BiometricLockScreen.tsx` -> Overlay de desbloqueio (biometria no Mobile; PIN/Senha Mestra + recuperação/wipe na Web).
- `src/components/security/WebSecurityOnboardingModal.tsx` -> Fluxo de 1º acesso na Web para criar PIN/Senha Mestra (com Chave de Recuperação) ou optar por uso sem proteção com aviso de risco.
- `src/components/security/PrivacyShieldOverlay.tsx` -> Cortina de privacidade ao minimizar o app ou ocultar aba.
- `src/security/biometricService.ts` -> Integração com `expo-local-authentication` / `expo-secure-store` (Mobile) e delegação segura para Web Auth/Crypto.
- `src/security/webKeyManager.ts` -> Derivação `PBKDF2`, *Key Wrapping* (`DEK` + Recovery Key) e ciclo de vida da chave em RAM (wipe on lock).
