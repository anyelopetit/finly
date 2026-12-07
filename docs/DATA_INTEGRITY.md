# Finly — Integridad de Datos, Migraciones y Cifrado (`DATA_INTEGRITY.md`)

---

## 1. Local-first y Migraciones Seguras
- IndexedDB con Dexie es el libro persistente. Zustand sirve al estado de UI o proyecciones; localStorage solo se lee para recuperar el libro legado de finly-data. No realizar escrituras paralelas en dos libros.
- Versionar el esquema. En la migración del legado, conservar copia recuperable del origen, escribir de forma atómica en IndexedDB y comprobar recuentos, IDs, vínculos, saldos y tasas históricas antes de marcar la transferencia completa. Reintentar no duplica; si falla, mantener el legado y permitir descargar el JSON de recuperación.
- La persistencia del navegador es una petición, no garantía ni respaldo. La instalación en iOS puede usar almacenamiento separado. Orientar al usuario para exportar antes de borrar datos o cambiar de contexto.
- **Respaldo gratuito:** exportar JSON versionado, restaurarlo sin conexión ni cuenta, advertir que contiene datos sensibles, validar y mostrar una vista previa; si hay un libro previo, pedir confirmación y hacer una copia antes de reemplazarlo en una sola transacción. CSV no es formato de restauración. Un fallo no destruye el libro anterior. Ver #1 y #2.
- En `v5+`, `nature` y `settlement_status` son **obligatorios** en todo `Transaction` persistido (opcionales solo en el DTO de entrada legacy).

## 2. Respaldo vs. Sincronización (Concurrencia Optimista)
- **Prohibido usar `updatedAt` como árbitro:** Los relojes de dos teléfonos pueden estar desincronizados.
- Se utiliza **control de concurrencia optimista por `revision`** (`integer` incremental) con operación **Compare-And-Swap (CAS)** en servidor:
  - El upload solo se acepta si `expectedRevision === remoteRevision`.
  - Si `remoteRevision > expectedRevision`, entra en estado `conflict` y muestra comparativa antes de fusionar o elegir copia.
- Para evitar que un dispositivo antiguo resuba datos borrados tras eliminar cuenta remota, se limpia la metadata de sync (`cloudSyncId`, `revision = 0`) al desconectar o borrar cuenta.

## 3. Seguridad y Cifrado E2E (Supabase / Plus)
- **Derivación de clave:** `Argon2id` con parámetros versionados (`kdfVersion: 1`, `memoryCost`, `timeCost`, `parallelism`, `salt` aleatorio 16 bytes).
- **Cifrado:** `AES-256-GCM` con `nonce / iv` único de 12 bytes generado por CSPRNG en cada subida (jamás reutilizar IV).
- **Integridad:** Validar checksum/tag GCM y esquema JSON antes de aplicar cualquier restauración sobre el libro local.
- **Acceso servidor:** Row Level Security (`RLS`) estricto en Supabase (`auth.uid() = user_id`).
- **Vencimiento de Plus:** Si vence la suscripción, el usuario mantiene **lectura, descarga y borrado** de su último respaldo por cortesía (ej. 30 días), y nunca pierde su libro local ni la exportación CSV/JSON.
