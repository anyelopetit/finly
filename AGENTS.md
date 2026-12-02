# Finly — Guía para Agentes y Desarrolladores (`AGENTS.md`)

> Lee primero los contratos aplicables en `docs/` antes de modificar cualquier módulo. Ninguna pantalla puede inventar reglas financieras propias.

## Mapa de Contratos Obligatorios

| Si vas a trabajar en... | Lee primero |
| :--- | :--- |
| Tipos, saldos, cálculos, estadísticas, presupuestos, obligaciones | [`docs/FINANCIAL_MODEL.md`](./docs/FINANCIAL_MODEL.md) y [`docs/FINANCIAL_INVARIANTS.md`](./docs/FINANCIAL_INVARIANTS.md) |
| Estados `pending/settled/cancelled`, cuotas OCR, sync o tasas | [`docs/STATE_MACHINES.md`](./docs/STATE_MACHINES.md) |
| Tasas BCV/USDT/EUR, conversiones `fx.ts`, redondeo o reembolsos | [`docs/FX_POLICY.md`](./docs/FX_POLICY.md) |
| Editar, borrar, desvincular transferencias/reembolsos o `Undo` | [`docs/REVERSAL_POLICY.md`](./docs/REVERSAL_POLICY.md) |
| Migraciones `v4 → v5`, backup E2E, cifrado o conflictos | [`docs/DATA_INTEGRITY.md`](./docs/DATA_INTEGRITY.md) |
| Tests, build, Capacitor, App Store / Google Play | [`docs/RELEASE_GATES.md`](./docs/RELEASE_GATES.md) |

## Principios del Código Existente
- **Unidades menores:** Todo monto se almacena como entero (`minor units`) en `src/lib/money.ts`.
- **Conversión única:** Toda conversión entre monedas pasa por `src/lib/fx.ts`.
- **Local-first:** El libro vive en `useDataStore` (`src/store/dataStore.ts`); nunca bloquear el registro por red.
- **Idioma UI:** Todo texto visible para el usuario está en español.
