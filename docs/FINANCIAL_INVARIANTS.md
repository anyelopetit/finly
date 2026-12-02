# Finly — Invariantes Financieras (`FINANCIAL_INVARIANTS.md`)

> Reglas matemáticas y contables que **nunca** pueden romperse. Toda modificación en `src/lib/calculations.ts`, `src/lib/accounts.ts`, `src/lib/fx.ts` o `src/store/dataStore.ts` debe pasar pruebas parametrizadas contra esta matriz.

---

## 1. Matriz Completa de Impacto Financiero

| Evento | Disponible | Contable | Ingreso real | Gasto neto | Obligaciones / Notas |
| :--- | :---: | :---: | :---: | :---: | :--- |
| Gasto confirmado (`consumption`, `settled`) | `−` | `−` | `—` | `+` | — |
| Ingreso confirmado (`earnings`, `settled`) | `+` | `+` | `+` | `—` | — |
| Gasto pendiente (`consumption`, `pending`) | `−` | `—` | `—` | `—` | Suma a `pendingOutflow` |
| Ingreso pendiente (`earnings`, `pending`) | `—` | `—` | `—` | `—` | Se muestra aparte en `pendingInflow` |
| Liberar retención (`pending → cancelled`) | `+` *(vuelve)* | `—` | `—` | `—` | Sale de `pendingOutflow` |
| Liquidar retención (`pending → settled`) | Ajuste delta | `−` | `—` | `+` | Si monto final difiere, ajusta delta en Disponible |
| Transferencia interna (`internal_transfer`) | Redistribuye | Redistribuye | `—` | `—` | Nunca suma a ingresos ni gastos |
| Comisión de transferencia | `−` | `−` | `—` | `+` | Forma parte del total debitado, **nunca duplica salida** |
| Reembolso confirmado (`refund`, `settled`) | `+` | `+` | `—` | `−` | Obligatorio `linked_transaction_id`; reconocido en mes del reembolso |
| Entregar préstamo (`receivable_principal`) | `−` | `−` | `—` | `—` | `+ Por cobrar` |
| Recuperar capital (`receivable_principal`) | `+` | `+` | `—` | `—` | `− Por cobrar` (amortiza capital primero) |
| Cobrar rendimiento (`earnings`) | `+` | `+` | `+` | `—` | Solo sobre el excedente por encima del capital |
| Recibir préstamo (`payable_principal`) | `+` | `+` | `—` | `—` | `+ Por pagar` |
| Pagar capital deuda (`payable_principal`) | `−` | `−` | `—` | `—` | `− Por pagar` |
| Pagar intereses (`interest_cost`) | `−` | `−` | `—` | `+` | Costo financiero |
| Declarar incobrable (`write_off`) | `—` | `—` | `—` | Separado | `− Por cobrar`; pérdida patrimonial separada de consumo |
| Asignar reserva virtual | `—` | `—` | `—` | `—` | No altera liquidez ni patrimonio |
| Clasificar / recategorizar movimiento | `—` | `—` | `—` | `—` | Solo cambia agrupación por categoría |

---

## 2. Reglas Críticas Anti-Errores

1. **Nunca duplicar salida en transferencias espejo:** Si salieron `1.528,55 USD` y entraron `1.500,00 USDT`, al vincular con `$5` de comisión y `$23,55` de brecha cambiaria, **la salida total de la cuenta origen sigue siendo exactamente `1.528,55 USD`** (`amount_out + fee_amount + brecha = 1.528,55`), jamás `1.533,55 USD`.
2. **Núcleo financiero único:** Ningún componente React calcula su propia versión de disponible, gasto neto o patrimonio. Todos consumen `src/lib/accounts.ts`, `src/lib/calculations.ts` y `src/lib/fx.ts`.
3. **Enteros siempre (`minor units`):** Todo monto persistido es entero (`Math.round`). Prohibido acumular errores de punto flotante.
4. **Cero mezcla de monedas sin convertir:** `100 USD + 93.000 VES + 100 USDT` convertidos a `USD` con `usd = 930`, `usdt = 1066.89` equivale exactamente a `314.72 USD` (`31472`).
5. **Reembolso sin gasto padre prohibido:** Un reembolso siempre tiene `linked_transaction_id`. Si se desvincula del gasto padre, el usuario debe reasignarlo a otro gasto o convertirlo explícitamente en `earnings` (ingreso ordinario).
