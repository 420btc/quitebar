'use client'

import { useState } from 'react'
import { KeyRound, User } from 'lucide-react'

type Props = { onSuccess: (session: { name: string; role: 'staff' | 'admin' }) => void }

export function LoginScreen({ onSuccess }: Props) {
  const [name, setName] = useState('')
  const [pin, setPin] = useState('')
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)

  const submit = async (event: React.FormEvent) => {
    event.preventDefault()
    if (!name.trim() || !pin.trim()) return setError('Escribe tu nombre y el PIN')
    setLoading(true)
    setError('')
    try {
      const response = await fetch('/api/session', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ name: name.trim(), pin: pin.trim() }) })
      const result = await response.json() as { name?: string; role?: 'staff' | 'admin'; error?: string }
      if (!response.ok || !result.name || !result.role) return setError(result.error ?? 'No se pudo entrar')
      onSuccess({ name: result.name, role: result.role })
    } catch {
      setError('No se pudo conectar con el servidor')
    } finally {
      setLoading(false)
    }
  }

  return <main className="login-shell">
    <form className="login-card" onSubmit={submit}>
      <span className="brand-mark">Q</span>
      <h1>El Quite</h1>
      <p>Entra con tu nombre y tu PIN de trabajo.</p>
      <label className="login-field"><User size={18}/><input aria-label="Tu nombre" placeholder="Tu nombre" value={name} onChange={event => { setName(event.target.value); setError('') }} autoComplete="username" autoFocus/></label>
      <label className="login-field"><KeyRound size={18}/><input aria-label="PIN" placeholder="PIN" value={pin} onChange={event => { setPin(event.target.value.replace(/\D/g, '').slice(0, 6)); setError('') }} inputMode="numeric" type="password" autoComplete="current-password"/></label>
      {error && <small className="login-error">{error}</small>}
      <button className="login-submit" disabled={loading}>{loading ? 'Entrando…' : 'Entrar'}</button>
      <small className="login-note">Si no recuerdas el PIN, pídeselo a gerencia.</small>
    </form>
  </main>
}
