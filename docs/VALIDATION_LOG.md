# Registro de validación

Estado inicial del 3 de diciembre de 2026. Los hitos siguen pendientes de evidencia. El fundador completa una fila por jornada durante los primeros catorce días y resume los resultados semanalmente. El detalle de cuentas, extractos y comprobantes permanece en el control privado del participante.

| Fecha | Movimientos registrados | Diferencia por cuenta y moneda (referencia privada) | Operación imposible | Tiempo de captura | Motivo de usar Sheets | Issue del error |
|---|---:|---|---|---|---|---|

| Semana / cohorte | Participantes elegibles | Resultado y denominador | Evidencia anonimizada | Bloqueante | Decisión y responsable |
|---|---:|---|---|---|---|

En cada revisión decidir si se repite, corrige o amplía el piloto. Anotar el motivo, la muestra y la próxima comprobación. Contrastar con Sheets forma parte de la conciliación.

## Evidencia técnica del candidato al piloto · 16 dic 2026

- La suite local aprobó 147 pruebas, lint y build. La auditoría de npm informó cero vulnerabilidades en la versión revisada.
- Chrome en 390×844 y 1280×900 verificó registro, navegación, respaldo y restauración en un perfil limpio, recarga offline, cuentas EUR y USDT, y foco del diálogo de tasas. Se usaron datos sintéticos.
- La prueba de estrés repitió 60 transferencias con solicitudes duplicadas, editó 30 y comprobó saldos, comisiones y reversión tras rehidratar. Se reproduce con `npm test -- src/lib/__tests__/transferPersistence.test.ts`.
- Los PR #31 a #48 mantienen sus checks en verde al cierre de esta revisión. La cadena está pendiente de revisión y merge.

## Evidencia técnica adicional · 16 dic 2026

- Los PR #49 a #51 corrigieron filtros, contexto de registro, contraste, zoom y etiquetas de diálogos. Se revisaron siete pantallas y diez diálogos con axe-core en 390×844 y 1280×900.
- En #52 se verificó la transición entre dos compilaciones de producción en Chrome. Aplazar permitió seguir navegando. Actualizar conservó cuentas, movimientos, transferencias, obligaciones, eventos y tasas. La recarga posterior funcionó sin conexión.
- La suite local aprobó 151 pruebas, lint y build. Los controles de CI de #49 a #52 pasaron al cierre de esta revisión.
- Las pruebas usaron datos sintéticos. La conciliación del fundador, las sesiones con participantes y la validación en teléfono físico siguen pendientes.

## Legibilidad y texto ampliado

- La escala tipográfica usa unidades relativas y las etiquetas pequeñas de los formularios se ampliaron. La navegación se adapta cuando el espacio disponible disminuye.
- Chrome verificó navegación y guardado con texto al 200 % a 320 y 390 píxeles. Se revisaron nueve diálogos con texto ampliado y se repitió el análisis automatizado de accesibilidad en las pantallas y diálogos principales a 390 y 1280 píxeles.
- La lectura con tecnologías de asistencia y la usabilidad con personas mayores siguen pendientes de validación humana.

## Revisión del candidato · 16 dic 2026

- El PR #54 corrigió la apertura de la sección legal y el foco al crear una categoría desde el registro. Chrome verificó Tab, Mayús+Tab, Escape y retorno del foco en 390×844 y 1280×900 con datos sintéticos.
- La suite local aprobó 152 pruebas, lint y build. Los checks de test, secretos y Android del PR #54 pasaron.
- Se consultó el estado de los PR #31–54. Todos figuraban como integrables y sus checks habían pasado. Se comprobó la ancestría de cada rama con su base y la existencia en Git de las 170 imágenes enlazadas en sus descripciones.
- La cadena sigue abierta para revisión y merge en orden. La evidencia técnica permite preparar el piloto. La conciliación real de 14 días, las sesiones con diez participantes, la prueba en Android físico y la evaluación de OCR con comprobantes autorizados siguen pendientes. La retención y los pagos reales requieren las cohortes y ofertas previstas en el plan.

## Evidencia pendiente del piloto

- #13 del plan de validación requiere 14 días de conciliación del fundador por cuenta y moneda.
- #14 del plan requiere diez participantes externos y medir éxito sin ayuda, tiempo, errores y abandono.
- La beta Android requiere instalación y pruebas en teléfono físico. El OCR requiere al menos 100 comprobantes autorizados y variados, con tiempos de corrección y comparación manual.
- La retención de segunda semana y los pagos reales se validan después de medir valor. La compilación y las pruebas sintéticas no acreditan esos resultados.

## Candidato integrado · PR #59

- El [PR #59](https://github.com/anyelopetit/finly/pull/59) reúne los cambios de los PR #31–58 para revisión contra `main`. Al consultar su estado figuraba integrable y con CI aprobado.
- La suite local aprobó 156 pruebas, lint y build. CI aprobó test-and-build, secrets y android-build.
- Los PR #55–58 cubren la entrada decimal, la confirmación de escrituras y la recuperación tras fallos en metas, cuentas, categorías, perfil y tasas. Chrome verificó los recorridos con datos sintéticos en 390×844 y 1280×900.
- El [artefacto Android](https://github.com/anyelopetit/finly/actions/runs/49952553766/artifacts/17070167948) estaba disponible al revisar CI. Quedan pendientes la instalación física, las pruebas de usabilidad y la conciliación del fundador. La evaluación de OCR requiere comprobantes autorizados.

## Correcciones del candidato #59 · 18 dic 2026

La revisión detectó errores de importes, monedas, restauración, borrado y procedencia de tasas. Se añadieron pruebas de regresión y se corrigieron los flujos locales. Las capturas de revisión se conservan en los commits originales y fuera del árbol de la aplicación.

En Chrome con datos sintéticos se verificaron captura, deuda y recarga sin red en 320, 390 y 1280 px. Se probaron además transferencias, restauración y migración en perfiles aislados de Chrome. La prueba de 3.000 movimientos redujo la mediana de apertura de 1.282 ms a 63 ms en este equipo. La medida incluye navegación, consulta del DOM y dos cuadros de renderizado. No representa un teléfono físico ni el tiempo de guardado.

La suite local incluye las pruebas del motor y la exportación, y las pruebas del analizador de cohortes. La compilación web y lint se ejecutan localmente. El puente de archivos Android tiene pruebas de contrato en JavaScript. La compilación Android, el selector real de documentos, la actualización de una instalación previa y CI sobre estos cambios quedan pendientes de un entorno con JDK, SDK y una revisión publicada.

La conciliación de 14 días, los diez participantes externos, cien comprobantes autorizados, la prueba en teléfono físico, la retención por cohorte y los tres pagos reales siguen sin evidencia nueva. La autorización para ampliar el piloto depende de esos resultados.

En un origen local de Chrome se instalaron dos compilaciones consecutivas de la PWA. La nueva quedó en espera hasta confirmar «Actualizar». El libro conservó cuentas, importes, vínculos, transferencias y tasas en ocho movimientos, también tras recargar sin red. El lector sintético volvió a funcionar sin conexión con el modelo en caché. La actualización en un teléfono físico sigue pendiente.

El análisis automático de accesibilidad con axe no detectó infracciones WCAG 2 A/AA y 2.1 A/AA en las siete vistas muestreadas a 390 y 1280 px. Esta comprobación cubre reglas automáticas y requiere complementarse con lectores de pantalla y participantes reales.

El 18 dic se ensayó la reversión local entre las dos compilaciones de la PWA. Tras guardar un noveno movimiento en la versión nueva, la anterior conservó cuentas, importes, vínculos y tasas y abrió el libro sin conexión. El despliegue real de reversión y la prueba física Android siguen pendientes.
