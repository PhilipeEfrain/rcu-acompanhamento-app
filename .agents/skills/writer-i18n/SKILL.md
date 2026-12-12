---
name: writer-i18n
description: >-
  Diretrizes de UX Writing acolhedor (Flo-Style), internacionalização estrita em
  pt-BR, en-US e es-ES (zero strings hardcoded, 100% de paridade) e glossário
  seguro para a Política de Saúde da Google Play (Conta PF). Use ao criar, revisar
  ou traduzir textos de UI, PDF, guias ou Ficha da Loja.
---

# Skill: UX Writing, i18n (pt-BR / en-US / es-ES) & Play Policy Copy

Consolida o tom de voz, as regras estritas de internacionalização e o filtro editorial de conformidade do **RCU Acompanhamento**.

## 1. Princípios Editoriais (Flo-Style)
- **Acolhedor e Anti-Gatilho:** Tom humano, calmo e empático; nunca frio, julgador ou alarmista.
- **Concisão (< 15s):** Microcopy curto e escaneável para registro rápido no dia a dia.
- **Seguro para Conta PF (Google Play):** Posicionar sempre como **diário pessoal de hábitos, rotina e bem-estar**, nunca como diagnóstico, triagem clínica ou gestor de prescrições. Consulte a tabela completa em [play-policy-glossary.md](./references/play-policy-glossary.md).

## 2. Regras Estritas de i18n (3 Idiomas Obrigatórios)
1. **Tolerância Zero a Strings Hardcoded:** Todo texto visível em telas, componentes, modais, `Alert.alert`, prompts biométricos e PDFs (`reportGenerator.ts`) deve vir de `useTranslation()` ou `t(...)`.
2. **Paridade 100% nos 12 Namespaces:** Toda chave adicionada, renomeada ou removida deve ser sincronizada simultaneamente em:
   - `src/locales/pt-BR/<namespace>.json`
   - `src/locales/en-US/<namespace>.json`
   - `src/locales/es-ES/<namespace>.json`
3. **Interpolações Preservadas:** Manter exatamente os mesmos placeholders (`{{count}}`, `{{time}}`, `{{date}}`, `{{start}}`, `{{end}}`, `{{days}}`) nos 3 idiomas.
4. **Sem Chave Órfã:** Sempre registrar novos namespaces em `src/locales/i18n.ts` e na lista `locales` de `src/__tests__/qa_validation.js`.

## 3. Validação Obrigatória
Após qualquer edição em `src/locales/`, executar:
```bash
npm test
```
Confirmar `100% de paridade` em todos os arquivos JSON.
