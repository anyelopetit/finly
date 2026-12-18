# Finly · Roadmap de validación

El [plan de 90 días](docs/VALIDATION_PLAN.md) asigna los issues a hitos con criterios de salida. La [visión de producto](docs/PRODUCT_VISION.md) conserva la especificación de doce fases semanales como referencia histórica.

| Contrato de esta reorganización | Acuerdo |
|---|---|
| Resultado | Priorizar confianza financiera, activación, retención y pagos observados. |
| Entradas | Issues #1–#12, contratos de dominio en docs/ y propuesta del piloto. |
| Restricciones | Registro manual gratuito e ilimitado, libro local, alcance P3 congelado y continuidad de las especificaciones existentes. |
| Responsabilidad | El fundador decide el alcance y el avance de hitos. Cada issue tiene un responsable de reunir su evidencia. |
| Prueba | Revisar títulos, prioridades, dependencias y criterios contra el plan. Registrar decisiones en el [registro de validación](docs/VALIDATION_LOG.md). |

## Issue #2 · Contrato de entrega

| Punto | Acuerdo |
|---|---|
| Resultado | Movimientos con naturaleza y liquidación obligatorias, saldos según la matriz y migración recuperable a IndexedDB. |
| Entradas | Modelo financiero, invariantes, integridad de datos, almacén Zustand y libro legado v4. |
| Restricciones | Mantener el libro original, validar antes de confirmar la migración y permitir respaldo JSON sin conexión. Las interfaces avanzadas quedan para sus issues. |
| Responsabilidad | Un único responsable de los cambios del motor, almacenamiento, ajustes y pruebas. |
| Prueba | Matriz parametrizada, migración y fallo de escritura, restauración y recarga offline en Chrome, lint y build. |

## Issue #5 · Contrato de entrega

| Punto | Acuerdo |
|---|---|
| Resultado | Registrar, conciliar, editar, desvincular y eliminar transferencias conservando el débito bruto. |
| Entradas | Transfer, Transaction, cuentas, tasas históricas y políticas FX y de reversión. |
| Restricciones | Conciliación manual, escritura atómica y protección entre pestañas. Detección automática aplazada. |
| Responsabilidad | Un responsable del dominio, persistencia, UI y pruebas de este PR. |
| Prueba | Fixture Banesco–Binance, reversión, errores y concurrencia; test, lint, build y navegador offline en ambos tamaños. |

## Issue #6 · Contrato de entrega

| Punto | Acuerdo |
|---|---|
| Resultado | Registrar, editar y revertir reembolsos vinculados con neto acumulado y reconocimiento en la fecha del cobro. |
| Entradas | Transaction, tasas históricas, libro IndexedDB, detalle y formulario de movimientos. |
| Restricciones | Escritura atómica con revisión, confirmación de excesos, sin vínculos huérfanos ni sugerencias automáticas. |
| Responsabilidad | Un responsable de dominio, persistencia, interfaz y pruebas. |
| Prueba | Casos de meses, monedas, estados y reversión; fallos de escritura, concurrencia, CI y Chrome offline en dos tamaños. |

## Issue #7 · Contrato de entrega

| Punto | Acuerdo |
|---|---|
| Resultado | Registrar pendientes, liquidar o liberar y mostrar disponible, retenciones y entradas por acreditar. |
| Entradas | Saldos por cuenta, estados de liquidación, transferencias y libro IndexedDB. |
| Restricciones | Sin nuevos tipos de movimiento; tránsito en dominio, cambios atómicos y privacidad en pantalla. |
| Responsabilidad | Un responsable de dominio, persistencia, interfaz y pruebas. |
| Prueba | Fixtures 1000/100/200 y 500/25, tránsito y reversión, conflictos, CI y Chrome offline en dos tamaños. |

## Issue #8 · Contrato de entrega

| Punto | Acuerdo |
|---|---|
| Resultado | Registrar obligaciones por pagar o cobrar, cuotas previstas, abonos y reversión. |
| Entradas | Libro IndexedDB, deudas anteriores, movimientos, tasas históricas y Metas → Deudas. |
| Restricciones | Calendario sin efecto en liquidez, capital primero, tasas congeladas, operaciones atómicas. |
| Responsabilidad | Un responsable de dominio, almacenamiento, interfaz y pruebas. |
| Prueba | Cashea, carro, hipoteca, cobros y pérdidas; fallos de escritura, CI y Chrome offline. |

## M0 · Análisis v2 y respaldo local

| Punto | Acuerdo |
|---|---|
| Resultado | Analizar por mes o todo el libro y restaurar un respaldo JSON completo. |
| Entradas | Cálculos, libro IndexedDB, Perfil, Análisis y tasas históricas. |
| Restricciones | Sin nube ni sincronización; conservar reglas de movimientos y privacidad. |
| Responsabilidad | Un responsable de cálculos, interfaz, respaldo y pruebas. |
| Prueba | Libro mixto, restauración íntegra y fallida, CI y Chrome offline en dos tamaños. |

## Issue #3 · Captura rápida

| Punto | Acuerdo |
|---|---|
| Resultado | Guardar un gasto sin categoría y revisar ambigüedades del texto antes de confirmar. |
| Entradas | Cuenta activa de Inicio, formulario de movimientos y escritura IndexedDB. |
| Restricciones | Registro local, selección manual prioritaria y sin reglas aprendidas ni servicios externos. |
| Responsabilidad | Un responsable del parser, formulario y guardado idempotente. |
| Prueba | Frases locales, doble toque, fallo de escritura y Chrome offline en móvil y escritorio. |

## Issue #29 · Simplificación guiada

| Punto | Acuerdo |
|---|---|
| Resultado | Formularios guiados con lenguaje cotidiano, vista previa y confirmaciones accesibles. |
| Entradas | Transferencias, reembolsos, pendientes y deudas existentes. |
| Restricciones | Sin cambios al motor financiero, esquema o almacenamiento. |
| Responsabilidad | Un responsable de las interfaces y diálogos compartidos. |
| Prueba | Flujos offline en móvil y escritorio, teclado, texto ampliado y fechas automáticas. |

## Issue de GitHub #15 · Privacidad y diagnóstico

| Punto | Acuerdo |
|---|---|
| Resultado | Inventario de datos y diagnóstico voluntario con códigos permitidos. |
| Entradas | Ajustes, política de privacidad, errores de interfaz y guardado. |
| Restricciones | Libro local sin dependencia de red. Sin montos, notas, cuentas ni credenciales en diagnósticos. |
| Responsabilidad | Fundador para salida y soporte; operador del destino pendiente antes de activar staging. |
| Prueba | Consentimiento, revocación, deduplicación y alerta simulada en móvil y escritorio. La recepción real requiere staging. |

## M1 · Medición del piloto

| Punto | Acuerdo |
|---|---|
| Resultado | Conteos voluntarios de activación, captura y retorno en segunda semana. |
| Entradas | Plan de validación, bienvenida, formulario de movimientos y Ajustes. |
| Restricciones | Registro local y exportación manual. Sin datos financieros ni envío automático. |
| Responsabilidad | El fundador reúne muestras consentidas y registra resultados agregados. |
| Prueba | Conteos, reintentos, pausa, borrado de resumen y Chrome offline en dos tamaños. |

## Issue de GitHub #14 · OCR local de Pago Móvil

| Punto | Acuerdo |
|---|---|
| Resultado | Leer una captura local, revisar campos y guardar mediante el formulario existente. |
| Entradas | Motor OCR en dispositivo, modelo español y cuentas del libro. |
| Restricciones | Imagen en memoria, sin envío ni retención. Sin servicio remoto. |
| Responsabilidad | El fundador reúne muestras autorizadas y decide si el piloto continúa. |
| Prueba | Tres formatos sintéticos, guardado único y segunda lectura offline. La evaluación con 100 comprobantes queda pendiente. |

## Issue #11 · Beta Android

| Punto | Acuerdo |
|---|---|
| Resultado | Proyecto Capacitor Android, recursos gráficos, borrador recuperable y navegación Atrás. |
| Entradas | PWA, configuración Capacitor, logo y contratos de publicación. |
| Restricciones | Android para M2. iOS queda condicionado al piloto según el plan de validación. |
| Responsabilidad | CI compila artefactos internos. El fundador coordina dispositivo físico y publicación. |
| Prueba | Build Android en CI, pruebas de borrador y flujo web. Mediana física y accesibilidad pendientes. |

## PR #59 · Corrección del candidato integrado

- Resultado — Conservar importes, tasas y copias verificadas y facilitar el registro y la corrección sin ayuda.
- Entradas — Revisión del candidato 1659648, contratos del libro v5, perfiles sintéticos y recorridos de Chrome.
- Restricciones — Mantener funcionamiento local y registro gratuito. No utilizar datos reales ni ampliar P3.
- Responsabilidad — Un responsable técnico integra los cambios y las regresiones. El fundador valida las cohortes y el dispositivo.
- Prueba — Ejecutar npm test, npm run lint y npm run build. Repetir migración, captura, borrado, restauración y consulta offline. Registrar evidencia por hito en docs/VALIDATION_LOG.md.
