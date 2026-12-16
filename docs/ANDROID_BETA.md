# Beta Android

La beta usa Capacitor y el mismo libro local de la PWA. El proyecto Android se encuentra en `android/`. La configuración desactiva el respaldo automático de Android. Los usuarios pueden exportar su JSON desde Ajustes.

## Compilar

Se necesitan Node 22, JDK 21 y Android SDK 36.

1. Ejecutar `npm ci` y `npm run android:sync`.
2. En `android/`, ejecutar `./gradlew :app:assembleDebug :app:bundleRelease :app:testDebugUnitTest`.
3. El APK debug sirve para pruebas internas. El AAB release queda sin firmar y requiere la firma y revisión de publicación correspondientes.

El workflow Android beta compila esos artefactos en CI. Para regenerar iconos y splash después de cambiar `public/finly-logo.svg`, instalar ImageMagick y ejecutar `npm run android:assets`. Los recursos generados se versionan.

## Comportamiento

En Android, el formulario conserva localmente el borrador y sus identificadores de reintento. Al reabrir la app se recupera para revisión. Guardar o cerrar el formulario retira ese borrador. Los cambios del libro siguen pasando por IndexedDB. La PWA conserva su service worker; la app nativa usa los recursos incluidos en el paquete.

Atrás cierra el diálogo activo, vuelve a la pantalla anterior o minimiza la app desde Inicio. Al regresar a primer plano se solicita actualizar la tasa según la ventana de vigencia existente.

## Verificación física pendiente

- Instalar el APK en un Android de gama media. Registrar modelo, versión, build y condiciones de red.
- Medir diez registros consecutivos desde + hasta guardado. Publicar mediana y medir arranque frío y caliente por separado.
- Escribir un monto, enviar la app a segundo plano durante dos minutos y regresar. Verificar borrador, repetir tras cierre del proceso y confirmar un solo guardado.
- Probar Atrás, teclado, texto ampliado, TalkBack, modo avión, reinicio, respaldo y recuperación con datos sintéticos.
- Revisar declaraciones de privacidad y seguridad de datos antes de publicar. La firma y distribución en tienda requieren aprobación del responsable.
