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
