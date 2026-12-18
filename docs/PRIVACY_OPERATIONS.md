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

## Publicación y respuesta a incidentes

- La publicación de Pages espera a los trabajos de pruebas, lint, compilación y secretos. Registrar el SHA del artefacto y verificar su versión en Ajustes. Android se distribuye primero a la cohorte interna mediante el flujo de beta.
- El fundador coordina la salida. Antes de ampliar, asignar un suplente y acordar un canal privado de soporte. Registrar responsables, horario, versión y fecha de la decisión en el registro de validación.
- Ante un saldo inexplicable, pérdida de acceso al libro o exposición después del borrado, detener nuevas invitaciones y publicaciones. Conservar la versión afectada y reproducir con datos ficticios. Solicitar primero una descripción sin montos ni archivos personales.
- Revertir la publicación solo después de comprobar que la versión de destino lee el esquema actual. Las instalaciones existentes pueden continuar usando la versión anterior hasta actualizarse. Probar una pestaña antigua y una PWA instalada con un libro existente. Nunca restaurar automáticamente una copia antigua sobre cambios recientes.
- Comprobar en un entorno de prueba la entrega y el apagado del diagnóstico voluntario. Registrar fallos, recuperaciones y consultas por mil activos. Sin servicio configurado ni consentimiento no se envían diagnósticos.
- Confirmar condiciones de redistribución y capacidad del proveedor de tasas antes de ampliar. La captura local permanece disponible cuando el proveedor falla. Antes de tráfico amplio, medir errores y latencia por proveedor y definir reintentos escalonados en el servicio que se opere.

## Procedimiento de reversión de Pages

1. El fundador coordina el incidente. El suplente operativo será un mantenedor con permiso de despliegue, cuyo nombre debe quedar registrado antes de ampliar el piloto.
2. Ante un descuadre o exposición, detener invitaciones y nuevas publicaciones. Anotar hora, SHA, versión y síntoma sin datos financieros.
3. Consultar el último despliegue conocido como válido y conservar su SHA, los resultados de CI y el enlace del despliegue.
4. Comprobar con un libro sintético que esa versión puede abrir el esquema actual y que conserva los saldos. Incluir una pestaña y una PWA ya instaladas.
5. Si hay compatibilidad, preparar una reversión mediante un PR al código publicado. Ejecutar pruebas, lint, build y secretos antes de integrar.
6. Si la versión anterior no es compatible, mantener detenida la distribución y preparar una corrección compatible. Evitar reemplazar libros locales por copias antiguas.
7. Tras aprobar el PR, integrar en `main` y esperar a que Pages publique el artefacto validado. Registrar el nuevo SHA.
8. Verificar inicio, registro, saldo, exportación, actualización de la PWA y recarga sin red con datos sintéticos.
9. Confirmar el estado de las instalaciones previas y comunicar al piloto cómo actualizar desde la propia aplicación.
10. Registrar resultado, responsable y hora. Reabrir la distribución cuando las verificaciones pasen y el fundador lo autorice.

Se ensayó la reversión local entre dos compilaciones de la PWA con nueve movimientos, incluido uno recién guardado. El libro y la recarga offline se conservaron. El despliegue de reversión en Pages y el nombre del suplente quedan pendientes antes de ampliar la distribución.
