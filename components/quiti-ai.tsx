'use client'

import { useEffect, useRef, useState, type PointerEvent as ReactPointerEvent } from 'react'
import { Send, Sparkles, Trash2, X } from 'lucide-react'

type Message = { role: 'user' | 'assistant'; content: string }
type Props = { waiter: string; view: string; zone: string; selected: string }

const STORAGE_KEY = 'quiti-chat-v1'
const suggestions = ['¿Qué comandas hay ahora?', '¿Qué mesa lleva más tiempo?', 'Resumen de ventas de hoy', 'Marca lista la comanda de la S2']
const assistantMessage = (content: string): Message => ({ role: 'assistant', content })

export function QuitiAi({ waiter, view, zone, selected }: Props) {
  const [open, setOpen] = useState(false)
  const [hidden, setHidden] = useState(false)
  const [holding, setHolding] = useState(false)
  const [closeMode, setCloseMode] = useState(false)
  const [overClose, setOverClose] = useState(false)
  const [messages, setMessages] = useState<Message[]>([])
  const [input, setInput] = useState('')
  const [loading, setLoading] = useState(false)
  const [aiError, setAiError] = useState(false)
  const [loadedKey, setLoadedKey] = useState<string | null>(null)
  const chatRef = useRef<HTMLDivElement>(null)
  const inputRef = useRef<HTMLTextAreaElement>(null)
  const holdTimer = useRef<ReturnType<typeof setTimeout> | null>(null)
  const longPressed = useRef(false)
  const closeRef = useRef<HTMLSpanElement>(null)
  const storageKey = `${STORAGE_KEY}:${waiter}`

  useEffect(() => () => { if (holdTimer.current) clearTimeout(holdTimer.current) }, [])

  useEffect(() => {
    let alive = true
    const check = async () => {
      try {
        const response = await fetch('/api/assistant', { cache: 'no-store' })
        const payload = await response.json().catch(() => null) as { ok?: boolean } | null
        if (alive) setAiError(!payload?.ok)
      } catch {
        if (alive) setAiError(true)
      }
    }
    void check()
    return () => { alive = false }
  }, [open])

  useEffect(() => {
    setLoadedKey(null)
    try {
      const stored = localStorage.getItem(storageKey)
      if (!stored) { setMessages([]); setLoadedKey(storageKey); return }
      const parsed = JSON.parse(stored) as Message[]
      setMessages(Array.isArray(parsed) ? parsed.filter(message => message.content?.trim()).slice(-40) : [])
    } catch {}
    setLoadedKey(storageKey)
  }, [storageKey])

  useEffect(() => {
    if (loadedKey !== storageKey) return
    try {
      localStorage.setItem(storageKey, JSON.stringify(messages.filter(message => message.content.trim()).slice(-40)))
    } catch {}
  }, [messages, storageKey, loadedKey])

  useEffect(() => {
    if (chatRef.current) chatRef.current.scrollTop = chatRef.current.scrollHeight
  }, [messages, loading, open])

  useEffect(() => {
    if (!open) return
    const timer = setTimeout(() => inputRef.current?.focus(), 120)
    const onKey = (event: KeyboardEvent) => { if (event.key === 'Escape') setOpen(false) }
    window.addEventListener('keydown', onKey)
    return () => { clearTimeout(timer); window.removeEventListener('keydown', onKey) }
  }, [open])

  const send = async (text: string) => {
    const content = text.trim()
    if (!content || loading) return
    const userMessage: Message = { role: 'user', content }
    const history: Message[] = [...messages.filter(message => message.content.trim()), userMessage].slice(-30)
    setMessages([...history, assistantMessage('')])
    setInput('')
    setLoading(true)
    try {
      const response = await fetch('/api/assistant', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ messages: history, context: { waiter, view, zone, selected } }),
      })
      if (!response.ok || !response.body) {
        const payload = await response.json().catch(() => null) as { error?: string } | null
        setAiError(true)
        setMessages([...history, assistantMessage(`⚠️ ${payload?.error ?? 'Quiti no pudo responder ahora mismo.'}`)])
        return
      }
      const reader = response.body.getReader()
      const decoder = new TextDecoder()
      let answer = ''
      while (true) {
        const { done, value } = await reader.read()
        if (done) break
        answer += decoder.decode(value, { stream: true })
        const partial = answer
        setMessages([...history, assistantMessage(partial)])
      }
      if (!answer.trim()) {
        setAiError(true)
        setMessages([...history, assistantMessage('No he recibido respuesta. Inténtalo otra vez.')])
      } else {
        setAiError(false)
      }
    } catch {
      setAiError(true)
      setMessages([...history, assistantMessage('⚠️ No se pudo conectar con Quiti. Revisa la conexión.')])
    } finally {
      setLoading(false)
    }
  }

  const reset = () => {
    setMessages([])
    setInput('')
    try { localStorage.removeItem(storageKey) } catch {}
  }

  const clearHold = () => {
    if (holdTimer.current) { clearTimeout(holdTimer.current); holdTimer.current = null }
  }

  const isOverClose = (event: ReactPointerEvent) => {
    const rect = closeRef.current?.getBoundingClientRect()
    if (!rect) return false
    return event.clientX >= rect.left && event.clientX <= rect.right && event.clientY >= rect.top && event.clientY <= rect.bottom
  }

  const startHold = (event: ReactPointerEvent<HTMLButtonElement>) => {
    if ((event.target as HTMLElement).closest('.quiti-fab-x')) return
    longPressed.current = false
    setOverClose(false)
    clearHold()
    try { event.currentTarget.setPointerCapture(event.pointerId) } catch {}
    holdTimer.current = setTimeout(() => {
      longPressed.current = true
      setHolding(true)
      setCloseMode(true)
      try { navigator.vibrate?.(18) } catch {}
    }, 2000)
  }

  const moveHold = (event: ReactPointerEvent<HTMLButtonElement>) => {
    if (!holding) return
    setOverClose(isOverClose(event))
  }

  const endHold = (event: ReactPointerEvent<HTMLButtonElement>) => {
    clearHold()
    if (!holding) return
    if (isOverClose(event)) {
      setOpen(false)
      setHidden(true)
      setCloseMode(false)
    } else {
      setCloseMode(true)
    }
    setHolding(false)
    setOverClose(false)
  }

  const dismiss = () => {
    setOpen(false)
    setHidden(true)
    setCloseMode(false)
    setHolding(false)
    setOverClose(false)
    clearHold()
  }

  const cancelHold = () => {
    clearHold()
    setHolding(false)
    setOverClose(false)
    longPressed.current = false
  }

  return <>
    {!open && !hidden && <button
      className={`quiti-fab${holding ? ' is-holding' : ''}${aiError ? ' is-error' : ''}`}
      onPointerDown={startHold}
      onPointerMove={moveHold}
      onPointerUp={endHold}
      onPointerCancel={cancelHold}
      onContextMenu={event => event.preventDefault()}
      onClick={() => {
        if (longPressed.current) { longPressed.current = false; return }
        setCloseMode(false)
        setHolding(false)
        setOverClose(false)
        setOpen(true)
      }}
      aria-label="Abrir Quiti AI"
      title={aiError ? 'Quiti AI · IA no disponible (revisa la clave o el saldo)' : 'Quiti AI · mantén pulsado 2 s para quitarlo'}
    >
      <Sparkles size={18}/>
      {(holding || closeMode) && <span
        ref={closeRef}
        className={`quiti-fab-x${overClose ? ' is-over' : ''}`}
        role="button"
        aria-label="Quitar Quiti AI"
        onClick={event => { event.stopPropagation(); dismiss() }}
      ><X size={14}/></span>}
    </button>}
    {open && <section className="quiti-panel" aria-label="Quiti AI, asistente del Quite">
      <header className="quiti-head">
        <span className={`quiti-dot${aiError ? ' is-error' : ''}`}/>
        <div><b>Quiti AI</b><small>{aiError ? 'IA no disponible · revisa clave o saldo' : 'Asistente del Quite · en directo'}</small></div>
        <div className="quiti-head-actions">
          <button onClick={reset} aria-label="Nueva conversación" title="Nueva conversación"><Trash2 size={16}/></button>
          <button onClick={() => setOpen(false)} aria-label="Cerrar Quiti AI" title="Cerrar"><X size={18}/></button>
        </div>
      </header>
      <div className="quiti-chat" ref={chatRef}>
        {messages.length === 0 && <p className="quiti-hint">Hola {waiter}. Soy Quiti. Puedo mirar comandas, mesas, carta, ventas o hacer cambios sencillos. Pregúntame lo que necesites.</p>}
        {messages.map((message, index) => message.content.trim() ? <div key={index} className={`quiti-msg ${message.role}`}>{message.content}</div> : message.role === 'assistant' && loading && index === messages.length - 1 ? <div key={index} className="quiti-msg assistant"><span className="quiti-typing"><i/><i/><i/></span></div> : null)}
      </div>
      {messages.length === 0 && <div className="quiti-suggestions">{suggestions.map(suggestion => <button key={suggestion} onClick={() => void send(suggestion)}>{suggestion}</button>)}</div>}
      <form className="quiti-form" onSubmit={event => { event.preventDefault(); void send(input) }}>
        <textarea ref={inputRef} aria-label="Mensaje para Quiti" placeholder="Pide ayuda a Quiti…" value={input} rows={1} onChange={event => setInput(event.target.value)} onKeyDown={event => { if (event.key === 'Enter' && !event.shiftKey) { event.preventDefault(); void send(input) } }}/>
        <button type="submit" disabled={!input.trim() || loading} aria-label="Enviar mensaje"><Send size={18}/></button>
      </form>
    </section>}
  </>
}
