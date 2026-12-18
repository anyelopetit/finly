# Medición del piloto

La participación es opcional. Se puede activar en la bienvenida o en Ajustes y pausar en cualquier momento. Ajustes permite descargar o borrar solo los conteos del piloto. El libro sigue funcionando sin participar. No hay envío automático.

## Datos y límites

El resumen JSON v1 contiene un identificador aleatorio por dispositivo, día de incorporación, conteos diarios, intervalos de duración de captura y segundos del primer registro. El identificador permite deduplicar entregas del mismo dispositivo y es seudónimo. No incluirlo en publicaciones. No se guardan montos, cuentas, notas, rutas ni comprobantes.

Las fechas usan días UTC. Una apertura cuenta una vez por día. La captura mide desde abrir el formulario de movimiento hasta guardar o cerrar sin guardar. Los reintentos del mismo formulario no suman otro resultado. La duración del primer registro se mide desde ese formulario cuando el libro aún no tenía movimientos. La demostración queda excluida. Cerrar el navegador abruptamente puede dejar una captura iniciada sin resultado. Los flujos independientes de reembolso y deuda aún no cuentan como captura rápida.

Las lecturas locales añaden conteos `ocr_completed` y `ocr_corrected`. `ocrConfirmed` cuenta guardados del formulario que utilizaron datos revisados del lector.

## Lectura de resultados

Para cada cohorte, deduplicar por identificador y conservar la entrega más reciente de cada dispositivo. La tasa de finalización divide capturas completadas entre iniciadas. Revisar también abandonos y capturas sin resultado. La mediana de primer registro se obtiene de los segundos disponibles y debe indicar el tamaño de muestra.

La retención de segunda semana considera retornos entre los días 8 y 14 desde el primer registro. Solo incluir dispositivos cuya ventana terminó. Dividir los que regresaron entre los activados elegibles y publicar numerador y denominador. Los dispositivos sin primer registro observado quedan fuera de esa tasa.

El fundador solicita el resumen con consentimiento, controla su acceso y registra resultados agregados y decisiones en `VALIDATION_LOG.md`. Antes de recoger muestras reales debe definir el canal, la conservación y la fecha de borrado. Las pruebas automatizadas usan datos sintéticos y no acreditan resultados del piloto.

## Análisis de cohortes y datos faltantes

Mantener un padrón local separado y consentido, con identificadores aleatorios de participantes y dispositivos. No incluir nombres, cuentas, montos ni comprobantes. Registrar por separado los totales de invitados, elegibles y quienes declinaron. Una reinstalación o un segundo dispositivo de la misma persona no crea otro participante. Registrar si el primer intento fue asistido y si la actividad de la segunda semana fue voluntaria.

El analizador admite dos listas JSON. El padrón contiene `participantId`, `studyId` cuando esté disponible, `cohort`, `channel`, `consent`, `eligible`, `activatedOn` en formato AAAA-MM-DD y, cuando exista evidencia, `firstAttempt` con `unassisted_success` o `assisted_success`, y `secondWeekVoluntary`. La segunda lista contiene los resúmenes JSON descargados voluntariamente desde Ajustes. Los resúmenes antiguos sin fecha de exportación requieren revisión manual.

Ejecutar `node scripts/analyze-pilot.mjs padrón.json resúmenes.json AAAA-MM-DD`. La fecha fija el corte UTC. El resultado agrupa por cohorte y canal, conserva la ventana de 14 días completa y muestra actividad registrada, aperturas y casos desconocidos. El intervalo de actividad útil incluye el mínimo confirmado y el máximo si todos los desconocidos hubieran vuelto. La actividad voluntaria requiere la observación registrada por el moderador. El script rechaza participantes o dispositivos duplicados y conserva la última entrega de cada dispositivo.

Los tiempos de descubrimiento, primer intento y captura habitual se cronometran por separado con participantes. El contador local comienza al abrir el formulario. No usarlo para afirmar que una persona encontró el botón sin ayuda. Registrar medianas y tamaños de muestra, incluido el tiempo de corrección del OCR. La ausencia de un resumen se conserva como desconocida.
