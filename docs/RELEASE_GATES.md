# Finly — Gates de Release y Publicación (`RELEASE_GATES.md`)

---

## 1. Gates Técnicos Obligatorios (Todo PR / Release)
1. `npm test` — 100% de pruebas unitarias e invariantes financieras en verde.
2. `npm run build` — `tsc -b && vite build` con 0 errores.
3. Prueba en viewport móvil (`390×844`) y desktop, verificando persistencia tras recargar, `isHidden` (`••••••`) y modo avión (`Offline`).

## 2. Gates de Empaquetado Nativo y Tiendas (Issues #11 y #12)
- **Assets explícitos:** Todo cambio en `public/finly-logo.svg` requiere regenerar explícitamente íconos adaptativos Android/iOS y splash screens (no asumir que `npx cap sync` los regenera).
- **Métrica de velocidad:** Registro de gasto cronometrado en dispositivo Android gama media `<= 5 s` en múltiples ejecuciones consecutivas (mediana, no un único intento favorable).
- **iOS Compliance:**
  - `PrivacyInfo.xcprivacy` actualizado según APIs usadas (`CA92.1`).
  - `ITSAppUsesNonExemptEncryption` verificado antes de cada envío.
  - Cero enlaces o menciones a pagos externos dentro del binario iOS (Apple 3.1.1).
  - Botón funcional de eliminación de cuenta remota (Apple 5.1.1(v)) cuando exista autenticación.
- **Google Play Compliance:**
  - *Financial Features Declaration* y *Data Safety* alineados al comportamiento real del binario.
  - Declaración explícita no custodial en ficha y en `LegalPrivacyModal.tsx`.
- **Nota:** La aprobación en tiendas depende de revisión externa de Apple/Google; el objetivo contractual del equipo es cumplir al 100% las guías vigentes antes de enviar.

## Cierre de un issue y salida del piloto

Marcar los puntos aplicables y justificar cada «no aplica». En investigación, adjuntar protocolo, muestra, observaciones anonimizadas y decisión. La fecha objetivo de un milestone por sí sola no acredita su salida.

- [ ] Cumple los contratos financieros canónicos.
- [ ] Las pruebas unitarias y de integración pasan.
- [ ] Las regresiones cubren las operaciones afectadas.
- [ ] Se verificaron edición, eliminación y reversión.
- [ ] El estado persiste tras cerrar y volver a abrir la aplicación.
- [ ] Se comprobó la estabilidad de saldos e informes históricos.
- [ ] La migración conserva el libro y permite recuperarlo ante un fallo.
- [ ] Se verificó el flujo en teléfono físico cuando corresponde.
- [ ] El issue tiene evidencia reproducible con versión, pasos y resultados.
- [ ] Se evaluó el criterio funcional o la hipótesis y se registró la decisión.

El issue #1 habilita el runner y CI. Hasta disponer del script test, el primer gate técnico sigue pendiente.
