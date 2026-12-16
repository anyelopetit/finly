# Privacidad y operación del piloto

## Inventario de la versión local

| Función | Datos y destino | Propósito y conservación |
| --- | --- | --- |
| Libro y preferencias | IndexedDB y almacenamiento local del dispositivo | Registrar y consultar sin conexión. Permanecen hasta que el usuario los borra o el navegador elimina el almacenamiento. Android configura el respaldo automático como desactivado. |
| Respaldo JSON/CSV | Archivo descargado por el usuario | Recuperación o exportación. El usuario controla sus copias y su eliminación. |
| Tasas públicas | Solicitud al proxy local y, si falla, a bcv.today | Actualizar referencias. El proveedor recibe datos técnicos de conexión, como la IP. Finly conserva el historial de tasas localmente. La retención del proveedor debe revisarse antes de publicar. |
| Diagnóstico voluntario | Código de fallo permitido y minuto aproximado al destino HTTPS configurado | Detectar fallos durante el piloto. Desactivado por defecto. Sin destino configurado no se envía nada. El destino también recibe datos técnicos de conexión. |
| Medición voluntaria del piloto | Conteos diarios, duración del primer registro e identificador aleatorio local | Medir activación y retorno. Se conserva en el dispositivo hasta que el usuario borra el resumen. Solo sale si el usuario lo descarga y decide compartirlo. |
| OCR de Pago Móvil | Imagen procesada en memoria en el dispositivo | Sugerir campos para revisión. No se guarda ni envía la imagen. Se descargan recursos estáticos del lector. |
| Nube, OCR remoto, cobros y cuentas | No habilitados en esta versión | No se envían libros ni comprobantes mediante estas funciones. Requieren sus propios controles y revisión previa. |

Los mensajes de error, rutas, montos, notas, nombres de cuentas y credenciales no forman parte del diagnóstico. Los códigos se limitan por minuto en cada sesión. No se graban sesiones. El usuario puede retirar su consentimiento en Ajustes. Los errores de envío no bloquean el libro.

## Operación y soporte

- Responsable de la salida del piloto y del soporte al participante — fundador. Antes de configurar el servicio debe asignar un operador, un canal de alertas y una política de retención y borrado del destino.
- Para habilitar diagnóstico, configurar `VITE_DIAGNOSTICS_ENDPOINT` con una URL HTTPS sin credenciales ni parámetros y reconstruir la aplicación. El servicio debe aceptar el JSON del esquema 1 y las solicitudes desde el origen de Finly. Cada dispositivo requiere consentimiento.
- En staging, activar el diagnóstico, enviar una alerta de prueba y comprobar su recepción y su contenido en el destino. Registrar versión, fecha, responsable y resultado. Probar también una falta de espacio con datos sintéticos. La entrega real queda pendiente hasta disponer de ese destino.
- Para pausar el envío, retirar la configuración y desplegar una nueva versión. Las versiones instaladas conservan su configuración hasta actualizarse. El usuario puede desactivar el envío inmediatamente desde Ajustes. El libro y la exportación siguen disponibles.
- En soporte, solicitar primero una descripción sin datos financieros. Los respaldos contienen información sensible y solo deben compartirse por decisión expresa del usuario mediante un canal acordado.

## Evidencia de salida

Registrar pruebas por versión en `VALIDATION_LOG.md`. Las pruebas automatizadas usan un destino simulado. El piloto requiere comprobar la entrega real, la recuperación en un entorno limpio y las condiciones de salida de `RELEASE_GATES.md`. La revisión de privacidad y la aprobación del fundador siguen pendientes antes de activar servicios remotos.
