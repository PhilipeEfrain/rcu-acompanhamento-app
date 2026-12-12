# Compliance: Política Google Play (Conta PF), i18n (3 Idiomas) & Documentação da Loja
Descrição: Guardrails globais de conformidade para Conta Pessoal na Google Play, paridade estrita de 12 namespaces em pt-BR/en-US/es-ES e alinhamento da Ficha da Loja. Consulte ANTES de editar locales/, textos visíveis de UI/PDF ou docs/STORE_LISTING_ASO.md.

## Regras de Negócio e Contratos
- **Posicionamento Google Play (Conta Pessoal PF):** O aplicativo é publicado como **Diário Pessoal de Bem-Estar, Hábitos & Rotina**. As 9 telas internas ("Experiência no app") foram 100% aprovadas na v1.0.6 (build 9).
- **Termos & Ícones Proibidos na UI/Loja:**
  - Nunca usar na UI, no PDF ou na Ficha da Loja: diagnóstico médico, triagem hospitalar, prescrição, nomes de fármacos controlados (`Mesalazina`, `Azatioprina`, `Infliximabe`, `Vedolizumabe`, `Prednisona`, `AINEs`), `SUS`, `LME`, `CID-10`, `gastroenterologista`, `estresse/ansiedade` ou `psicoterapia`.
  - Nunca usar ícones clínicos (`Pill`, `Brain`, `Stethoscope`, `HeartPulse`) em fluxos principais; preferir `CalendarCheck`, `Sun`, `Droplets`, `Sparkles`, `BookOpen`, `CheckCircle2`.
- **i18n Estrito (12 Namespaces × 3 Idiomas):**
  - Idiomas suportados: `pt-BR`, `en-US`, `es-ES` (`fallbackLng: 'pt-BR'`).
  - Zero strings hardcoded em telas, modais, `Alert.alert`, biometria e PDF.
  - 100% de paridade de chaves e interpolações (`{{...}}`) entre os 3 idiomas, validada obrigatoriamente por `npm test` (`src/__tests__/qa_validation.js`).
- **Documentação Alinhada:** `README.md` e `docs/STORE_LISTING_ASO.md` devem refletir a stack real (Expo SDK 58 / RN 0.88 / React 19.3) e os textos aprovados para Conta PF na Play Store.

## Divergências Conhecidas (Self-Healing Pendente)
- **[CRÍTICO]** `MedicationModal.tsx` contém sugestões hardcoded de fármacos (`Mesalazina`, `Azatioprina`, `Infliximabe`, `Vedolizumabe`, `Prednisona`) + `'Salvando...'`.
- `src/locales/*/crisisFeedback.json` ainda cita *"gastroenterologista"*, *"anti-inflamatórios comuns (AINEs)"* e *"prescrito pelo seu médico"*.
- `reportGenerator.ts`, `App.tsx`, `biometricService.ts` e `SettingsScreen.tsx` contêm strings hardcoded em pt-BR (incluindo `"Alto / Ansiedade"` no PDF).
- `docs/STORE_LISTING_ASO.md` e `README.md` estão desatualizados frente à v1.0.6 e Expo SDK 58.

## Mapa de Arquivos
- `src/locales/i18n.ts` -> Configuração do `i18next` e registro dos 12 namespaces.
- `src/locales/pt-BR/*.json` -> Traduções Português (BR).
- `src/locales/en-US/*.json` -> Traduções Inglês (US).
- `src/locales/es-ES/*.json` -> Traduções Espanhol (ES).
- `docs/STORE_LISTING_ASO.md` -> Textos oficiais de Ficha da Loja (ASO).
- `docs/MEDICAL_DISCLAIMER.md` -> Termo de isenção de responsabilidade.
- `README.md` -> Documentação pública do repositório.
- `src/__tests__/qa_validation.js` -> Validação automatizada de paridade i18n, zero-log e invariantes.
