'use client'

import { useMemo, useState } from 'react'
import { ChevronDown, Download, Receipt as ReceiptIcon, Search } from 'lucide-react'
import type { Order } from '@/lib/bar-db'
import { ReceiptModal } from '@/components/receipt'

const price = (value: number) => new Intl.NumberFormat('es-ES', { style: 'currency', currency: 'EUR' }).format(value)
const isoDay = (date: Date) => `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`
const orderTotal = (order: Order) => order.items.reduce((sum, item) => sum + item.price * item.quantity, 0)

export function TicketHistory({ history, onReopen }: { history: Order[]; onReopen?: (order: Order) => void }) {
  const [query, setQuery] = useState('')
  const [date, setDate] = useState('')
  const [limit, setLimit] = useState(25)
  const [selected, setSelected] = useState<Order | null>(null)
  const now = new Date()
  const today = isoDay(now)
  const yesterdayDate = new Date(now)
  yesterdayDate.setDate(yesterdayDate.getDate() - 1)
  const yesterday = isoDay(yesterdayDate)

  const tickets = useMemo(() => {
    const term = query.trim().toLowerCase()
    return [...history]
      .sort((a, b) => new Date(b.closedAt ?? b.createdAt).getTime() - new Date(a.closedAt ?? a.createdAt).getTime())
      .filter(order => {
        if (order.voided) return false
        if (date && isoDay(new Date(order.closedAt ?? order.createdAt)) !== date) return false
        if (!term) return true
        const number = order.ticketNumber ? String(order.ticketNumber).padStart(5, '0') : ''
        return [number, order.location, order.waiter, order.zone, ...order.items.map(item => item.name)]
          .some(value => value.toLowerCase().includes(term))
      })
  }, [history, query, date])

  const total = tickets.reduce((sum, order) => sum + orderTotal(order), 0)
  const byPayment = tickets.reduce<Record<string, number>>((acc, order) => { const key = order.payment ?? 'Sin especificar'; acc[key] = (acc[key] ?? 0) + orderTotal(order); return acc }, {})
  const visible = tickets.slice(0, limit)
  const changeDate = (value: string) => { setDate(value); setLimit(25) }
  const exportCsv = () => {
    const rows = [
      ['Ticket', 'Fecha', 'Zona', 'Mesa', 'Camarero', 'Pago', 'Total', 'Articulos'],
      ...tickets.map(order => [order.ticketNumber ?? '', new Date(order.closedAt ?? order.createdAt).toLocaleString('es-ES'), order.zone, order.location, order.waiter, order.payment ?? '', orderTotal(order).toFixed(2).replace('.', ','), order.items.map(item => `${item.quantity}x ${item.name}`).join(' | ')]),
    ]
    const csv = rows.map(row => row.map(value => `"${String(value).replace(/"/g, '""')}"`).join(';')).join('\n')
    const blob = new Blob([`\uFEFF${csv}`], { type: 'text/csv;charset=utf-8;' })
    const url = URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.href = url
    link.download = `tickets-${date || 'todo'}.csv`
    document.body.appendChild(link)
    link.click()
    link.remove()
    URL.revokeObjectURL(url)
  }

  return <>
    <div className="page-heading compact-heading"><div><span className="eyebrow wine-text">VENTAS Y TICKETS</span><h2>Tickets</h2><p>Historial de ventas cerradas. Toca un ticket para verlo e imprimirlo.</p></div></div>
    <div className="tickets-toolbar">
      <div className="tickets-filters">
        <button className={date === today ? 'active' : ''} onClick={() => changeDate(today)}>Hoy</button>
        <button className={date === yesterday ? 'active' : ''} onClick={() => changeDate(yesterday)}>Ayer</button>
        <button className={!date ? 'active' : ''} onClick={() => changeDate('')}>Todo</button>
        <label className="tickets-date"><input type="date" aria-label="Buscar ticket por fecha" value={date} max={today} onChange={event => changeDate(event.target.value)}/></label>
      </div>
      <label className="search-box"><Search size={16}/><input aria-label="Buscar ticket" placeholder="Nº, mesa o camarero" value={query} onChange={event => { setQuery(event.target.value); setLimit(25) }}/></label>
      <button className="secondary-button tickets-export" onClick={exportCsv} disabled={!tickets.length}><Download size={16}/> CSV</button>
    </div>
    <div className="tickets-summary"><span><b>{tickets.length}</b> tickets</span><span>Total vendido <b>{price(total)}</b></span>{Object.entries(byPayment).map(([method, amount]) => <span key={method} className="payment-total-chip">{method} <b>{price(amount)}</b></span>)}</div>
    {visible.length === 0 ? <div className="large-empty"><span><ReceiptIcon size={22}/></span><h3>Sin tickets</h3><p>Las cuentas que cierres aparecerán aquí con su ticket real.</p></div> : <div className="ticket-list">
      {visible.map(order => <button className="ticket-row" key={order.id} onClick={() => setSelected(order)}>
        <span className="ticket-row-number">{order.ticketNumber ? `#${String(order.ticketNumber).padStart(5, '0')}` : '—'}</span>
        <span className="ticket-row-main"><b>{order.location}</b><small>{order.zone} · {order.waiter} · {new Date(order.closedAt ?? order.createdAt).toLocaleString('es-ES', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' })}</small></span>
        <span className="ticket-row-items">{order.items.reduce((sum, item) => sum + item.quantity, 0)} art.</span>
        <b className="ticket-row-total">{price(orderTotal(order))}</b>
        <ReceiptIcon size={17} className="ticket-row-icon"/>
      </button>)}
      {tickets.length > limit ? <button className="tickets-more" onClick={() => setLimit(value => value + 25)}><ChevronDown size={18}/><span>Cargar más tickets</span><small>Quedan {tickets.length - limit}</small></button> : <p className="tickets-end">{tickets.length} ticket{tickets.length === 1 ? '' : 's'} en el historial</p>}
    </div>}
    {selected && <ReceiptModal order={selected} onClose={() => setSelected(null)} onReopen={onReopen ? order => { onReopen(order); setSelected(null) } : undefined}/>}
  </>
}
