# Finly — Política de Reversión, Edición y Eliminación (`REVERSAL_POLICY.md`)

> Reglas obligatorias para que editar, borrar o desvincular nunca deje registros huérfanos ni saldos corruptos.

---

## 1. Transferencias vinculadas
- **Eliminar transferencia:** Borra atómicamente el registro `Transfer` y sus dos patas (`transfer_id`), incluyendo la comisión si existía.
- **Desvincular transferencia (`unlinkTransfer`):** Elimina el `Transfer`, limpia `transfer_id`/`transfer_direction` y restaura `nature` original (`consumption` para la salida, `earnings` para la entrada). La salida original vuelve a su monto bruto exacto.

## 2. Reembolsos vinculados
- **Eliminar un reembolso:** Restaura el `Gasto neto` del gasto padre al monto previo.
- **Eliminar o desvincular un gasto padre con reembolsos:** Está prohibido dejar un reembolso huérfano sin `linked_transaction_id`. El usuario debe elegir:
  1. Eliminar también los reembolsos vinculados, o
  2. Reasignar el reembolso a otro gasto, o
  3. Convertir el reembolso en ingreso ordinario (`nature: 'earnings'`).

## 3. Retenciones (`pending`)
- **Liberar (`pending → cancelled`):** No se borra el historial si el usuario quiere auditoría, pero deja de restar del Disponible.
- **Liquidar con ajuste:** Actualiza el monto final al liquidar sin descontar dos veces del Disponible.

## 4. Clasificación masiva (`Undo`)
- La ventana de **Deshacer (`Undo`)** permanece activa durante **10 segundos** tras aplicar el lote (o hasta cerrar el banner/toast).
- Si el usuario editó manualmente uno de los movimientos del lote después de clasificarlo, `Undo` **no** sobrescribe ese movimiento editado (o advierte cuáles se mantienen intactos).
- Si se elimina una `Category`, cualquier `SmartRule` asociada pasa a `enabled: false` (nunca se reasigna silenciosamente a otra categoría).
