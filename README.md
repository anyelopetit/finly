# Finly — Libro de Cuentas Multimoneda (USD · VES · USDT)

Aplicación web y móvil **local-first** de finanzas personales diseñada para la realidad económica de Venezuela: registro de gastos e ingresos en segundos, manejo de múltiples cuentas en **USD, VES y USDT**, transferencias atómicas y tasa histórica congelada por movimiento.

> **Documentación de producto y estrategia:**
> - Crítica externa sin filtros: [`GROK_CRITICO_DIRECTO.md`](./GROK_CRITICO_DIRECTO.md)
> - Plan maestro, FODA, brechas reales y checklist de salida al mercado: [`PLAN_CRITICO_DIRECTO.md`](./PLAN_CRITICO_DIRECTO.md)
> - Notas de cumplimiento para App Store y Google Play: [`templates/APP_STORE_REVIEW_NOTES.md`](./templates/APP_STORE_REVIEW_NOTES.md)

---

## 🏛️ Arquitectura del Proyecto (Feature-Based)

El proyecto está organizado verticalmente por dominios de negocio dentro de `src/features/`:

```
src/
├── components/           # Componentes transversales (AppShell, BottomNav, TopBar, UI)
├── features/             # Módulos autónomos (Vertical Slices)
│   ├── accounts/         # Gestión de cuentas multimoneda (banca VE, Zelle, Binance, etc.)
│   ├── analytics/        # Análisis, regla 50/30/20, fondo de emergencia y estrategias
│   ├── categories/       # Categorías personalizadas y subcategorías
│   ├── dashboard/        # Balance consolidado, resumen y checklist inicial
│   ├── onboarding/       # Flujo inicial sin registro obligatorio
│   ├── plus/             # Vista previa y activación de Finly Plus
│   ├── profile/          # Ajustes, exportación CSV/JSON, Modo Demo y Legal/Privacidad
│   ├── savings/          # Metas y deudas
│   └── transactions/     # Teclado rápido, transferencias atómicas, historial y filtros
├── lib/                  # Motor FX (fx.ts), dinero en enteros (money.ts), csv.ts, haptics.ts
├── store/                # Zustand con persistencia v4 (dataStore.ts, entitlementsStore.ts)
└── types/                # Modelos TypeScript de dominio (USD | VES | USDT, Transfer)
```

---

## ✨ Capacidades Actuales

1. **Local-First y Estado Vacío Real**:
   - Funciona sin registro obligatorio ni conexión a servidores; los datos viven en el dispositivo.
   - Modo Demo opcional desde **Ajustes y Perfil** (con respaldo automático del estado real).
2. **Multimoneda Honesta (`USD`, `VES`, `USDT`)**:
   - Montos almacenados en enteros (`minor units` en `src/lib/money.ts`) para evitar errores de punto flotante.
   - Conversión centralizada en `src/lib/fx.ts` y tasa congelada en cada movimiento (`exchange_rate`, `exchange_rate_date`).
3. **Transferencias Atómicas**:
   - Transferencias entre cuentas (incluso entre monedas distintas y con comisión) vinculadas en una sola operación.
4. **Control y Transparencia del Usuario (Gratis para siempre)**:
   - Registro manual ilimitado, modo privacidad para ocultar montos y exportación completa en **CSV / JSON** (`src/lib/csv.ts`).
5. **Preparación Nativa y Tiendas**:
   - Integración con **Capacitor** (`capacitor.config.ts`, `@capacitor/haptics`, `@capacitor/status-bar`), aviso no custodial in-app (`LegalPrivacyModal.tsx`) y plantilla `PrivacyInfo.xcprivacy`.

---

## Alcance del piloto

| Estado | Qué puede esperar el usuario |
|---|---|
| Disponible en el código | Registro manual, cuentas, transferencias, movimientos, metas y exportación CSV/JSON. La conciliación en un teléfono físico sigue pendiente de evidencia. |
| Planificado para validar | Integridad al editar y revertir, restauración local completa, captura sin ayuda, evaluación de OCR y beta Android. |
| Condicionado a evidencia | Importador CSV, cobro de Plus y respaldo cifrado. |
| Congelado | Reglas y conciliación automáticas, bandeja inteligente, sincronización multidispositivo, informes avanzados y ampliación nativa. |

Las fechas y los criterios de salida están en el [plan de validación](docs/VALIDATION_PLAN.md).

## 🚀 Cómo Ejecutar en Local

```bash
# 1. Instalar dependencias
npm install

# 2. Iniciar servidor de desarrollo
npm run dev
```

Abre [http://localhost:5173](http://localhost:5173) en tu navegador.

---

## ☁️ Despliegue en Cloudflare Pages ($0 / Mes)

Para desplegar en un subdominio gratuito `https://finly-mvp.pages.dev`:

1. Sube este repositorio a **GitHub**.
2. Entra en el panel de **Cloudflare Dashboard** → **Workers & Pages** → **Create application** → **Pages** → **Connect to Git**.
3. Selecciona tu repositorio y usa la siguiente configuración de build:
   - **Framework preset**: `Vite`
   - **Build command**: `npm run build`
   - **Build output directory**: `dist`
4. ¡Listo! Cloudflare Pages te proporcionará un subdominio HTTPS gratuito de alto rendimiento.

---

## 🗄️ Conexión con Supabase (Opcional)

Cuando desees conectar la base de datos completa de Supabase:

1. Crea un proyecto en [supabase.com](https://supabase.com).
2. Ve al **SQL Editor** de Supabase y ejecuta el archivo:
   `supabase/migrations/001_initial_schema.sql`
3. Agrega tus credenciales en `.env.local` (o en las variables de entorno de Cloudflare Pages):
   ```env
   VITE_SUPABASE_URL=https://tu-proyecto.supabase.co
   VITE_SUPABASE_ANON_KEY=tu-anon-key
   ```
