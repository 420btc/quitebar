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

- **Mesa → comanda en segundos.** Mesas circulares 3D por zona; al tocar una se abre su comanda, y cambiar de zona no mueve la vista.
- **Cocina sincronizada.** Los tickets aparecen al instante, con tiempos, marcado artículo a artículo y coordinación barra/cocina (1/2 · 2/2) que cierra el ticket sola.
- **Historial de cocina tipo WhatsApp.** Los 25 últimos tickets del día, con horas, filtros Hoy/Ayer/fecha y botón «Cargar más».
- **Tickets de venta reales.** Cada cuenta cerrada genera un ticket de 80 mm con los datos del bar, numeración correlativa e impresión o PDF desde el móvil.
- **Habituales y motes.** Carrusel de clientes de siempre, búsqueda, edición de nombres y creación rápida de nuevos habituales.
- **WhatsApp convertido en historial.** DeepSeek separa las comandas reales de la conversación y tú revisas antes de guardar; modo «solo habituales y motes».
- **Cada camarero manda.** Su orden de zonas y categorías se guarda por persona; los ajustes de cocina también se recuerdan.
- **Copias de seguridad.** Descargar y restaurar el estado completo para pasar los datos entre local y Vercel.
- **Tutorial interactivo.** Recorrido guiado por la app con foco por etapas, sin prisa y adaptado a móvil.
- **Quiti AI.** Burbuja de ayuda permanente: consulta comandas, mesas, carta y ventas en directo, y ejecuta cambios sencillos con confirmación.
- **Pensado para mayores y niños.** Letra grande, botones amplios, sin scroll horizontal y colores por categoría y estado.
- **Resumen de negocio real.** Filtros por rango de fechas, presets (hoy, ayer, 7 días, mes actual, mes pasado) y días de la semana; línea de ventas tipo trading con temporalidades automáticas, rosco por categoría, tarjetas por producto con su minigráfica y ranking de camareros.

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
| `DEEPSEEK_API_KEY` | Analizar chats de WhatsApp y responder con Quiti AI. |
| `DEEPSEEK_MODEL` | Modelo de DeepSeek para Quiti. Por defecto `deepseek-chat`. |
| `KV_REST_API_URL` | URL de Upstash Redis (producción). |
| `KV_REST_API_TOKEN` | Token de Upstash Redis (producción). |
| `TPV_USERS` | Usuarios y PINs en JSON. `role` puede ser `admin` (gerencia) o `staff` (sala, barra y cocina). Ejemplo: `{"Topete":{"pin":"1234","role":"admin"},"Diego":{"pin":"2345","role":"staff"}}`. |
| `TPV_PIN` | Alternativa simple: un único PIN para todo el equipo con rol admin. |
| `TPV_SECRET` | Secreto largo y aleatorio para firmar la sesión. Obligatorio en producción. |
| `TPV_AUTH_FROM` | Fecha (YYYY-MM-DD, hora de Madrid) desde la que se activa el PIN. Por defecto `2026-12-05`. |

Sin las variables de Redis, el TPV usa `data/bar-db.json` en local. En Vercel, conecta **Upstash Redis** desde el Marketplace: las variables se inyectan automáticamente. Si despliegas sin Redis, la app queda bloqueada a propósito para no perder datos.

## Acceso y roles

Cada persona entra con su nombre y PIN. La sesión dura 12 horas y se guarda en una cookie firmada.

El PIN está desactivado hasta el **5 de diciembre de 2026** (hora de Madrid): hasta entonces la app entra en modo acceso libre y permite elegir camarero sin contraseña. A partir de esa fecha se activa solo. Puedes cambiar la fecha con `TPV_AUTH_FROM`.

- **Staff** (sala, barra y cocina): comandas, cocina, preferencias, habituales y marcar productos agotados.
- **Gerencia**: además puede descargar o restaurar copias, gestionar mesas, importar WhatsApp y reabrir tickets.

Al cerrar una cuenta se pide confirmación y el ticket queda en el historial. Si fue un error, gerencia puede **reabrir** el ticket desde la sección Tickets: el original se marca como anulado y vuelve una comanda nueva a sala con un número de ticket distinto.

En desarrollo, si no defines usuarios, se usan unos PINs de prueba incluidos en el modo local. Los accesos completos están en `ACCESOS.local.txt`, un archivo privado excluido de Git. No lo subas al repositorio.

## Importar WhatsApp con IA

1. Exporta el chat del grupo **sin archivos multimedia**.
2. Entra en **Datos y ajustes → Importar WhatsApp** y sube el `.txt`.
3. La IA separa las comandas, propone mesas y productos y marca las dudas.
4. Revisa, corrige y confirma: solo entonces se añade al historial.

El análisis divide el archivo en lotes, reintenta los que llegan incompletos y tolera pequeños errores de formato. Los resultados siempre son editables antes de importar.

## Tickets y cierres

Al marcar una mesa como **entregada** aparece el botón para cerrar la cuenta. Al pulsarlo se abre el cobro:

1. Se elige **Efectivo, Tarjeta o Bizum**. En efectivo se calcula el cambio al introducir lo entregado.
2. La comanda sale de la sala y pasa al historial de ventas con hora de cierre.
3. Se le asigna un número de ticket correlativo.
4. Se abre el ticket listo para imprimir o guardar en PDF.

El ticket incluye nombre del bar, dirección, teléfono, CIF, mesa y zona, desglose por artículo, **base e IVA por tipo** (10 % y 21 %), forma de pago y cambio si es efectivo. Lleva la mención de factura simplificada y está maquetado a **80 mm** para impresoras térmicas; se imprime con el navegador, sin librerías de pago.

La sección **Tickets** permite consultar el historial por día, buscar por mesa o producto, ver el total por forma de pago, **exportar a CSV** y volver a abrir cualquier ticket.

## Carta: IVA y stock

En **La carta**, gerencia puede:

- Cambiar el **IVA** de cada producto entre 10 % y 21 %.
- Asignar **stock** manual. Al vender, el stock baja solo; si llega a cero, el producto se marca agotado y desaparece de la toma de comanda.
- Gestionar **mesas**: añadir, eliminar y ver cuántas hay. Usa los prefijos `S` (salón), `T` (terraza) y `B` (barra) para que cada mesa aparezca en su zona.

Los productos sin stock asignado se consideran ilimitados.

## Copias de seguridad

En **Datos y ajustes**:

- **Descargar copia**: exporta el estado completo (carta, mesas, comandas, historial, habituales y preferencias) a un `.json`.
- **Restaurar copia**: carga ese `.json` y sustituye el estado actual.

Sirve para llevar los datos del ordenador a Vercel o para guardar una copia antes de un cambio grande. Si trabajas en varios dispositivos a la vez, usa Upstash Redis para que todos vean lo mismo.

## Tutorial interactivo

Desde la sección **Tutorial**, el botón «Iniciar tutorial» recorre la app paso a paso: oscurece todo, ilumina solo el elemento explicado y navega sola entre zonas, mesas, comanda, ticket, cocina, carta y resumen. Se puede salir en cualquier momento y funciona igual en móvil y escritorio.

## Quiti AI

La burbuja **Quiti AI** está siempre abajo a la derecha. Sirve para resolver dudas, revisar el estado real del bar o pedir cambios sin salir de la pantalla.

- **En directo**: consulta comandas abiertas, mesas, carta, stock, tickets y resumen de ventas.
- **Acciones**: marcar una comanda o un área como lista, marcar entregada, cerrar cuentas y, para gerencia, editar precio, disponibilidad, stock o mesas.
- **Confirmación**: cerrar cuentas, cambiar precios o stock y eliminar mesas exige confirmación en el chat antes de ejecutarse.
- **Memoria**: guarda la conversación por camarero en el navegador (últimos 40 mensajes) y permite empezar de cero.
- **Varias llamadas encadenadas**: hasta 12 pasos de herramientas por respuesta, en streaming y con 5 minutos de margen en el servidor.
- **Permisos**: las herramientas de gerencia se bloquean si la sesión es de sala/barra/cocina.
- **Privacidad**: la clave de DeepSeek vive solo en el servidor.

DeepSeek no tiene modelos «flash» ni «pro». El equivalente rápido y barato es `deepseek-chat`, que es el que se usa por defecto. Para más razonamiento puedes poner `DEEPSEEK_MODEL=deepseek-reasoner`. Los límites prácticos del modelo son contexto de 128k y hasta 8k de respuesta; desde la app se envían los últimos 30 mensajes para mantener el contexto sin disparar el coste. La IA puede equivocarse: las acciones delicadas se confirman antes de ejecutarse.

## API

| Ruta | Métodos | Función |
| --- | --- | --- |
| `/api/state` | `GET`, `PUT` | Estado completo del TPV. |
| `/api/orders` | `POST`, `PATCH` | Crear comandas, avanzar preparación por áreas y cerrar cuentas. |
| `/api/menu` | `PATCH` | Alta y disponibilidad de productos. |
| `/api/tables` | `PATCH` | Configuración de mesas y zonas. |
| `/api/prefs` | `PATCH` | Preferencias de vista por camarero. |
| `/api/favorites` | `POST`, `PATCH`, `DELETE` | Crear, renombrar y eliminar clientes habituales. |
| `/api/backup` | `GET`, `POST` | Descargar y restaurar la copia de seguridad. |
| `/api/session` | `GET`, `POST`, `DELETE` | Entrar con PIN, consultar sesión y salir. |
| `/api/health` | `GET` | Comprobar que el almacenamiento está configurado. |
| `/api/analyze-whatsapp` | `POST` | Análisis del chat con DeepSeek. |
| `/api/import-whatsapp` | `POST` | Guardar las comandas revisadas en el historial. |
| `/api/assistant` | `POST` | Quiti AI: chat con herramientas sobre el estado real, en streaming. |

## Estructura

```text
app/
  api/                  Estado, comandas, carta, tickets, copias e importación
  layout.tsx            Metadatos, iconos y Analytics
components/
  tpv-app.tsx           Toma de comanda, carta, resumen y tutorial
  kitchen-screen.tsx    Barra, cocina, áreas e historial
  ticket-history.tsx    Historial de ventas, filtros y CSV
  receipt.tsx           Ticket imprimible de 80 mm
  payment-modal.tsx     Cobro en efectivo, tarjeta o Bizum
  quiti-ai.tsx          Burbuja de chat y memoria por camarero
  sales-chart.tsx       Gráfica TradingView
  whatsapp-import-review.tsx
lib/
  bar-db.ts             Tipos, semilla y persistencia Redis/JSON
  business.ts           Datos fiscales del bar para el ticket
  session.ts            Firma y verificación de la sesión
proxy.ts                Protección de APIs por rol
public/                 Iconos, manifiesto e imágenes
```

## Despliegue

1. Importa el repositorio en Vercel.
2. Conecta **Upstash Redis** y añade `DEEPSEEK_API_KEY`.
3. Despliega: el estado se guarda en Redis y se comparte entre dispositivos.
4. Activa Vercel Analytics si quieres métricas de uso.

## Lo que podría venir en próximas versiones

Ideas ya pensadas para cuando el bar pida más:

- **Caja completa.** Cierre de turno con arqueo, fondo de caja, propinas y resumen Z.
- **Más cobros.** Dividir cuenta, cobro con tarjeta integrado y marcar el ticket como pagado desde el móvil.
- **Impresión directa.** Enviar el ticket y las comandas a una impresora térmica de red sin pasar por el diálogo del navegador.
- **Usuarios avanzados.** Permisos más finos y auditoría de cada acción.
- **Inventario completo.** Mermas, escandallos y avisos de mínimos.
- **Funcionar sin internet.** PWA con caché y sincronización al recuperar la conexión.
- **Notificaciones reales.** Avisos push al móvil de cocina y sonidos distintos por zona.
- **Más negocio.** Reservas de mesa, fidelización de habituales y comparativas mes a mes.
- **Facturación verificable.** Adaptación a Veri*factu y exportación contable.

---

Hecho para que la sala, la barra y la cocina vayan al mismo ritmo.
