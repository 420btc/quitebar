'use client'

import { useState } from 'react'
import { Banknote, CreditCard, Smartphone, X } from 'lucide-react'
import type { Order } from '@/lib/bar-db'

type Method = 'Efectivo' | 'Tarjeta' | 'Bizum'
const methods = [{ name: 'Efectivo', icon: Banknote }, { name: 'Tarjeta', icon: CreditCard }, { name: 'Bizum', icon: Smartphone }] as const
const price = (value: number) => new Intl.NumberFormat('es-ES', { style: 'currency', currency: 'EUR' }).format(value)

type Props = { order: Order; busy?: boolean; onClose: () => void; onConfirm: (payment: string, cashReceived?: number) => void }

export function PaymentModal({ order, busy, onClose, onConfirm }: Props) {
  const total = order.items.reduce((sum, item) => sum + item.price * item.quantity, 0)
  const [method, setMethod] = useState<Method>('Efectivo')
  const [cash, setCash] = useState('')
  const received = Number(cash.replace(',', '.')) || 0
  const change = Math.max(0, received - total)
  const canPay = method !== 'Efectivo' || !cash.trim() || received >= total
  const quick = [...new Set([Math.ceil(total), 10, 20, 50])].filter(value => value >= total)

  return <div className="payment-overlay" role="dialog" aria-modal="true" aria-label="Cobrar cuenta" onClick={event => { if (event.target === event.currentTarget) onClose() }}>
    <div className="payment-panel">
      <header className="payment-head"><div><span className="eyebrow">COBRAR CUENTA</span><b>{order.location} · {order.zone}</b></div><button className="receipt-close" aria-label="Cerrar cobro" onClick={onClose}><X size={20}/></button></header>
      <div className="payment-total"><span>Total a cobrar</span><strong>{price(total)}</strong></div>
      <div className="payment-methods">{methods.map(({ name, icon: Icon }) => <button key={name} className={method === name ? 'selected' : ''} onClick={() => setMethod(name)}><Icon size={20}/>{name}</button>)}</div>
      {method === 'Efectivo' && <div className="payment-cash">
        <label><span>Entregado por el cliente</span><input inputMode="decimal" placeholder={total.toFixed(2)} value={cash} onChange={event => setCash(event.target.value)}/></label>
        <div className="payment-quick">{quick.map(value => <button key={value} onClick={() => setCash(String(value))}>{value} €</button>)}</div>
        <div className={`payment-change ${received >= total && received > 0 ? 'ok' : ''}`}><span>Cambio</span><b>{price(change)}</b></div>
      </div>}
      <footer className="payment-foot"><button className="secondary-button" onClick={onClose}>Cancelar</button><button className="primary-action" disabled={!canPay || busy} onClick={() => onConfirm(method, method === 'Efectivo' && received > 0 ? received : undefined)}>{busy ? 'Cobrando…' : `Cobrar ${price(total)}`}</button></footer>
    </div>
  </div>
}
