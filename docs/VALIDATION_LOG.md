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
