# Finly — Política Cambiaria (`FX_POLICY.md`)

---

## 1. Snapshot independiente por moneda (`RateQuote`)

Cada moneda mantiene su propia cotización independiente hacia `VES`, evitando que una tasa desactualizada de USDT invalide la tasa fresca del BCV (o viceversa):

```ts
export interface RateQuote {
  currency: Currency; // 'USD' | 'EUR' | 'USDT'
  rateToVES: number;
  source: 'BCV' | 'BINANCE_P2P' | 'MANUAL' | 'SEED';
  effectiveAt: string; // Fecha valor de la tasa (YYYY-MM-DD)
  fetchedAt: string;   // Timestamp de descarga (ISO 8601)
  status: 'fresh' | 'stale' | 'manual' | 'unavailable';
}
```

## 2. Tasa histórica vs. Tasa vigente

- **Movimientos pasados:** Congelan `exchange_rate`, `market_rate`, `exchange_rate_source` y `exchange_rate_date` al momento de crearse. Actualizar las tasas hoy **jamás** reescribe reportes históricos.
- **Balance actual:** Se valora con las cotizaciones vigentes en `useCurrencyStore`.
- **Conversión única (`src/lib/fx.ts`):** Toda conversión entre dos monedas `A → B` pasa por `VES` usando `convertMinor(minor, from, to, fx)`.

## 3. Política de reconocimiento temporal de Reembolsos

- **Regla oficial:** Un reembolso se reconoce en estadísticas mensuales **en el mes en que se recibe** (conservando intactos los resultados históricos de meses cerrados), mientras que el detalle del gasto original muestra el **Gasto neto acumulado** (`Original - Reembolsos vinculados`).

## 4. Redondeo

- Todo cálculo intermedio se redondea a entero (`Math.round`) en el último paso hacia `minor units`.
- En planes de cuotas de deudas, la última cuota absorbe el residuo exacto para que `sum(cuotas) === totalFinanciado` al céntimo.
