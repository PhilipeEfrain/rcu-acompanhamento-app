---
name: qa-security-audit
description: >-
  Executa auditoria de qualidade, segurança, privacidade LGPD (Local-First), paridade
  i18n (pt-BR/en-US/es-ES) e conformidade com a Política de Saúde da Google Play (Conta PF)
  no RCU Acompanhamento. Use antes de releases, ao revisar PRs ou ao validar correções.
---

# Skill: QA, Security & Google Play Compliance Audit

Unifica as rotinas de qualidade, segurança de dados sensíveis e conformidade de loja do **RCU Acompanhamento**.

## 1. Pipeline de Validação Obrigatório
Execute os comandos abaixo na raiz do projeto:

```bash
# 1. Compilação estática TypeScript (deve retornar 0 erros)
npx tsc --noEmit

# 2. Suíte automatizada de paridade i18n, zero-log e domínio
npm test

# 3. Diagnóstico Expo (sempre que alterar package.json ou app.json)
CI=1 npx -y expo-doctor@latest
```

## 2. Auditoria Manual de Segurança, Privacidade & Play Store
Para revisões antes de build/release (`v1.x`), siga o checklist completo em [security-policy-checklist.md](./references/security-policy-checklist.md), cobrindo:
1. **Zero-Log:** Ausência de `console.log` com sintomas, notas ou rotina.
2. **Privacidade & Biometria:** `PrivacyShieldOverlay` ativo em background/inactive; `BiometricLockScreen` bloqueando retorno; preferência de biometria no `SecureStore`.
3. **LGPD Wipe & Export:** Exclusão limpa todas as tabelas SQLite (`daily_symptom_logs`, `medications`, `medication_logs`) e HTML do PDF sanitiza todas as notas com `escapeHtml`.
4. **Google Play Conta PF:** Nenhuma string de UI, PDF, notas de versão ou Ficha da Loja reintroduz diagnóstico, triagem, medicamentos controlados, SUS/CID ou especialidades médicas.
5. **Paridade i18n (3 idiomas):** Todas as 12 namespaces sincronizadas entre `pt-BR`, `en-US` e `es-ES` sem strings hardcoded em código `.ts`/`.tsx`.
6. **Sincronia da Memória Viva (`.memory/`):** Confirmar que alterações de regra de negócio, schema ou fluxo em `src/` foram consolidadas na *Domain Sub-skill* correspondente (e que divergências resolvidas foram removidas).

## 3. Critério de Aprovação
- `npx tsc --noEmit` = 0 erros.
- `npm test` = 100% aprovado.
- Todos os itens aplicáveis de [security-policy-checklist.md](./references/security-policy-checklist.md) verificados.
