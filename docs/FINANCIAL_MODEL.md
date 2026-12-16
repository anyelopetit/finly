# Finly — Modelo Financiero Canónico (`FINANCIAL_MODEL.md`)

> Fuente única de verdad sobre qué es el dinero, cómo se clasifica y cómo se derivan los saldos en Finly. Ninguna pantalla o hook puede inventar su propia interpretación fuera de este contrato.

---

## 1. Tres dimensiones independientes de todo movimiento

En `v5+`, cada `Transaction` persistida debe contener obligatoriamente estas tres dimensiones:

1. **Dirección monetaria (`type`):** `'income' | 'expense'` — indica exclusivamente si entra o sale dinero de una cuenta.
2. **Naturaleza económica (`nature`):** qué representa contablemente el movimiento:
   - `'consumption'`: gasto real de consumo o servicio.
   - `'earnings'`: ingreso real (salario, freelance, ventas, rendimiento cobrado).
   - `'internal_transfer'`: movimiento entre cuentas propias (no altera patrimonio neto salvo comisión).
   - `'refund'`: devolución vinculada a un gasto previo (`linked_transaction_id` obligatorio).
   - `'receivable_principal'`: entrega o recuperación de capital prestado.
   - `'payable_principal'`: recepción o pago de capital adeudado (préstamo recibido / cuotas).
   - `'interest_cost'`: pago de intereses o costo financiero de una deuda.
   - `'write_off'`: pérdida reconocida por capital incobrable (patrimonial, separada del consumo operativo).
3. **Estado de liquidación (`settlement_status`):** `'pending' | 'settled' | 'cancelled'`.

---

## 2. Liquidez: Saldo Contable vs. Disponible vs. Entradas Pendientes

Fórmula oficial en toda la app:

$$\text{Disponible} = \text{Contable} - \text{Retenciones (salidas pending)}$$

- **Saldo Contable (`ledgerBalance`):** suma de movimientos `settled` en la cuenta.
- **Retenciones (`pendingOutflow`):** suma de salidas (`expense`) en estado `pending`. Reducen el **Disponible** inmediatamente, pero no suman al **Gasto neto** hasta liquidarse (`settled`).
- **Entradas pendientes (`pendingInflow`):** ingresos o cobros `pending` **NO** aumentan el Disponible ni el Contable hasta acreditarse (`settled`). Se muestran por separado si existen.
- **Movimientos `cancelled`:** nunca contribuyen de forma permanente al saldo; cancelar una retención simplemente deja de restar del Disponible.

---

## 3. Obligaciones Financieras (`FinancialObligation` + `ObligationEvent`)

No se mezclan préstamos otorgados ni deudas recibidas/compras a cuotas bajo contadores sueltos. Se modelan con una entidad común y eventos vinculados (las compras a cuotas —como Cashea, carro o hipoteca— se registran manualmente como **Deudas** `payable` con calendario editable, sin un tipo `bnpl` separado):

```ts
export type ObligationKind = 'receivable' | 'payable';

export interface FinancialObligation {
  id: string;
  kind: ObligationKind;
  counterparty: string;
  currency: Currency;
  principalMinor: number;
  expectedTotalMinor: number;
  dueDate: string | null;
  status: 'active' | 'partially_settled' | 'settled' | 'overdue' | 'written_off';
  createdAt: string;
}

export type ObligationEventType =
  | 'disbursement' // entrega inicial o recepción del préstamo
  | 'collection'   // cobro recibido
  | 'payment'      // pago realizado
  | 'interest'     // interés/costo financiero
  | 'write_off'    // pérdida incobrable
  | 'adjustment';  // ajuste explícito

export interface ObligationEvent {
  id: string;
  obligationId: string;
  type: ObligationEventType;
  amountMinor: number;
  currency: Currency;
  transactionId: string | null;
  date: string;
}
```

- El saldo pendiente de toda obligación **se deriva** sumando sus `ObligationEvent` (`principalMinor - sum(capital_recuperado_o_pagado - write_off)`), nunca mediante contadores mutados manualmente.
- **Política de deudas a cuotas (Cashea / Krece / financiamiento):** Toda compra a cuotas se registra manualmente dentro de **Deudas (`payable`)** con fechas editables. Si el consumo total se registró al momento de la compra, los abonos o pagos de cuotas posteriores amortizan la obligación (`payable_principal`) sin duplicar el gasto. En cuotas divididas (`$80 / 3`), **la última cuota absorbe el residuo de redondeo exacto** (`$26.67`, `$26.67`, `$26.66`).

---

## 4. Reservas Virtuales y Fondo de Imprevistos

Un objetivo de reserva no equivale a dinero guardado si el usuario no lo ha asignado:

```ts
export interface VirtualReserve {
  id: string;
  name: string;
  currency: Currency;
  targetMinor: number;    // Meta deseada (ej. $1.000)
  allocatedMinor: number; // Dinero asignado por el usuario (ej. $900)
  spentMinor: number;     // Imprevistos cubiertos desde este fondo (ej. $150)
  // effectiveReserveMinor = allocatedMinor - spentMinor (ej. $750)
}
```

- Un gasto marcado con `budget_pool: 'emergency'` **siempre** cuenta en el `Gasto neto` global y descuenta del saldo real de la cuenta; únicamente se excluye del presupuesto operativo mensual habitual.
