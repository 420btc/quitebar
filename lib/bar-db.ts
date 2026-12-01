import { randomUUID } from 'node:crypto'
import { mkdir, readFile, rename, writeFile } from 'node:fs/promises'
import path from 'node:path'

export type Product = { id: string; name: string; category: string; price: number; available: boolean; taxRate?: number; stock?: number }
export type OrderItem = { id: string; productId: string; name: string; quantity: number; price: number; modifiers: string[]; note?: string; ready?: boolean; taxRate?: number }
export type Order = { id: string; location: string; zone: string; waiter: string; createdAt: string; readyAt?: string; servedAt?: string; served?: boolean; status: 'active' | 'ready' | 'bill'; items: OrderItem[]; ticketNumber?: number; closedAt?: string; payment?: string; cashReceived?: number; voided?: boolean }
export type Favorite = { name: string; usual: string[] }
export type WaiterUsage = { zones?: Record<string, number>; categories?: Record<string, number>; products?: Record<string, number>; favorites?: Record<string, number> }
export type WaiterPrefs = { zoneOrder: string[]; categoryOrder: string[]; extras: boolean; ticketFirst: boolean; usage?: WaiterUsage }
export type BarState = { updatedAt: string; products: Product[]; locations: string[]; favorites: Favorite[]; orders: Order[]; history: Order[]; prefs?: Record<string, WaiterPrefs>; favoritesSynced?: boolean; ticketSeq?: number }

const filePath = path.join(process.cwd(), 'data', 'bar-db.json')
const redisUrl = process.env.KV_REST_API_URL ?? process.env.UPSTASH_REDIS_REST_URL
const redisToken = process.env.KV_REST_API_TOKEN ?? process.env.UPSTASH_REDIS_REST_TOKEN
const redisKey = process.env.BAR_DB_KEY ?? 'quitebar:state'
const useRedis = Boolean(redisUrl && redisToken)
export const storageMode: 'redis' | 'file' = useRedis ? 'redis' : 'file'
const lockKey = `${redisKey}:lock`
const lockTtlSeconds = 10
function assertStorage() {
  if (!useRedis && process.env.VERCEL) throw new Error('Falta configurar Upstash Redis (KV_REST_API_URL y KV_REST_API_TOKEN) en producción.')
}
async function acquireLock(token: string): Promise<boolean> {
  for (let attempt = 0; attempt < 50; attempt++) {
    const result = await redisCommand(['SET', lockKey, token, 'NX', 'EX', String(lockTtlSeconds)])
    if (result === 'OK') return true
    await new Promise(resolve => setTimeout(resolve, 60 + Math.random() * 80))
  }
  return false
}
async function releaseLock(token: string) {
  try {
    const current = await redisCommand(['GET', lockKey])
    if (current === token) await redisCommand(['DEL', lockKey])
  } catch {}
}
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
  ['Churro','Churros',0],['Blanca','Tostadas',1.3],['Tostada','Tostadas',1.5],
  ['Pitufo pollo','Pitufos',3.5],['York a la catalana','Pitufos',3.2],['Pitufo patata','Pitufos',3],['Aceite y tomate','Pitufos',2.8],['Pitufo lomo','Pitufos',3.8],['Mixto','Pitufos',3.5],
]
const locations = [...Array.from({length:10},(_,i)=>`S${i+1}`),...Array.from({length:10},(_,i)=>`T${i+1}`),'Terraza General',...Array.from({length:6},(_,i)=>`B${i+1}`),'Barra']
const seedFavorites: Favorite[] = [{name:'Cantaora',usual:['Mitad','Pitufo pollo']},{name:'Prada',usual:['Café con leche','Tostada']},{name:'Malaguitas',usual:['Sombra','Ración de churros']}]
export function seedState(): BarState {
  return {updatedAt:new Date().toISOString(),products:menuSeed.map(([name,category,price])=>({id:name.toLowerCase().replace(/[^a-z0-9]+/g,'-'),name,category,price,available:true,taxRate:name==='Caña'?0.21:0.1})),locations,favorites:seedFavorites.map(f=>({...f,usual:[...f.usual]})),orders:[],history:[],prefs:{}}
}
function normalizeState(state: BarState): BarState {
  return {
    ...state,
    products: (state.products ?? []).map(product => ({ ...product, taxRate: product.taxRate ?? 0.1 })),
    locations: state.locations ?? locations,
    favorites: state.favorites ?? seedFavorites.map(f=>({...f,usual:[...f.usual]})),
    orders: state.orders ?? [],
    history: state.history ?? [],
  }
}
const tableLike=/^(?:s|t|b)\s*\d+$|^terraza(?:\s+general)?$|^barra$|^llevar$|^sin mesa$|^importado$/i
export function deriveFavorites(orders:Order[]):Favorite[]{
  const places=new Map<string,Map<string,number>>()
  for(const order of orders){
    const place=(order.location??'').trim()
    if(!place||tableLike.test(place))continue
    const counts=places.get(place)??new Map<string,number>()
    for(const item of order.items??[]){
      const name=item.name?.trim()
      if(!name)continue
      counts.set(name,(counts.get(name)??0)+(item.quantity||1))
    }
    places.set(place,counts)
  }
  return [...places.entries()].map(([name,counts])=>({name,usual:[...counts.entries()].sort((a,b)=>b[1]-a[1]).map(([product])=>product).slice(0,3)}))
}
export function mergeFavorites(current:Favorite[]|undefined,incoming:Favorite[]):Favorite[]{
  const list=[...(current??[])]
  for(const favorite of incoming){
    const index=list.findIndex(entry=>entry.name.toLowerCase()===favorite.name.toLowerCase())
    if(index<0){list.push(favorite);continue}
    const merged=[...list[index].usual]
    for(const product of favorite.usual)if(!merged.includes(product))merged.push(product)
    list[index]={...list[index],usual:merged.slice(0,5)}
  }
  return list
}
let writeQueue = Promise.resolve()
async function loadState(): Promise<BarState | null> {
  assertStorage()
  if (useRedis) {
    const stored = await redisCommand(['GET', redisKey])
    return typeof stored === 'string' ? normalizeState(JSON.parse(stored) as BarState) : null
  }
  try { return normalizeState(JSON.parse(await readFile(filePath,'utf8')) as BarState) }
  catch { return null }
}
async function writeDirect(state: BarState): Promise<void> {
  assertStorage()
  const next = { ...state, updatedAt: new Date().toISOString() }
  if (useRedis) { await redisCommand(['SET', redisKey, JSON.stringify(next)]); return }
  await mkdir(path.dirname(filePath),{recursive:true})
  const temp=`${filePath}.tmp`
  await writeFile(temp,JSON.stringify(next,null,2),'utf8')
  await rename(temp,filePath)
}
export async function readState(): Promise<BarState> {
  const stored = await loadState()
  if (!stored) {
    const state = seedState()
    await writeDirect(state)
    return state
  }
  if (!stored.favoritesSynced) {
    const discovered = deriveFavorites([...stored.history, ...stored.orders])
    const merged = mergeFavorites(stored.favorites, discovered)
    const next = { ...stored, favorites: merged.length ? merged : seedFavorites.map(f=>({...f,usual:[...f.usual]})), favoritesSynced: true }
    await writeDirect(next)
    return next
  }
  return stored
}
export async function writeState(state: BarState): Promise<void> {
  const task=writeQueue.then(()=>writeDirect(state));writeQueue=task.catch(()=>{});await task
}
export async function updateState(mutator:(state:BarState)=>BarState|void): Promise<BarState> {
  if (useRedis) {
    const token = randomUUID()
    if (!await acquireLock(token)) throw new Error('El sistema está ocupado. Inténtalo de nuevo.')
    try {
      const state = (await loadState()) ?? seedState()
      const next = mutator(state) ?? state
      await writeDirect(next)
    } finally {
      await releaseLock(token)
    }
    return readState()
  }
  const task=writeQueue.then(async()=>{const state=(await loadState())??seedState();const next=mutator(state)??state;await writeDirect(next)});writeQueue=task.catch(()=>{});await task;return readState()
}
