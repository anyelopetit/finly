# Visión de producto de Finly

Finly aspira a reemplazar el registro diario en hojas de cálculo para quienes usan varias cuentas y monedas en Venezuela. El usuario debe poder explicar cuánto salió, cuánto recibió y cuánto tiene disponible, incluso sin conexión. El registro manual ilimitado y la portabilidad del libro forman parte de esa propuesta.

El [plan de validación](VALIDATION_PLAN.md) decide qué se trabaja durante el piloto. El diseño de largo plazo incluye captura asistida, reglas, planificación, distribución móvil, OCR y servicios Plus. El dominio de obligaciones es universal. Cashea y Krece sirven como ejemplos de calendarios editables.

## Archivo de la planificación anterior

Las semanas, dependencias, compromisos de publicación y criterios de entrega que siguen documentan el diseño original. Para programar trabajo rige el plan vigente.

# Finly — Plan Maestro por Fases e Issues Semanales (12 Semanas)

> Hoja de ruta completa para llevar a **Finly** desde el núcleo actual hasta una app completa, probada, publicada en App Store / Google Play y lista para monetizar en Venezuela.  
> **Principio rector:** divulgación progresiva (*progressive disclosure*), arquitectura **local-first / offline-first** con respaldo frecuente cifrado en la nube para usuarios Plus, y **1 issue = 1 semana** de desarrollo exhaustivo.

---

## Mapa General (12 Semanas · 12 Issues)

| Semana | Fase | Issue | Título |
| :---: | :--- | :---: | :--- |
| **S1** | Fase 0 · Cimientos | **#1** | Cimientos de producción: Tests `vitest`, `/api/bcv-rate` (USD/EUR/USDT) y PWA offline |
| **S2** | Fase 0 · Modelo | **#2** | Extensión del modelo económico (`Nature` + `SettlementStatus`) y migración `v5` |
| **S3** | Fase 1 · Registro | **#3** | Rediseño del CTA `+` (`Más opciones`) y Quick Log determinista offline |
| **S4** | Fase 1 · Aprendizaje | **#4** | Aprendizaje progresivo, reglas en lenguaje natural y clasificación masiva |
| **S5** | Fase 2 · Transferencias | **#5** | Detección de transferencias espejo (24–48h) y separación comisión vs brecha cambiaria |
| **S6** | Fase 3 · Reembolsos | **#6** | Reembolsos vinculados (incluso multimoneda) y cálculo de Gasto neto real |
| **S7** | Fase 4 · Retenciones | **#7** | Pagos pendientes (`pending`/`settled`/`cancelled`) y Disponible vs Contable adaptativo |
| **S8** | Fase 5 · Por cobrar/pagar | **#8** | Dinero por cobrar y por pagar (préstamos, cobros parciales y cuotas Cashea/Krece) |
| **S9** | Fase 6 · Bandeja y Presupuesto | **#9** | Bandeja inteligente «Por revisar» + Presupuestos operativos y Fondo de imprevistos |
| **S10** | Fase 7 · Análisis v2 y Nube | **#10** | Análisis v2 (Ingresos reales vs Gastos netos vs Dinero movido) + Respaldo cifrado E2E |
| **S11** | Fase 8 · Lanzamiento | **#11** | Empaquetado nativo Capacitor (`android/` e `ios/`), pruebas `< 5 s` y envío a tiendas |
| **S12** | Fase 8 · Monetización | **#12** | Finly Plus en servidor (IAP nativo + checkout web USD/USDT) y OCR de Pago Móvil con cupo |

---

## Criterios transversales obligatorios para TODOS los Issues

1. **Contratos antes que UI:** definir tipos TypeScript y funciones puras en `src/lib/` antes de modificar componentes React.
2. **Casos borde mínimos:** monto `0`, tasas `is_stale` o faltantes, privacidad activa (`isHidden` / `••••••`), borrado de cuentas o registros vinculados, y funcionamiento offline.
3. **Verificación UI y rendimiento:** probar flujo completo en viewport móvil (`390×844`) y desktop, recarga de página para confirmar persistencia en `localStorage`, respeto a `prefers-reduced-motion` y feedback háptico (`haptics.ts`).
4. **Gate de salida:** `npm test` (100% verde) y `npm run build` (`tsc -b && vite build` con 0 errores).

---

## Resumen de cada Issue (Detalle completo sincronizado en GitHub)

- **Issue #1 (S1):** Configura `vitest`, blinda invariantes de `money.ts` / `fx.ts` / `accounts.ts` / `v3→v4`, despliega endpoint propio `/api/bcv-rate` (Cloudflare Worker / Vercel Function) con `{ usd, eur, usdt, effective_date, cached_at }` y habilita PWA (`manifest.webmanifest` + `sw.js`) con estrategia de actualización limpia.
- **Issue #2 (S2):** Extiende `src/types/index.ts` sin romper `TransactionType` (`income | expense`), añade `TransactionNature`, `SettlementStatus`, vínculos (`linked_transaction_id`, `receivable_id`, `budget_pool`), migra `v4 → v5` con backup previo e implementa la **Matriz de Impacto Financiero** en `calculations.ts`.
- **Issue #3 (S3):** Reorganiza `NewTransactionModal.tsx` (`Gasto`, `Ingreso`, `Transferencia` + `Más opciones`), hereda la cuenta del tab activo en `Inicio`, e implementa `quickLogParser.ts` offline con ≥ 15 patrones venezolanos (incluyendo coma decimal `"1.450,50 bs"`, `"42.45 Sally"`, `"100 USDT a Banesco"`, `"85 préstamo Juan"`).
- **Issue #4 (S4):** Normalización de comercios (quita referencias de Pago Móvil y acentos), jerarquía de prioridad de reglas, sugerencia pasiva no invasiva, **Clasificación masiva** con `Undo` (Deshacer) y sección **«Personalización inteligente»** en Perfil.
- **Issue #5 (S5):** Motor `transferMatcher.ts` con puntuación explícita (ventana 24–48h, cuentas distintas, direcciones opuestas), UI lado a lado mostrando tasa implícita, distinción entre **comisión (gasto)** vs **brecha cambiaria** en `USD ↔ USDT`, y flujo de desvincular.
- **Issue #6 (S6):** Reembolsos vinculados totales/parciales (y **multimoneda**, ej. gasto Zelle USD reembolsado en Pago Móvil VES), desglose *Original / Reembolsado / Neto*, borrado en cascada/aviso y soporte en `csv.ts`.
- **Issue #7 (S7):** Ciclo `pending → settled | cancelled`, ajuste de monto final al liquidar, transferencias en tránsito y visibilidad progresiva (*Disponible vs Retenido* solo en cuentas con retenciones > 0).
- **Issue #8 (S8):** Unificación de préstamos/deudas (`Dinero por cobrar` y `Dinero por pagar`) con `SavingsPage.tsx`, amortización de capital primero, cobros en distinta moneda y seguimiento de **cuotas BNPL (Cashea / Krece)** cada 14 días.
- **Issue #9 (S9):** Bandeja **«Por revisar»** en `Inicio` (máx. 3–4 ítems colapsables, persistencia de `dismissedReviewIds`, oculta si está vacía) + Presupuestos operativos reutilizando datos del asistente de calibración + **Fondo de imprevistos** virtual.
- **Issue #10 (S10):** **Análisis v2** separando `Ingresos reales` / `Gastos netos` de `Otros movimientos de dinero`, sincronización automática cifrada E2E (`Argon2id` + `AES-GCM`), resolución de conflictos entre dispositivos, llave de recuperación y botón obligatorio de borrado de cuenta (Apple 5.1.1(v)).
- **Issue #11 (S11):** Generación nativa `npx cap add android` e `ios`, generación de íconos adaptativos y splash screens desde `public/finly-logo.svg`, `ITSAppUsesNonExemptEncryption = false`, `PrivacyInfo.xcprivacy`, prueba cronometrada `< 5 s` en gama media y envío a Play Store / App Store.
- **Issue #12 (S12):** Verificación de `Finly Plus` en servidor, **IAP nativo** en iOS/Android (cumpliendo Apple 3.1.1), checkout web USD/USDT (Binance Pay / Zelle) y **OCR de comprobantes de Pago Móvil / facturas** (5/mes gratis, ilimitado/cupo ampliado en Plus).

---

## Hoja de ruta Post-MVP y Backlog Opcional

> Estos desarrollos respetan estrictamente la prioridad de [`VALIDATION_PLAN.md`](VALIDATION_PLAN.md): **ninguno entra en desarrollo mientras exista un bloqueante P0 abierto**, y las features marcadas como `futuro` quedan sujetas a validación previa (por ejemplo, el comparador asistido por OCR depende de los resultados del piloto OCR).

| Issue | Bloque | Enfoque | Etiquetas |
| :---: | :--- | :--- | :--- |
| **[#16](https://github.com/anyelopetit/finly/issues/16)** | Post-MVP inmediato | Vista Calendario (`Lista \| Calendario`), gastos fijos programados con acción `Omitir` y planificación diaria/semanal/mensual | `post-mvp` |
| **[#17](https://github.com/anyelopetit/finly/issues/17)** | Post-MVP inmediato | Gastos entre amigos multimoneda (`USD/VES/USDT/EUR`) y liquidación vinculada a Reembolsos (`#6`) y Por cobrar (`#8`) | `post-mvp` |
| **[#18](https://github.com/anyelopetit/finly/issues/18)** | Post-MVP inmediato | **Finly Duo** (Modo Parejas / Hogar compartido en tiempo real con concurrencia optimista por `revision`) | `post-mvp` |
| **[#19](https://github.com/anyelopetit/finly/issues/19)** | Backlog futuro | Lista de compras y comparador de precios por unidad (`$/kg`, `$/L` en USD/BCV) asistido por OCR | `futuro` |
| **[#20](https://github.com/anyelopetit/finly/issues/20)** | Backlog futuro | Hábito de registro: racha discreta (`Hoy sin gastos`) y retos mensuales | `futuro` |
| **[#21](https://github.com/anyelopetit/finly/issues/21)** | Backlog futuro | Resúmenes mensuales y anuales compartibles («Tu mes / año con Finly») con privacidad por defecto | `futuro` |
| **[#22](https://github.com/anyelopetit/finly/issues/22)** | Backlog futuro | Bloqueo biométrico (Face ID / Huella), PIN local y Metas privadas con plan por quincena/día | `futuro` |
