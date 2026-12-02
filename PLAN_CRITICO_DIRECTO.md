# Plan crítico directo — Finly V1

> Documento de ejecución derivado de `GROK_CRITICO_DIRECTO.md`. No es una visión: es lo que se construye, lo que se corta y en qué orden. Si algo de aquí contradice un documento anterior de producto, gana este.

---

## 1. Tesis en una frase

**Finly sirve para que el saldo de una persona en dólares, bolívares y USDT no mienta, y para registrar el gasto diario en menos de cinco segundos sin conexión y sin cuenta.**

Todo lo que no empuje esa frase al uso semanal se corta de V1.

Corolario: Finly no es "una app de finanzas personales". Es **el libro de cuentas honesto de alguien que cobra en dólares y paga en bolívares**. Ese es el usuario; el resto son variantes.

---

## 2. Reglas no negociables

Estas son decisiones de producto, no preferencias de implementación. Se escriben una vez para no reabrirlas en cada sprint.

| # | Regla | Por qué |
|---|---|---|
| R1 | **El libro vive en el dispositivo.** La nube es una copia cifrada opcional, nunca la fuente de verdad. | Alio, Platica y Suma venden "está en tu teléfono". Además, una app de dinero que depende de un free tier que se duerme amanece vacía y no vuelve. |
| R2 | **La tasa se congela en el movimiento.** Cambiar la tasa de hoy no reescribe marzo. | Sin esto, el saldo consolidado es ficción. Ya existe `exchange_rate` / `exchange_rate_date` en `Transaction`; se mantiene y se hace obligatorio. |
| R3 | **Nunca se suman monedas distintas sin convertir.** Un saldo "100 USD + 100 VES" es un bug, no un número. | El usuario confía en el total o no confía en nada. |
| R4 | **Registrar es gratis e ilimitado.** Gasto, ingreso y transferencia no están detrás de un muro. | Sin hábito diario no hay negocio. El muro va en lo que se usa de vez en cuando, no en lo de todos los días. |
| R5 | **Todo lo que son datos del usuario es gratis para siempre**: editar, borrar, ocultar montos, exportar CSV, dos cuentas. | Cobrar rescate por los datos es la forma más rápida de perder la confianza. |
| R6 | **Cero anuncios, cero venta de datos, cero SDK de analítica de terceros.** | Una app al lado del salario no monetiza atención. Y la promesa de privacidad no admite "después". |
| R7 | **El estado vacío es el defecto.** No hay "Ana" mezclada con dinero real: hay vacío y un movimiento de ejemplo que se borra. | El modo demo actual ya es un interruptor explícito; se mantiene así y nunca se siembra automáticamente. |
| R8 | **La transferencia es atómica.** Sale de una cuenta, entra en otra, con comisión opcional, en una sola operación con un solo ID de grupo. Si falla, no queda nada. | Una transferencia que duplica dinero destruye el saldo en un toque. |
| R9 | **La tasa nunca se scrapea desde el teléfono.** Se lee de un caché propio o de un proveedor pagado, y el usuario siempre puede escribir la tasa de esa operación. | Scrapear BCV desde el cliente se rompe, quema IPs y ya hay apps con más usuarios haciéndolo peor. |
| R10 | **El dinero se guarda en enteros, no en flotantes.** Montos en unidades menores (céntimos) como `integer`, tasas como string decimal. | `0.1 + 0.2` no es 0.3. En un libro de cuentas eso es un bug visible. |
| R11 | **No se pide registro para usar la app.** Cuenta opcional solo cuando el usuario quiera copia en la nube. | Fricción en el día uno mata la activación. |
| R12 | **Cada función nueva responde a una métrica.** Si no mueve activación, retención D7 o conversión a Plus, no entra. | El roadmap de tres apps pegadas ya demostró qué pasa cuando no hay filtro. |

---

## 3. Contra quién competimos (y qué no copiar)

### 3.1 Tabla competitiva

| App | Fuerte | Débil | Monetización | Lectura para Finly |
|---|---|---|---|---|
| **BCV Tasa Diaria** (~150k instalaciones) | La tasa del día, simple, hábito diario | No es un libro de cuentas | Gratis + anuncios / ~4,90 USD quitar | No competimos por la tasa. Competimos por el saldo. Si Finly se posiciona como "app de la tasa", pierde. |
| **Rial** (100k+, 3,6★) | Cuentas, multimoneda, analítica | Registro manual sin OCR; reviews lo llaman inútil por eso | Compras in-app | El OCR es la queja #1 del líder. Va en Plus, no en onboarding. |
| **Alio** | USD/VES/EUR, tasa congelada por movimiento, transferencias, presupuestos, metas, CSV, offline | Casi sin tracción; el documento largo no se descarga | No clara todavía | Ya validó el modelo de datos que necesitamos. Nuestra ventaja es foco y velocidad, no features. |
| **Platica** | USD/VES/USDT, patrimonio, transferencia con conversión, presupuesto vs real, ocultar saldos | App pesada, propuesta amplia | Local gratis; nube es Pro/Premium | Ya encontró el único muro que este mercado acepta: **sincronización**. Copiamos el muro, no la pantalla. |
| **Suma** | BCV + mercado, OCR de pago móvil, voz, deudas, USDT | Poca distribución | Compras in-app | Confirma que OCR y USDT son mesa, no adorno. |
| **YNAB** (109 USD/año) | Método, retención altísima | Precio y método para mercado con tarjeta | Suscripción | Copiar su precio aquí es no entender el país. Copiar su método tampoco: nuestro usuario no quiere presupuestar, quiere saber si le alcanza. |
| **Spendee / Wallet** | Registro manual gratis, multimoneda | Banco/escáner detrás de pago | Suscripción | Confirma el patrón: manual gratis, automatización de pago. |

### 3.2 Posicionamiento

- **Categoría:** libro de cuentas multimoneda para Venezuela (USD / VES / USDT).
- **Promesa:** "Sabes cuánto tienes de verdad, aunque cobres en dólares y pagues en bolívares."
- **Enemigo:** la hoja de cálculo, el cuaderno y la calculadora a mano.
- **No-enemigo:** BCV Tasa Diaria. Se puede recomendar. No se compite por el hábito de mirar la tasa.

### 3.3 Foso defendible (honesto)

No hay foso tecnológico. Hay tres cosas acumulables y una que no:

1. **Precisión multimoneda con tasa histórica por movimiento** — difícil de copiar bien, fácil de romper.
2. **Velocidad de registro** (< 5 s, teclado propio, sin scroll) — es craft, se siente y se copia mal.
3. **Confianza local-first + copia cifrada** — se construye con hechos, no con copy.
4. **Datos del usuario**: no son un foso. Se pueden exportar en un toque y deben poder hacerlo.

Conclusión: el foso es **ejecución sostenida en un caso de uso estrecho**, no una feature.

---

## 4. El tamaño real (sin humo)

- 10.000 descargas en Venezuela ≈ **cientos de usuarios semanales** y **decenas de pagos**.
- A 24 USD/año y 6 % de conversión: 10.000 descargas → ~600 activos → ~36 pagos → **~864 USD/año**. No mantiene una empresa. Sí valida el producto.
- El negocio solo existe si:
  - la app se abre **2+ veces por semana**,
  - el usuario registra **≥ 2 movimientos en la primera semana**,
  - y **4–8 %** paga por no perder el libro y por no teclear el pago móvil.

**Decisión derivada:** no se compra dominio, no se escribe la capa de animación, no se contrata a nadie hasta que existan 50 usuarios con 4 semanas de uso y al menos 3 pagos reales.

---

## 4.1 Síntesis de lo que tenemos en contra (Diagnóstico realista)

Antes de salir a tiendas o invertir en adquisición, estos son los **5 frentes reales en contra** que hoy enfrenta Finly:

1. **Mercado saturado en la superficie y pequeño en ingresos:**
   - Las descargas gratuitas en Venezuela no equivalen a capacidad de pago: 10.000 descargas generan apenas cientos de activos semanales y decenas de suscriptores (~$864/año al 6%).
   - Competidores ya instalados cubren partes del problema: **BCV Tasa Diaria** (~150k descargas) captura el hábito diario de mirar la tasa; **Rial** (+100k descargas) lidera en marca; **Alio** y **Platica** ya tienen multimoneda + offline + sincronización paga; **Suma** ya ofrece OCR de Pago Móvil.
   - El **competidor invisible #1** sigue siendo Excel / Google Sheets + un chat de WhatsApp consigo mismo, porque es gratis y flexible.

2. **Fricción del registro manual y abandono temprano:**
   - El 70–80% abandona el registro manual entre el día 7 y el 21. Sin entrada ultrarrápida (< 5 s) ni OCR de Pago Móvil (en Plus), los usuarios terminan dejando la app igual que pasa en las reseñas de Rial.
   - Si Finly no resuelve un hábito diario frecuente (como consulta rápida de tasa BCV/USDT o registro en 1 toque), corre el riesgo de abrirse 1 vez por semana y olvidarse.

3. **Brechas técnicas de infraestructura y offline real:**
   - Aunque el código ya tiene `Currency` (`USD | VES | USDT`), `Transfer` atómica, `fx.ts`, `csv.ts`, `money.ts` en enteros, `entitlementsStore` y migración `v4`, **todavía falta infraestructura crítica de producción**:
     - No existe el endpoint backend `/api/bcv-rate` (el cliente cae a `bcv.today` como tercero y `DEFAULT_USDT_RATE` parte igualado al BCV si no se edita).
     - No hay **Service Worker / PWA (`sw.js`, `manifest.webmanifest`)** ni builds nativos generados (`android/` e `ios/` aún no están creados con `npx cap add`).
     - No hay **tests automatizados** (`vitest` / `playwright`) protegiendo las invariantes de saldo, conversión y migración.
     - No hay **respaldo cifrado E2E en la nube** ni sincronización multi-dispositivo real (si se borra la caché o se pierde el teléfono sin exportar CSV/JSON, se pierden los datos).

4. **Cuello de botella de cobro y reglas estrictas de tiendas (Apple / Google):**
   - La activación `Plus` actual (`entitlementsStore.ts`) valida un código local sin servidor ni pasarela real (cualquiera puede inspeccionar el código cliente).
   - Cobrar solo por Stripe/tarjeta rechaza a gran parte de Venezuela (donde domina Binance Pay / Zelle / Pago Móvil); pero **Apple Guideline 3.1.1 prohíbe enlazar pagos externos dentro de la app iOS** (en iOS debe usarse In-App Purchase o compra previa en la web sin links dentro del binario).
   - Cuando se agregue login/sync (Supabase), **Apple 5.1.1(v)** exige botón in-app de borrado total de cuenta y datos, y actualizar *Privacy Nutrition Labels*.

5. **Riesgo de dispersión de foco ("tres apps pegadas"):**
   - El repo conserva pantallas de Metas, Deudas y Análisis estratégico que compiten por atención con el flujo diario. Si el producto no mantiene disciplina de corte, se vuelve pesado de mantener y confuso para el usuario nuevo.

---

## 4.2 Matriz FODA (Finly)

| **Fortalezas (Internas)** | **Oportunidades (Externas)** |
| :--- | :--- |
| • **Núcleo contable sólido ya en código:** enteros (`money.ts`), conversión única (`fx.ts`), tasa congelada por movimiento, `Transfer` atómica con dos patas y `USDT` tipado.<br>• **Sin paywall abusivo en lo esencial:** registro manual ilimitado, edición, ocultamiento de montos y exportación CSV/JSON gratis (superando el límite de 1–5 cuentas de Valora/Outlayr/Rial).<br>• **Privacidad local-first sin registro obligatorio:** cero fricción al abrir y sin depender de free tiers que se duermen.<br>• **Base lista para tiendas:** Capacitor + `@capacitor/haptics`, `LegalPrivacyModal.tsx` (no custodial) y `PrivacyInfo.xcprivacy`.<br>• **Catálogo venezolano nativo:** cuentas en USD/VES/USDT (Binance, Zelle, Zinli, Ubii, banca nacional). | • **Queja #1 contra el líder (Rial):** usuarios frustrados por falta de OCR de Pago Móvil y paywalls tempranos.<br>• **Precios más accesibles que Outlayr ($49.99/año) y Rial ($4.99/mes):** un Plus anual de **$18–$24/año** (o ~$2.50–$3/mes) con cobro web en USDT/Zelle + IAP en tiendas.<br>• **Integración futura de cuotas BNPL (Cashea / Krece)** y **calculadora rápida BCV vs USDT** como gancho diario de retención.<br>• **B2B / Alianzas contextuales (sin banners):** afiliados financieros transparentes en Ajustes o Análisis una vez haya tracción. |
| **Debilidades (Internas)** | **Amenazas (Externas)** |
| • **Sin proyectos nativos compilados (`android/`, `ios/`)** ni pruebas reales en teléfonos físicos.<br>• **Sin PWA/Service Worker** para offline real en web ni backend `/api/bcv-rate` propio en producción.<br>• **Sin respaldo cifrado en la nube** ni recuperación entre dispositivos.<br>• **Activación Plus solo local/offline** sin verificación de servidor ni pasarela real.<br>• **Sin suite de tests automatizados** para invariantes financieras ni tiempo medido < 5 s en gama media.<br>• **Documentación previa desalineada** (`README.md` desactualizado frente al plan crítico). | • **Rechazo en App Store / Play Store** por clasificación financiera/cripto (Apple 5.1.1(ix) / 4.2) o por cobros externos (Apple 3.1.1).<br>• **Caída o bloqueo de fuentes de tasa** (`bcv.today` / `bcv.org.ve`) o brechas cambiarias abruptas.<br>• **Hábito dominante de Excel/Sheets + apps de tasa BCV** que ya resuelven gratis el día a día.<br>• **Abandono masivo post-semana 1** si no se integra pronto captura rápida por OCR/voz.<br>• **Competidor con mayor distribución** (Rial, Cashea o un banco) copiando la experiencia rápida. |

---

## 5. Alcance de V1 (MVP) y Estado Real del Código

### 5.1 Dentro

| # | Capacidad | Criterio de aceptación |
|---|---|---|
| V1-1 | **Onboarding sin registro**: elegir moneda principal → crear primera cuenta (nombre, moneda, saldo inicial) → listo. | De abrir a dashboard en ≤ 60 s y ≤ 4 pantallas. Sin email, sin teléfono, sin permisos. |
| V1-2 | **Gasto / ingreso en < 5 s** | Teclado propio abre enfocado, monto → categoría → guardar. Sin scroll obligatorio. Medido en dispositivo real, no en desktop. |
| V1-3 | **Tres monedas**: USD, VES, USDT. | `Currency` incluye `USDT`; cuentas y movimientos aceptan las tres; totales convierten con la tasa guardada. EUR y COP quedan fuera. |
| V1-4 | **Tasa por movimiento, editable** | Cada movimiento guarda `exchange_rate`, `exchange_rate_source`, `exchange_rate_date`. El usuario puede sobrescribir la tasa solo para ese movimiento; no toca la oficial ni los demás. |
| V1-5 | **Tasa del día desde backend propio** (caché), fallback manual | Nunca se llama a `bcv.org.ve` desde el cliente. Si la fuente falla, se usa la última cacheada y se marca `is_stale`. |
| V1-6 | **Transferencia atómica entre cuentas** | Un `transfer` con dos patas enlazadas por `transfer_group_id`, comisión opcional, una sola confirmación. Los saldos de ambas cuentas cuadran; borrar la transferencia borra ambas patas. |
| V1-7 | **Saldo consolidado que nunca miente** | El total se calcula convirtiendo cada cuenta con la tasa del movimiento (o la tasa del día para saldos iniciales) y se muestra en la moneda principal. Nunca se suman unidades crudas. |
| V1-8 | **Historial con filtros** (moneda, cuenta, categoría, periodo, tipo) y búsqueda | Ya existe `TransactionFilterSheet` + `useTransactions`; se le agrega `transfer` como tipo y USDT como moneda. |
| V1-9 | **Ocultar montos** (botón de ojo persistente) | Un toque oculta todos los montos de la app; se recuerda. Gratis. |
| V1-10 | **Exportar CSV** | Exporta movimientos, cuentas y saldos con tasa y fecha. Gratis, sin límite, sin cuenta. |
| V1-11 | **Local-first + copia cifrada opcional** | Sin sesión, todo en `localStorage`/SQLite del dispositivo. Con sesión, copia cifrada E2E a la nube. Restaurar en segundo dispositivo es Plus. |
| V1-12 | **Estado vacío real** | Sin datos: dashboard `—`, checklist 0/3, un movimiento de ejemplo borrable. El modo demo es un interruptor en Ajustes, nunca automático. |
| V1-13 | **Muro de pago Plus** | Free vs Plus implementado como entitlement local + verificación de recibo. Sin Plus, las funciones pagas se muestran bloqueadas con vista previa, nunca rotas. |

### 5.2 Fuera de V1 (explícito)

- OCR de pago móvil / factura → **V1.1**, en Plus con cupo.
- Presupuestos → **V1.2**, en Plus.
- Metas y deudas → **V1.2**, en Plus (el código actual las tiene; se ocultan tras el muro, no se borran).
- Insights de IA / recomendaciones → **V2**, y solo marcadas como tales en Ajustes.
- Multiusuario / casa compartida → **V2+**.
- EUR, COP, cripto distinta de USDT → **no**.
- Widgets, watch app, web app → **no**.
- Animaciones compartidas, orbe, onboarding cinematográfico → **no** hasta que guardar un gasto tarde < 5 s de forma medida.
- Scraping de BCV en cliente, integraciones bancarias, agregadores → **no**.

### 5.3 Regla de corte

Si una tarea no está en la tabla 5.1, no entra a V1. Si entra, sale otra. No hay "mientras estamos aquí".

---

## 6. Cambios técnicos concretos sobre el repo actual

El repo ya tiene la mayor parte del esqueleto. Lo que falta es específico y acotado.

### 6.1 Tipos (`src/types/index.ts`)

| Cambio | Detalle |
|---|---|
| `Currency` | `'USD' \| 'VES' \| 'USDT'`. Revisar todos los `switch`/mapas de símbolos y decimales: USDT usa 2 decimales en pantalla, pero se guarda en enteros de 6 para no perder centavos en conversiones. |
| `TransactionType` | Añadir `'transfer'`. Alternativa preferida: mantener `TransactionType` en `income \| expense` y crear `Transfer` como entidad propia con dos asientos. **Decisión: entidad `Transfer` + dos `Transaction` de tipo `transfer_out` / `transfer_in`**, porque el historial, los filtros y los totales ya hablan `Transaction`. |
| `Transaction` | Añadir `transfer_group_id?: string` y `transfer_peer_id?: string`. Añadir `fee_amount?: number` y `fee_currency?: Currency` para la comisión. |
| `Transfer` | `{ id, from_account_id, to_account_id, amount_out, currency_out, amount_in, currency_in, rate, rate_source, rate_date, fee_amount?, fee_currency?, note?, date, created_at }`. |
| `Account` | `currency: Currency` ya existe; se amplía a USDT. Se añade `is_primary?: boolean` para el saldo consolidado. |
| Montos | Documentar y migrar a **enteros en unidades menores** (`minor units`). Añadir helpers en `src/lib/money.ts` (`toMinor`, `fromMinor`, `formatMoney`) y usarlos en todos lados. |

### 6.2 Estado (`src/store/dataStore.ts`)

- `transfers: Transfer[]` y acciones `addTransfer`, `deleteTransfer`.
- `addTransfer` debe ser **una transacción lógica**: crea `Transfer` + dos `Transaction` + ajusta nada más (los saldos son derivados). Si algo falla, no persiste nada. Implementar con una función pura `buildTransfer(accounts, input)` que devuelve el objeto completo antes de tocar el estado.
- `deleteTransaction` debe detectar `transfer_group_id` y borrar ambas patas + el `Transfer`.
- Migración a **v4**: añadir `transfers: []`, normalizar montos a enteros, y marcar `exchange_rate_date` obligatorio en movimientos existentes (usar `date` como fallback).
- `setDemoMode` se mantiene tal cual: backup a `finly-real-data-backup`, restore al apagar. Es exactamente la R7.

### 6.3 Cálculos (`src/lib/calculations.ts`, `src/lib/accounts.ts`)

- Un único punto de conversión: `convert(amount, from, to, rate)`.
- El saldo de una cuenta es siempre en su moneda nativa; el consolidado convierte **pata por pata** con la tasa del movimiento, no con la tasa de hoy.
- Test obligatorio: 100 USD + 100 VES + 100 USDT con tasas distintas da un total en USD correcto y reproducible con los mismos datos.
- Test obligatorio: transferencia USD → VES con comisión no altera el patrimonio total más que la comisión.

### 6.4 Tasa (`src/features/rates`, `src/lib/exchangeRates.ts`)

- Fuente remota: **endpoint propio** (`/api/rates`) que cachea BCV + mercado. Proveedor pagado (Cotizave) solo cuando el volumen lo justifique.
- El cliente nunca llama a `bcv.org.ve`.
- Guardar `is_stale` y mostrar "tasa del {fecha}" cuando no sea de hoy.
- El campo de tasa manual vive en el formulario de movimiento y en Ajustes → Monedas.

### 6.5 UI

| Archivo | Cambio |
|---|---|
| `src/features/transactions/components/new-transaction/*` | Añadir pestaña "Transferir" junto a Gasto/Ingreso, con cuenta origen, cuenta destino, monto, comisión y tasa. Mismo teclado. |
| `src/features/transactions/hooks/useTransactions.ts` | Filtro por `transfer`, y exclusión correcta de las dos patas del mismo grupo en totales de ingreso/gasto. |
| `src/features/dashboard/*` | El hero muestra consolidado + desglose por moneda. Nunca un total sin desglose. |
| `src/features/profile/pages/ProfilePage.tsx` | Añadir sección "Plus" con estado, qué incluye y cómo pagar. Exportar CSV y ocultar montos viven en Ajustes, gratis. |
| `src/features/onboarding/pages/OnboardingPage.tsx` | Reducir a 3 pasos: moneda principal → primera cuenta → listo. El orbe y el asistente largo se eliminan de V1. |
| `src/components/layout/TopBar.tsx` | Mantener ocultos selector USD/VES y notificaciones hasta que exista una razón funcional. |

### 6.6 Entitlements (Plus)

- `src/store/entitlements.ts`: `{ plan: 'free' | 'plus', expires_at, receipt }` persistido.
- Un solo guard `can(feature)` usado por la UI y por la lógica. La UI bloqueada muestra vista previa + CTA, nunca un error.
- Validación de recibo del lado del servidor cuando exista backend; en V1 puede ser un código de activación verificado una vez y cacheado.
- **Nunca** bloquear lectura o exportación de datos existentes.

### 6.7 Migración de datos

- Versión de persistencia `v4` con migración explícita y test.
- Si la migración falla, no se borra nada: se muestra un estado de recuperación con exportación del JSON crudo. El peor escenario aceptable es "no puedo leerlo ahora", nunca "perdí tus datos".

---

## 7. Flujos críticos (se diseñan una vez, se prueban siempre)

### 7.1 Registrar un gasto (objetivo: < 5 s)

1. Botón central → teclado abierto, monto enfocado.
2. Escribir monto → categoría sugerida (última usada del mismo tipo) → guardar.
3. La cuenta se elige sola si hay una; si hay varias, la última usada.
4. La tasa se toma del caché del día; el usuario puede cambiarla con un toque.
5. Se guarda con `exchange_rate` y `exchange_rate_date`.

**Falla si:** hay que hacer scroll, hay que elegir cuenta cada vez, hay un paso de confirmación intermedio, o el guardado tarda más de 300 ms percibidos.

### 7.2 Transferencia atómica

1. Pestaña Transferir → origen, destino, monto.
2. Si las monedas difieren, se muestra la tasa y el monto convertido; editable.
3. Comisión opcional, en la moneda de origen o destino (una, no ambas).
4. Confirmar → una sola operación, dos asientos, un `transfer_group_id`.

**Falla si:** quedan dos movimientos sueltos que se pueden borrar por separado, si el total del patrimonio cambia más que la comisión, o si el historial muestra dos filas sin relación visual.

### 7.3 Onboarding

1. "¿En qué moneda piensas?" (USD por defecto).
2. "¿Dónde está tu dinero hoy?" → nombre + moneda + saldo inicial. Se puede saltar y crear después.
3. Dashboard con checklist 3 pasos: cuenta creada, primer movimiento, primer mes cerrado.

**Falla si:** se pide email, se pide teléfono, se piden permisos, o se siembran datos de demo sin permiso.

### 7.4 Copia en la nube (Plus)

1. Ajustes → Copia de seguridad → "Crear copia cifrada".
2. Se deriva una clave de la contraseña del usuario (Argon2id en cliente), se cifra el blob y se sube.
3. Restaurar en otro dispositivo requiere la misma contraseña. Sin ella, nadie lee nada, ni nosotros.

**Falla si:** la copia no se puede descifrar sin conexión, si el servidor guarda algo legible, o si borrar la cuenta en la nube borra la copia local.

---

## 8. Monetización

### 8.1 Muro

| Gratis para siempre | Plus |
|---|---|
| Gastos e ingresos ilimitados | Copia cifrada y segundo dispositivo |
| Dos cuentas | Cuentas ilimitadas |
| USD y VES con tasa oficial del día | USDT y tasa de mercado junto a la oficial |
| Una tasa editable por movimiento | Transferencia con comisión en una operación |
| Historial, filtros, ocultar montos, CSV | Presupuestos y metas |
| | Escáner de pago móvil/factura: 5 al mes gratis, resto en Plus |

### 8.2 Precio y canales

- **Precio:** 18–24 USD/año por defecto; ~3 USD/mes como opción. **El default es anual.**
- **Moneda de cobro:** USD o USDT. No bolívares.
- **Canales:** Binance Pay / USDT (TRC-20) y Zelle como principales; Stripe solo como secundario. Una pasarela que rechaza tarjetas venezolanas no puede ser el único camino.
- **Qué no se hace:** anuncios, venta de datos, planes "de por vida", descuentos permanentes, prueba gratuita que exige tarjeta.

### 8.3 Señal de precio

El usuario no compara con YNAB (109 USD). Compara con "gratis" y con el costo de equivocarse en el saldo. 20 USD al año es menos que una recarga de teléfono. Ese es el anclaje que se usa en la copy de pago, no el de una app americana.

---

## 9. Estrategia de lanzamiento

### 9.1 Antes de lanzar (0–6 semanas)

- Cerrar V1-1 a V1-13.
- 20 personas reales usando la app durante 14 días, con observación directa del registro de un gasto. No encuestas: pantalla compartida.
- Medir el tiempo de registro con cronómetro. Si no baja de 5 s, no se lanza.

### 9.2 Canales (en orden)

1. **Comunidades venezolanas de finanzas personales** (Telegram, WhatsApp, Reddit r/vzla, Discord de freelancers). Aportar, no spamear.
2. **Freelancers y estudiantes** que cobran en USD y pagan en VES: el caso de uso exacto.
3. **TikTok/Reels de 20 s** mostrando "así no se te descuadra el saldo cuando cambia la tasa". Producto en pantalla, sin voz de marketing.
4. **Referidos**: un mes de Plus por cada referido que registre 5 movimientos. Coste real bajo, señal de calidad alta.
5. **ASO**: "control de gastos Venezuela", "app finanzas bolívares dólares", "cuentas USDT". La ficha debe decir "funciona sin internet" y "tus datos se quedan en tu teléfono".

### 9.3 Lo que no se hace al lanzar

- No se compra dominio ni se monta landing de marca.
- No se hace campaña pagada antes de tener retención D7 medida.
- No se anuncia OCR, presupuestos ni IA como si existieran.
- No se lanza en iOS y Android a la vez si eso retrasa el registro < 5 s.

---

## 10. Métricas

| Métrica | Definición | Objetivo V1 |
|---|---|---|
| **North star** | Usuarios que registran ≥ 2 movimientos en 7 días | 35 % de instalados |
| Activación | Crear cuenta + primer movimiento en la primera sesión | ≥ 55 % |
| Velocidad de registro | Mediana de tiempo monto→guardado | ≤ 5 s |
| Retención D7 | Abren la app al día 7 | ≥ 30 % |
| Retención D30 | Abren la app al día 30 | ≥ 18 % |
| Movimientos por semana | Mediana por usuario activo | ≥ 3 |
| Free → Plus | Pagos / activos D30 | 4–8 % |
| Error de saldo | Reportes de saldo incorrecto | 0 |
| Pérdida de datos | Casos confirmados | 0 |

Todo se mide **en el dispositivo** y se envía agregado y anónimo solo si el usuario lo acepta explícitamente. Sin SDK de terceros.

---

## 11. Roadmap

### Fase 0 — Recorte (COMPLETADA en código base)
- [x] Congelar features fuera de 5.1 en el flujo principal.
- [x] Migrar montos a enteros (`minor units` en `src/lib/money.ts`) y persistencia `v4` (`src/store/dataStore.ts`).
- [x] Documentar e implementar `Currency = 'USD' | 'VES' | 'USDT'` (`src/types/index.ts`, `src/lib/fx.ts`).

### Fase 1 — Núcleo (COMPLETADA en lógica cliente; PENDIENTE infraestructura)
- [x] `Transfer` atómica + dos asientos + borrado en grupo (`src/store/dataStore.ts`).
- [x] USDT en cuentas, movimientos y totales (`src/lib/fx.ts`, `src/lib/currency.ts`).
- [x] Tasa por movimiento editable y consolidado por moneda con tasa histórica.
- [x] Exportación CSV y respaldo JSON (`src/lib/csv.ts`).
- [ ] **Endpoint propio `/api/bcv-rate`** (con tasa oficial BCV + tasa de mercado USDT cacheadas, eliminando la caída directa a `bcv.today` desde el cliente).
- [ ] **Suite de tests automatizados** (`vitest`) cubriendo: consolidado 3 monedas, transferencia con comisión y migración `v3 → v4`.

### Fase 2 — Confianza y Offline Real (PENDIENTE para salir a producción)
- [x] Ocultar montos global, estados vacíos reales y recuperación de respaldo ante migración fallida.
- [x] Base de cumplimiento en tiendas: `capacitor.config.ts`, `haptics.ts`, `LegalPrivacyModal.tsx` y `templates/ios/PrivacyInfo.xcprivacy`.
- [ ] **PWA / Service Worker (`sw.js`, `manifest.webmanifest`)** para funcionamiento 100% offline tras la primera carga en web.
- [ ] **Proyectos nativos (`npx cap add android` e `ios`)**, íconos adaptativos, splash screen y pruebas en teléfonos de gama media midiendo registro < 5 s con cronómetro.
- [ ] **20 usuarios reales** durante 14 días en observación directa.

### Fase 3 — Dinero y Tiendas (PENDIENTE validación real)
- [x] `entitlementsStore.ts` + `PlusSheet.tsx` con bloqueo suave y vista previa.
- [ ] **Activación verificada en servidor** (reemplazar código local extraíble del bundle) + pasarela web USD/USDT (Binance Pay / Zelle) y **IAP nativo** en App Store / Play Store para cumplir Apple Guideline 3.1.1.
- [ ] **Botón obligatorio de borrado de cuenta** (Apple 5.1.1(v)) en cuanto se habilite autenticación en la nube.

### Fase 4 — Lo que se cobra y retención (Post-lanzamiento)
- V1.1: **OCR de Pago Móvil / factura y dictado por voz** (5/mes gratis, resto en Plus) + **calculadora rápida BCV/USDT** como gancho de apertura diaria.
- V1.2: Presupuestos, metas y **seguimiento de cuotas BNPL (Cashea / Krece)** en Plus.
- V1.3: **Copia cifrada E2E** (Argon2id + blob en Supabase) y restauración en segundo dispositivo.
- V2: PDF mensual para independientes, casa compartida, alianzas contextuales transparentes (cero banners) y benchmark anónimo opcional.

**Regla de secuencia:** ninguna fase empieza antes de que la anterior esté medida. No se invierte en pauta ni en features V2 hasta cerrar los puntos pendientes de Fase 1, Fase 2 y Fase 3.

---

## 12. Riesgos

| Riesgo | Probabilidad | Impacto | Mitigación |
|---|---|---|---|
| El saldo se descuadra por conversiones | Media | Fatal | Un solo punto de conversión, tasa por movimiento, tests con datos mezclados, alerta de invariante. |
| La migración de datos rompe un dispositivo | Media | Fatal | Backup automático del blob antes de migrar, recuperación con exportación cruda, nunca borrar en fallo. |
| El pago no llega (pasarela) | Alta | Alto | USDT/Zelle primero; Stripe como extra; activación manual verificable. |
| Copiar features en vez de foco | Alta | Alto | Regla R12 y tabla 5.2. Cada feature nueva requiere métrica y sacrificio. |
| Dependencia de una fuente de tasa | Media | Medio | Caché propio, fallback manual, `is_stale` visible. |
| Reviews "sin OCR es inútil" | Alta | Medio | Responder con el plan; V1.1 con cupo en Plus. No prometerlo antes. |
| Competidor grande copia el modelo | Baja-media | Medio | Velocidad y confianza local-first; el foso es ejecución, no feature. |
| El usuario no entiende multimoneda | Media | Medio | Onboarding de una moneda principal + desglose siempre visible; nunca un total sin contexto. |

---

## 13. Anti-roadmap (lo que se dice que no)

- No a un cuarto modelo de negocio.
- No a anuncios.
- No a "gratis para siempre" con límite de movimientos.
- No a pedir tarjeta para probar.
- No a sincronización obligatoria.
- No a IA que opine sobre el dinero del usuario en la pantalla principal.
- No a métricas de vanidad (descargas) como objetivo.
- No a más pantallas para parecer más producto.
- No a rediseñar la paleta antes de que el registro tarde < 5 s.

---

## 14. Checklist de aceptación de V1 (Estado verificado)

- [x] Un usuario nuevo puede usar la app sin email ni teléfono (`OnboardingPage`).
- [ ] Registrar un gasto tarda < 5 s medidos en un teléfono físico de gama media (pendiente medición en dispositivo).
- [x] USD, VES y USDT conviven en cuentas, movimientos y totales (`src/types/index.ts`, `src/lib/fx.ts`).
- [x] Cada movimiento guarda su tasa y su fecha; cambiar la tasa de hoy no altera el pasado.
- [x] Una transferencia entre monedas distintas es atómica y contempla comisión (`Transfer` + `transfer_id`).
- [x] Borrar una transferencia borra ambas patas (`dataStore.ts`).
- [x] El consolidado convierte moneda por moneda vía `fx.ts` sin sumar unidades crudas.
- [x] Los montos se guardan en enteros (`minor units` en `src/lib/money.ts`).
- [x] Ocultar montos funciona en toda la app y se recuerda.
- [x] Exportar CSV/JSON incluye movimientos, cuentas, tasas y fechas (`src/lib/csv.ts`).
- [x] El estado vacío es el defecto; el modo demo es un interruptor (`emptyData.ts` + `setDemoMode`).
- [ ] Migración v3 → v4 probada con suite de tests automatizados (`vitest`) sin pérdida.
- [ ] Plus se puede comprar con verificación en servidor (USD/USDT en web + IAP en App Store / Play Store).
- [x] Sin Plus, las funciones pagas muestran vista previa (`PlusSheet`), no errores.
- [ ] Cero anuncios, cero SDK de terceros, **endpoint propio `/api/bcv-rate`** activo en producción (sin fallback a `bcv.today` en cliente).
- [ ] `npm run build` pasa, **Service Worker offline** activo y builds nativos (`android/`, `ios/`) compilados y verificados en tiendas.

---

## 15. Decisiones abiertas (a cerrar en la semana 1)

1. **USDT:** ¿se trata como moneda con tasa propia (mercado) o como cuenta en USD con etiqueta? *Recomendación: moneda propia con tasa de mercado separada de la oficial.*
2. **Comisión de transferencia:** ¿una sola moneda o permitir comisión en origen y destino? *Recomendación: una sola, en la moneda de origen.*
3. **Saldo inicial:** ¿se guarda como movimiento de apertura o como campo de la cuenta? *Recomendación: movimiento de apertura, para que el historial explique el saldo.*
4. **Plus:** ¿código de activación manual o validación de recibo automatizada? *Recomendación: manual en V1, automatizada cuando haya volumen.*
5. **Plataforma de lanzamiento:** ¿Android primero? *Recomendación: sí, por distribución y por el público objetivo.*
6. **Idioma:** ¿solo español? *Recomendación: solo español en V1; inglés en V2 si hay demanda medible.*

---

## 16. Resumen de una página

- El producto es **un libro de cuentas honesto en USD/VES/USDT**, local-first, rápido de usar.
- La V1 son **13 capacidades** y **nada más**: cuentas, gasto, ingreso, transferencia atómica, tasa por movimiento, consolidado correcto, CSV, ocultar montos, estado vacío, Plus.
- El dinero se gana en **Plus a 18–24 USD/año**, cobrado en USD/USDT, con el registro manual siempre gratis.
- El riesgo real no es la competencia: es **descuadrar el saldo** o **perder los datos**. Todo lo demás es secundario.
- El orbe, las transiciones y las metas pueden esperar. **El pago móvil de 12.000 VES que sale de una cuenta en bolívares sin inflar el sueldo en dólares no puede esperar.**
