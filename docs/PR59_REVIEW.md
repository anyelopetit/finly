# Evaluación del candidato integrado #59

## Criterio

Cada hito tiene cinco criterios de hasta 20 puntos. La nota refleja evidencia disponible. Una implementación sin prueba real recibe crédito parcial cuando se indica. La media es simple y mantiene visibles los criterios pendientes. Las notas son una evaluación de este candidato y deben actualizarse con evidencia fechada.

| Hito | Criterios y puntos | Nota |
| --- | --- | ---: |
| M0 · Confianza financiera | Motor y regresiones 20, respaldo y fallos sintéticos 20, offline, migración y actualización en Chrome 20, Android físico 5 por implementación pendiente de compilación local, conciliación de 14 días 0 | 65 |
| M1 · Activación | Captura guiada 15, accesibilidad y tamaños 15, corrección de movimientos 15, diez sesiones externas 0, ocho de diez sin ayuda 0 | 45 |
| M2 · Captura y retención | OCR sintético y offline 15, instrumentación 10, preparación Android 5, cien comprobantes autorizados 0, tiempos habituales y comparación real 0 | 30 |
| M3 · Disposición a pagar | Consentimiento y eventos 15, análisis de cohortes con faltantes 15, treinta participantes 0, retención observada 0, tres pagos verificados 0 | 30 |

**Media de hitos 42,5/100.** El código permite preparar el piloto. La meta superior a 95 requiere evidencia real de los hitos. La nota de implementación local se evalúa por separado.

## Implementación local

| Área | Nota | Evidencia y límite |
| --- | ---: | --- |
| Integridad financiera | 98 | Pruebas de importes, monedas, transferencias, obligaciones y reportes |
| Persistencia y recuperación | 94 | Restauración, migración y fallos sintéticos. Selector Android pendiente de prueba física |
| PWA y rendimiento | 98 | Recarga offline, actualización entre dos compilaciones en Chrome y medición local. Falta repetir en dispositivos físicos |
| Experiencia accesible | 94 | Formularios guiados y pruebas de tamaños. Falta observación con participantes |
| Operación y entrega | 89 | CI configurado, controles locales y reversión simulada con un movimiento reciente. Faltan el despliegue de reversión, la prueba Android física y el suplente confirmado |

Media técnica orientativa 94,6/100. Las notas parciales reflejan las limitaciones de las pruebas. CI y la compilación nativa deben verificarse sobre el commit que se publique.

## Decisión de inversión

Mantendría Finly en piloto controlado. Financiaría una prueba pequeña con presupuesto limitado para conciliación, usabilidad y soporte. No comprometería capital de crecimiento hasta observar uso financiero voluntario, recuperación fiable y pagos repetidos con costes medidos. El registro, la corrección y la recuperación del libro deben seguir siendo gratuitos.

Comparar canales por coste por participante activado y retenido. Medir soporte, renovaciones, devoluciones y margen neto por pagador. Si la captura guiada o el OCR requieren ayuda constante, revisar el recorrido antes de invertir en adquisición. La escala de millones de usuarios requiere además evidencia de distribución, capacidad del proveedor de tasas y operación sostenida.

## Condiciones de salida

- Conciliar cuentas y monedas durante 14 días. Resolver cada diferencia inexplicada.
- Observar diez participantes externos, con al menos ocho primeros registros sin ayuda y cero importes erróneos guardados.
- Probar Android físico y restauración entre instalaciones. Medir cien comprobantes autorizados frente a captura manual, incluyendo correcciones.
- Seguir treinta participantes externos. Publicar ventanas completas, faltantes y actividad voluntaria por cohorte. Verificar tres pagos reales con el beneficio entregado.
- Congelar expansión ante un descuadre o exposición de datos. Ensayar la reversión y asignar responsable y suplente.

## Seguimiento de los hilos de revisión

Los cambios indicados están en el árbol local. Los hilos del PR publicado conservan su estado hasta que se publique y revise la nueva versión.

| Punto revisado | Corrección local | Verificación |
| --- | --- | --- |
| OCR repetido y espera | Caché del modelo y límite de 20 segundos en `scanPaymentReceipt.ts` | OCR sintético y recarga offline en Chrome. Medición con comprobantes reales pendiente |
| Dependencias | Herramientas de compilación y SDK sin uso en la aplicación pasan a desarrollo | Validación del lock en modo de prueba y compilación local |
| Errores en Perfil | Mensajes de almacenamiento comprensibles | Fallo sintético de escritura y reintento |
| Inicio móvil | Cuentas visibles, saldo prioritario y guía de primer registro | Chrome 320, 390 y 1280 px |
| Capturas en Git | 265 PNG retirados del índice local y excluidos para futuras adiciones | Archivos locales y commits originales conservados |
| Importe de abonos | Entrada completa validada, sin recortar separadores | Pruebas de moneda y abono inválido en Chrome |
| Moneda y alcance | Totales filtrados por cuenta y convertidos a la moneda visible | Prueba de cambio USD/VES |
| Restauración incoherente | Validación de fechas, comisiones, vínculos y saldos antes de reemplazar | Pruebas de JSON inválido y fallo de escritura |
| Borrado local | Limpieza de copias internas y preferencias financieras con revisión de escritura | Recarga y comprobación del libro vacío en Chrome |
| Cotización parcial | Estado y procedencia independientes por moneda | Pruebas de USD ausente y EUR actualizado |
| Migración | Conservación de tasas históricas al migrar y reiniciar | Prueba de regresión y recarga offline |
| Categoría del mes | Filtrado del periodo antes del desglose | Prueba de noviembre y diciembre en Chrome |
| Fondo de emergencia | Requiere gastos esenciales configurados | Caso de una compra pequeña |
| Activación | Una guía contextual y una acción principal | Revisión de inicio sin movimientos |
| Captura cotidiana | Opciones secundarias plegadas, importe visible y revisión posterior | Registro manual en tres tamaños |
| Transferencias | Débito total y comisión explícitos, con tasa validada | Transferencia entre monedas y recarga offline |
| Corrección de movimientos | Acciones explicadas en el detalle y enlace inmediato para revisar | Navegación desde el aviso de guardado |
| Deudas cerradas | Estado diferenciado para incobrables y pagos completados | Pruebas del motor y pantalla de deudas |
| Historial extenso | Renderizado inicial limitado con carga adicional | Medición local con 3.000 movimientos |
| Retención | Padrón separado, última entrega por dispositivo y límites con faltantes | Pruebas del analizador de cohortes |
| Cambio de teléfono | Selector Android y vista previa de copia con fecha y recuentos | Contrato JavaScript y restauración web. Android físico pendiente |
| Operación | Versión identificable, publicación condicionada y artefacto web verificado | Compilación local. Ejecución remota y ensayo de reversión pendientes |
