---
name: flo-ui-design
description: >-
  Define o Design System Flo UI, tokens de cor, tipografia, ergonomia móvel,
  Bottom Sheets e diretrizes visuais sem gatilhos clínicos para o RCU Acompanhamento.
  Use ao criar ou estilizar telas, cards, modais, gráficos ou fluxos de interação.
---

# Skill: Flo UI/UX Mobile Design System

Define os padrões visuais e ergonômicos do **RCU Acompanhamento**, inspirados em interfaces acolhedoras, orgânicas e de baixa carga cognitiva.

## 1. Tokens Oficiais do Projeto
| Token | Valor | Uso |
| :--- | :--- | :--- |
| Fundo principal | `#F8F9FE` | Container das telas e áreas seguras (`SafeArea`) |
| Superfície de card | `#FFFFFF` | Cards, timeline, calendário e modais |
| Lavanda destaque | `#7B61FF` | CTAs primários, links ativos e destaques |
| Lavanda suave | `#8E63B8` / `#FAF5FF` / `#E9D8FD` | Acentos secundários, badges e bordas suaves |
| Texto primário | `#1E202B` / `#2D3142` | Títulos e rótulos principais |
| Texto secundário | `#6B7280` / `#64748B` | Subtítulos, metadados e legendas |
| Semântica de status | `#10B981` (estável), `#F59E0B` (leve), `#D85A7F` / `#EF4444` (intenso) | Calendário, gráficos e badges |

## 2. Padrões de Layout e Componentes
- **Estilização:** Usar `StyleSheet.create` nativo do React Native (o projeto não utiliza NativeWind).
- **Geometria:** Cards com `borderRadius` entre `16` e `24`, sombras suaves e espaçamento horizontal padrão de `20px`.
- **Ergonomia:** Áreas tocáveis mínimas de `44x44px` (`hitSlop` quando necessário), contraste legível (WCAG 2.1 AA) e `KeyboardAvoidingView` em formulários.
- **Bottom Sheets:** Preferir `@gorhom/bottom-sheet` ou modais deslizantes suaves para guias, exportações e gerenciamento de lembretes.
- **Safe Area:** Respeitar `useSafeAreaInsets()` sem sobrepor a barra de status nem a `BottomTabBar`.

## 3. Iconografia & Conformidade Visual (Google Play PF)
- Usar `lucide-react-native` com traço limpo.
- **Preferir ícones de rotina/bem-estar:** `CalendarCheck`, `Sun`, `Droplets`, `Sparkles`, `BookOpen`, `FileSpreadsheet`, `CheckCircle2`, `Shield`.
- **Evitar ícones médicos/hospitalares:** Não usar `Pill`, `Stethoscope`, `Brain` ou `HeartPulse` em fluxos principais para manter alinhamento com a categoria de Bem-Estar & Rotina.

## 4. Regra de Ouro de UI
- **Zero texto inline:** Todo texto visível deve vir de `useTranslation()` (`src/locales/`).
- Evitar duplicidade de controles na mesma tela (ex.: período inferido automaticamente pelo horário, sem seletor redundante).
