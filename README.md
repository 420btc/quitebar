<div align="center">
  <img src="public/icon.svg" alt="El Quite del Calvario" width="88" height="88" />
  <h1>El Quite del Calvario · TPV</h1>
  <p><strong>Un punto de venta ágil para sala, barra y cocina.</strong></p>
  <p>Comandas, carta, seguimiento de preparación e importación asistida de pedidos desde exportaciones de WhatsApp.</p>
</div>

<p align="center">
  <img alt="Next.js 16" src="https://img.shields.io/badge/Next.js-16-black?logo=next.js&logoColor=white" />
  <img alt="React 19" src="https://img.shields.io/badge/React-19-149eca?logo=react&logoColor=white" />
  <img alt="TypeScript" src="https://img.shields.io/badge/TypeScript-5.7-3178c6?logo=typescript&logoColor=white" />
  <img alt="Vercel Analytics" src="https://img.shields.io/badge/Analytics-Vercel-black?logo=vercel&logoColor=white" />
</p>

---

## Qué incluye

- **TPV para sala:** selección de mesa o zona, carta por categorías, modificadores y notas por comanda.
- **Barra y cocina:** vista de preparación, marcado de artículos listos y seguimiento del estado de los tickets.
- **Carta editable:** disponibilidad y precios desde la interfaz.
- **Habituales:** accesos rápidos para pedidos frecuentes.
- **Historial y estadísticas:** consulta de comandas cerradas y resumen de actividad.
- **Importación de WhatsApp:** pega una conversación o exportación `.txt`, revisa el análisis y confirma antes de incorporarlo al historial.
- **Analítica web:** integración de Vercel Analytics.
- **Diseño adaptable:** interfaz pensada para pantallas de trabajo y dispositivos móviles.

## Tecnologías

- [Next.js 16](https://nextjs.org/) con App Router y runtime Node.js para las rutas de API.
- [React 19](https://react.dev/) y TypeScript.
- Tailwind CSS 4 y componentes de interfaz propios.
- [Vercel Analytics](https://vercel.com/docs/analytics) para métricas de uso.
- [DeepSeek](https://www.deepseek.com/) mediante la API compatible con OpenAI y Vercel AI SDK para clasificar mensajes de WhatsApp.
- Almacenamiento actual en un archivo JSON local, explicado en [Persistencia y despliegue](#persistencia-y-despliegue).

## Requisitos

- Node.js 20 o superior.
- pnpm 12 (la versión del proyecto está indicada en `package.json`).
- Una clave de API de DeepSeek para usar el análisis inteligente de WhatsApp.

## Empezar en local

```bash
pnpm install
cp .env.example .env.local
```

Añade tu clave de DeepSeek a `.env.local`:

```dotenv
DEEPSEEK_API_KEY=tu_clave_de_deepseek
```

Después inicia el servidor de desarrollo:

```bash
pnpm dev
```

Abre [http://localhost:3000](http://localhost:3000). La carta y los datos de ejemplo se crean al iniciar la aplicación por primera vez.

### Comprobaciones disponibles

```bash
pnpm exec tsc --noEmit
pnpm build
```

## Variables de entorno

| Variable | Obligatoria | Uso |
| --- | :---: | --- |
| `DEEPSEEK_API_KEY` | No | Necesaria únicamente para analizar conversaciones de WhatsApp con IA. Configúrala como variable de entorno en Vercel para los entornos donde se use esa función. |

No guardes claves reales en el repositorio. `.env.local` y los demás archivos de entorno están excluidos por Git; usa `.env.example` como plantilla sin secretos.

Vercel Analytics no requiere que añadas una clave de API. Tras desplegar, habilita Analytics en la configuración del proyecto de Vercel si todavía no está activado.

## Importar conversaciones de WhatsApp

1. Exporta el chat desde WhatsApp como archivo de texto o copia su contenido.
2. Abre **Datos y ajustes → Importar WhatsApp** y carga o pega el texto.
3. El análisis separa automáticamente los mensajes en lotes y busca posibles comandas.
4. Revisa los artículos, las mesas y las coincidencias con la carta; corrige lo necesario.
5. Confirma la importación para guardarla en el historial.

El análisis admite hasta 4.000.000 caracteres de texto por solicitud y procesa los mensajes en lotes. La API impone un máximo de 4,5 MB por solicitud y el análisis de IA puede tardar según el tamaño de la exportación y la disponibilidad de DeepSeek. Los resultados de IA son sugerencias: revísalos antes de confirmar.

## Persistencia y despliegue

**Importante:** en la versión actual, el estado del TPV se guarda en `data/bar-db.json` en el disco local del proceso Node.js. Git ignora esa carpeta para evitar subir datos operativos.

- **Desarrollo local:** los datos suelen mantenerse al detener y volver a iniciar la aplicación mientras conserves el mismo archivo y equipo.
- **Vercel/serverless:** el disco de una función no es una base de datos persistente ni compartida. No se garantiza que los datos sobrevivan a reinicios o despliegues, y distintas instancias pueden no ver los mismos cambios.

Por tanto, esta implementación de archivos es adecuada para desarrollo y pruebas locales, pero **no debe considerarse almacenamiento fiable para un TPV en producción**. Antes de usarlo con datos reales o varios dispositivos, migra el estado a una base de datos persistente y compartida y añade autenticación/autorización para proteger las rutas de API.

## Estructura del proyecto

```text
app/
  api/                  Rutas para estado, carta, mesas, comandas e importación
  layout.tsx            Metadatos globales y Vercel Analytics
  page.tsx              Entrada de la aplicación
components/
  tpv-app.tsx           Interfaz principal del TPV
  kitchen-screen.tsx    Pantalla de barra y cocina
  whatsapp-import-review.tsx
lib/
  bar-db.ts             Tipos, estado inicial y persistencia local JSON
public/                 Iconos, manifiesto y recursos estáticos
```

## Rutas de API

| Ruta | Métodos | Función |
| --- | --- | --- |
| `/api/state` | `GET`, `PUT` | Leer o reemplazar el estado del TPV. |
| `/api/orders` | `POST`, `PATCH` | Crear comandas y actualizar su preparación o cierre. |
| `/api/menu` | Según operación | Consultar o actualizar productos de la carta. |
| `/api/tables` | Según operación | Gestionar ubicaciones y mesas. |
| `/api/analyze-whatsapp` | `POST` | Analizar exportaciones mediante DeepSeek. |
| `/api/import-whatsapp` | `POST` | Incorporar comandas revisadas al historial. |

> Las rutas actuales no implementan autenticación. No expongas el servicio públicamente con datos reales hasta añadir control de acceso y almacenamiento persistente.

## Despliegue

El proyecto está preparado para desplegarse como aplicación Next.js en Vercel:

1. Importa el repositorio en Vercel.
2. Añade `DEEPSEEK_API_KEY` si necesitas la importación inteligente.
3. Despliega y activa Vercel Analytics en el proyecto.
4. Antes de operar con datos reales, sustituye el almacenamiento JSON local por una base de datos persistente y protege las API.

## Contribuir

1. Crea una rama para tu cambio.
2. Instala dependencias con `pnpm install`.
3. Ejecuta `pnpm exec tsc --noEmit` y prueba el flujo modificado en local.
4. Abre un pull request con un resumen y los pasos de prueba.

---

Hecho para que el servicio de El Quite vaya al ritmo de la sala.
