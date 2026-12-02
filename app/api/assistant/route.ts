import { createOpenAICompatible } from '@ai-sdk/openai-compatible'
import { isStepCount, streamText, tool } from 'ai'
import { NextResponse } from 'next/server'
import { z } from 'zod'
import { readState, storageMode, updateState, type BarState, type Order, type OrderItem, type Product } from '@/lib/bar-db'

export const runtime = 'nodejs'
export const maxDuration = 300

const foodCategories = ['Pitufos', 'Churros', 'Tostadas']
const round2 = (value: number) => Math.round(value * 100) / 100
const isoDay = (date: Date) => `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`

const bodySchema = z.object({
  messages: z.array(z.object({ role: z.enum(['user', 'assistant']), content: z.string().min(1).max(8000) })).min(1).max(40),
  context: z.object({ waiter: z.string().max(80).optional(), view: z.string().max(80).optional(), zone: z.string().max(80).optional(), selected: z.string().max(80).optional() }).optional(),
})

function areaOf(product: Product | undefined): 'barra' | 'cocina' {
  return product && foodCategories.includes(product.category) ? 'cocina' : 'barra'
}
function productFor(state: BarState, item: OrderItem) {
  return state.products.find(entry => entry.id === item.productId) ?? state.products.find(entry => entry.name.toLowerCase() === item.name.toLowerCase())
}
function findProduct(state: BarState, reference: string) {
  const name = reference.trim().toLowerCase()
  return state.products.find(entry => entry.id === reference) ?? state.products.find(entry => entry.name.toLowerCase() === name)
}
function findOrder(state: BarState, reference: string) {
  const ref = reference.trim()
  return state.orders.find(entry => entry.id === ref)
    ?? state.orders.find(entry => entry.location.toLowerCase() === ref.toLowerCase())
    ?? state.history.find(entry => entry.id === ref)
    ?? state.history.find(entry => String(entry.ticketNumber ?? '') === ref)
}
function summarize(state: BarState, order: Order) {
  const areas = { barra: { done: 0, total: 0 }, cocina: { done: 0, total: 0 } }
  for (const item of order.items) {
    const area = areaOf(productFor(state, item))
    areas[area].total += item.quantity
    if (item.ready) areas[area].done += item.quantity
  }
  return {
    id: order.id,
    table: order.location,
    zone: order.zone,
    waiter: order.waiter,
    status: order.served ? 'entregada' : order.status === 'ready' ? 'lista' : order.status === 'bill' ? 'cuenta' : 'en preparación',
    minutes: Math.max(0, Math.floor((Date.now() - new Date(order.createdAt).getTime()) / 60000)),
    ticketNumber: order.ticketNumber,
    total: round2(order.items.reduce((sum, item) => sum + item.price * item.quantity, 0)),
    items: order.items.map(item => ({ name: item.name, quantity: item.quantity, ready: Boolean(item.ready) })),
    areas,
  }
}
function syncOrder(order: Order) {
  const allReady = order.items.every(item => item.ready)
  order.status = allReady ? 'ready' : 'active'
  order.readyAt = allReady ? (order.readyAt ?? new Date().toISOString()) : undefined
  order.served = false
  order.servedAt = undefined
}
function dateRange(period: string, from?: string, to?: string) {
  const today = new Date(); today.setHours(0, 0, 0, 0)
  let start = from ? new Date(`${from}T00:00:00`) : new Date(0)
  let end = to ? new Date(`${to}T23:59:59`) : new Date()
  if (period === 'hoy') start = today
  else if (period === 'ayer') { start = new Date(today); start.setDate(start.getDate() - 1); end = new Date(today.getTime() - 1) }
  else if (period === '7d') { start = new Date(today); start.setDate(start.getDate() - 6) }
  else if (period === 'mes') start = new Date(today.getFullYear(), today.getMonth(), 1)
  else if (period === 'mes pasado') { start = new Date(today.getFullYear(), today.getMonth() - 1, 1); end = new Date(today.getTime() - 1) }
  return { start, end }
}

export async function GET() {
  const apiKey = process.env.DEEPSEEK_API_KEY?.trim()
  if (!apiKey) return NextResponse.json({ ok: false, reason: 'missing_key' }, { status: 503 })
  try {
    const response = await fetch('https://api.deepseek.com/user/balance', {
      headers: { Authorization: `Bearer ${apiKey}` },
      cache: 'no-store',
      signal: AbortSignal.timeout(8000),
    })
    if (!response.ok) return NextResponse.json({ ok: false, reason: response.status === 401 ? 'invalid_key' : `http_${response.status}` })
    const data = await response.json().catch(() => null) as { is_available?: boolean } | null
    if (data?.is_available === false) return NextResponse.json({ ok: false, reason: 'no_balance' })
    return NextResponse.json({ ok: true })
  } catch {
    return NextResponse.json({ ok: false, reason: 'unreachable' })
  }
}

export async function POST(request: Request) {
  const apiKey = process.env.DEEPSEEK_API_KEY?.trim()
  if (!apiKey) return NextResponse.json({ error: 'Falta configurar DEEPSEEK_API_KEY en el servidor.' }, { status: 503 })

  let body: z.infer<typeof bodySchema>
  try {
    const parsed = bodySchema.safeParse(await request.json())
    if (!parsed.success) return NextResponse.json({ error: 'Conversación no válida.' }, { status: 400 })
    body = parsed.data
  } catch {
    return NextResponse.json({ error: 'No se pudo leer la conversación.' }, { status: 400 })
  }

  const role = request.headers.get('x-tpv-role') === 'admin' ? 'admin' : 'staff'
  const context = body.context ?? {}
  const now = new Intl.DateTimeFormat('es-ES', { timeZone: 'Europe/Madrid', dateStyle: 'full', timeStyle: 'short' }).format(new Date())
  const system = [
    'Eres Quiti, el asistente interno del TPV del bar «El Quite del Calvario» (Torremolinos).',
    'Hablas español de bar: cercano, claro y breve.',
    '',
    'REGLAS',
    '- Usa SIEMPRE las herramientas para consultar datos actuales antes de afirmar cifras, mesas, comandas o productos. No inventes datos.',
    '- Si te piden una acción, ejecútala con la herramienta adecuada. Para acciones delicadas (cerrar cuenta, cambiar precio o stock, eliminar mesa) pide confirmación explícita en el chat y luego usa confirm:true.',
    '- Si falta un dato, pregunta solo lo imprescindible: mesa, ticket o producto.',
    '- No menciones nombres de herramientas, IDs internos, claves ni detalles técnicos.',
    '- Responde corto: primero la respuesta y después los detalles en lista.',
    '- Si algo falla, dilo claro y propone la alternativa manual.',
    '- No cierres cuentas sin confirmación del camarero.',
    '',
    `Fecha y hora actual: ${now} (Europe/Madrid).`,
    `Usuario actual: ${context.waiter || 'equipo'}. Vista: ${context.view || 'desconocida'}. Zona: ${context.zone || 'desconocida'}. Mesa seleccionada: ${context.selected || 'ninguna'}.`,
    `Rol: ${role === 'admin' ? 'gerencia (puede editar carta, mesas y copias)' : 'sala/barra/cocina'}.`,
    '',
    'FLUJO DE LA APP: Sala elige mesa y productos y pulsa «Enviar a cocina». Cocina marca artículos y «Todo listo» (dos toques). Al entregar, Sala cierra la cuenta, elige pago y se genera el ticket. Los tickets se consultan en Tickets y el resumen tiene filtros por fecha y gráfica de euros, personas o unidades.',
  ].join('\n')

  const provider = createOpenAICompatible({ name: 'deepseek', apiKey, baseURL: 'https://api.deepseek.com' })
  const modelName = process.env.DEEPSEEK_MODEL?.trim() || 'deepseek-chat'

  const tools = {
    get_live_orders: tool({
      description: 'Comandas abiertas ahora mismo, con mesa, camarero, estado, minutos, artículos y progreso de barra/cocina.',
      inputSchema: z.object({}),
      execute: async () => {
        const state = await readState()
        const open = state.orders.filter(order => !order.served)
        return {
          total: open.length,
          enPreparacion: open.filter(order => order.status === 'active').length,
          listas: open.filter(order => order.status === 'ready').length,
          comandas: open.map(order => summarize(state, order)),
        }
      },
    }),
    get_order: tool({
      description: 'Detalle de una comanda o ticket por mesa, id o número de ticket.',
      inputSchema: z.object({ reference: z.string().min(1).max(80).describe('Mesa, id o número de ticket') }),
      execute: async ({ reference }) => {
        const state = await readState()
        const order = findOrder(state, reference)
        if (!order) return { error: `No encuentro ninguna comanda para «${reference}».` }
        return { ...summarize(state, order), closedAt: order.closedAt, payment: order.payment, voided: order.voided ?? false }
      },
    }),
    get_tables: tool({
      description: 'Lista de mesas con su estado actual y comanda abierta si la tiene.',
      inputSchema: z.object({}),
      execute: async () => {
        const state = await readState()
        return {
          mesas: state.locations.map(location => {
            const order = state.orders.find(entry => entry.location === location)
            return { mesa: location, estado: order ? (order.served ? 'entregada' : order.status) : 'libre', minutos: order ? Math.max(0, Math.floor((Date.now() - new Date(order.createdAt).getTime()) / 60000)) : 0 }
          }),
        }
      },
    }),
    get_menu: tool({
      description: 'Carta actual: precios, categoría, disponibilidad, IVA y stock. Se puede filtrar por texto.',
      inputSchema: z.object({ query: z.string().max(60).optional(), category: z.string().max(40).optional(), onlyAvailable: z.boolean().optional() }),
      execute: async ({ query, category, onlyAvailable }) => {
        const state = await readState()
        const term = (query ?? '').trim().toLowerCase()
        const products = state.products
          .filter(product => !category || product.category.toLowerCase() === category.toLowerCase())
          .filter(product => !onlyAvailable || product.available)
          .filter(product => !term || product.name.toLowerCase().includes(term))
          .slice(0, 60)
          .map(product => ({ id: product.id, nombre: product.name, categoria: product.category, precio: product.price, disponible: product.available, iva: product.taxRate ?? 0.1, stock: product.stock ?? null }))
        return { total: products.length, productos: products }
      },
    }),
    get_sales: tool({
      description: 'Resumen de ventas: facturación, tickets, unidades, ticket medio, top productos, por camarero y por forma de pago.',
      inputSchema: z.object({ period: z.enum(['hoy', 'ayer', '7d', 'mes', 'mes pasado', 'todo']).optional(), from: z.string().max(10).optional(), to: z.string().max(10).optional() }),
      execute: async ({ period, from, to }) => {
        const state = await readState()
        const { start, end } = dateRange(period ?? 'hoy', from, to)
        const orders = state.history.filter(order => !order.voided).filter(order => {
          const date = new Date(order.closedAt ?? order.createdAt)
          return date >= start && date <= end
        })
        const revenue = round2(orders.reduce((sum, order) => sum + order.items.reduce((value, item) => value + item.price * item.quantity, 0), 0))
        const units = orders.reduce((sum, order) => sum + order.items.reduce((value, item) => value + item.quantity, 0), 0)
        const products = new Map<string, number>()
        const waiters = new Map<string, number>()
        const payments = new Map<string, number>()
        for (const order of orders) {
          const orderTotal = order.items.reduce((value, item) => value + item.price * item.quantity, 0)
          waiters.set(order.waiter, round2((waiters.get(order.waiter) ?? 0) + orderTotal))
          const payment = order.payment ?? 'Sin especificar'
          payments.set(payment, round2((payments.get(payment) ?? 0) + orderTotal))
          for (const item of order.items) products.set(item.name, (products.get(item.name) ?? 0) + item.quantity)
        }
        return {
          periodo: { desde: isoDay(start), hasta: isoDay(end) },
          tickets: orders.length,
          facturacion: revenue,
          unidades: units,
          ticketMedio: orders.length ? round2(revenue / orders.length) : 0,
          topProductos: [...products.entries()].sort((a, b) => b[1] - a[1]).slice(0, 8).map(([nombre, cantidad]) => ({ nombre, cantidad })),
          porCamarero: [...waiters.entries()].map(([nombre, total]) => ({ nombre, total })),
          porPago: [...payments.entries()].map(([forma, total]) => ({ forma, total })),
        }
      },
    }),
    get_tickets: tool({
      description: 'Últimos tickets cerrados, con número, mesa, camarero, total y forma de pago.',
      inputSchema: z.object({ limit: z.number().int().min(1).max(30).optional(), date: z.string().max(10).optional() }),
      execute: async ({ limit, date }) => {
        const state = await readState()
        const tickets = [...state.history]
          .filter(order => !order.voided)
          .filter(order => !date || isoDay(new Date(order.closedAt ?? order.createdAt)) === date)
          .sort((a, b) => new Date(b.closedAt ?? b.createdAt).getTime() - new Date(a.closedAt ?? a.createdAt).getTime())
          .slice(0, limit ?? 15)
          .map(order => ({ ticket: order.ticketNumber, mesa: order.location, camarero: order.waiter, fecha: order.closedAt ?? order.createdAt, pago: order.payment, total: round2(order.items.reduce((sum, item) => sum + item.price * item.quantity, 0)) }))
        return { total: tickets.length, tickets }
      },
    }),
    get_favorites: tool({
      description: 'Clientes habituales guardados y sus productos de siempre.',
      inputSchema: z.object({ query: z.string().max(60).optional() }),
      execute: async ({ query }) => {
        const state = await readState()
        const term = (query ?? '').trim().toLowerCase()
        const favorites = state.favorites.filter(favorite => !term || favorite.name.toLowerCase().includes(term) || favorite.usual.some(product => product.toLowerCase().includes(term))).slice(0, 60)
        return { total: favorites.length, habituales: favorites.map(favorite => ({ nombre: favorite.name, productos: favorite.usual })) }
      },
    }),
    mark_order_ready: tool({
      description: 'Marca una comanda entera como lista. Úsalo cuando el usuario lo pida claramente.',
      inputSchema: z.object({ orderId: z.string().min(1).max(80).describe('Id de la comanda') }),
      execute: async ({ orderId }) => {
        let result: ReturnType<typeof summarize> | null = null
        await updateState(state => {
          const order = state.orders.find(entry => entry.id === orderId)
          if (!order) return
          order.items = order.items.map(item => ({ ...item, ready: true }))
          order.status = 'ready'
          order.readyAt = new Date().toISOString()
          order.served = false
          order.servedAt = undefined
          result = summarize(state, order)
        })
        return result ?? { error: 'No encuentro esa comanda abierta.' }
      },
    }),
    mark_area_ready: tool({
      description: 'Marca como lista el área de barra o cocina de una comanda.',
      inputSchema: z.object({ orderId: z.string().min(1).max(80), area: z.enum(['barra', 'cocina']) }),
      execute: async ({ orderId, area }) => {
        let result: ReturnType<typeof summarize> | null = null
        await updateState(state => {
          const order = state.orders.find(entry => entry.id === orderId)
          if (!order) return
          order.items = order.items.map(item => areaOf(productFor(state, item)) === area ? { ...item, ready: true } : item)
          syncOrder(order)
          result = summarize(state, order)
        })
        return result ?? { error: 'No encuentro esa comanda abierta.' }
      },
    }),
    serve_order: tool({
      description: 'Marca una comanda lista como entregada y la retira del pase.',
      inputSchema: z.object({ orderId: z.string().min(1).max(80) }),
      execute: async ({ orderId }) => {
        let result: ReturnType<typeof summarize> | null = null
        let error: string | null = null
        await updateState(state => {
          const order = state.orders.find(entry => entry.id === orderId)
          if (!order) { error = 'No encuentro esa comanda abierta.'; return }
          if (order.status !== 'ready') { error = 'Esa comanda todavía no está lista.'; return }
          order.served = true
          order.servedAt = new Date().toISOString()
          result = summarize(state, order)
        })
        return result ?? { error: error ?? 'No se pudo actualizar.' }
      },
    }),
    close_order: tool({
      description: 'Cierra la cuenta de una comanda entregada, asigna ticket y la guarda en el historial. Requiere confirm:true solo después de que el usuario lo confirme.',
      inputSchema: z.object({ orderId: z.string().min(1).max(80), payment: z.enum(['Efectivo', 'Tarjeta', 'Bizum']).optional(), confirm: z.boolean().optional() }),
      execute: async ({ orderId, payment, confirm }) => {
        if (!confirm) return { status: 'confirmation_required', message: 'Pide confirmación al usuario antes de cerrar la cuenta y vuelve a llamar con confirm:true.' }
        let result: { ticket?: number; total?: number; error?: string } = {}
        await updateState(state => {
          const index = state.orders.findIndex(entry => entry.id === orderId)
          if (index < 0) { result = { error: 'No encuentro esa comanda abierta.' }; return }
          const order = state.orders[index]
          if (!order.served) { result = { error: 'Primero hay que marcarla como entregada.' }; return }
          order.status = 'bill'
          order.closedAt = new Date().toISOString()
          order.payment = payment ?? order.payment ?? 'Efectivo'
          order.ticketNumber = order.ticketNumber ?? ((state.ticketSeq ?? 0) + 1)
          state.ticketSeq = Math.max(state.ticketSeq ?? 0, order.ticketNumber)
          state.history.unshift(order)
          state.orders.splice(index, 1)
          result = { ticket: order.ticketNumber, total: round2(order.items.reduce((sum, item) => sum + item.price * item.quantity, 0)) }
        })
        return result
      },
    }),
    set_product: tool({
      description: 'Edita un producto de la carta: precio, disponibilidad o stock. Precio y stock requieren confirm:true tras confirmarlo con el usuario. Solo gerencia.',
      inputSchema: z.object({ reference: z.string().min(1).max(80), price: z.number().min(0).max(999).optional(), available: z.boolean().optional(), stock: z.number().int().min(0).max(9999).optional(), confirm: z.boolean().optional() }),
      execute: async ({ reference, price, available, stock, confirm }) => {
        if (role !== 'admin') return { error: 'Solo gerencia puede editar la carta.' }
        if ((price !== undefined || stock !== undefined) && !confirm) return { status: 'confirmation_required', message: 'Pide confirmación antes de cambiar precio o stock y vuelve a llamar con confirm:true.' }
        let result: { error?: string; product?: Product } = {}
        await updateState(state => {
          const product = findProduct(state, reference)
          if (!product) { result = { error: `No encuentro el producto «${reference}».` }; return }
          if (price !== undefined) product.price = price
          if (available !== undefined) product.available = available
          if (stock !== undefined) product.stock = stock
          result = { product: { ...product } }
        })
        return result
      },
    }),
    add_table: tool({
      description: 'Añade una mesa a la sala. Usa prefijo S, T o B según la zona. Solo gerencia.',
      inputSchema: z.object({ name: z.string().min(1).max(40) }),
      execute: async ({ name }) => {
        if (role !== 'admin') return { error: 'Solo gerencia puede añadir mesas.' }
        const table = name.trim()
        if (!/^[stb]/i.test(table) && !['barra', 'terraza general'].includes(table.toLowerCase())) return { error: 'La mesa debe empezar por S, T o B.' }
        let result: { error?: string; tables?: string[] } = {}
        await updateState(state => {
          if (state.locations.some(location => location.toLowerCase() === table.toLowerCase())) { result = { error: 'Esa mesa ya existe.' }; return }
          state.locations = [...state.locations, table]
          result = { tables: state.locations }
        })
        return result
      },
    }),
    remove_table: tool({
      description: 'Elimina una mesa sin comanda abierta. Requiere confirm:true tras confirmarlo. Solo gerencia.',
      inputSchema: z.object({ name: z.string().min(1).max(40), confirm: z.boolean().optional() }),
      execute: async ({ name, confirm }) => {
        if (role !== 'admin') return { error: 'Solo gerencia puede eliminar mesas.' }
        if (!confirm) return { status: 'confirmation_required', message: 'Pide confirmación antes de eliminar la mesa y vuelve a llamar con confirm:true.' }
        let result: { error?: string; tables?: string[] } = {}
        await updateState(state => {
          if (state.orders.some(order => order.location.toLowerCase() === name.trim().toLowerCase())) { result = { error: 'Esa mesa tiene una comanda abierta.' }; return }
          state.locations = state.locations.filter(location => location.toLowerCase() !== name.trim().toLowerCase())
          result = { tables: state.locations }
        })
        return result
      },
    }),
    get_help: tool({
      description: 'Guía rápida de uso de la app para resolver dudas del personal.',
      inputSchema: z.object({}),
      execute: async () => ({
        pasos: [
          'Sala: elegir mesa, añadir productos y «Enviar a cocina».',
          'Cocina: tocar artículos y pulsar «Todo listo» dos veces para confirmar.',
          'Al entregar un ticket listo, en Sala se marca entregada y se cierra la cuenta.',
          'Cobro: elegir Efectivo, Tarjeta o Bizum; en efectivo se calcula el cambio.',
          'Tickets: historial por día, reimpresión, CSV y reabrir (solo gerencia).',
          'La carta permite agotar productos, cambiar stock e IVA (gerencia).',
          `Almacenamiento actual: ${storageMode === 'redis' ? 'Redis compartido' : 'archivo local'}.`,
        ],
      }),
    }),
  }

  try {
    const result = streamText({
      model: provider.chatModel(modelName),
      system,
      messages: body.messages,
      tools,
      stopWhen: isStepCount(12),
      temperature: 0.2,
      maxOutputTokens: 8000,
    })
    return result.toTextStreamResponse()
  } catch (error) {
    return NextResponse.json({ error: error instanceof Error ? error.message : 'La IA no pudo responder.' }, { status: 500 })
  }
}
