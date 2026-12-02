# Finly — Máquinas de Estados (`STATE_MACHINES.md`)

> Transiciones válidas por entidad. Cualquier transición fuera de estas tablas debe ser rechazada por la capa de dominio.

---

## 1. Liquidación de Movimientos (`SettlementStatus`)

- `pending` → `settled` *(Confirmar liquidación; admite ajuste de monto final > 0)*
- `pending` → `cancelled` *(Liberar retención / anular pendiente)*
- `settled` → *(Estado contable firme; se modifica vía edición controlada o eliminación)*
- `cancelled` → *(Estado terminal; no aporta al saldo ni al gasto neto)*

## 2. Transferencias en Tránsito (`TransferTransitState`)

Para transferencias entre cuentas donde el débito en origen ocurre antes de la acreditación en destino:
- `initiated` → `debited_in_transit` *(Sale del Disponible de origen; pendiente de acreditar en destino)*
- `debited_in_transit` → `completed` *(Acreditado en destino; ambos lados `settled`)*
- `debited_in_transit` → `failed_reverted` *(No llegó a destino; se revierte débito en origen)*

## 3. Cotización de Tasas (`RateQuote`)

- `fresh` → `stale` *(Superó ventana de vigencia o falló refresh en red)*
- `stale` → `fresh` *(Sync exitoso contra `/api/bcv-rate`)*
- `fresh | stale | unavailable` → `manual` *(Sobrescritura explícita del usuario)*

## 4. Obligaciones Financieras (`FinancialObligation.status`)

- `active` → `partially_settled` | `settled` | `overdue` | `written_off`
- `partially_settled` → `settled` | `overdue` | `written_off`
- `overdue` → `partially_settled` | `settled` | `written_off`
- `settled` / `written_off` → *(Estados terminales salvo reversión explícita del último evento)*

## 5. Cuota OCR en Servidor (`OcrQuotaState`)

- `available (0..4)` → `reserved` *(Lock temporal mientras procesa imagen)*
- `reserved` → `consumed` *(Extracción exitosa con al menos monto válido)*
- `reserved` → `released` *(Error técnico de red/OCR o imagen ilegible; no pierde cuota)*
- `consumed (5/5)` → `limit_reached` *(Muestra `PlusSheet`; se reinicia el día 1 de cada mes)*

## 6. Sincronización en la Nube (`CloudSyncState`)

- `disabled` *(Local-only)* → `idle` *(Sesión + frase de cifrado configuradas)*
- `idle` → `syncing` *(Debounce 3s tras mutación o al volver online)*
- `syncing` → `synced` *(CAS exitoso: `revision_local === revision_remota`, incrementa a `revision + 1`)*
- `syncing` → `conflict` *(CAS rechazado: `revision_remota > expectedRevision`)*
- `syncing` → `offline_queued` *(Sin red; reintenta al evento `online`)*
