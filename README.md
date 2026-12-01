<div align="center">
  <img src="public/icon.svg" alt="El Quite del Calvario" width="96" height="96" />
  <h1>El Quite del Calvario · TPV</h1>
  <p><strong>De «¿qué era la S4?» al ticket en cocina en tres toques.</strong></p>
  <p>TPV de sala, barra y cocina con importación de comandas desde WhatsApp.</p>
</div>

<p align="center">
  <img alt="Next.js 16" src="https://img.shields.io/badge/Next.js-16-000?logo=next.js&logoColor=white" />
  <img alt="React 19" src="https://img.shields.io/badge/React-19-149eca?logo=react&logoColor=white" />
  <img alt="TypeScript" src="https://img.shields.io/badge/TypeScript-5.7-3178c6?logo=typescript&logoColor=white" />
  <img alt="Tailwind CSS 4" src="https://img.shields.io/badge/Tailwind-4-06b6d4?logo=tailwindcss&logoColor=white" />
  <img alt="Upstash Redis" src="https://img.shields.io/badge/Upstash-Redis-00e9a3?logo=redis&logoColor=white" />
  <img alt="DeepSeek" src="https://img.shields.io/badge/DeepSeek-AI-4d6bfe" />
  <img alt="Vercel" src="https://img.shields.io/badge/Deploy-Vercel-000?logo=vercel&logoColor=white" />
</p>

---

## El problema

En hora punta una comanda se pierde entre papel, avisos de WhatsApp y prisas. El resultado es siempre el mismo: mesas cruzadas, cocina sin saber qué sale primero y un cierre de turno reconstruido de memoria.

## La solución

- **Mesa → comanda en segundos.** Zonas con iconos, mesas grandes y un toque para añadir productos.
- **Cocina sincronizada.** Los tickets aparecen al instante, con tiempos y marcado artículo a artículo.
- **WhatsApp convertido en historial.** DeepSeek separa las comandas reales de la conversación y tú revisas antes de guardar.
- **Cada camarero manda.** Su orden de zonas y categorías se guarda por persona.
- **Pensado para mayores y niños.** Letra grande, botones amplios, colores por categoría y estado, y textos claros.
- **Resumen de negocio real.** Línea de ventas tipo trading, temporalidades de 5 minutos a años, rosco por categoría, tarjetas por producto con su minigráfica y ranking de camareros.

## Tecnologías

| Capa | Tecnología | Por qué |
| --- | --- | --- |
| Interfaz | **Next.js 16** + **React 19** + **TypeScript** | App Router, cliente y servidor en un solo proyecto, tipado estricto. |
| Diseño | **Tailwind CSS 4** + CSS propio | Modo oscuro/claro, accesibilidad y una estética de bar de barrio. |
| Gráficas | **TradingView Lightweight Charts 5** | Velas y líneas fluidas, crosshair y tooltip con aspecto financiero. |
| IA | **DeepSeek** + **Vercel AI SDK** | Clasifica exportaciones de WhatsApp por lotes con reintentos y validación. |
| Estado | **Upstash Redis** | Persistencia compartida entre dispositivos en producción. |
| Local | **JSON en disco** | Cero configuración para trabajar en tu ordenador. |
| Despliegue | **Vercel** | Funciones Node.js y despliegue continuo desde el repositorio. |

## Cómo funciona

```text
Navegador (React 19)
   │  /api/state · /api/orders · /api/menu · /api/prefs
   ▼
Next.js 16 · runtime Node.js
   ├── Upstash Redis      → estado compartido en producción
   ├── data/bar-db.json   → respaldo local en desarrollo
   ├── DeepSeek           → análisis de chats de WhatsApp
   └── Validación Zod     → datos limpios antes de guardar
```

## Arrancar en local

```bash
pnpm install
cp .env.example .env.local
pnpm dev
```

Abre [http://localhost:3000](http://localhost:3000). La carta inicial se crea sola en el primer arranque.

## Variables de entorno

| Variable | Uso |
| --- | --- |
| `DEEPSEEK_API_KEY` | Analizar chats de WhatsApp con IA. |
| `KV_REST_API_URL` | URL de Upstash Redis (producción). |
| `KV_REST_API_TOKEN` | Token de Upstash Redis (producción). |

Sin las variables de Redis, el TPV usa `data/bar-db.json` en local. En Vercel, conecta **Upstash Redis** desde el Marketplace: las variables se inyectan automáticamente.

## Importar WhatsApp con IA

1. Exporta el chat del grupo **sin archivos multimedia**.
2. Entra en **Datos y ajustes → Importar WhatsApp** y sube el `.txt`.
3. La IA separa las comandas, propone mesas y productos y marca las dudas.
4. Revisa, corrige y confirma: solo entonces se añade al historial.

El análisis divide el archivo en lotes, reintenta los que llegan incompletos y tolera pequeños errores de formato. Los resultados siempre son editables antes de importar.

## API

| Ruta | Métodos | Función |
| --- | --- | --- |
| `/api/state` | `GET`, `PUT` | Estado completo del TPV. |
| `/api/orders` | `POST`, `PATCH` | Crear comandas y avanzar preparación o cierre. |
| `/api/menu` | `PATCH` | Alta y disponibilidad de productos. |
| `/api/tables` | `PATCH` | Configuración de mesas y zonas. |
| `/api/prefs` | `PATCH` | Preferencias de vista por camarero. |
| `/api/analyze-whatsapp` | `POST` | Análisis del chat con DeepSeek. |
| `/api/import-whatsapp` | `POST` | Guardar las comandas revisadas en el historial. |

## Estructura

```text
app/
  api/                  Estado, comandas, carta, ajustes e importación
  layout.tsx            Metadatos, iconos y Analytics
components/
  tpv-app.tsx           Toma de comanda, carta y resumen
  sales-chart.tsx       Gráfica TradingView
  kitchen-screen.tsx    Barra y cocina
  whatsapp-import-review.tsx
lib/bar-db.ts           Tipos, semilla y persistencia Redis/JSON
public/                 Iconos, manifiesto e imágenes
```

## Despliegue

1. Importa el repositorio en Vercel.
2. Conecta **Upstash Redis** y añade `DEEPSEEK_API_KEY`.
3. Despliega: el estado se guarda en Redis y se comparte entre dispositivos.
4. Activa Vercel Analytics si quieres métricas de uso.

---

Hecho para que la sala, la barra y la cocina vayan al mismo ritmo.
