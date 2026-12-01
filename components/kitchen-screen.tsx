'use client'

import { useEffect, useRef, useState } from 'react'
import { Bell, Calendar, Check, CheckCheck, ChefHat, ChevronDown, Clock3, History, Moon, PackageCheck, Sparkles, Sun, Wine, X } from 'lucide-react'
import type { Order, OrderItem, Product } from '@/lib/bar-db'

type Area = 'barra' | 'cocina'
const foodCategories = ['Pitufos', 'Churros', 'Tostadas']
function itemArea(item: OrderItem, products: Product[]): Area {
  const product = products.find(entry => entry.id === item.productId) ?? products.find(entry => entry.name.toLowerCase() === item.name.toLowerCase())
  return product && foodCategories.includes(product.category) ? 'cocina' : 'barra'
}
type Props = {
  orders: Order[]
  history: Order[]
  products: Product[]
  clock: number
  sound: boolean
  onToggleSound: () => void
  animations: boolean
  onToggleAnimations: () => void
  dark: boolean
  onToggleDark: () => void
  onToggleItem: (order: Order, item: OrderItem) => void
  onMarkArea: (order: Order, area: Area) => void
  onMarkReady: (order: Order) => void
  onServe: (order: Order) => void
}
function elapsedSeconds(from: string, now: number) { return Math.max(0, Math.floor((now - new Date(from).getTime()) / 1000)) }
function formatClock(seconds: number) {
  const hours = Math.floor(seconds / 3600)
  const minutes = Math.floor((seconds % 3600) / 60)
  const rest = seconds % 60
  return hours ? `${hours}:${String(minutes).padStart(2, '0')}:${String(rest).padStart(2, '0')}` : `${String(minutes).padStart(2, '0')}:${String(rest).padStart(2, '0')}`
}
function sentTime(from: string) {
  const date = new Date(from)
  return Number.isNaN(date.getTime()) ? '' : date.toLocaleTimeString('es-ES', { hour: '2-digit', minute: '2-digit', second: '2-digit' })
}
function isoDay(date: Date) {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`
}
type Tone = { text: string; bg: string }
function mix(from: [number, number, number], to: [number, number, number], amount: number): [number, number, number] {
  const ratio = Math.min(1, Math.max(0, amount))
  return [0, 1, 2].map(index => Math.round(from[index] + (to[index] - from[index]) * ratio)) as [number, number, number]
}
function clockTone(seconds: number): Tone {
  const greenText: [number, number, number] = [120, 170, 132]
  const amberText: [number, number, number] = [191, 143, 60]
  const redText: [number, number, number] = [197, 83, 79]
  const greenBg: [number, number, number] = [123, 175, 138]
  const amberBg: [number, number, number] = [213, 167, 98]
  const redBg: [number, number, number] = [197, 83, 79]
  if (seconds <= 300) return { text: `rgb(${greenText.join(',')})`, bg: `rgba(${greenBg.join(',')},.14)` }
  if (seconds <= 330) {
    const ratio = (seconds - 300) / 30
    return { text: `rgb(${mix(greenText, amberText, ratio).join(',')})`, bg: `rgba(${mix(greenBg, amberBg, ratio).join(',')},.16)` }
  }
  const ratio = Math.min(1, (seconds - 330) / 150)
  return { text: `rgb(${mix(amberText, redText, ratio).join(',')})`, bg: `rgba(${mix(amberBg, redBg, ratio).join(',')},.18)` }
}

export function KitchenScreen({ orders, history, products, clock, sound, onToggleSound, animations, onToggleAnimations, dark, onToggleDark, onMarkArea, onMarkReady, onServe, onToggleItem }: Props) {
  const [now, setNow] = useState(0)
  const [showHistory, setShowHistory] = useState(false)
  const [historyLimit, setHistoryLimit] = useState(25)
  const [historyDate, setHistoryDate] = useState('')
  const [armedId, setArmedId] = useState<string | null>(null)
  const armTimer = useRef<ReturnType<typeof setTimeout> | null>(null)
  useEffect(() => {
    setNow(Date.now())
    const interval = setInterval(() => setNow(Date.now()), 1000)
    return () => clearInterval(interval)
  }, [])
  const currentTime = now || clock
  const todayIso = isoDay(new Date(currentTime))
  const yesterday = new Date(currentTime)
  yesterday.setDate(yesterday.getDate() - 1)
  const yesterdayIso = isoDay(yesterday)
  const activeDate = historyDate || todayIso
  const allHistory = [...orders.filter(order => order.served), ...history].sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
  const historyOrders = allHistory.filter(order => isoDay(new Date(order.createdAt)) === activeDate)
  const todayCount = allHistory.filter(order => isoDay(new Date(order.createdAt)) === todayIso).length
  const changeHistoryDate = (value: string) => { setHistoryDate(value); setHistoryLimit(25) }
  const scoped = orders
  const tickets = scoped.filter(order => !order.served && (order.status === 'active' || order.status === 'ready'))
  const pending = scoped.filter(order => order.status === 'active').length
  const ready = scoped.filter(order => order.status === 'ready' && !order.served).length
  const armReady = (id: string) => {
    setArmedId(id)
    if (armTimer.current) clearTimeout(armTimer.current)
    armTimer.current = setTimeout(() => setArmedId(null), 4500)
  }
  const disarm = () => {
    setArmedId(null)
    if (armTimer.current) clearTimeout(armTimer.current)
  }

  const known = useRef<Set<string>>(new Set())
  const initialized = useRef(false)
  const [fresh, setFresh] = useState<Record<string, number>>({})
  const [banner, setBanner] = useState<string[]>([])
  const bannerTimer = useRef<ReturnType<typeof setTimeout> | null>(null)
  const cardRefs = useRef<Record<string, HTMLElement | null>>({})

  useEffect(() => {
    if (!initialized.current) {
      orders.forEach(order => known.current.add(order.id))
      initialized.current = true
      return
    }
    const incoming = orders.filter(order => !known.current.has(order.id))
    if (!incoming.length) return
    incoming.forEach(order => known.current.add(order.id))
    const visible = tickets.filter(ticket => incoming.some(order => order.id === ticket.id))
    if (!visible.length) return
    const expiry = Date.now() + 90_000
    setFresh(prev => {
      const next = { ...prev }
      for (const order of visible) next[order.id] = expiry
      return next
    })
    setBanner(visible.map(order => order.id))
    if (bannerTimer.current) clearTimeout(bannerTimer.current)
    bannerTimer.current = setTimeout(() => setBanner([]), 6000)
  }, [orders, tickets])

  useEffect(() => {
    const interval = setInterval(() => {
      setFresh(prev => {
        const now = Date.now()
        const next = Object.fromEntries(Object.entries(prev).filter(([, expiry]) => expiry > now))
        return Object.keys(next).length === Object.keys(prev).length ? prev : next
      })
    }, 15000)
    return () => clearInterval(interval)
  }, [])

  useEffect(() => () => { if (bannerTimer.current) clearTimeout(bannerTimer.current); if (armTimer.current) clearTimeout(armTimer.current) }, [])

  const freshIds = Object.keys(fresh)
  const clearFresh = (id: string) => setFresh(prev => {
    if (!(id in prev)) return prev
    const next = { ...prev }
    delete next[id]
    return next
  })
  const focusNew = () => {
    const id = banner[0] ?? freshIds[0]
    const element = id ? cardRefs.current[id] : null
    element?.scrollIntoView({ behavior: animations ? 'smooth' : 'auto', block: 'center' })
    setBanner([])
  }

  return <div className={`kitchen-screen ${animations ? 'kds-animations' : ''}`} data-tour="cocina">
    <div className="page-heading compact-heading"><div><span className="eyebrow wine-text">PANTALLA DE PRODUCCIÓN</span><h2>Cocina</h2><p>Toca un artículo al terminarlo. «Todo listo» se confirma con un segundo toque.</p></div><div className="kitchen-tools"><button className={`sound-button ${sound ? 'sound-on' : ''}`} onClick={onToggleSound} aria-pressed={sound}><Bell size={17}/><span>{sound ? 'Aviso sonoro' : 'Activar aviso'}</span></button><button className={`sound-button ${animations ? 'sound-on' : ''}`} onClick={onToggleAnimations} aria-pressed={animations}><Sparkles size={17}/><span>{animations ? 'Animaciones' : 'Sin animaciones'}</span></button><button className="history-button" onClick={() => { setHistoryDate(''); setHistoryLimit(25); setShowHistory(true) }}><History size={17}/><span>Historial</span>{todayCount > 0 && <b>{todayCount}</b>}</button><button className="sound-button" aria-label={dark ? 'Cambiar a modo claro' : 'Cambiar a modo oscuro'} onClick={onToggleDark}>{dark ? <Sun size={17}/> : <Moon size={17}/>}<span>{dark ? 'Modo claro' : 'Modo oscuro'}</span></button></div></div>
    <div className="kitchen-toolbar"><div className="kitchen-status-line"><span className="area-chip"><ChefHat size={12}/> {pending} en preparación</span><span className={`area-chip ${ready > 0 ? 'done' : ''}`}><CheckCheck size={12}/> {ready} list{ready === 1 ? 'a' : 'as'}</span></div></div>
    {banner.length > 0 && <button className="kds-banner" onClick={focusNew}><Bell size={20}/><span><b>{banner.length} comanda{banner.length === 1 ? '' : 's'} nueva{banner.length === 1 ? '' : 's'}</b><small>Pulsa para ir a la comanda</small></span><ChevronDown size={22}/></button>}
    {!tickets.length ? <div className="large-empty kitchen-empty"><span><ChefHat size={22}/></span><h3>Pase despejado</h3><p>Las nuevas comandas aparecen aquí en cuanto se envían desde sala.</p></div> : <div className="kitchen-grid" data-tour="cocina-tickets">{tickets.map(order => {
      const isReady = order.status === 'ready'
      const totalSeconds = elapsedSeconds(order.createdAt, currentTime)
      const readySeconds = order.readyAt ? elapsedSeconds(order.readyAt, currentTime) : null
      const done = isReady ? order.items.length : order.items.filter(item => item.ready).length
      const barraItems = order.items.filter(item => itemArea(item, products) === 'barra')
      const cocinaItems = order.items.filter(item => itemArea(item, products) === 'cocina')
      const barraDone = barraItems.filter(item => item.ready).length
      const cocinaDone = cocinaItems.filter(item => item.ready).length
      const barraPending = barraItems.filter(item => !item.ready).length
      const cocinaPending = cocinaItems.filter(item => !item.ready).length
      const progress = Math.round(done / Math.max(1, order.items.length) * 100)
      const tone = isReady ? { text: 'rgb(120,170,132)', bg: 'rgba(123,175,138,.14)' } : clockTone(totalSeconds)
      return <article className={`kitchen-ticket ${isReady ? 'kitchen-ticket-ready' : ''} ${fresh[order.id] ? 'kitchen-ticket-new' : ''}`} key={order.id} ref={element => { cardRefs.current[order.id] = element }}>
        <header className="kitchen-ticket-head"><div className="kitchen-location">{fresh[order.id] && <span className="kds-new-badge">NUEVA</span>}<span className="kitchen-table">{order.location}</span><span className="kitchen-meta">{order.zone} <i/> {order.waiter}</span><span className="kitchen-sent">Enviado {sentTime(order.createdAt) || '—'}</span></div><div className="kitchen-clock" style={{ color: tone.text, backgroundColor: tone.bg }}>{isReady ? <CheckCheck size={18}/> : <Clock3 size={18}/>}<b>{isReady ? (readySeconds === null ? 'Listo' : `Listo · ${now ? formatClock(readySeconds) : '--:--'}`) : now ? formatClock(totalSeconds) : '--:--'}</b></div></header>
        <div className="ticket-progress"><span style={{ width: `${progress}%` }}/></div>
        <div className="kitchen-ticket-summary"><b>{isReady ? 'Ticket completo' : 'Comanda'}</b><span>{done}/{order.items.length} listos</span></div>
        {(barraItems.length > 0 || cocinaItems.length > 0) && <div className="area-progress">{barraItems.length > 0 && <span className={`area-chip ${barraDone === barraItems.length ? 'done' : ''}`}><Wine size={11}/> Barra {barraDone}/{barraItems.length}</span>}{cocinaItems.length > 0 && <span className={`area-chip ${cocinaDone === cocinaItems.length ? 'done' : ''}`}><ChefHat size={11}/> Cocina {cocinaDone}/{cocinaItems.length}</span>}</div>}
        {isReady ? <ul className="kitchen-items">{order.items.map(item => <li key={item.id} className="kitchen-item-done"><span className="kitchen-check"><Check size={18}/></span><span className="kitchen-item-copy"><b>{item.quantity}<i>×</i> {item.name}</b>{(item.modifiers.length > 0 || item.note) && <small>{[...item.modifiers, item.note].filter(Boolean).join(' · ')}</small>}</span></li>)}</ul> : <ul className="kitchen-items">{order.items.filter(item => !item.ready).map(item => <li key={item.id}><button className="kitchen-item-button" aria-label={`Marcar listo ${item.quantity} ${item.name}`} onClick={() => { clearFresh(order.id); onToggleItem(order, item) }}><span className="kitchen-check"/><span className="kitchen-item-copy"><b>{item.quantity}<i>×</i> {item.name}</b>{(item.modifiers.length > 0 || item.note) && <small>{[...item.modifiers, item.note].filter(Boolean).join(' · ')}</small>}</span></button></li>)}{done > 0 && <li className="kitchen-done-summary"><Check size={15}/><span>{done} de {order.items.length} listo{order.items.length === 1 ? '' : 's'}</span></li>}</ul>}
        <footer className="kitchen-ticket-actions">{isReady ? <button className="dispatch-button" onClick={() => { clearFresh(order.id); onServe(order) }}><PackageCheck size={18}/> Entregar y retirar del pase</button> : armedId === order.id ? <><button className="complete-button confirm-ready" onClick={() => { disarm(); clearFresh(order.id); onMarkReady(order) }}><CheckCheck size={18}/> Confirmar listo</button><button className="confirm-cancel" onClick={disarm}>Cancelar</button></> : <>{(barraPending > 0 || cocinaPending > 0) && <div className="area-actions">{barraPending > 0 && <button className="area-button area-barra" onClick={() => { clearFresh(order.id); onMarkArea(order, 'barra') }}><Wine size={15}/> Barra {barraDone}/{barraItems.length}</button>}{cocinaPending > 0 && <button className="area-button area-cocina" onClick={() => { clearFresh(order.id); onMarkArea(order, 'cocina') }}><ChefHat size={15}/> Cocina {cocinaDone}/{cocinaItems.length}</button>}</div>}<button className="complete-button" onClick={() => armReady(order.id)}><CheckCheck size={18}/> Todo listo</button></>}</footer>
      </article>
    })}</div>}
    {freshIds.length > 0 && banner.length === 0 && <button className="kds-new-pill" onClick={focusNew}><Bell size={16}/>{freshIds.length} nueva{freshIds.length === 1 ? '' : 's'} <ChevronDown size={16}/></button>}
    {showHistory && <div className="kds-history-overlay" role="dialog" aria-modal="true" aria-label="Historial de comandas" onClick={event => { if (event.target === event.currentTarget) setShowHistory(false) }}>
      <div className="kds-history-panel">
        <header className="kds-history-head"><div><span className="eyebrow">HISTORIAL</span><h3>Comandas entregadas</h3></div><button className="kds-history-close" aria-label="Cerrar historial" onClick={() => setShowHistory(false)}><X size={22}/></button></header>
        <div className="kds-history-filters" role="group" aria-label="Filtrar por fecha">
          <button className={activeDate === todayIso ? 'active' : ''} onClick={() => changeHistoryDate(todayIso)}>Hoy</button>
          <button className={activeDate === yesterdayIso ? 'active' : ''} onClick={() => changeHistoryDate(yesterdayIso)}>Ayer</button>
          <label className="kds-history-date"><Calendar size={18}/><input type="date" aria-label="Elegir fecha del historial" value={activeDate} max={todayIso} onChange={event => changeHistoryDate(event.target.value || todayIso)}/></label>
        </div>
        <div className="kds-history-list">
          {historyOrders.length === 0 ? <p className="kds-history-empty">{activeDate === todayIso ? 'Todavía no hay comandas entregadas hoy.' : 'No hay comandas en esa fecha.'}</p> : <>{historyOrders.slice(0, historyLimit).map(order => <div className="kds-history-msg" key={order.id}><div className="kds-history-time">{sentTime(order.createdAt).slice(0, 5)}</div><div className="kds-history-bubble"><div className="kds-history-bubble-head"><b>{order.location}</b><span>{order.zone} · {order.waiter}</span></div><ul>{order.items.map(item => <li key={item.id}><span>{item.quantity} × {item.name}</span>{item.modifiers.length > 0 && <small>{item.modifiers.join(' · ')}</small>}</li>)}</ul><div className="kds-history-status"><i/>{order.served ? 'Entregada' : 'Cerrada'}{order.servedAt ? ` · ${sentTime(order.servedAt).slice(0, 5)}` : ''}</div></div></div>)}
            {historyOrders.length > historyLimit ? <button className="kds-history-more" onClick={() => setHistoryLimit(limit => limit + 25)}><ChevronDown size={20}/><span>Cargar más comandas</span><small>Quedan {historyOrders.length - historyLimit}</small></button> : <p className="kds-history-end">{historyOrders.length} comanda{historyOrders.length === 1 ? '' : 's'} ese día</p>}
          </>}
        </div>
      </div>
    </div>}
  </div>
}
