# Plantilla de Cumplimiento y Notas para Apple App Store & Google Play

Este documento contiene las respuestas y textos exactos para pasar las revisiones de **Apple App Store Review** y **Google Play Console** al primer intento, basados en el repositorio `mjmirza/app-store-compliance`.

---

## 1. Notas para el Revisor de Apple (App Store Connect -> App Review Notes)

Copiar y pegar este texto en el campo **Review Notes** en App Store Connect:

```text
Dear Apple Review Team,

Thank you for reviewing Finly.

1. APP OVERVIEW & CLASSIFICATION:
Finly is an offline-first personal budget tracker and manual bookkeeping tool designed for everyday expense tracking and currency conversions (USD/VES).

2. DEMO MODE & IMMEDIATE ACCESS:
The app does not require external user account registration or credentials to test. It opens immediately into the main dashboard. To test with realistic data, the reviewer can go to "Ajustes y Perfil" (Profile tab in the bottom navigation) and toggle "Modo Demo con datos simulados" (Demo Mode) to immediately populate sample accounts and transactions.

3. FINANCIAL COMPLIANCE & NON-CUSTODIAL NATURE (Apple Guideline 5.1.1(ix)):
- Finly is strictly an informational and manual bookkeeping utility.
- It does NOT custody money, hold deposits, or execute bank wire transfers.
- It is NOT a cryptocurrency exchange or trading broker.
- Account names such as "Binance USDT", "Zelle", or Venezuelan commercial banks (Banesco, Mercantil, etc.) exist solely as custom category labels defined by the user for internal personal expense grouping. Finly has NO API connection, authorization, or ability to interact with real financial institution accounts or crypto networks.
- An explicit in-app legal disclaimer is present under "Ajustes y Perfil -> Legal y Privacidad -> Aviso Financiero", as well as in the Analytics section.

4. MINIMUM FUNCTIONALITY & NATIVE INTEGRATION (Guideline 4.2):
Finly integrates native device capabilities through Capacitor, including:
- Native haptic feedback engine (@capacitor/haptics) across the numeric keypad, transaction submission, and segmented category selectors.
- Native mobile status bar styling and safe-area adjustments (@capacitor/status-bar).
- Full offline persistence with zero required internet connectivity.

Should you need any additional clarification, please feel free to reach out.
```

---

## 2. Declaración de Servicios Financieros en Google Play Console

En la sección **Financial features** / **Políticas de servicios financieros**:

- **¿La app presta servicios bancarios, préstamos o custodia cripto?**
  - **NO**. Seleccionar: *Personal financial management / Budgeting and expense tracking*.
- **Declaración de funcionalidades:**
  - Marcar: *Herramienta de seguimiento presupuestario personal y registro manual de gastos (Non-custodial personal accounting).*
- **Justificación de palabras clave (Binance, USDT, Zelle, Bancos):**
  - *Las etiquetas bancarias y de billeteras corresponden únicamente a nombres de cuentas contables organizativas creadas o seleccionadas manualmente por el usuario para su control personal. La aplicación no procesa pagos, transferencias ni intercambio de activos financieros.*

---

## 3. Apple Privacy Nutrition Labels & Manifiesto `PrivacyInfo.xcprivacy`

En la sección **Privacidad de la app** en App Store Connect:
- **¿Recopilas datos de la app?**: Marcar **NO** (o únicamente Diagnósticos no vinculados al usuario si se agrega Crashlytics en el futuro).
- **Almacenamiento Local**: Se incluye en el bundle el manifiesto `PrivacyInfo.xcprivacy` con la categoría declarada:
  - `NSPrivacyAccessedAPICategoryUserDefaults` -> Razón: `CA92.1` (Acceso a almacenamiento local para preferencias de usuario dentro de la propia app).

---

## 4. Export Compliance (Criptografía) en `Info.plist`

Para evitar preguntas o retenciones de exportación criptográfica de Apple:
En el archivo `ios/App/App/Info.plist`, añadir la clave:

```xml
<key>ITSAppUsesNonExemptEncryption</key>
<false/>
```

---

## 5. Ubicación en la app del Aviso Legal y Privacidad

El revisor puede verificar los avisos legales directamente en la app:
1. Pestaña **Ajustes y Perfil** (`ProfilePage.tsx`):
   - Sección interactiva **Legal y Privacidad** con tres pestañas:
     - *Política de Privacidad*: Explicación del modelo 100% offline y derecho de borrado total.
     - *Aviso Legal y Financiero*: Declaración no custodial, aclaración sobre Binance/Zelle/Bancos y ausencia de asesoría regulada.
     - *Términos de Servicio*.
2. Pestaña **Análisis** (`AnalyticsPage.tsx` -> `FinancialStrategiesCard.tsx`):
   - Pie de página aclaratorio indicando que las sugerencias son proyecciones matemáticas con fines exclusivamente educativos.
