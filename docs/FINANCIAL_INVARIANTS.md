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

## Fixtures de aceptación del piloto

Ejecutar cada caso sobre un libro conocido, comparar todos los agregados después de guardar y editar, y comprobar que la reversión recupera el estado anterior. Probar cancelación y eliminación donde el ciclo de vida las admite. Repetir después de cerrar la app y actualizar las cotizaciones.

| Operación aislada en USD salvo indicación | Saldo esperado | Ingreso real | Gasto neto |
|---|---|---:|---:|
| Gasto de 100 | −100 | 0 | +100 |
| Ingreso de 100 | +100 | +100 | 0 |
| Transferir 100 entre cuentas propias | −100 origen, +100 destino | 0 | 0 |
| Comisión de 5 | −5 una sola vez | 0 | +5 |
| Declarar deuda existente de 120 en tres cuotas de 40 | Sin cambio | 0 | 0 |
| Pagar 40 de capital con consumo ya reconocido | −40, pendiente 80 | 0 | 0 |
| Prestar 100 y recuperar 40 | −100 y luego +40, por cobrar 60 | 0 | 0 |
| Reembolsar 30 de un gasto de 100 | +30 en cuenta receptora | 0 | −30 en el mes del cobro |
| Retener 25 sobre 500 y liberar | Disponible 475 y luego 500, contable 500 | 0 | 0 |

Para Banesco Panamá → Binance, usar un libro de prueba con débito bruto 152855 centavos USD, recepción de 1500 USDT y comisión incluida de 500 centavos USD. Con referencia ilustrativa 1:1 la brecha es 23,55 USD. Repetir con cotizaciones históricas distintas de la paridad y verificar la valoración con fx.ts. En ambos casos el débito bruto sigue siendo 152855 centavos tras vincular o editar.
