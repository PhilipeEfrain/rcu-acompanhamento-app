# Checklist de Segurança, Privacidade (LGPD) & Google Play (Conta PF)

## 1. Segurança & Privacidade Local-First
- [ ] **Zero-Log:** Nenhum `console.log`, `console.info` ou `console.debug` imprimindo sintomas, notas livres, horários ou lembretes.
- [ ] **Zero Rede Não Solicitada:** Nenhum dado do diário é enviado para APIs externas, analytics ou servidores em nuvem.
- [ ] **Biometria & Privacy Shield:**
  - `PrivacyShieldOverlay` cobre o app ao entrar em `inactive`/`background`.
  - `BiometricLockScreen` solicita autenticação ao retornar quando biometria está ativa.
  - Estado de biometria salvo em `expo-secure-store` (nunca em texto aberto no SQLite).
- [ ] **Sanitização de PDF (XSS/HTML Injection):** Notas do usuário e campos livres passam por `escapeHtml()` antes de entrar no template HTML de `reportGenerator.ts`.
- [ ] **Exclusão Completa (LGPD):** A ação de apagar todos os dados limpa `daily_symptom_logs`, `medications` e `medication_logs` e atualiza as stores em memória.

## 2. Conformidade Google Play (Conta Pessoal — Pessoa Física)
- [ ] **Tela Inicial ("Hoje"):** Sem botão/guia de SUS, sem termos "Medicamentos", "Estresse/Ansiedade", "Psicoterapia" ou ícones `Pill`/`Brain`/`Stethoscope`.
- [ ] **Lembretes de Rotina:** Terminologia neutra (*Lembretes da Rotina*, *marcar como concluído*, *Adicionar Lembrete*).
- [ ] **Guia de Bem-Estar:** Focado em hidratação, conforto diário, organização pessoal e cidadania — sem nomes de fármacos (mesalazina, corticoides, imunobiológicos), LME ou CID-10.
- [ ] **Ficha da Loja & Notas de Versão:** Sem mencionar nomes de doenças na descrição curta/completa (ex.: sem "Retocolite", "DII", "gastroenterologista") e com aviso de que o app é um diário pessoal de hábitos e não substitui profissionais de saúde.

## 3. Integridade Técnica & i18n
- [ ] **Paridade 3 idiomas:** `pt-BR`, `en-US` e `es-ES` com 100% das chaves e interpolações (`{{...}}`) idênticas.
- [ ] **Zero Hardcoded Strings:** Inclusive em `reportGenerator.ts`, `App.tsx`, `biometricService.ts` e `Alert.alert(...)`.
- [ ] **Datas Locais:** Nenhum cálculo de data do dia usando `toISOString().split('T')[0]` sem ajuste de fuso horário local.
- [ ] **Severidades Completas:** Todos os 4 níveis (`remission`, `mild_activity`, `moderate_to_severe_flare`, `severe_emergency`) tratados em calendário, cards e resumo mensal.
