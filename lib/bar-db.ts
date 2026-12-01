import { mkdir, readFile, rename, writeFile } from 'node:fs/promises'
import path from 'node:path'

export type Product = { id: string; name: string; category: string; price: number; available: boolean }
export type OrderItem = { id: string; productId: string; name: string; quantity: number; price: number; modifiers: string[]; note?: string; ready?: boolean }
export type Order = { id: string; location: string; zone: string; waiter: string; createdAt: string; readyAt?: string; servedAt?: string; served?: boolean; status: 'active' | 'ready' | 'bill'; items: OrderItem[] }
export type Favorite = { name: string; usual: string[] }
export type WaiterPrefs = { zoneOrder: string[]; categoryOrder: string[]; extras: boolean; ticketFirst: boolean }
export type BarState = { updatedAt: string; products: Product[]; locations: string[]; favorites: Favorite[]; orders: Order[]; history: Order[]; prefs?: Record<string, WaiterPrefs> }

const filePath = path.join(process.cwd(), 'data', 'bar-db.json')
const redisUrl = process.env.KV_REST_API_URL ?? process.env.UPSTASH_REDIS_REST_URL
const redisToken = process.env.KV_REST_API_TOKEN ?? process.env.UPSTASH_REDIS_REST_TOKEN
const redisKey = process.env.BAR_DB_KEY ?? 'quitebar:state'
const useRedis = Boolean(redisUrl && redisToken)
async function redisCommand(command: string[]): Promise<unknown> {
  const response = await fetch(redisUrl!, {
    method: 'POST',
    headers: { Authorization: `Bearer ${redisToken}`, 'Content-Type': 'application/json' },
    body: JSON.stringify(command),
    cache: 'no-store',
  })
  const payload = await response.json() as { result?: unknown; error?: string }
  if (!response.ok || payload.error) throw new Error(payload.error ?? `Upstash ${response.status}`)
  return payload.result ?? null
}
const menuSeed: Array<[string, string, number]> = [
  ['Mitad','Cafés',1.4],['Sombra','Cafés',1.4],['Nube','Cafés',1.4],['Corto','Cafés',1.3],['Solo','Cafés',1.3],['Café con leche','Cafés',1.5],['Cola Cao','Cafés',1.8],['Choco','Cafés',2.2],['Manzanilla','Cafés',1.3],['Poleo','Cafés',1.3],
  ['Caña','Bebidas',1.8],['Sin alcohol','Bebidas',1.8],['AQ Naranja','Bebidas',2],['Agua','Bebidas',1.4],['Agua con gas','Bebidas',1.8],['Zumo','Bebidas',2.2],
  ['Ración de churros','Churros',3],['Fritos','Churros',3.5],['Blanca','Tostadas',1.3],['Tostada','Tostadas',1.5],
  ['Pitufo pollo','Pitufos',3.5],['York a la catalana','Pitufos',3.2],['Pitufo patata','Pitufos',3],['Aceite y tomate','Pitufos',2.8],['Pitufo lomo','Pitufos',3.8],['Mixto','Pitufos',3.5],
]
const locations = [...Array.from({length:10},(_,i)=>`S${i+1}`),...Array.from({length:10},(_,i)=>`T${i+1}`),'Terraza General',...Array.from({length:6},(_,i)=>`B${i+1}`),'Barra']
export function seedState(): BarState {
  return {updatedAt:new Date().toISOString(),products:menuSeed.map(([name,category,price])=>({id:name.toLowerCase().replace(/[^a-z0-9]+/g,'-'),name,category,price,available:true})),locations,favorites:[{name:'Cantaora',usual:['Mitad','Pitufo pollo']},{name:'Prada',usual:['Café con leche','Tostada']},{name:'Malaguitas',usual:['Sombra','Ración de churros']}],orders:[],history:[],prefs:{}}
}
let writeQueue = Promise.resolve()
async function loadState(): Promise<BarState | null> {
  if (useRedis) {
    const stored = await redisCommand(['GET', redisKey])
    return typeof stored === 'string' ? JSON.parse(stored) as BarState : null
  }
  try { return JSON.parse(await readFile(filePath,'utf8')) as BarState }
  catch { return null }
}
async function writeDirect(state: BarState): Promise<void> {
  const next = { ...state, updatedAt: new Date().toISOString() }
  if (useRedis) { await redisCommand(['SET', redisKey, JSON.stringify(next)]); return }
  await mkdir(path.dirname(filePath),{recursive:true})
  const temp=`${filePath}.tmp`
  await writeFile(temp,JSON.stringify(next,null,2),'utf8')
  await rename(temp,filePath)
}
export async function readState(): Promise<BarState> {
  const stored = await loadState()
  if (stored) return stored
  const state = seedState()
  await writeDirect(state)
  return state
}
export async function writeState(state: BarState): Promise<void> {
  const task=writeQueue.then(()=>writeDirect(state));writeQueue=task.catch(()=>{});await task
}
export async function updateState(mutator:(state:BarState)=>BarState|void): Promise<BarState> {
  const task=writeQueue.then(async()=>{const state=(await loadState())??seedState();const next=mutator(state)??state;await writeDirect(next)});writeQueue=task.catch(()=>{});await task;return readState()
}
