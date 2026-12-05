# Dependências — RPG Game

> Gerado pelo Scout em 2026-12-04. Versões instaladas lidas de `node_modules`. Gerenciador: **npm** (workspaces). Runtime: Node v26.14.0 instalado (README exige ≥ 24, por `node:sqlite`).

## Raiz (`rpg-game`)
| Pacote | Faixa | Instalada | Uso |
|---|---|---|---|
| concurrently | ^9.1.2 | — | `npm run dev` |
| tsx | ^4.19.3 | — | execução TS (dev/testes) |
| typescript | ^5.8.2 | 5.9.3 | compilação |

## `@rpg-game/shared` (packages/shared)
| Pacote | Faixa | Instalada |
|---|---|---|
| zod | ^3.24.2 | 3.25.76 |

## `@rpg-game/server` (apps/server)
| Pacote | Faixa | Instalada | Uso |
|---|---|---|---|
| express | ^5.1.0 | 5.3.0 | API HTTP |
| socket.io | ^4.8.1 | 4.8.4 | tempo real |
| cors | ^2.8.5 | — | CORS |
| multer | ^2.0.0 | 2.5.0 | upload de imagens |
| zod | ^3.24.2 | 3.25.76 | validação |
| @rpg-game/shared | 0.1.0 | workspace | contratos |
| (dev) socket.io-client | ^4.8.1 | — | testes realtime |
| (dev) @types/{cors,express,multer,node} | — | — | tipos |

Banco: `node:sqlite` (módulo nativo do Node, sem dependência npm).

## `@rpg-game/web` (apps/web)
| Pacote | Faixa | Instalada | Uso |
|---|---|---|---|
| react / react-dom | ^19.0.0 | 19.3.1 | UI |
| socket.io-client | ^4.8.1 | — | tempo real |
| lucide-react | ^0.475.0 | — | ícones |
| @rpg-game/shared | 0.1.0 | workspace | contratos |
| (dev) vite | ^6.2.0 | 6.4.6 | bundler/dev server |
| (dev) @vitejs/plugin-react | ^4.3.4 | — | React |
| (dev) tailwindcss + @tailwindcss/vite | ^4.0.9 | 4.3.5 | estilos |

## Observações
- Sem bibliotecas de teste de UI, lint ou formatação. 🟢
- Sem dependência de SDK de IA (feature 002 reservada). 🟢
- Dependência de runtime crítica: `node:sqlite` exige Node ≥ 24 (🟡 ainda experimental em algumas versões; validar flags no Arqueólogo).
