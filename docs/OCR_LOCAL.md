# Piloto de lectura de Pago Móvil

El lector procesa imágenes PNG, JPG o WebP en el dispositivo. Admite hasta 8 MB y 16 megapíxeles. La persona revisa monto, moneda, fecha, cuenta y referencia antes de pasar al formulario habitual. Guardar sigue siendo una acción explícita. Los campos ambiguos quedan vacíos.

## Recursos y privacidad

Tesseract.js y el modelo español se sirven desde `/ocr/` de la propia aplicación. La primera lectura descarga el núcleo compatible y el modelo, aproximadamente 6 MB sin comprimir en transporte. El service worker intenta conservar esos recursos para lecturas posteriores sin conexión. Tras una actualización puede ser necesario descargarlos de nuevo. Si falla la descarga o la lectura, se puede continuar manualmente.

La imagen se procesa en memoria y el worker se termina al finalizar o cancelar. No se suben imágenes ni texto extraído. La referencia solo se incorpora a la descripción si la persona la confirma. La medición voluntaria registra conteos de lectura, corrección y guardado desde OCR. No incluye comprobantes ni campos extraídos.

## Validación

Las imágenes de `docs/fixtures/ocr` son ejemplos sintéticos creados para pruebas, sin datos de personas. Se probaron tres formatos con etiquetas de Banesco, Mercantil y Provincial en Chrome a 390×844 y 1280×900. El monto coincidió en 3 de 3 por tamaño. También se probó la segunda lectura offline y el guardado con doble toque.

Estos resultados cubren imágenes limpias de prueba. El piloto requiere al menos 100 comprobantes variados y autorizados para evaluar precisión, tiempo total con correcciones y comparación con captura rápida. Registrar muestra, dispositivo, tiempos y decisión en el diario de validación. No hay OCR remoto, cuota de servidor ni coste por lectura contratado en esta versión.

## Licencias y operación

El núcleo y el worker incluyen sus avisos en la distribución `ocr/`. Tesseract.js y su núcleo se distribuyen bajo Apache-2.0. El paquete del modelo español declara MIT y procede de [tessdata](https://github.com/naptha/tessdata). Revisar los avisos de los paquetes al actualizar versiones.
