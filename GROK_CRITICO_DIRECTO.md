# Grok crítico directo

> Análisis externo del plan de Finly. Se conserva el argumento original sin suavizarlo: sirve como contrapeso a los documentos de producto y como lista de decisiones que el MVP debe resolver.

El plan no es un producto. Son tres apps distintas pegadas, y en Venezuela dos de esas tres ya existen y no se cobran. La tercera, la del orbe y las transiciones, no la va a pagar nadie.

## Contra quién estás

| App | Qué ya hace | Cómo cobra | Qué te dice |
|---|---|---|---|
| [BCV Tasa Diaria](https://apps.apple.com/co/app/bcv-tasa-diaria/id6753738159) | La tasa, todos los días. Unas 150 mil instalaciones | Gratis con anuncios, o quitarlos por unos 4,90 USD | El hábito diario es la tasa, no el presupuesto. Ahí no ganas |
| [Rial](https://play.google.com/store/apps/details?id=com.adimtnez.rial&hl=en) | Cuentas, varias monedas, analítica. Más de 100 mil descargas, 3,6 estrellas | Compras dentro de la app | Un review de noviembre lo resume: sin escanear facturas, teclear a mano "lo hace inútil" |
| [Alio](https://play.google.com/store/apps/details?id=app.aliofinanzas.alio&hl=en_US) | USD, VES y EUR, tasa del día congelada en cada movimiento, transferencias, presupuestos, metas, CSV, offline | Aún casi sin tracción | Tu documento largo ya está escrito, y no se descarga |
| [Platica](https://play.google.com/store/apps/details?id=com.hopeaero.platica&hl=en_US) | USD, VES y USDT, patrimonio, transferencia con conversión, presupuesto contra real, ocultar saldos | Lo local es gratis. Pro y Premium son la sincronización en la nube | Ya encontraron el único muro de pago que este mercado acepta |
| [Suma](https://play.google.com/store/apps/details?id=com.mpdev.suma&hl=en_US) | BCV y mercado, OCR de pago móvil en el teléfono, voz, deudas, USDT | Compras dentro de la app. Casi nadie la tiene | El OCR que tú dejas para "después" es lo que la gente pide ahora |

YNAB cobra 109 USD al año y no tiene plan gratis porque vende un método a un mercado que paga con tarjeta. Spendee y Wallet dejan el registro manual gratis y cobran el banco, el escáner y la billetera compartida. Copiar el precio de YNAB aquí es no entender el país. Copiar sus anuncios es no entender una app de dinero.

## Lo que está mal en el brief

La promesa del documento largo es la única que sirve: registrar en segundos, saber cuánto tienes y no mentir cuando mezclas monedas. El resto la contradice.

- El primer plan centra el MVP en metas, deudas, donas y un onboarding de orbe. Eso no es el trabajo diario. El trabajo diario es un pago móvil de 12.000 VES que sale de una cuenta en bolívares y que no puede inflar el sueldo en dólares.
- El segundo plan mete OCR e "insights de IA" en el núcleo, y el tercero los saca del MVP. Tienes razón en sacarlos del núcleo. Te equivocas en tratarlos como adorno: el OCR es el único extra por el que Rial está perdiendo reviews. Va en la versión de pago, con cupo, no en la pantalla de bienvenida.
- USDT no es una moneda "posterior". En este mercado es una cuenta. USD, VES y USDT en el MVP. EUR y COP no.
- Un saldo consolidado que suma 100 USD con 100 VES es un bug de producto, no un detalle. La tasa usada se guarda en el movimiento. Cambiar la tasa de hoy no reescribe marzo. Eso ya lo hace Alio. Si Finly no lo hace, no hay producto.
- Supabase como fuente de verdad choca con cómo se vende la confianza aquí. Alio, Platica y Suma dicen "está en tu teléfono". El free tier de Supabase además se duerme, y una app de dinero que amanece vacía no vuelve. El libro va en el dispositivo. La nube es copia, y se paga.
- Las shared element transitions no retienen a nadie que no haya registrado el gasto. Son la semana 7 de un plan cuya semana 3 todavía no tiene transferencia atómica. Constrúyelas cuando guardar un gasto tarde menos de cinco segundos.
- "Ana" con datos de demo mezclados con dinero real enseña la app y destruye el saldo. Estado vacío, y un movimiento de ejemplo que se borra.

No scrapees bcv.org.ve desde el teléfono. Se rompe, y ya hay quien lo hace peor y con más usuarios. Una tasa cacheada en tu backend, o [Cotizave](https://cotizave.com/precios) cuando el volumen lo pague (7 USD al mes el plan personal, 15 el de producción), y el usuario siempre puede escribir la tasa de esa operación. Esa tasa editada no toca la oficial ni los otros movimientos.

## Cómo se cobra sin ensuciar la pantalla

El registro manual, ilimitado, no se cobra. Si el gasto de todos los días está detrás de un muro, no hay hábito y no hay después. El botón de ocultar montos, editar, borrar la cuenta y exportar CSV tampoco se cobran. Pedir rescate por los datos de la persona es la forma más rápida de que no te crea el saldo.

Sí se cobra, en dólares o USDT, no en bolívares y no con una tarjeta que va a fallar. El default es el año, no la mensualidad. Un rango honesto para este país: 18 a 24 USD al año, o unos 3 USD al mes. Mensualidad por Stripe sola te deja fuera a quien vive en Binance y Zelle.

| Qué queda gratis para siempre | Qué abre Plus |
|---|---|
| Gastos e ingresos ilimitados | Copia cifrada y segundo dispositivo |
| Dos cuentas | Cuentas ilimitadas |
| USD y VES con la tasa oficial del día | USDT y tasa de mercado al lado de la oficial |
| Una tasa editable por movimiento | Transferencia entre cuentas, con comisión, en una sola operación |
| Historial, filtros, ocultar montos, CSV | Presupuestos y metas |
| | Escáner de pago móvil o factura, con cupo. Cinco al mes gratis, el resto en Plus. Cada escaneo te cuesta dinero. Por eso va medido |

Eso es lo que Platica ya validó con la sincronización, lo que Spendee cobra en el escáner, y lo que el review de Rial está pidiendo. No inventes un cuarto modelo.

Los anuncios no. En la app de la tasa la sesión dura ocho segundos y el anuncio se tolera. Al lado del salario no. La base de usuarios tampoco se vende. Ni agregada "para después" si el día uno no está escrito que los movimientos no salen del teléfono más que como copia cifrada de esa persona. La analítica que sí te sirve es la tuya: cuánta gente guarda un segundo gasto a los siete días. Eso no es un activo para un anunciante.

Más adelante, y solo con el plan de pago ya funcionando: un PDF mensual para el independiente, y una casa compartida. Una recomendación de Binance o de un envío, marcada como tal, en ajustes. Nunca en la tarjeta del saldo. Un benchmark anónimo de categorías, si algún día hay decenas de miles de activos y la gente lo aceptó aparte. Antes de eso es un párrafo de pitch, no un negocio.

## El tamaño real

Diez mil descargas aquí pueden ser unos cientos de personas que abren la app cada semana y unas pocas decenas que pagan. A 24 USD al año eso no mantiene una empresa ni un Supabase Pro. El camino no es más pantallas. Es que la app se abra varias veces por semana porque el saldo en dólares, bolívares y USDT no miente, y que el 4 a 8 por ciento pague por no perder ese libro al cambiar de teléfono y por no teclear el pago móvil.

Hasta no tener eso, no compres dominio y no escribas la capa de animación. El MVP es cuentas, gasto, ingreso, transferencia que no duplica dinero, tasa guardada por movimiento, y el muro de pago de arriba. El orbe puede esperar.
