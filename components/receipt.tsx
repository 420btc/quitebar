'use client'

import { Printer, X } from 'lucide-react'
import type { Order } from '@/lib/bar-db'
import { business } from '@/lib/business'

const price = (value: number) => new Intl.NumberFormat('es-ES', { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(value)
const twoDigits = (value: number) => String(value).padStart(2, '0')

export function Receipt({ order }: { order: Order }) {
  const total = order.items.reduce((sum, item) => sum + item.price * item.quantity, 0)
  const groups = new Map<number, number>()
  for (const item of order.items) {
    const rate = item.taxRate ?? business.ivaRate
    groups.set(rate, (groups.get(rate) ?? 0) + item.price * item.quantity)
  }
  const breakdown = [...groups.entries()].map(([rate, gross]) => ({ rate, base: gross / (1 + rate), iva: gross - gross / (1 + rate) })).sort((a, b) => a.rate - b.rate)
  const date = new Date(order.closedAt ?? order.createdAt)
  const valid = !Number.isNaN(date.getTime())
  const dateText = valid ? `${twoDigits(date.getDate())}/${twoDigits(date.getMonth() + 1)}/${date.getFullYear()}` : '--/--/----'
  const timeText = valid ? `${twoDigits(date.getHours())}:${twoDigits(date.getMinutes())}:${twoDigits(date.getSeconds())}` : '--:--:--'
  const ticketNumber = order.ticketNumber ? String(order.ticketNumber).padStart(5, '0') : '—'
  const code = `NBPRA89D${String(order.ticketNumber ?? 0).padStart(6, '0')}`

  return <div className="receipt-print-area">
    <div className="receipt">
      <div className="receipt-brand"><strong>{business.name}</strong><span>{business.subtitle}</span><small className="receipt-legal">FACTURA SIMPLIFICADA</small></div>
      <div className="receipt-business">
        <span>{business.address}</span>
        <span>{business.city}</span>
        <span>Reservas: {business.phone}</span>
        <span>C.I.F. {business.cif}</span>
      </div>
      <div className="receipt-gap"/>
      <div className="receipt-meta">
        <span>Fecha {dateText} Hora {timeText}</span>
        <span>Caja 1 Contado #{ticketNumber}</span>
        <span>Ticket: {ticketNumber}</span>
        <span>Cliente: Contado</span>
        <span>Empleado: {order.waiter}</span>
      </div>
      <div className="receipt-location">{(order.zone || 'Sala').toUpperCase()} Mesa {order.location.toUpperCase()}</div>
      <div className="receipt-table-head"><span>#ART.</span><span>PU</span><span>IMP</span></div>
      <div className="receipt-rule"/>
      <div className="receipt-lines">
        {order.items.map(item => <div className="receipt-line" key={item.id}>
          <span className="receipt-line-name">{item.quantity} {item.name.toUpperCase()}{(item.modifiers.length > 0 || item.note) && <small> {[...item.modifiers, item.note].filter(Boolean).join(' ')}</small>}</span>
          <span>{price(item.price)}</span>
          <span>{price(item.price * item.quantity)}</span>
        </div>)}
      </div>
      <div className="receipt-rule"/>
      <div className="receipt-total"><span>TOTAL</span><b>{price(total)} EUR</b></div>
      {breakdown.map(entry => <div className="receipt-tax" key={entry.rate}><span>Base {price(entry.base)} IVA {Math.round(entry.rate * 100)}%</span><span>{price(entry.iva)}</span></div>)}
      {typeof order.cashReceived === 'number' ? <div className="receipt-total-method">Efectivo · entregado {price(order.cashReceived)} · cambio {price(Math.max(0, order.cashReceived - total))}</div> : <div className="receipt-total-method">{order.payment ?? 'Contado'}</div>}
      <div className="receipt-footer"><span>{business.footer}</span><span>{code}</span></div>
    </div>
  </div>
}

export function ReceiptModal({ order, onClose, onReopen }: { order: Order; onClose: () => void; onReopen?: (order: Order) => void }) {
  return <div className="receipt-overlay" role="dialog" aria-modal="true" aria-label={`Ticket ${order.ticketNumber ?? ''}`} onClick={event => { if (event.target === event.currentTarget) onClose() }}>
    <div className="receipt-panel">
      <header className="receipt-panel-head">
        <div><span className="eyebrow">TICKET DE VENTA</span><b>{order.ticketNumber ? `Nº ${String(order.ticketNumber).padStart(5, '0')}` : 'Sin numerar'}</b></div>
        <button className="receipt-close" aria-label="Cerrar ticket" onClick={onClose}><X size={20}/></button>
      </header>
      <div className="receipt-scroll"><Receipt order={order}/></div>
      <footer className="receipt-panel-foot">
        <button className="secondary-button" onClick={onClose}>Cerrar</button>
        {onReopen && <button className="secondary-button" onClick={() => onReopen(order)}>Reabrir ticket</button>}
        <button className="primary-action" onClick={() => window.print()}><Printer size={17}/> Imprimir</button>
      </footer>
    </div>
  </div>
}
