'use client'

import { useMemo, useState } from 'react'
import { Check, ChevronLeft, ChevronRight, CircleHelp, Search, Trash2, X } from 'lucide-react'
import type { Order, OrderItem, Product } from '@/lib/bar-db'

type ParsedOrder = Order & { rawWaiter: string; confidence: number; note: string | null; sourceMessage: string }
type AnalysisSummary = { messagesAnalyzed: number; ordersFound: number; discardedMessages: number; needsReview: number; failedBatches?: number }
type ImportMode = 'merge' | 'replace' | 'favorites'
type Props = {
  orders: ParsedOrder[]
  products: Product[]
  summary: AnalysisSummary | null
  mode: ImportMode
  onModeChange: (mode: ImportMode) => void
  onOrdersChange: (orders: ParsedOrder[]) => void
  onConfirm: () => void
  money: (amount: number) => string
}

const tour = [
  { title: 'Corrige cada comanda', text: 'Cambia el nombre o mote, la mesa y el camarero directamente en cada tarjeta. Los cambios solo se guardan cuando confirmas la importación.', icon: '01' },
  { title: 'Ajusta los artículos', text: 'Edita el producto y la cantidad, o elimina solo la línea incorrecta. Puedes buscar por mesa, mote, camarero o producto.', icon: '02' },
  { title: 'Descarta lo que no sirve', text: 'Elimina una comanda con su papelera o borra toda la selección. Nada se importa hasta que pulses «Importar seleccionadas».', icon: '03' },
]

export function WhatsAppImportReview({ orders, products, summary, mode, onModeChange, onOrdersChange, onConfirm, money }: Props) {
  const [query, setQuery] = useState('')
  const [guideOpen, setGuideOpen] = useState(false)
  const [guideStep, setGuideStep] = useState(0)
  const total = orders.reduce((sum, order) => sum + order.items.reduce((items, item) => items + item.quantity, 0), 0)
  const visibleOrders = useMemo(() => {
    const term = query.trim().toLocaleLowerCase('es')
    if (!term) return orders
    return orders.filter(order => [order.location, order.waiter, order.rawWaiter, ...order.items.map(item => item.name)].some(value => value.toLocaleLowerCase('es').includes(term)))
  }, [orders, query])

  const updateOrder = (id: string, patch: Partial<ParsedOrder>) => onOrdersChange(orders.map(order => order.id === id ? { ...order, ...patch } : order))
  const updateItem = (orderId: string, itemId: string, patch: Partial<OrderItem>) => onOrdersChange(orders.map(order => order.id === orderId ? { ...order, items: order.items.map(item => item.id === itemId ? { ...item, ...patch } : item) } : order))
  const removeItem = (orderId: string, itemId: string) => onOrdersChange(orders.map(order => order.id === orderId ? { ...order, items: order.items.filter(item => item.id !== itemId) } : order))
  const updateWaiterAlias = (rawWaiter: string, waiter: string) => onOrdersChange(orders.map(order => order.rawWaiter === rawWaiter ? { ...order, waiter } : order))

  return <section className="review-card import-review-workspace">
    <div className="review-head"><div><span className="eyebrow">PASO 2 · REVISA ANTES DE GUARDAR</span><h3>{orders.length.toLocaleString('es-ES')} comandas listas para revisar</h3><p>Todo es editable. El original no se guarda hasta que confirmes.</p></div><button className="import-help-button" onClick={() => { setGuideStep(0); setGuideOpen(true) }}><CircleHelp size={16}/> Cómo revisar</button></div>
    {summary && <div className="ai-review-summary" role="status"><div><b>Cribado de DeepSeek</b><span>{summary.messagesAnalyzed.toLocaleString('es-ES')} mensajes revisados · {summary.ordersFound.toLocaleString('es-ES')} comandas candidatas · {summary.discardedMessages.toLocaleString('es-ES')} descartados · {summary.needsReview.toLocaleString('es-ES')} para revisar con atención.</span></div><small>La IA ayuda a clasificar, pero puede equivocarse. Comprueba los mensajes originales antes de importar.{summary.failedBatches ? ` ${summary.failedBatches} tanda(s) no se pudieron analizar; esos mensajes no aparecen aquí.` : ''}</small></div>}
    <div className="review-summary"><span><b>{orders.length.toLocaleString('es-ES')}</b> comandas</span><span><b>{total.toLocaleString('es-ES')}</b> artículos</span><span><b>{new Set(orders.map(order => order.rawWaiter)).size.toLocaleString('es-ES')}</b> remitentes</span></div>
    <div className="review-toolbar"><label className="import-review-search"><Search size={16}/><input aria-label="Buscar comandas importadas" placeholder="Buscar mesa, mote, camarero o artículo" value={query} onChange={event => setQuery(event.target.value)}/></label><span>{visibleOrders.length.toLocaleString('es-ES')} de {orders.length.toLocaleString('es-ES')}</span>{orders.length > 0 && <button className="import-clear-button" onClick={() => onOrdersChange([])}><Trash2 size={15}/> Eliminar todas</button>}</div>
    {orders.length === 0 ? <div className="import-empty-review"><Check size={20}/><div><b>No queda ninguna comanda para importar</b><span>Vuelve al paso anterior para analizar otro archivo.</span></div></div> : <div className="import-order-list">
      {visibleOrders.map((order, index) => <article className="import-order-card" key={order.id}>
        <header className="import-order-card-head"><div className="import-order-number">{String(index + 1).padStart(2, '0')}</div><div className="import-order-heading"><b>Comanda {index + 1}</b><span>WhatsApp: {order.rawWaiter} · {new Date(order.createdAt).toLocaleString('es-ES', { dateStyle: 'short', timeStyle: 'short' })}</span><span className={order.confidence < 0.75 || order.note ? 'ai-confidence low-confidence' : 'ai-confidence'}>{order.confidence < 0.75 || order.note ? 'Revisar con atención' : 'Confianza alta'} · {Math.round(order.confidence * 100)}%</span>{order.note&&<small className="ai-order-note">{order.note}</small>}<details className="ai-source-message"><summary>Ver mensaje original</summary><p>{order.sourceMessage}</p></details></div><strong className="import-order-total">{money(order.items.reduce((sum, item) => sum + item.price * item.quantity, 0))}</strong><button className="import-delete-button" aria-label={`Eliminar comanda ${order.location}`} title="Eliminar comanda" onClick={() => onOrdersChange(orders.filter(item => item.id !== order.id))}><Trash2 size={16}/></button></header>
        <div className="import-order-fields"><label>Mesa o mote<input aria-label={`Mesa o mote de comanda ${index + 1}`} value={order.location} onChange={event => updateOrder(order.id, { location: event.target.value })}/></label><label>Nombre del camarero<input aria-label={`Camarero de comanda ${index + 1}`} value={order.waiter} onChange={event => updateOrder(order.id, { waiter: event.target.value })}/></label><label>Fecha y hora<input aria-label={`Fecha de comanda ${index + 1}`} type="datetime-local" value={Number.isNaN(new Date(order.createdAt).getTime()) ? '' : new Date(new Date(order.createdAt).getTime() - new Date(order.createdAt).getTimezoneOffset() * 60000).toISOString().slice(0, 16)} onChange={event => event.target.value && updateOrder(order.id, { createdAt: new Date(event.target.value).toISOString() })}/></label></div>
        <div className="import-items-heading"><span>ARTÍCULOS · {order.items.length}</span><button onClick={() => updateOrder(order.id, { items: [...order.items, { id: `${order.id}-item-${Date.now()}`, productId: '', name: '', quantity: 1, price: 0, modifiers: [] }] })}>+ Añadir artículo</button></div>
        {order.items.length === 0 ? <p className="import-no-items">Sin artículos. Puedes añadir alguno o dejar la comanda vacía.</p> : <div className="import-item-list">{order.items.map(item => <div className="import-edit-item" key={item.id}><label>Artículo<input aria-label="Nombre del artículo" list="import-menu-products" value={item.name} onChange={event => { const product = products.find(candidate => candidate.name.toLocaleLowerCase('es') === event.target.value.toLocaleLowerCase('es')); updateItem(order.id, item.id, { name: event.target.value, ...(product ? { productId: product.id, price: product.price } : {}) }) }}/></label><label>Cantidad<input aria-label={`Cantidad de ${item.name || 'artículo'}`} type="number" min="1" step="1" value={item.quantity} onChange={event => updateItem(order.id, item.id, { quantity: Math.max(1, Number(event.target.value) || 1) })}/></label><label>Precio<input aria-label={`Precio de ${item.name || 'artículo'}`} type="number" min="0" step="0.05" value={item.price} onChange={event => updateItem(order.id, item.id, { price: Math.max(0, Number(event.target.value) || 0) })}/></label><button className="import-delete-item" aria-label={`Eliminar ${item.name || 'artículo'}`} title="Eliminar artículo" onClick={() => removeItem(order.id, item.id)}><X size={16}/></button></div>)}</div>}
      </article>)}
      <datalist id="import-menu-products">{products.map(product => <option key={product.id} value={product.name}/>)}</datalist>
      {visibleOrders.length === 0 && <p className="import-no-results">No hay coincidencias. Prueba con otro término.</p>}
    </div>}
    <details className="import-sender-settings"><summary>Configurar nombres detectados · {new Set(orders.map(order => order.rawWaiter)).size}</summary><p>Asigna un nombre correcto a cada remitente; se aplicará a todas sus comandas.</p><div className="import-sender-list">{[...new Set(orders.map(order => order.rawWaiter))].map(sender => <label key={sender}><span>{sender}</span><input aria-label={`Nombre correcto para ${sender}`} value={orders.find(order => order.rawWaiter === sender)?.waiter ?? ''} onChange={event => updateWaiterAlias(sender, event.target.value)}/></label>)}</div></details>
    <div className="import-confirm"><label>Qué quieres importar<select value={mode} onChange={event => onModeChange(event.target.value as ImportMode)}><option value="merge">Comandas e historial · añadir</option><option value="favorites">Solo habituales y motes</option><option value="replace">Comandas e historial · reemplazar</option></select></label><button className="primary-action" disabled={!orders.length} onClick={onConfirm}>{mode === 'favorites' ? 'Guardar habituales' : `Importar ${orders.length.toLocaleString('es-ES')} seleccionadas`} <span>→</span></button></div>
    {guideOpen && <div className="import-tour-backdrop" role="presentation" onMouseDown={event => { if (event.target === event.currentTarget) setGuideOpen(false) }}><section className="import-tour-dialog" role="dialog" aria-modal="true" aria-labelledby="import-tour-title"><button className="import-tour-close" aria-label="Cerrar tutorial" onClick={() => setGuideOpen(false)}><X size={18}/></button><span className="eyebrow">TUTORIAL INTERACTIVO · {String(guideStep + 1).padStart(2, '0')} / 03</span><div className="import-tour-visual"><span className="import-tour-number">{tour[guideStep].icon}</span><div className="import-tour-highlight"><i/><i/><i/></div></div><h3 id="import-tour-title">{tour[guideStep].title}</h3><p>{tour[guideStep].text}</p><div className="import-tour-progress" aria-label={`Paso ${guideStep + 1} de ${tour.length}`}>{tour.map((item, index) => <i key={item.icon} className={index === guideStep ? 'current' : index < guideStep ? 'completed' : ''}/>)}</div><div className="import-tour-actions"><button className="secondary-button" onClick={() => guideStep === 0 ? setGuideOpen(false) : setGuideStep(step => step - 1)}>{guideStep === 0 ? 'Salir' : <><ChevronLeft size={16}/> Anterior</>}</button><button className="primary-action" onClick={() => guideStep === tour.length - 1 ? setGuideOpen(false) : setGuideStep(step => step + 1)}>{guideStep === tour.length - 1 ? 'Entendido' : <>Siguiente <ChevronRight size={16}/></>}</button></div></section></div>}
  </section>
}
