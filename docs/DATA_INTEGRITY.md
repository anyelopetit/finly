# Finly — Integridad de Datos, Migraciones y Cifrado (`DATA_INTEGRITY.md`)

---

## 1. Local-first y Migraciones Seguras
- El libro vive en el dispositivo (`finly-data` en Zustand persistido).
- Antes de ejecutar cualquier migración (`v4 → v5`), se guarda un snapshot íntegro en `finly-real-data-backup`.
- Si la migración falla, **nunca** se limpia `localStorage`; se entra en modo recuperación exponiendo el JSON crudo descargable.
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
