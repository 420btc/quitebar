'use client'

import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Activity, Armchair, BarChart3, Bell, BookOpen, Check, ChefHat, ChevronDown, ChevronLeft, ChevronRight, ChevronUp, CircleDollarSign, Coffee, Croissant, Download, FileUp, Heart, LayoutGrid, LogOut, Martini, Moon, Pencil, Play, Plus, Receipt as ReceiptIcon, Sandwich, Search, Send, Settings2, Sun, Trash2, Umbrella, Upload, Utensils, Wine, X } from 'lucide-react'
import type { BarState, Favorite, Order, OrderItem, Product, WaiterPrefs, WaiterUsage } from '@/lib/bar-db'
import { LoginScreen } from '@/components/login-screen'
import { PaymentModal } from '@/components/payment-modal'
import type { Session } from '@/lib/session'
import { KitchenScreen } from '@/components/kitchen-screen'
import { SalesChart, type ChartMetric } from '@/components/sales-chart'
import { WhatsAppImportReview } from '@/components/whatsapp-import-review'
import { TicketHistory } from '@/components/ticket-history'
import { ReceiptModal } from '@/components/receipt'
import { QuitiAi } from '@/components/quiti-ai'

type View='Sala / TPV'|'Barra y cocina'|'Carta'|'Tickets'|'Estadísticas'|'Tutorial'|'Importar WhatsApp'
const views:View[]=['Sala / TPV','Barra y cocina','Carta','Tickets','Estadísticas','Tutorial']
const viewLabels:Record<View,string>={'Sala / TPV':'Comandas','Barra y cocina':'Cocina','Carta':'Carta','Tickets':'Tickets','Estadísticas':'Resumen','Tutorial':'Tutorial','Importar WhatsApp':'Importar'}
const icons=[LayoutGrid,ChefHat,Utensils,ReceiptIcon,BarChart3,BookOpen]
const modifiers=['Frío','Del tiempo','Caliente','Doble','XL','Descafeinado','Sin lactosa','Sacarina','Para llevar','Catalana','Solo aceite','Aceite y tomate']
const categories=['Todo','Cafés','Bebidas','Churros','Pitufos','Tostadas']
const hiddenComandaProducts=['ración de churros','fritos']
const zones=[{name:'Salón',icon:Armchair},{name:'Terraza',icon:Umbrella},{name:'Barra',icon:Martini},{name:'Habituales',icon:Heart}]
const defaultPrefs:WaiterPrefs={zoneOrder:['Salón','Terraza','Barra','Habituales'],categoryOrder:['Todo','Cafés','Bebidas','Churros','Pitufos','Tostadas'],extras:true,ticketFirst:false,usage:{}}
function CategoryIcon({category,size=18}:{category:string;size?:number}){
 if(category==='Cafés')return <Coffee size={size}/>
 if(category==='Bebidas')return <Wine size={size}/>
 if(category==='Churros')return <Croissant size={size}/>
 if(category==='Tostadas')return <Sandwich size={size}/>
 return <Utensils size={size}/>
}
const categoryColors:Record<string,string>={'Cafés':'#e6b183','Bebidas':'#a8cbf2','Churros':'#f3d87a','Pitufos':'#a6d8b6','Tostadas':'#f0a89c','Otros':'#c3beb7'}
const chartPalette=['#8c2f43','#b0435a','#d46a7d','#e79aa8','#f2c6cf','#e3a7b3']
function sameDay(a:Date,b:Date){return a.getFullYear()===b.getFullYear()&&a.getMonth()===b.getMonth()&&a.getDate()===b.getDate()}
function isoLocalDay(date:Date){return `${date.getFullYear()}-${String(date.getMonth()+1).padStart(2,'0')}-${String(date.getDate()).padStart(2,'0')}`}
function startOfDay(date:Date){const result=new Date(date);result.setHours(0,0,0,0);return result}
function addDays(date:Date,days:number){const result=new Date(date);result.setDate(result.getDate()+days);return result}
type ChartType='Línea'|'Área'|'Barras'
type Granularity='5 min'|'10 min'|'15 min'|'30 min'|'Hora'|'Día'|'Semana'|'Mes'|'Trimestre'|'Año'
const statsPresets=['Hoy','Ayer','Últimos 7 días','Este mes','Mes pasado','Todo'] as const
function granularitiesForRange(days:number):Granularity[]{if(days<=1)return['5 min','10 min','15 min','30 min','Hora'];if(days<=7)return['Hora','Día','Semana'];if(days<=62)return['Día','Semana','Mes'];if(days<=400)return['Semana','Mes','Trimestre'];return['Mes','Trimestre','Año']}
const weekdayOptions=[[1,'L','Lunes'],[2,'M','Martes'],[3,'X','Miércoles'],[4,'J','Jueves'],[5,'V','Viernes'],[6,'S','Sábado'],[0,'D','Domingo']] as const
function DonutChart({parts}:{parts:{name:string;qty:number;color:string}[]}){
 const total=parts.reduce((sum,part)=>sum+part.qty,0)
 const circumference=2*Math.PI*52
 let offset=0
 return <div className="donut-wrap">
  <svg viewBox="0 0 140 140" className="donut" role="img" aria-label="Distribución por categoría">
   <circle cx="70" cy="70" r="52" className="donut-track"/>
   {parts.map(part=>{const length=(part.qty/Math.max(1,total))*circumference;const dash=`${length} ${circumference-length}`;const circle=<circle key={part.name} cx="70" cy="70" r="52" fill="none" stroke={part.color} strokeWidth="18" strokeDasharray={dash} strokeDashoffset={-offset} transform="rotate(-90 70 70)"/>;offset+=length;return circle})}
   <text x="70" y="66" textAnchor="middle" className="donut-total">{total}</text>
   <text x="70" y="86" textAnchor="middle" className="donut-label">unidades</text>
  </svg>
  <ul className="donut-legend">{parts.map(part=><li key={part.name}><i style={{background:part.color}}/><span>{part.name}</span><b>{part.qty}</b></li>)}</ul>
 </div>
}
function MiniDonut({percent}:{percent:number}){
 const radius=24
 const circumference=2*Math.PI*radius
 const length=Math.max(0,Math.min(1,percent))*circumference
 return <div className="mini-donut">
  <svg viewBox="0 0 60 60" aria-hidden="true">
   <circle cx="30" cy="30" r={radius} className="mini-track"/>
   <circle cx="30" cy="30" r={radius} fill="none" stroke="#d46a7d" strokeWidth="7" strokeLinecap="round" strokeDasharray={`${length} ${circumference-length}`} transform="rotate(-90 30 30)"/>
  </svg>
  <b>{Math.round(percent*100)}%</b>
 </div>
}
function Sparkline({values}:{values:number[]}){
 const width=220,height=48,pad=3
 const max=Math.max(1,...values)
 const step=values.length>1?(width-pad*2)/(values.length-1):0
 const points=values.map((value,index)=>({x:pad+index*step,y:height-pad-(value/max)*(height-pad*2)}))
 const line=points.map((point,index)=>`${index===0?'M':'L'}${point.x.toFixed(1)} ${point.y.toFixed(1)}`).join(' ')
 const area=points.length?`M${points[0].x.toFixed(1)} ${height} ${points.map(point=>`L${point.x.toFixed(1)} ${point.y.toFixed(1)}`).join(' ')} L${points[points.length-1].x.toFixed(1)} ${height} Z`:''
 return <svg className="spark" viewBox={`0 0 ${width} ${height}`} preserveAspectRatio="none" aria-hidden="true">
  {area&&<path d={area} fill="#d46a7d" opacity=".14"/>}
  <path d={line} fill="none" stroke="#d46a7d" strokeWidth="2.5" strokeLinejoin="round" strokeLinecap="round"/>
 </svg>
}
function FavoriteRow({favorite,onSave,onDelete}:{favorite:Favorite;onSave:(name:string)=>void;onDelete:(name:string)=>void}){
 const [name,setName]=useState(favorite.name)
 const dirty=name.trim()!==favorite.name
 return <div className="favorite-row">
  <input aria-label={`Nombre de ${favorite.name}`} value={name} onChange={event=>setName(event.target.value)}/>
  <div className="favorite-row-actions">
   <button className="favorite-save" disabled={!dirty||!name.trim()} onClick={()=>onSave(name.trim())}><Check size={16}/> Guardar</button>
   <button className="favorite-delete" aria-label={`Eliminar ${favorite.name}`} title="Eliminar habitual" onClick={()=>onDelete(favorite.name)}><Trash2 size={16}/></button>
  </div>
 </div>
}
const starter:BarState={updatedAt:'',products:[],locations:[],favorites:[],orders:[],history:[]}
type TourStep={view:View;zone?:string;target:string;fallback?:string;title:string;text:string}
const tourSteps:TourStep[]=[
 {view:'Sala / TPV',zone:'Salón',target:'[data-tour="zonas"]',title:'Elige la zona',text:'Empieza aquí: Salón, Terraza, Barra o tus clientes Habituales. Toca una zona y verás sus mesas al momento.'},
 {view:'Sala / TPV',zone:'Salón',target:'[data-tour="mesas"]',title:'Toca la mesa',text:'Cada color indica el estado: libre, en marcha, lista o cuenta. Al tocar una mesa la vista baja sola hasta la toma de comanda.'},
 {view:'Sala / TPV',zone:'Salón',target:'[data-tour="comanda"]',title:'Añade productos',text:'Cada toque suma un producto al ticket. Arriba eliges categoría o buscas. Los extras y la nota rápida son opcionales.'},
 {view:'Sala / TPV',zone:'Salón',target:'[data-tour="ticket"]',title:'Revisa y envía',text:'En el ticket ajustas cantidades y ves el total. Pulsa «Enviar a cocina». En el móvil también tienes el botón verde flotante para no bajar.'},
 {view:'Sala / TPV',zone:'Habituales',target:'[data-tour="habituales"]',title:'Clientes de siempre',text:'Aquí están los motes y sus pedidos de siempre. Desliza la ruleta y toca un nombre para lanzar su comanda en un solo gesto.'},
 {view:'Barra y cocina',target:'[data-tour="cocina-tickets"]',fallback:'[data-tour="cocina"]',title:'Todo en una sola lista',text:'Cada ticket muestra Barra y Cocina. Toca un artículo al terminarlo y pulsa «Todo listo» dos veces para confirmar. Cuando está listo, se retira del pase con un toque.'},
 {view:'Carta',target:'[data-tour="carta"]',title:'La carta',text:'Activa o marca como agotado cualquier producto al momento. Todo el equipo lo verá al instante en sus pantallas.'},
 {view:'Estadísticas',target:'[data-tour="resumen"]',title:'El resumen',text:'Ventas, productos y equipo. Cambia el periodo y la temporalidad para analizar la gráfica con detalle.'},
 {view:'Sala / TPV',target:'[data-tour="mas"]',fallback:'[data-tour="mas-escritorio"]',title:'Más opciones',text:'Aquí eliges camarero, cambias entre modo claro y oscuro, descargas copias de seguridad e importas chats de WhatsApp.'}
]
const sampleChat=`24/11/26, 8:41 - Rosi Merle: S4\nP ac caliente\nP mixto ac\nCafes\n\n24/11/26, 8:47 - Camarero barra: BARRA\n2 CHURROS\n\n24/11/26, 8:53 - Camarero sala: 6 S\nP. YORK PLANCHA QUESO BLANCO CATALANA\n\n01/12/26, 9:18 - Rosi Merle: S7\n2 mitad frío\n1 sombra\n\n2 churros\n1 pitufo pollo\n\n01/12/26, 9:25 - Camarero sala: CANTAORA\n1 nube\n1 pitufo york catalana`
function money(n:number){return new Intl.NumberFormat('es-ES',{style:'currency',currency:'EUR'}).format(n)}
function cleanId(s:string){return s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'')}
type ImportSummary={messagesAnalyzed:number;ordersFound:number;discardedMessages:number;needsReview:number;failedBatches?:number}
type ParsedOrder=Order & {rawWaiter:string;confidence:number;note:string|null;sourceMessage:string}
function parseChat(text:string, products:Product[]):(Order & {rawWaiter:string})[]{
 const marker=/(?<=\n)(?=\d{1,2}[/.]\d{1,2}[/.]\d{2,4},?\s+\d{1,2}:\d{2}\s+-)/g
 const blocks=text.replace(/\r/g,'').split(marker).filter(x=>x.trim())
 const senders=[...new Set(blocks.map(block=>block.match(/^\s*\d{1,2}[/.]\d{1,2}[/.]\d{2,4},?\s+\d{1,2}:\d{2}\s+-\s+([^:]+):/)?.[1]?.trim()).filter((value):value is string=>Boolean(value)&&!/^~/.test(value!)))]
 const aliases=new Map(senders.map((sender,index)=>[sender,`Camarero ${index+1}`]))
 return blocks.map((block,index)=>{const lines=block.split('\n').map(x=>x.trim()).filter(Boolean);const header=lines.shift()??'';const parts=header.match(/\d{1,2}[/.]\d{1,2}[/.]\d{2,4},?\s+(\d{1,2}:\d{2})\s+-\s+([^:]+):\s*(.*)/);const rawWaiter=parts?.[2]?.trim()||'Importado';const dateParts=header.match(/^\s*(\d{1,2})[/.](\d{1,2})[/.](\d{2,4}),?\s+(\d{1,2}):(\d{2})/);const dateYear=Number(dateParts?.[3]||2026);const createdAt=dateParts?new Date(dateYear<100?2000+dateYear:dateYear,Number(dateParts[2])-1,Number(dateParts[1]),Number(dateParts[4]),Number(dateParts[5])).toISOString():new Date().toISOString();const headText=(parts?.[3]||'').trim();const body=[...(headText?[headText]:[]),...lines].filter(line=>!/(se elimin[oó] este mensaje|te a[nñ]adi[oó]|cre[oó] el grupo|te a[nñ]adi[oó])/i.test(line));const isPlace=(value:string)=>{const v=value.trim();const menuLine=/^(?:mitad|mita|sombra|nube|corto|solo|cafe(?:s| con leche)?|cafw|churros?|colacao|cola cao|choco|manzanilla|poleo|agua|ca[nñ]a|zumo|p(?:\.|\s)+|pitufo\b|pulga\b|mollete\b|integral\b|tostada?\b|york\b)/i.test(v);return /^(?:s\s*\d+|t\s*\d+|\d+\s*s|barra|llevar|terraza(?:\s+general)?|sal[oó]n)$/i.test(v)||(!menuLine&&!/^\d/.test(v)&&(/^[A-ZÁÉÍÓÚÑ\s.-]+$/.test(v)||/^[A-ZÁÉÍÓÚÑ][a-záéíóúñ]+$/.test(v)))};const first=body[0]||'Sin mesa';const location=isPlace(first)?first.replace(/^(\d+)\s*S$/i,'S$1').replace(/^(S|T)\s+(\d+)$/i,'$1$2').replace(/\s+/g,' ').trim():first;const orderLines=isPlace(first)?body.slice(1):body;const items:OrderItem[]=orderLines.map(line=>{const qtyMatch=line.match(/^(\d+(?:\/\d+)?)\s*/);const quantity=Math.max(1,Number(qtyMatch?.[1].split('/')[0]||1));const text=line.replace(/^\d+(?:\/\d+)?\s*/,'').trim();const normalized=text.replace(/^p(?:\.|\s)+/i,'Pitufo ').replace(/^p\s*\(t\)$/i,'Pitufo tomate').replace(/churross?/i,'churros').replace(/cafw/i,'Café con leche').replace(/^caf[eé]s?$/i,'Café con leche').replace(/^mita$/i,'Mitad');const product=products.find(p=>normalized.toLowerCase().includes(p.name.toLowerCase())||p.name.toLowerCase().includes(normalized.toLowerCase()))??products.find(p=>p.name.toLowerCase().includes(normalized.toLowerCase().replace(/s$/,'')));return {id:`imp-${index}-${cleanId(text)}`,productId:product?.id??cleanId(normalized),name:product?.name??normalized,quantity,price:product?.price??0,modifiers:[...( /fr[ií]o/i.test(text)?['Frío']:[]),...( /xl/i.test(text)?['XL']:[]),...( /doble/i.test(text)?['Doble']:[]),...( /llevar/i.test(text)?['Para llevar']:[]),...( /catalana/i.test(text)?['Catalana']:[])]}}).filter(i=>i.name);return {id:`import-${Date.now()}-${index}`,location,zone:/^s\s*\d/i.test(location)?'Salón':/^t\s*\d|terraza/i.test(location)?'Terraza':/^b\s*a?rra|barra|llevar/i.test(location)?'Barra':'Habituales',waiter:aliases.get(rawWaiter)||'Camarero 1',rawWaiter,createdAt,status:'bill' as const,items}}).filter(o=>o.items.length)
}

export function TpvApp(){
 const [data,setData]=useState<BarState>(starter);const [clock,setClock]=useState(Date.now());const previousOrderIds=useRef<string[]>([]);const [view,setView]=useState<View>('Sala / TPV');const [zone,setZone]=useState('Salón');const [selected,setSelected]=useState('S1');const [waiter,setWaiter]=useState('Topete');const [category,setCategory]=useState('Todo');const [query,setQuery]=useState('');const [cart,setCart]=useState<OrderItem[]>([]);const [mods,setMods]=useState<string[]>([]);const [note,setNote]=useState('');const [dark,setDark]=useState(true);const [toast,setToast]=useState('');const [importText,setImportText]=useState('');const [imported,setImported]=useState<ParsedOrder[]>([]);const [importStep,setImportStep]=useState(1);const [reviewTab,setReviewTab]=useState('Comandas');const [importMode,setImportMode]=useState<'merge'|'replace'|'favorites'>('merge');const [analysisSummary,setAnalysisSummary]=useState<ImportSummary|null>(null);const [isAnalyzing,setIsAnalyzing]=useState(false);const [analysisError,setAnalysisError]=useState('');const [toolsOpen,setToolsOpen]=useState(false);const [sound,setSound]=useState(false);const [kitchenAnimations,setKitchenAnimations]=useState(true);const [search,setSearch]=useState('');const [prefsOpen,setPrefsOpen]=useState(false);const [statsPeriod,setStatsPeriod]=useState('Hoy');const [chartType,setChartType]=useState<ChartType>('Línea');const [chartMetric,setChartMetric]=useState<ChartMetric>('Euros');const [statsGranularity,setStatsGranularity]=useState<Granularity>('15 min');const [productSort,setProductSort]=useState<'Unidades'|'Ingresos'>('Unidades');const [favoriteQuery,setFavoriteQuery]=useState('');const [manageFavorites,setManageFavorites]=useState(false);const [restoring,setRestoring]=useState(false);const [tourActive,setTourActive]=useState(false);const [tourStep,setTourStep]=useState(0);const [spot,setSpot]=useState<{top:number;left:number;width:number;height:number}|null>(null);const [tourTipAbove,setTourTipAbove]=useState(false);const [receiptOrder,setReceiptOrder]=useState<Order|null>(null)
 const [regularExpanded,setRegularExpanded]=useState(false)
 const [session,setSession]=useState<Session|null|undefined>(undefined)
 const [billOrder,setBillOrder]=useState<Order|null>(null)
 const [billing,setBilling]=useState(false)
 const [newTable,setNewTable]=useState('')
 const [authRequired,setAuthRequired]=useState(true)
 const [statsFrom,setStatsFrom]=useState(()=>isoLocalDay(new Date()))
 const [statsTo,setStatsTo]=useState(()=>isoLocalDay(new Date()))
 const [statsWeekdays,setStatsWeekdays]=useState<number[]>([])
 const [peakHours,setPeakHours]=useState(false)
 const [sessionError,setSessionError]=useState(false)
 const isAdmin=session?.role==='admin'
 const refresh=useCallback(async()=>{try{const r=await fetch('/api/state',{cache:'no-store'});if(r.status===401){setSession(null);return}if(r.status===503){const payload=await r.json().catch(()=>null) as {error?:string}|null;setToast(payload?.error??'No se pudo cargar el estado');return}if(!r.ok)return;const next=await r.json() as BarState;setData(old=>old.updatedAt===next.updatedAt?old:next)}catch{}},[])
 useEffect(()=>{let alive=true;setSessionError(false);fetch('/api/session',{cache:'no-store'}).then(response=>response.json()).then((result:{authenticated?:boolean;authRequired?:boolean;session?:Session|null})=>{if(!alive)return;setAuthRequired(result?.authRequired!==false);setSession(result?.authenticated&&result.session?result.session:null)}).catch(()=>{if(alive)setSessionError(true)});return()=>{alive=false}},[])
 useEffect(()=>{if(!session)return;void refresh();const id=setInterval(()=>void refresh(),2000);return()=>clearInterval(id)},[session,refresh])
 useEffect(()=>{if(session?.name&&session.name!=='Equipo')setWaiter(session.name)},[session])
 useEffect(()=>{if('serviceWorker' in navigator)void navigator.serviceWorker.register('/sw.js').catch(()=>{})},[])
 useEffect(()=>{const timer=setInterval(()=>setClock(Date.now()),30000);return()=>clearInterval(timer)},[])
 useEffect(()=>{const current=data.orders.map(order=>order.id);const added=current.some(id=>!previousOrderIds.current.includes(id));if(sound&&added&&previousOrderIds.current.length){try{const context=new AudioContext();const oscillator=context.createOscillator();const gain=context.createGain();oscillator.connect(gain);gain.connect(context.destination);oscillator.frequency.value=680;gain.gain.value=.035;oscillator.start();oscillator.stop(context.currentTime+.18)}catch{}}previousOrderIds.current=current},[data.orders,sound])
 useEffect(()=>{const saved=sessionStorage.getItem('quite-waiter');if(saved)setWaiter(saved)},[])
 useEffect(()=>{try{const saved=localStorage.getItem('quite-kitchen-animations');if(saved!==null){setKitchenAnimations(saved==='1');return}}catch{}if(typeof window!=='undefined'&&window.matchMedia('(prefers-reduced-motion: reduce)').matches)setKitchenAnimations(false)},[])
 useEffect(()=>{if(!toast)return;const id=setTimeout(()=>setToast(''),2200);return()=>clearTimeout(id)},[toast])
 const send=async(path:string,method:string,body:unknown)=>{const response=await fetch(path,{method,headers:{'Content-Type':'application/json'},body:JSON.stringify(body)});if(!response.ok){let message='No se pudo guardar';try{const payload=await response.json() as {error?:string};if(payload?.error)message=payload.error}catch{}throw new Error(message)}const next=await response.json() as BarState;setData(next);return next}
 const currentOrder=data.orders.find(o=>o.location===selected)
 const savedPrefs=data.prefs?.[waiter]
 const usage:WaiterUsage=savedPrefs?.usage??{}
 const availableProducts=useMemo(()=>{const productUsage=usage.products??{};return data.products.filter(p=>p.available&&!hiddenComandaProducts.includes(p.name.toLowerCase())&&(category==='Todo'||p.category===category)&&p.name.toLowerCase().includes(query.toLowerCase())).sort((a,b)=>(productUsage[b.id]??0)-(productUsage[a.id]??0))},[data.products,category,query,usage.products])
 const waiterPrefs={...defaultPrefs,...(data.prefs?.[waiter]??{})}
 const churroProduct=data.products.find(product=>product.id==='churro'||product.name.toLowerCase()==='churro')
 const favoriteUsage=usage.favorites??{}
 const favoriteOrders=useMemo(()=>{const map:Record<string,number>={};for(const order of [...data.orders,...data.history]){if(order.voided)continue;map[order.location]=(map[order.location]??0)+1}return map},[data.orders,data.history])
 const sortedFavorites=[...data.favorites].sort((a,b)=>(favoriteUsage[b.name]??0)-(favoriteUsage[a.name]??0)||a.name.localeCompare(b.name,'es'))
 const rankedFavorites=[...data.favorites].sort((a,b)=>(favoriteOrders[b.name]??0)-(favoriteOrders[a.name]??0)||(favoriteUsage[b.name]??0)-(favoriteUsage[a.name]??0)||b.usual.length-a.usual.length||a.name.localeCompare(b.name,'es'))
 const visibleFavorites=sortedFavorites.filter(favorite=>{const term=favoriteQuery.trim().toLowerCase();return !term||favorite.name.toLowerCase().includes(term)||favorite.usual.some(product=>product.toLowerCase().includes(term))})
 const wheelRef=useRef<HTMLDivElement|null>(null)
 const wheelFrame=useRef(0)
 const menuPanelRef=useRef<HTMLElement|null>(null)
 const ticketFooterRef=useRef<HTMLDivElement|null>(null)
 const [footerVisible,setFooterVisible]=useState(false)
 const [wheelIndex,setWheelIndex]=useState(0)
 const favoritesKey=visibleFavorites.map(favorite=>favorite.name).join('|')
 const updateWheel=useCallback(()=>{
  const box=wheelRef.current
  if(!box)return
  const boxRect=box.getBoundingClientRect()
  const cards=Array.from(box.children) as HTMLElement[]
  let closest=0,min=Number.POSITIVE_INFINITY
  cards.forEach((card,index)=>{
   const rect=card.getBoundingClientRect()
   const distance=Math.abs(rect.left-boxRect.left-16)
   if(distance<min){min=distance;closest=index}
   const visibleWidth=Math.max(0,Math.min(rect.right,boxRect.right)-Math.max(rect.left,boxRect.left))
   const cut=1-visibleWidth/Math.max(1,rect.width)
   const ratio=Math.min(1,Math.max(0,(cut-.04)*2.4))
   card.style.filter=`blur(${(ratio*5).toFixed(2)}px)`
   card.style.opacity=String(1-ratio*.5)
   card.style.transform=`scale(${1-ratio*.06})`
  })
  setWheelIndex(closest)
 },[])
 useEffect(()=>{
  const box=wheelRef.current
  if(!box)return
  const handle=()=>{if(wheelFrame.current)return;wheelFrame.current=requestAnimationFrame(()=>{wheelFrame.current=0;updateWheel()})}
  handle()
  box.addEventListener('scroll',handle,{passive:true})
  window.addEventListener('resize',handle)
  return ()=>{box.removeEventListener('scroll',handle);window.removeEventListener('resize',handle);if(wheelFrame.current)cancelAnimationFrame(wheelFrame.current)}
 },[updateWheel,favoritesKey,manageFavorites])
 useEffect(()=>{
  const footer=ticketFooterRef.current
  if(!footer)return
  const observer=new IntersectionObserver(entries=>setFooterVisible(entries[0]?.isIntersecting??false),{rootMargin:'0px 0px -72px 0px',threshold:.35})
  observer.observe(footer)
  return ()=>observer.disconnect()
 },[view])
 const computeSpot=useCallback((element:HTMLElement)=>{
  const pad=8
  const rect=element.getBoundingClientRect()
  const maxHeight=window.innerHeight*.55
  const height=Math.min(rect.height,maxHeight)
  const top=Math.min(Math.max(rect.top,pad),window.innerHeight-height-pad)
  setTourTipAbove(top+height>window.innerHeight-240)
  setSpot({top:Math.max(top-pad,6),left:Math.max(rect.left-pad,6),width:Math.min(rect.width+pad*2,window.innerWidth-12),height:height+pad*2})
 },[])
 useEffect(()=>{
  if(!tourActive)return
  const step=tourSteps[tourStep]
  if(!step)return
  setView(step.view)
  if(step.zone)setZone(step.zone)
  let timeout:ReturnType<typeof setTimeout>
  const frame=requestAnimationFrame(()=>requestAnimationFrame(()=>{
   const primary=document.querySelector(step.target) as HTMLElement|null
   const element=primary&&primary.offsetParent!==null?primary:(step.fallback?document.querySelector(step.fallback) as HTMLElement|null:null)
   if(!element||element.offsetParent===null){setSpot(null);return}
   element.scrollIntoView({behavior:'smooth',block:'center',inline:'nearest'})
   timeout=setTimeout(()=>computeSpot(element),380)
  }))
  return ()=>{cancelAnimationFrame(frame);clearTimeout(timeout)}
 },[tourActive,tourStep,computeSpot])
 useEffect(()=>{
  if(!tourActive)return
  let frame=0
  const update=()=>{
   if(frame)return
   frame=requestAnimationFrame(()=>{
    frame=0
    const step=tourSteps[tourStep]
    if(!step)return
    const primary=document.querySelector(step.target) as HTMLElement|null
    const element=primary&&primary.offsetParent!==null?primary:(step.fallback?document.querySelector(step.fallback) as HTMLElement|null:null)
    if(element&&element.offsetParent!==null)computeSpot(element)
   })
  }
  window.addEventListener('scroll',update,{passive:true})
  window.addEventListener('resize',update)
  return ()=>{window.removeEventListener('scroll',update);window.removeEventListener('resize',update);if(frame)cancelAnimationFrame(frame)}
 },[tourActive,tourStep,computeSpot])
 const startTour=()=>{setToolsOpen(false);setTourStep(0);setTourActive(true)}
 const endTour=()=>{setTourActive(false);setSpot(null)}
 const goTour=(delta:number)=>setTourStep(step=>Math.min(tourSteps.length-1,Math.max(0,step+delta)))
 const scrollToCard=(index:number)=>{
  const box=wheelRef.current
  if(!box)return
  const cards=Array.from(box.children) as HTMLElement[]
  const card=cards[Math.min(cards.length-1,Math.max(0,index))]
  if(!card)return
  const left=card.getBoundingClientRect().left-box.getBoundingClientRect().left+box.scrollLeft-16
  box.scrollTo({left,behavior:'smooth'})
 }
 const turnWheel=(direction:number)=>scrollToCard(wheelIndex+direction)
 const zoneUsage=usage.zones??{}
 const orderedZones=[...waiterPrefs.zoneOrder,...zones.map(z=>z.name).filter(name=>!waiterPrefs.zoneOrder.includes(name))].sort((a,b)=>(zoneUsage[b]??0)-(zoneUsage[a]??0)).map(name=>zones.find(z=>z.name===name)).filter((z):z is typeof zones[number]=>Boolean(z))
 const categoryUsage=usage.categories??{}
 const orderedCategories=[...waiterPrefs.categoryOrder.filter(c=>categories.includes(c)),...categories.filter(c=>!waiterPrefs.categoryOrder.includes(c))].sort((a,b)=>(categoryUsage[b]??0)-(categoryUsage[a]??0))
 const flash=(message:string)=>setToast(message)
 const selectLocation=(loc:string)=>{setSelected(loc);setCart([]);setMods([]);setNote('');if(typeof window!=='undefined'&&window.matchMedia('(max-width:760px)').matches)requestAnimationFrame(()=>{const panel=menuPanelRef.current;if(!panel)return;window.scrollTo({top:panel.getBoundingClientRect().top+window.scrollY-78,behavior:'smooth'})})}
 const addProduct=(product:Product)=>{trackUsage('products',product.id);setCart(old=>[...old,{id:`${Date.now()}-${Math.random()}`,productId:product.id,name:product.name,quantity:1,price:product.price,modifiers:[...mods],note:note||undefined,taxRate:product.taxRate??0.1}]);setMods([]);setNote('')}
 const addProductQuantity=(product:Product,quantity:number)=>{trackUsage('products',product.id);setCart(old=>{const plain=old.findIndex(item=>item.productId===product.id&&item.price===product.price&&item.modifiers.length===0&&!item.note);if(plain>=0&&mods.length===0&&!note){const next=[...old];next[plain]={...next[plain],quantity:next[plain].quantity+quantity};return next}return [...old,{id:`${Date.now()}-${Math.random()}`,productId:product.id,name:product.name,quantity,price:product.price,modifiers:[...mods],note:note||undefined,taxRate:product.taxRate??0.1}]});setMods([]);setNote('')}
 const addChurros=async(quantity:number)=>{const product=churroProduct??{id:'churro',name:'Churro',category:'Churros',price:0,available:true};if(!churroProduct){try{await send('/api/menu','PATCH',product)}catch{flash('No se pudo crear el churro')}}addProductQuantity(product,quantity)}
 const saveChurroPrice=async(value:number)=>{if(!Number.isFinite(value)||value<0)return;const product=churroProduct??{id:'churro',name:'Churro',category:'Churros',price:value,available:true};if(churroProduct&&churroProduct.price===value)return;try{await send('/api/menu','PATCH',{...product,price:value})}catch{flash('No se pudo guardar el precio del churro')}}
 const adjust=(id:string,delta:number)=>setCart(old=>old.map(i=>i.id===id?{...i,quantity:i.quantity+delta}:i).filter(i=>i.quantity>0))
 const submitOrder=async()=>{if(!cart.length)return;try{const id=typeof crypto!=='undefined'&&'randomUUID' in crypto?crypto.randomUUID():`order-${Date.now()}-${Math.random().toString(36).slice(2)}`;await send('/api/orders','POST',{id,location:selected,zone,waiter,createdAt:new Date().toISOString(),status:'active',items:cart});setCart([]);flash(`Comanda enviada · ${selected}`)}catch(error){flash(error instanceof Error?error.message:'No se pudo enviar la comanda')}}
 const actionOrder=async(order:Order,action:'ready'|'serve'|'bill')=>{if(action==='bill'){setBillOrder(order);return}try{await send('/api/orders','PATCH',{id:order.id,action});flash(action==='ready'?'Ticket listo · temporizador detenido':'Ticket retirado del pase')}catch{flash('No se pudo actualizar')}}
 const confirmBill=async(payment:string,cashReceived?:number)=>{if(!billOrder)return;setBilling(true);try{const next=await send('/api/orders','PATCH',{id:billOrder.id,action:'bill',payment,cashReceived});const closed=next.history.find(entry=>entry.id===billOrder.id);setBillOrder(null);if(closed)setReceiptOrder(closed);flash(`Cuenta cerrada · ${payment}`)}catch(error){flash(error instanceof Error?error.message:'No se pudo cerrar la cuenta')}finally{setBilling(false)}}
 const reopenOrder=async(order:Order)=>{try{await send('/api/orders','PATCH',{id:order.id,action:'reopen'});setReceiptOrder(null);flash('Ticket reabierto · vuelve a la comanda')}catch{flash('No se pudo reabrir. Solo gerencia puede hacerlo.')}}
 const logout=async()=>{try{await fetch('/api/session',{method:'DELETE'})}catch{}setSession(null);setCart([])}
 const toggleItemReady=async(order:Order,item:OrderItem)=>{try{await send('/api/orders','PATCH',{id:order.id,action:'item',itemId:item.id,ready:!item.ready})}catch{flash('No se pudo actualizar el artículo')}}
 const markArea=async(order:Order,area:'barra'|'cocina')=>{try{await send('/api/orders','PATCH',{id:order.id,action:'area',area});flash(area==='barra'?'Barra marcada como lista':'Cocina marcada como lista')}catch{flash('No se pudo actualizar el área')}}
 const toggleSound=()=>{const enabled=!sound;setSound(enabled);if(enabled){try{const context=new AudioContext();const oscillator=context.createOscillator();const gain=context.createGain();oscillator.connect(gain);gain.connect(context.destination);oscillator.frequency.value=720;gain.gain.value=.035;oscillator.start();oscillator.stop(context.currentTime+.14)}catch{}}}
 const toggleKitchenAnimations=()=>{const next=!kitchenAnimations;setKitchenAnimations(next);try{localStorage.setItem('quite-kitchen-animations',next?'1':'0')}catch{}}
 const createFavorite=async(name:string)=>{const trimmed=name.trim();if(!trimmed)return;try{await send('/api/favorites','PATCH',{original:trimmed,favorite:{name:trimmed,usual:[]}});flash(`${trimmed} añadido a habituales`)}catch{flash('No se pudo añadir el habitual')}}
 const saveFavorite=async(name:string,usual:string[],original:string)=>{try{await send('/api/favorites','PATCH',{original,favorite:{name,usual}});flash('Habitual guardado')}catch{flash('No se pudo guardar el habitual')}}
 const deleteFavorite=async(name:string)=>{if(!window.confirm(`¿Eliminar a ${name} de habituales?`))return;try{await send('/api/favorites','DELETE',{name});flash('Habitual eliminado')}catch{flash('No se pudo eliminar')}}
 const exportBackup=async()=>{try{const response=await fetch('/api/state',{cache:'no-store'});if(!response.ok)throw new Error('No se pudo leer');const blob=await response.blob();const url=URL.createObjectURL(blob);const link=document.createElement('a');link.href=url;link.download=`quitebar-${new Date().toISOString().slice(0,10)}.json`;document.body.appendChild(link);link.click();link.remove();URL.revokeObjectURL(url);flash('Copia descargada')}catch{flash('No se pudo descargar la copia')}}
 const importBackup=async(file:File)=>{if(!window.confirm('Se reemplazarán TODOS los datos de esta instalación por los de la copia. ¿Continuar?'))return;setRestoring(true);try{const parsed=JSON.parse(await file.text()) as BarState;const response=await fetch('/api/backup',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(parsed)});if(!response.ok)throw new Error('No se pudo restaurar');setData(await response.json() as BarState);flash('Datos restaurados desde la copia')}catch{flash('La copia no es válida')}finally{setRestoring(false)}}
 const startFavorite=(name:string,usual:string[])=>{trackUsage('favorites',name);selectLocation(name);setZone('Habituales');const items=usual.map(p=>data.products.find(x=>x.name===p)).filter(Boolean) as Product[];setCart(items.map((p,i)=>({id:`${Date.now()}-${i}`,productId:p.id,name:p.name,quantity:1,price:p.price,modifiers:[],taxRate:p.taxRate??0.1})));setView('Sala / TPV')}
 const toggleAvailable=async(p:Product)=>{try{await send('/api/menu','PATCH',{...p,available:!p.available})}catch{flash('No se pudo guardar')}}
 const toggleTax=async(p:Product)=>{try{await send('/api/menu','PATCH',{...p,taxRate:(p.taxRate??0.1)===0.21?0.1:0.21});flash('IVA actualizado')}catch{flash('No se pudo guardar el IVA')}}
 const setStock=async(p:Product)=>{const value=window.prompt(`Stock de ${p.name} (vacío = ilimitado)`,typeof p.stock==='number'?String(p.stock):'');if(value===null)return;const trimmed=value.trim();if(trimmed&&(!Number.isFinite(Number(trimmed))||Number(trimmed)<0)){flash('Cantidad no válida');return}try{await send('/api/menu','PATCH',{...p,stock:trimmed===''?undefined:Number(trimmed)});flash('Stock actualizado')}catch{flash('No se pudo guardar el stock')}}
 const addTable=async()=>{const name=newTable.trim();if(!name)return;if(!/^[stb]/i.test(name)&&!['barra','terraza general'].includes(name.toLowerCase())){flash('Empieza por S, T o B para asignar zona');return}if(data.locations.some(loc=>loc.toLowerCase()===name.toLowerCase())){flash('Esa mesa ya existe');return}try{await send('/api/tables','PATCH',{locations:[...data.locations,name]});setNewTable('');flash('Mesa añadida')}catch{flash('No se pudo añadir la mesa')}}
 const removeTable=async(loc:string)=>{if(data.orders.some(order=>order.location===loc)){flash('Esa mesa tiene una comanda abierta');return}if(!window.confirm(`¿Eliminar ${loc}?`))return;try{await send('/api/tables','PATCH',{locations:data.locations.filter(entry=>entry!==loc)});flash('Mesa eliminada')}catch{flash('No se pudo eliminar la mesa')}}
 const savePrefs=async(next:WaiterPrefs)=>{setData(old=>({...old,prefs:{...(old.prefs??{}),[waiter]:next}}));try{await send('/api/prefs','PATCH',{waiter,prefs:next})}catch{flash('No se pudieron guardar los ajustes')}}
 const trackUsage=(kind:keyof WaiterUsage,key:string)=>{const current=waiterPrefs.usage??{};const bucket=current[kind]??{};void savePrefs({...waiterPrefs,usage:{...current,[kind]:{...bucket,[key]:(bucket[key]??0)+1}}})}
 const moveZone=(index:number,delta:number)=>{const list=[...waiterPrefs.zoneOrder];const target=index+delta;if(target<0||target>=list.length)return;[list[index],list[target]]=[list[target],list[index]];void savePrefs({...waiterPrefs,zoneOrder:list,usage:{...waiterPrefs.usage,zones:{}}})}
 const moveCategory=(index:number,delta:number)=>{const list=[...waiterPrefs.categoryOrder];const target=index+delta;if(target<0||target>=list.length)return;[list[index],list[target]]=[list[target],list[index]];void savePrefs({...waiterPrefs,categoryOrder:list,usage:{...waiterPrefs.usage,categories:{}}})}
 const resetPrefs=()=>void savePrefs({...defaultPrefs,zoneOrder:[...defaultPrefs.zoneOrder],categoryOrder:[...defaultPrefs.categoryOrder],usage:{}})
 const parseImport=async()=>{setIsAnalyzing(true);setAnalysisError('');try{const response=await fetch('/api/analyze-whatsapp',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({text:importText,products:data.products.map(({name,category})=>({name,category}))})});const result=await response.json() as {error?:string;orders?:Array<{sourceMessageIds:number[];sourceMessage:string;sender:string|null;createdAt:string|null;location:string|null;items:Array<{name:string;quantity:number;matchedProduct:string|null}>;confidence:number;note:string|null}>;summary?:ImportSummary};if(!response.ok||!result.orders||!result.summary)throw new Error(result.error||'No se pudo analizar el chat');const orders:ParsedOrder[]=result.orders.map((order,index)=>{const rawWaiter=order.sender||'No identificado';return{id:`wa-ai-${Date.now()}-${index}`,location:order.location||'Sin mesa',zone:'Importado',waiter:rawWaiter,createdAt:order.createdAt&&!Number.isNaN(Date.parse(order.createdAt))?new Date(order.createdAt).toISOString():new Date().toISOString(),status:'active',items:order.items.map((item,itemIndex)=>{const product=item.matchedProduct?data.products.find(candidate=>candidate.name===item.matchedProduct):undefined;return{id:`wa-ai-${Date.now()}-${index}-${itemIndex}`,productId:product?.id||'',name:product?.name||item.name,quantity:item.quantity,price:product?.price||0,modifiers:[],taxRate:product?.taxRate??0.1}}),rawWaiter,confidence:order.confidence,note:order.note,sourceMessage:order.sourceMessage}});setImported(orders);setAnalysisSummary(result.summary);setImportStep(2)}catch(error){setAnalysisError(error instanceof Error?error.message:'No se pudo analizar el chat')}finally{setIsAnalyzing(false)}}
 const confirmImport=async()=>{try{await send('/api/import-whatsapp','POST',{orders:imported.map(({rawWaiter,confidence,note,sourceMessage,...order})=>order),products:[],mode:importMode});setImportStep(3);flash(importMode==='favorites'?'Habituales importados':'Historial importado')}catch{flash('No se pudo importar')}}
 const total=(items:OrderItem[])=>items.reduce((sum,i)=>sum+i.price*i.quantity,0)
 const groupedCart=cart.reduce<Record<string,OrderItem[]>>((acc,item)=>{const cat=data.products.find(p=>p.id===item.productId)?.category??'Bebidas';const group=['Pitufos','Churros','Tostadas'].includes(cat)?'Plancha y desayunos':'Cafetería y bebidas';(acc[group]??=[]).push(item);return acc},{})
 const statsDayCount=(()=>{if(!statsFrom||!statsTo)return 9999;const from=new Date(`${statsFrom}T00:00:00`);const to=new Date(`${statsTo}T00:00:00`);return Math.max(1,Math.round((to.getTime()-from.getTime())/86_400_000)+1)})()
 const statsGranularityOptions=granularitiesForRange(statsDayCount)
 const statsOrders=data.history.filter(order=>{if(order.voided)return false;const date=new Date(order.closedAt??order.createdAt);if(Number.isNaN(date.getTime()))return false;const day=isoLocalDay(date);if(statsFrom&&day<statsFrom)return false;if(statsTo&&day>statsTo)return false;if(statsWeekdays.length&&!statsWeekdays.includes(date.getDay()))return false;return true})
 const statsRangeLabel=(()=>{const format=(iso:string)=>new Date(`${iso}T00:00:00`).toLocaleDateString('es-ES',{day:'2-digit',month:'short',year:'numeric'});if(statsFrom&&statsTo)return `${format(statsFrom)} → ${format(statsTo)}`;if(statsFrom)return `Desde ${format(statsFrom)}`;if(statsTo)return `Hasta ${format(statsTo)}`;return 'Histórico completo'})()
 const revenue=statsOrders.reduce((sum,order)=>sum+total(order.items),0)
 const avg=statsOrders.length?revenue/statsOrders.length:0
 const productStats=(()=>{const map=new Map<string,{name:string;category:string;qty:number;revenue:number;hours:Record<number,number>}>();for(const order of statsOrders){const hour=new Date(order.createdAt).getHours();for(const item of order.items){const category=data.products.find(product=>product.id===item.productId)?.category??'Otros';const entry=map.get(item.name)??{name:item.name,category,qty:0,revenue:0,hours:{}};entry.qty+=item.quantity;entry.revenue+=item.price*item.quantity;entry.hours[hour]=(entry.hours[hour]??0)+item.quantity;map.set(item.name,entry)}}return [...map.values()].map(entry=>{const best=Object.entries(entry.hours).sort((a,b)=>b[1]-a[1])[0];return{...entry,bestHour:best?Number(best[0]):null}}).sort((a,b)=>b.qty-a.qty)})()
 const totalUnits=productStats.reduce((sum,entry)=>sum+entry.qty,0)
 const displayProducts=[...productStats].sort((a,b)=>productSort==='Ingresos'?b.revenue-a.revenue:b.qty-a.qty).slice(0,12)
 const categoryStats=(()=>{const map=new Map<string,number>();for(const entry of productStats)map.set(entry.category,(map.get(entry.category)??0)+entry.qty);return [...map.entries()].map(([name,qty],index)=>({name,qty,color:chartPalette[index%chartPalette.length]??chartPalette[0]})).sort((a,b)=>b.qty-a.qty)})()
 const waiterStats=(()=>{const map=new Map<string,{orders:number;revenue:number}>();for(const order of statsOrders){const entry=map.get(order.waiter)??{orders:0,revenue:0};entry.orders+=1;entry.revenue+=total(order.items);map.set(order.waiter,entry)}return [...map.entries()].map(([name,value])=>({name,...value})).sort((a,b)=>b.revenue-a.revenue)})()
 const chartData=(()=>{
  const sum=(list:Order[])=>chartMetric==='Euros'?list.reduce((value,order)=>value+total(order.items),0):chartMetric==='Personas'?list.length:list.reduce((value,order)=>value+order.items.reduce((qty,item)=>qty+item.quantity,0),0)
  const sortedOrders=[...statsOrders].sort((a,b)=>new Date(a.closedAt??a.createdAt).getTime()-new Date(b.closedAt??b.createdAt).getTime())
  const firstTime=sortedOrders.length?new Date(sortedOrders[0].closedAt??sortedOrders[0].createdAt):new Date()
  const lastTime=sortedOrders.length?new Date(sortedOrders[sortedOrders.length-1].closedAt??sortedOrders[sortedOrders.length-1].createdAt):new Date()
  const rangeStart=statsFrom?new Date(`${statsFrom}T00:00:00`):firstTime
  const rangeEnd=statsTo?new Date(`${statsTo}T23:59:59`):lastTime
  const minuteStep=statsGranularity==='5 min'?5:statsGranularity==='10 min'?10:statsGranularity==='15 min'?15:statsGranularity==='30 min'?30:0
  if(minuteStep){
   const hourStart=peakHours?6:7
   const hourEnd=peakHours?14:24
   return Array.from({length:Math.floor((hourEnd*60-hourStart*60)/minuteStep)},(_,i)=>hourStart*60+i*minuteStep).map(from=>{const hour=Math.floor(from/60);const minute=from%60;return{label:`${String(hour).padStart(2,'0')}:${String(minute).padStart(2,'0')}`,value:sum(statsOrders.filter(order=>{const date=new Date(order.closedAt??order.createdAt);const minutes=date.getHours()*60+date.getMinutes();return minutes>=from&&minutes<from+minuteStep}))}})
  }
  if(statsGranularity==='Hora'){
   const hourStart=peakHours?6:7
   const hourCount=peakHours?8:17
   return Array.from({length:hourCount},(_,i)=>i+hourStart).map(hour=>({label:`${hour}h`,value:sum(statsOrders.filter(order=>new Date(order.closedAt??order.createdAt).getHours()===hour))}))
  }
  if(statsGranularity==='Día'){
   const days:Date[]=[]
   let cursor=startOfDay(rangeStart)
   const last=startOfDay(rangeEnd)
   while(cursor<=last&&days.length<370){days.push(new Date(cursor));cursor=addDays(cursor,1)}
   if(!days.length)days.push(startOfDay(lastTime))
   return days.map(day=>({label:`${day.getDate()}/${day.getMonth()+1}`,value:sum(statsOrders.filter(order=>sameDay(new Date(order.closedAt??order.createdAt),day)))}))
  }
  if(statsGranularity==='Semana'){
   const monday=(date:Date)=>{const result=startOfDay(date);const offset=(result.getDay()+6)%7;return addDays(result,-offset)}
   const firstWeek=monday(rangeStart)
   const lastWeek=monday(rangeEnd)
   const weeks:Date[]=[]
   let cursor=firstWeek
   while(cursor<=lastWeek&&weeks.length<80){weeks.push(new Date(cursor));cursor=addDays(cursor,7)}
   if(!weeks.length)weeks.push(lastWeek)
   return weeks.map(weekStart=>{const weekEnd=addDays(weekStart,7);return{label:`${weekStart.getDate()}/${weekStart.getMonth()+1}`,value:sum(statsOrders.filter(order=>{const date=new Date(order.closedAt??order.createdAt);return date>=weekStart&&date<weekEnd}))}})
  }
  if(statsGranularity==='Trimestre'){
   const quarterStart=(date:Date)=>new Date(date.getFullYear(),Math.floor(date.getMonth()/3)*3,1)
   const firstQuarter=quarterStart(rangeStart)
   const lastQuarter=quarterStart(rangeEnd)
   const quarters:Date[]=[]
   let cursor=firstQuarter
   while(cursor<=lastQuarter&&quarters.length<40){quarters.push(new Date(cursor));cursor=new Date(cursor.getFullYear(),cursor.getMonth()+3,1)}
   if(!quarters.length)quarters.push(lastQuarter)
   return quarters.map(start=>{const end=new Date(start.getFullYear(),start.getMonth()+3,1);return{label:`T${Math.floor(start.getMonth()/3)+1} ${String(start.getFullYear()).slice(2)}`,value:sum(statsOrders.filter(order=>{const date=new Date(order.closedAt??order.createdAt);return date>=start&&date<end}))}})
  }
  if(statsGranularity==='Año'){
   const firstYear=new Date(rangeStart.getFullYear(),0,1)
   const lastYear=new Date(rangeEnd.getFullYear(),0,1)
   const years:Date[]=[]
   let cursor=firstYear
   while(cursor<=lastYear&&years.length<20){years.push(new Date(cursor));cursor=new Date(cursor.getFullYear()+1,0,1)}
   if(!years.length)years.push(lastYear)
   return years.map(start=>{const end=new Date(start.getFullYear()+1,0,1);return{label:`${start.getFullYear()}`,value:sum(statsOrders.filter(order=>{const date=new Date(order.closedAt??order.createdAt);return date>=start&&date<end}))}})
  }
  const monthStart=(date:Date)=>new Date(date.getFullYear(),date.getMonth(),1)
  const firstMonth=monthStart(rangeStart)
  const lastMonth=monthStart(rangeEnd)
  const months:Date[]=[]
  let cursor=firstMonth
  while(cursor<=lastMonth&&months.length<60){months.push(new Date(cursor));cursor=new Date(cursor.getFullYear(),cursor.getMonth()+1,1)}
  if(!months.length)months.push(lastMonth)
  return months.map(start=>{const end=new Date(start.getFullYear(),start.getMonth()+1,1);return{label:`${start.getMonth()+1}/${String(start.getFullYear()).slice(2)}`,value:sum(statsOrders.filter(order=>{const date=new Date(order.closedAt??order.createdAt);return date>=start&&date<end}))}})
 })()
 const applyStatsPreset=(preset:string)=>{
  const today=startOfDay(new Date())
  let from=isoLocalDay(today)
  let to=isoLocalDay(today)
  if(preset==='Ayer'){const yesterday=addDays(today,-1);from=isoLocalDay(yesterday);to=from}
  else if(preset==='Últimos 7 días'){from=isoLocalDay(addDays(today,-6))}
  else if(preset==='Este mes'){from=isoLocalDay(new Date(today.getFullYear(),today.getMonth(),1))}
  else if(preset==='Mes pasado'){from=isoLocalDay(new Date(today.getFullYear(),today.getMonth()-1,1));to=isoLocalDay(new Date(today.getFullYear(),today.getMonth(),0))}
  else if(preset==='Todo'){from='';to=''}
  setStatsPeriod(preset);setStatsFrom(from);setStatsTo(to)
  const days=from&&to?Math.max(1,Math.round((new Date(`${to}T00:00:00`).getTime()-new Date(`${from}T00:00:00`).getTime())/86_400_000)+1):9999
  const options=granularitiesForRange(days)
  if(!options.includes(statsGranularity))setStatsGranularity(options[0])
 }
 const syncStatsGranularity=(from:string,to:string)=>{const days=from&&to?Math.max(1,Math.round((new Date(`${to}T00:00:00`).getTime()-new Date(`${from}T00:00:00`).getTime())/86_400_000)+1):9999;const options=granularitiesForRange(days);if(!options.includes(statsGranularity))setStatsGranularity(options[0])}
 const changeStatsFrom=(value:string)=>{const from=value;const to=statsTo&&from>statsTo?from:statsTo;setStatsPeriod('Personalizado');setStatsFrom(from);setStatsTo(to);syncStatsGranularity(from,to)}
 const changeStatsTo=(value:string)=>{const to=value;const from=statsFrom&&to<statsFrom?to:statsFrom;setStatsPeriod('Personalizado');setStatsFrom(from);setStatsTo(to);syncStatsGranularity(from,to)}
 const toggleStatsWeekday=(day:number)=>setStatsWeekdays(current=>current.includes(day)?current.filter(value=>value!==day):[...current,day])
 const togglePeakHours=()=>{const next=!peakHours;setPeakHours(next);if(next&&(statsGranularity==='30 min'||statsGranularity==='Hora'))setStatsGranularity('10 min')}
 const resetStatsFilter=()=>{const today=isoLocalDay(new Date());setStatsPeriod('Hoy');setStatsFrom(today);setStatsTo(today);setStatsWeekdays([]);setPeakHours(false);setStatsGranularity('Hora')}
 if(session===undefined)return <main className="login-shell"><div className="login-card"><span className="brand-mark">Q</span><p className="login-note">{sessionError?'No se pudo comprobar la sesión. Revisa la conexión.':'Comprobando sesión…'}</p>{sessionError&&<button className="login-submit" onClick={()=>window.location.reload()}>Reintentar</button>}</div></main>
 if(session===null)return <LoginScreen onSuccess={next=>setSession({...next,exp:Date.now()})}/>
 return <main className={`tpv-shell ${dark?'dark-mode':'light-mode'} ${view==='Barra y cocina'?'kitchen-view':''}`}>
  <aside className="sidebar"><a className="brand" href="#inicio"><span className="brand-mark">Q</span><span><strong>EL QUITE</strong><small>DEL CALVARIO</small></span></a><div className="sidebar-label">OPERATIVA</div><nav>{views.map((v,i)=>{const Icon=icons[i];return <button key={v} className={`nav-item ${view===v?'active':''}`} onClick={()=>setView(v)}><Icon size={18}/><span>{viewLabels[v]}</span>{v==='Barra y cocina'&&data.orders.filter(order=>!order.served).length>0&&<b className="nav-count">{data.orders.filter(order=>!order.served).length}</b>}</button>})}</nav><div className="sidebar-tools" data-tour="mas-escritorio"><button className="tools-trigger" aria-expanded={toolsOpen} onClick={()=>setToolsOpen(!toolsOpen)}><Settings2 size={17}/><span>Datos y ajustes</span><ChevronDown size={14}/></button>{toolsOpen&&<><div className="sidebar-waiter"><span>{authRequired?'Sesión':'Camarero'}</span>{authRequired?<b>{session.name}</b>:<select aria-label="Camarero" value={waiter} onChange={event=>setWaiter(event.target.value)}>{['Topete','Diego','Rosi','M'].map(name=><option key={name}>{name}</option>)}</select>}</div>{isAdmin&&<><button className="nav-item import-nav" onClick={()=>void exportBackup()}><Download size={17}/><span>Descargar copia</span></button><label className="nav-item import-nav backup-label"><Upload size={17}/><span>{restoring?'Restaurando…':'Restaurar copia'}</span><input type="file" accept="application/json,.json" onChange={event=>{const file=event.target.files?.[0];if(file)void importBackup(file);event.target.value=''}}/></label><button className={`nav-item import-nav ${view==='Importar WhatsApp'?'active':''}`} onClick={()=>{setView('Importar WhatsApp');setToolsOpen(false)}}><FileUp size={17}/><span>Importar WhatsApp</span></button></>}</>}</div><div className="sidebar-bottom"><div className="service-status"><span className="status-dot"/> Guardado automático</div><button className="appearance" onClick={()=>setDark(!dark)}>{dark?<Sun size={17}/>:<Moon size={17}/>}<span>{dark?'Modo claro':'Modo oscuro'}</span></button><div className="profile"><span className="profile-avatar">{(authRequired?session.name:waiter).slice(0,1)}</span><span><b>{authRequired?session.name:waiter}</b><small>{authRequired?(isAdmin?'Gerencia':'Equipo de sala'):'Acceso libre'}</small></span>{authRequired&&<button className="profile-logout" onClick={()=>void logout()} aria-label="Cerrar sesión" title="Cerrar sesión"><LogOut size={16}/></button>}</div></div></aside>
  <section className="workspace"><header className="topbar"><div className="crumb">El Quite <span>/</span> <strong>{viewLabels[view]}</strong></div><div className="top-actions"><span className="live-pill"><i/> En servicio</span></div></header>
  <div className="page-content">
   {view==='Sala / TPV'&&<>
    <section className="hero-strip"><img src="/bar-exterior.png" alt="Fachada exterior del Café Bar El Quite del Calvario"/><div className="hero-shade"/><div className="hero-copy"><span className="eyebrow">CAFÉ · BAR · DESDE SIEMPRE</span><h1>Buenos días, {waiter}.</h1><p>El Quite del Calvario <span>·</span> Málaga</p></div><span className="hero-note">Tradición malagueña</span></section>
    <div className="page-heading"><div><span className="eyebrow wine-text">SALA Y TERRAZA</span><h2>Comandas</h2><p>Toca una mesa, añade productos y pulsa «Enviar a cocina».</p></div><div className="service-date"><span className="status-dot"/> Servicio de hoy <b>{new Date().toLocaleDateString('es-ES',{weekday:'short',day:'numeric',month:'short'})}</b></div></div>
    <div className="zone-tabs" data-tour="zonas">{orderedZones.map(({name,icon:Icon})=><button key={name} className={zone===name?'selected':''} onClick={()=>{setZone(name);trackUsage('zones',name)}}><Icon size={20}/><span>{name}</span></button>)}</div>
    {zone==='Habituales'?<><div className="regular-toolbar"><label className="search-box"><Search size={16}/><input aria-label="Buscar habitual" placeholder="Buscar habitual o producto" value={favoriteQuery} onChange={e=>setFavoriteQuery(e.target.value)}/></label><span className="regular-count">{data.favorites.length} habituales</span><button className={`secondary-button ${manageFavorites?'sound-on':''}`} onClick={()=>setManageFavorites(v=>!v)}><Pencil size={16}/>{manageFavorites?'Cerrar edición':'Editar habituales'}</button></div>{manageFavorites&&<div className="favorite-manager"><div className="favorite-manager-head"><div><span className="eyebrow">EDITAR HABITUALES</span><b>Corrige los nombres</b></div></div><p>Renombra o elimina los que sobren. Se guarda al pulsar Guardar.</p><div className="favorite-rows">{sortedFavorites.map(favorite=><FavoriteRow key={favorite.name} favorite={favorite} onSave={(name)=>void saveFavorite(name,favorite.usual,favorite.name)} onDelete={name=>void deleteFavorite(name)}/>)}</div><button className="primary-action" onClick={()=>setManageFavorites(false)}>Listo <span>→</span></button></div>}<div className="favorite-wheel-wrap"><div className="favorite-wheel" ref={wheelRef} data-tour="habituales">{visibleFavorites.map(f=><button className="favorite-wheel-card" key={f.name} aria-label={`Lanzar habitual ${f.name}`} onClick={()=>startFavorite(f.name,f.usual)}><span className="fw-initial">{f.name.slice(0,1)}</span><strong>{f.name}</strong></button>)}<button className="favorite-wheel-card add-regular" onClick={()=>{const name=window.prompt('Nombre o mote del cliente habitual');if(name)void createFavorite(name)}}><Plus/><strong>Añadir habitual</strong></button></div></div>{visibleFavorites.length>0?<div className="favorite-wheel-meta"><button className="favorite-wheel-nav" aria-label="Habitual anterior" onClick={()=>turnWheel(-1)}><ChevronLeft size={20}/></button><span>{Math.min(wheelIndex+1,visibleFavorites.length)} de {visibleFavorites.length}</span><button className="favorite-wheel-nav" aria-label="Habitual siguiente" onClick={()=>turnWheel(1)}><ChevronRight size={20}/></button></div>:<p className="empty-inline">No hay habituales con esa búsqueda.</p>}</>:<><div className="table-legend"><span className="legend-free"><i/>Libre</span><span className="legend-active"><i/>En marcha</span><span className="legend-ready"><i/>Lista</span><span className="legend-bill"><i/>Cuenta</span></div><div className="table-grid" data-tour="mesas">{data.locations.filter(loc=>zone==='Salón'?loc.startsWith('S'):zone==='Terraza'?loc.startsWith('T')||loc==='Terraza General':loc.startsWith('B')||loc==='Barra').map(loc=>{const order=data.orders.find(o=>o.location===loc);return <button key={loc} className={`table-card ${order?`table-${order.served?'served':order.status}`:'table-free'} ${selected===loc?'chosen':''}`} onClick={()=>selectLocation(loc)}><span className="table-state-dot"/><b>{loc}</b><small>{order?order.served?'Entregada':order.status==='ready'?'Lista':order.status==='bill'?'Cuenta':'En marcha':'Libre'}</small>{order&&<em>{Math.floor((clock-new Date(order.servedAt??order.readyAt??order.createdAt).getTime())/60000)} min</em>}</button>})}</div></>}
    <div className={`order-workbench ${waiterPrefs.ticketFirst?'ticket-first':''}`}><section className="menu-panel" ref={menuPanelRef} data-tour="comanda"><div className="panel-head"><div><span className="eyebrow">TOMA DE COMANDA</span><h3>{selected} <span className="heading-sub">· {zone}</span></h3></div><div className="panel-tools"><label className="search-box"><Search size={16}/><input aria-label="Buscar en carta" placeholder="Buscar producto" value={query} onChange={e=>setQuery(e.target.value)}/><kbd>/</kbd></label><button className={`settings-button ${prefsOpen?'active':''}`} aria-expanded={prefsOpen} aria-label="Ajustes de esta vista" onClick={()=>setPrefsOpen(v=>!v)}><Settings2 size={18}/><span>Ajustes</span></button></div></div>{prefsOpen&&<div className="prefs-panel"><div className="prefs-head"><div><span className="eyebrow">AJUSTES DE {waiter.toUpperCase()}</span><b>Ordena lo que más usas</b></div><div className="prefs-actions"><button onClick={resetPrefs}>Restablecer</button><button className="prefs-done" onClick={()=>setPrefsOpen(false)}>Listo</button></div></div><p>La app sube sola lo que más usas. Las flechas cambian el orden base de esa lista.</p><div className="prefs-groups"><div className="prefs-group"><span className="prefs-label">ZONAS</span>{orderedZones.map((z,i)=><div className="prefs-row" key={z.name}><z.icon size={20}/><span>{z.name}</span><div className="move-buttons"><button aria-label={`Subir ${z.name}`} disabled={i===0} onClick={()=>moveZone(i,-1)}><ChevronUp size={20}/></button><button aria-label={`Bajar ${z.name}`} disabled={i===orderedZones.length-1} onClick={()=>moveZone(i,1)}><ChevronDown size={20}/></button></div></div>)}</div><div className="prefs-group"><span className="prefs-label">CATEGORÍAS</span>{orderedCategories.map((c,i)=><div className="prefs-row" key={c}><i className={`cat-dot dot-${cleanId(c)}`}/><span>{c}</span><div className="move-buttons"><button aria-label={`Subir ${c}`} disabled={i===0} onClick={()=>moveCategory(i,-1)}><ChevronUp size={20}/></button><button aria-label={`Bajar ${c}`} disabled={i===orderedCategories.length-1} onClick={()=>moveCategory(i,1)}><ChevronDown size={20}/></button></div></div>)}</div></div><label className="prefs-toggle"><input type="checkbox" checked={waiterPrefs.extras} onChange={e=>void savePrefs({...waiterPrefs,extras:e.target.checked})}/> Mostrar «Extras»</label><label className="prefs-toggle"><input type="checkbox" checked={waiterPrefs.ticketFirst} onChange={e=>void savePrefs({...waiterPrefs,ticketFirst:e.target.checked})}/> Ticket a la izquierda</label></div>}<div className="category-tabs">{orderedCategories.map(c=><button key={c} className={`cat-${cleanId(c)} ${category===c?'active':''}`} onClick={()=>{setCategory(c);trackUsage('categories',c)}}><i className={`cat-dot dot-${cleanId(c)}`}/>{c}</button>)}</div>{category==='Churros'&&<div className="churro-quick"><div className="churro-quick-head"><div><span className="eyebrow">CHURROS SUELTOS</span><b>Añadir rápido</b></div><label className="churro-price"><input type="number" min="0" step="0.10" defaultValue={churroProduct?.price??0} key={churroProduct?.price??0} aria-label="Precio por churro" onBlur={e=>void saveChurroPrice(Number(e.target.value))} onKeyDown={e=>{if(e.key==='Enter')(e.target as HTMLInputElement).blur()}}/><span>€ / ud</span></label></div><div className="churro-buttons">{[1,2,3,4,5,6,7,8,9].map(quantity=><button key={quantity} onClick={()=>void addChurros(quantity)} disabled={churroProduct?.available===false}><b>{quantity}</b><span>churro{quantity===1?'':'s'}</span></button>)}</div>{churroProduct?.available===false?<p className="churro-note">«Churro» está agotado en La carta.</p>:(churroProduct?.price??0)<=0&&<p className="churro-hint">Pon el precio por churro para que el total sea correcto.</p>}</div>}<div className="product-grid">{availableProducts.map(p=><button className={`product-card cat-${cleanId(p.category)}`} key={p.id} onClick={()=>addProduct(p)}><span className="product-icon"><CategoryIcon category={p.category}/></span><span className="product-name">{p.name}</span><span className="product-price">{money(p.price)}</span><Plus className="product-add" size={16}/></button>)}{availableProducts.length===0&&<p className="empty-inline">No hay productos en esta categoría.</p>}</div>{waiterPrefs.extras&&<div className="modifier-area"><span className="eyebrow">EXTRAS (OPCIONAL)</span><div className="modifier-list">{modifiers.map(m=><button key={m} className={mods.includes(m)?'picked':''} onClick={()=>setMods(old=>old.includes(m)?old.filter(x=>x!==m):[...old,m])}>{m}</button>)}</div><input className="note-input" aria-label="Nota para el siguiente producto" placeholder="Nota rápida · p. ej. pan muy tostado" value={note} onChange={e=>setNote(e.target.value)}/></div>}</section>
     <aside className="ticket-panel" data-tour="ticket"><div className="ticket-heading"><div><span className="eyebrow">TICKET ACTUAL</span><h3>{selected}</h3></div><span className={`ticket-live ${currentOrder?.served?'ticket-served':currentOrder?.status==='ready'?'ticket-ready':''}`}><i/>{currentOrder?.served?'Entregada':currentOrder?.status==='ready'?'Lista para entregar':'Nuevo ticket'}</span></div>{currentOrder&&<div className="existing-order"><b>{currentOrder.served?'Entregada · pendiente de cuenta':currentOrder.status==='ready'?'Lista para entregar':'Comanda en preparación'}</b><span>{currentOrder.items.length} artículos · {currentOrder.waiter}</span>{currentOrder.status==='ready'&&!currentOrder.served?<button onClick={()=>void actionOrder(currentOrder,'serve')}>Marcar entregada</button>:currentOrder.served?<button onClick={()=>void actionOrder(currentOrder,'bill')}>Cerrar cuenta</button>:null}</div>}{cart.length===0?<div className="ticket-empty"><span className="empty-icon"><Coffee/></span><b>Tu comanda empieza aquí</b><small>Toca un producto para añadirlo al ticket.</small></div>:<div className="ticket-items">{Object.entries(groupedCart).map(([group,items])=><div className="ticket-group" key={group}><span className="group-title">{group}</span>{items.map(item=><div className="ticket-item" key={item.id}><div className="item-main"><b>{item.name}</b><span>{money(item.price*item.quantity)}</span></div>{(item.modifiers.length>0||item.note)&&<small>{[...item.modifiers,item.note].filter(Boolean).join(' · ')}</small>}<div className="qty-control"><button aria-label={`Quitar una unidad de ${item.name}`} onClick={()=>adjust(item.id,-1)}>−</button><span>{item.quantity}</span><button aria-label={`Añadir una unidad de ${item.name}`} onClick={()=>adjust(item.id,1)}>+</button></div></div>)}</div>)}</div>}<div className="ticket-footer" ref={ticketFooterRef}><div className="total-row"><span>Total</span><b>{money(total(cart))}</b></div><button className="send-order" disabled={!cart.length} onClick={()=>void submitOrder()}>Enviar a cocina <span>→</span></button></div></aside></div>{cart.length>0&&!footerVisible&&<button className="mobile-send-banner" aria-label={`Enviar comanda de ${selected} a cocina`} onClick={()=>void submitOrder()}><span className="msb-icon"><Check size={20}/></span><span className="msb-copy"><b>Enviar a cocina</b><small>{cart.reduce((sum,item)=>sum+item.quantity,0)} art. · {money(total(cart))} · {selected}</small></span><span className="msb-arrow"><Send size={21}/></span></button>}
     </>}
   {view==='Barra y cocina'&&<KitchenScreen orders={data.orders} history={data.history} products={data.products} clock={clock} sound={sound} onToggleSound={toggleSound} animations={kitchenAnimations} onToggleAnimations={toggleKitchenAnimations} dark={dark} onToggleDark={()=>setDark(!dark)} onMarkArea={(order,area)=>void markArea(order,area)} onToggleItem={(order,item)=>void toggleItemReady(order,item)} onMarkReady={order=>void actionOrder(order,'ready')} onServe={order=>void actionOrder(order,'serve')}/>}
   {view==='Carta'&&<><div className="page-heading compact-heading"><div><span className="eyebrow wine-text">PRODUCTOS E INGREDIENTES</span><h2>La carta</h2><p>Disponibilidad al momento para todo el equipo.</p></div><button className="secondary-button" onClick={()=>{const name=window.prompt('Nombre del producto');if(!name)return;const price=Number(window.prompt('Precio en euros','2.00')||0);const product={id:cleanId(name),name,category:'Pitufos',price,available:true};void send('/api/menu','PATCH',product).then(()=>flash('Producto añadido')).catch(()=>flash('No se pudo añadir'))}}><Plus size={16}/> Añadir producto</button></div><div className="menu-summary"><span><b>{data.products.filter(p=>!hiddenComandaProducts.includes(p.name.toLowerCase())).length}</b> productos en carta</span><span><i className="status-dot"/> {data.products.filter(p=>p.available&&!hiddenComandaProducts.includes(p.name.toLowerCase())).length} disponibles</span><label className="search-box"><Search size={16}/><input aria-label="Filtrar productos" placeholder="Filtrar carta" value={search} onChange={e=>setSearch(e.target.value)}/></label></div><div className="menu-table" data-tour="carta"><div className="menu-row menu-head"><span>PRODUCTO</span><span>CATEGORÍA</span><span>PRECIO</span><span>DISPONIBLE</span></div>{data.products.filter(p=>!hiddenComandaProducts.includes(p.name.toLowerCase())&&p.name.toLowerCase().includes(search.toLowerCase())).map(p=><div className="menu-row" key={p.id}><span className="menu-product"><i><CategoryIcon category={p.category} size={17}/></i><b>{p.name}</b></span><span className="category-tag">{p.category}</span><b>{money(p.price)}</b><span className="menu-actions"><button className={`stock-toggle ${p.available?'in-stock':'out-stock'}`} aria-label={`${p.available?'Marcar agotado':'Marcar disponible'}: ${p.name}`} onClick={()=>void toggleAvailable(p)}><i/>{p.available?'Disponible':'Agotado'}</button>{isAdmin&&<button className="tax-toggle" onClick={()=>void toggleTax(p)} title="Cambiar IVA">IVA {Math.round((p.taxRate??0.1)*100)}%</button>}{isAdmin&&<button className={`stock-count ${typeof p.stock==='number'&&p.stock<=5?'low':''}`} onClick={()=>void setStock(p)} title="Cambiar stock">{typeof p.stock==='number'?`${p.stock} ud`:'Stock'}</button>}</span></div>)}</div><div className="regular-manager"><div className="regular-manager-head"><div><span className="eyebrow">CLIENTES HABITUALES</span><h3>Los de siempre</h3></div><button className="secondary-button" onClick={()=>{setView('Sala / TPV');setZone('Habituales');setManageFavorites(true)}}><Pencil size={16}/> Editar</button></div><div className="regular-showcase"><div className="regular-spotlight">{rankedFavorites.slice(0,3).map((f,i)=><button className="regular-hero" key={f.name} onClick={()=>flash(`${f.name}: ${f.usual.join(', ')||'sin pedido guardado'}`)}><span className="rh-rank">{String(i+1).padStart(2,'0')}</span><strong>{f.name}</strong><small>{f.usual.length} favoritos{favoriteOrders[f.name]?` · ${favoriteOrders[f.name]} pedidos`:''}</small></button>)}</div><div className={`regular-chip-cloud ${regularExpanded?'is-expanded':''}`}>{(regularExpanded?rankedFavorites.slice(3):rankedFavorites.slice(3,25)).map((f,i)=><button className={`regular-chip ${i<6?'regular-chip-medium':'regular-chip-small'}`} key={f.name} onClick={()=>flash(`${f.name}: ${f.usual.join(', ')||'sin pedido guardado'}`)}>{f.name}<small>{f.usual.length}</small></button>)}<button className="add-chip" onClick={()=>{const n=window.prompt('Nombre o mote');if(n)void createFavorite(n)}}><Plus size={15}/> Nuevo habitual</button></div>{rankedFavorites.length>25&&<button className="regular-more" onClick={()=>setRegularExpanded(v=>!v)}>{regularExpanded?'Ver menos':`Ver los ${rankedFavorites.length} habituales`}</button>}</div></div>{isAdmin&&<div className="table-admin"><div className="table-admin-head"><div><span className="eyebrow">MESAS Y ZONAS</span><b>Gestión de mesas</b></div><span className="regular-count">{data.locations.length} mesas</span></div><div className="table-admin-chips">{data.locations.map(loc=><span key={loc} className="table-admin-chip">{loc}<button aria-label={`Eliminar ${loc}`} onClick={()=>void removeTable(loc)}><X size={12}/></button></span>)}</div><form className="table-admin-add" onSubmit={event=>{event.preventDefault();void addTable()}}><input aria-label="Nueva mesa" placeholder="S3, T11, B7…" value={newTable} onChange={event=>setNewTable(event.target.value)}/><button type="submit"><Plus size={15}/> Añadir</button></form><small>Usa S (salón), T (terraza) o B (barra) para que la mesa aparezca en su zona.</small></div>}</>}
   {view==='Tickets'&&<TicketHistory history={data.history} onReopen={isAdmin?order=>void reopenOrder(order):undefined}/>}
     {view==='Estadísticas'&&<>
    <div className="page-heading compact-heading"><div><span className="eyebrow wine-text">RESUMEN DEL NEGOCIO</span><h2>Resumen</h2><p>Ventas, productos y equipo del periodo elegido.</p></div></div>
    <div className="stats-toolbar">
     <div className="stats-presets">{statsPresets.map(preset=><button key={preset} className={statsPeriod===preset?'active':''} onClick={()=>applyStatsPreset(preset)}>{preset}</button>)}</div>
     <div className="stats-range"><label><span>Desde</span><input type="date" aria-label="Fecha desde" value={statsFrom} max={isoLocalDay(new Date())} onChange={event=>changeStatsFrom(event.target.value)}/></label><label><span>Hasta</span><input type="date" aria-label="Fecha hasta" value={statsTo} max={isoLocalDay(new Date())} onChange={event=>changeStatsTo(event.target.value)}/></label><button className="stats-reset" onClick={resetStatsFilter}>Limpiar</button></div>
     <div className="stats-weekdays"><span>Días de la semana</span><div className="stats-weekday-buttons">{weekdayOptions.map(([day,short,long])=><button key={day} title={long} aria-label={long} className={statsWeekdays.includes(day)?'active':''} onClick={()=>toggleStatsWeekday(day)}>{short}</button>)}</div><small>{statsWeekdays.length?`Solo ${statsWeekdays.length} día${statsWeekdays.length===1?'':'s'}`:'Todos los días'}</small></div>
    </div>
    <div className="stats-active-filter"><span><b>{statsOrders.length}</b> tickets · {money(revenue)}</span><span>{statsRangeLabel}</span><span>{statsPeriod==='Personalizado'?'Filtro personalizado':statsPeriod}</span>{statsWeekdays.length>0&&<span>{weekdayOptions.filter(([day])=>statsWeekdays.includes(day)).map(([,short])=>short).join(' · ')}</span>}</div>
    <div className="stats-grid" data-tour="resumen">
     <article className="stat-card"><span>Facturación</span><CircleDollarSign/><strong>{money(revenue)}</strong><small>Comandas cerradas</small></article>
     <article className="stat-card"><span>Ticket medio</span><BarChart3/><strong>{money(avg)}</strong><small>Por comanda</small></article>
     <article className="stat-card"><span>Comandas</span><Utensils/><strong>{statsOrders.length}</strong><small>Cerradas en el periodo</small></article>
     <article className="stat-card"><span>Unidades vendidas</span><Activity/><strong>{totalUnits}</strong><small>Productos y bebidas</small></article>
    </div>
    <section className="analytics-card sales-card">
      <div className="analytics-title"><div><span className="eyebrow">EVOLUCIÓN</span><h3>{chartMetric==='Euros'?'Ventas del periodo':chartMetric==='Personas'?'Personas atendidas':'Unidades vendidas'}</h3></div><div className="sales-tools"><div className="chart-metric" role="group" aria-label="Métrica de la gráfica">{(['Euros','Personas','Cantidad'] as ChartMetric[]).map(option=><button key={option} className={chartMetric===option?'active':''} onClick={()=>setChartMetric(option)}>{option}</button>)}</div><div className="chart-options" role="group" aria-label="Tipo de gráfica">{(['Línea','Área','Barras'] as ChartType[]).map(option=><button key={option} className={chartType===option?'active':''} onClick={()=>setChartType(option)}>{option}</button>)}</div>{(['5 min','10 min','15 min','30 min','Hora'] as Granularity[]).includes(statsGranularity)&&<div className="chart-options" role="group" aria-label="Franja del día"><button className={!peakHours?'active':''} onClick={()=>setPeakHours(false)}>Día</button><button className={peakHours?'active':''} onClick={togglePeakHours} title="Ver solo de 6:00 a 14:00">6–13 h</button></div>}<div className="chart-options" role="group" aria-label="Temporalidad">{(statsGranularityOptions).map(option=><button key={option} className={statsGranularity===option?'active':''} onClick={()=>setStatsGranularity(option)}>{option}</button>)}</div></div></div>
       <SalesChart data={chartData} type={chartType} unit={statsGranularity.toLowerCase()} dark={dark} metric={chartMetric}/>
     </section>
    <div className="analytics-grid">
     <section className="analytics-card"><div className="analytics-title"><div><span className="eyebrow">POR CATEGORÍA</span><h3>Reparto de ventas</h3></div><small>{categoryStats.length} categorías</small></div>{categoryStats.length?<DonutChart parts={categoryStats}/>:<p className="empty-inline">Todavía no hay ventas en este periodo.</p>}</section>
     <section className="analytics-card"><div className="analytics-title"><div><span className="eyebrow">EQUIPO</span><h3>Por camarero</h3></div><small>{waiterStats.length} personas</small></div><div className="waiter-stats">{waiterStats.map(entry=><div key={entry.name}><span>{entry.name}</span><strong>{money(entry.revenue)}</strong><small>{entry.orders} comandas</small><div className="progress-track"><i style={{width:`${(entry.revenue/Math.max(1,waiterStats[0]?.revenue??1))*100}%`}}/></div></div>)}{!waiterStats.length&&<p className="empty-inline">Sin comandas cerradas todavía.</p>}</div></section>
    </div>
    <section className="analytics-card products-card">
     <div className="analytics-title"><div><span className="eyebrow">POR PRODUCTO</span><h3>Los que más salen</h3></div><div className="sales-tools"><small>{productStats.length} productos · Top {displayProducts.length}</small><div className="chart-options" role="group" aria-label="Ordenar productos">{(['Unidades','Ingresos'] as const).map(option=><button key={option} className={productSort===option?'active':''} onClick={()=>setProductSort(option)}>{option}</button>)}</div></div></div>
     {displayProducts.length?<div className="product-cards">{displayProducts.map((entry,index)=>{const share=totalUnits?entry.qty/totalUnits:0;const hourly=Array.from({length:24},(_,hour)=>entry.hours[hour]??0);const color=categoryColors[entry.category]??categoryColors.Otros;return <article className="product-card-stat" key={entry.name}>
      <header><span className="ps-rank">{String(index+1).padStart(2,'0')}</span><div className="ps-title"><b>{entry.name}</b><small><i style={{background:color}}/>{entry.category}</small></div><MiniDonut percent={share}/></header>
      <div className="ps-metrics"><div><span>Unidades</span><b>{entry.qty}</b></div><div><span>Ventas</span><b>{money(entry.revenue)}</b></div><div><span>Mejor hora</span><b>{entry.bestHour===null?'—':`${String(entry.bestHour).padStart(2,'0')}:00`}</b></div></div>
      <div className="ps-spark"><span>Ventas por hora</span><Sparkline values={hourly}/></div>
     </article>})}</div>:<p className="empty-inline">Todavía no hay ventas en este periodo.</p>}
    </section>
    </>}
     {view==='Tutorial'&&<>
      <div className="page-heading compact-heading"><div><span className="eyebrow wine-text">GUÍA RÁPIDA</span><h2>Tutorial</h2><p>Lo esencial para trabajar sin dudas: comandas, ajustes e importación.</p></div></div>
      <div className="tutorial-start"><button className="tutorial-start-button" onClick={startTour}><span className="tutorial-start-icon"><Play size={22}/></span><span><b>Iniciar tutorial</b><small>Te guío paso a paso por toda la app, sin prisa.</small></span><ChevronRight size={22}/></button></div>
      <div className="tutorial-grid">
       <article className="tutorial-card"><span className="tutorial-icon"><LayoutGrid size={22}/></span><h3>Tomar una comanda</h3><ol><li><b>Elige la zona</b>: Salón, Terraza o Barra.</li><li><b>Toca la mesa</b> que vas a atender.</li><li><b>Añade productos</b> tocando cada tarjeta.</li><li><b>Pulsa «Enviar a cocina»</b> y aparecerá al instante.</li></ol></article>
       <article className="tutorial-card"><span className="tutorial-icon"><Settings2 size={22}/></span><h3>Tu vista a tu gusto</h3><ol><li><b>Elige tu nombre</b> arriba a la derecha.</li><li>Pulsa <b>Ajustes</b> en Toma de comanda.</li><li><b>Mueve zonas y categorías</b> con las flechas ↑ ↓.</li><li>Se guarda solo para ti, no afecta a los demás.</li></ol></article>
       <article className="tutorial-card"><span className="tutorial-icon"><FileUp size={22}/></span><h3>Importar WhatsApp</h3><ol><li>En el grupo, <b>Exportar chat sin archivos</b>.</li><li>Entra en <b>Datos y ajustes → Importar WhatsApp</b>.</li><li>Selecciona el archivo <b>.txt</b> o pega el texto.</li><li>Revisa y pulsa <b>Confirmar e importar</b>.</li></ol></article>
      </div>
      <section className="analytics-card tutorial-note"><div className="analytics-title"><div><span className="eyebrow">CONSEJO</span><h3>Si algo no se ve</h3></div></div><p>Comprueba que la barra lateral indica «Guardado automático». Si aparece un aviso en rojo, avisa al encargado y no cierres la pestaña.</p></section>
     </>}
     {view==='Importar WhatsApp'&&<><div className="page-heading compact-heading"><div><span className="eyebrow wine-text">HISTORIAL Y MIGRACIÓN</span><h2>Importar WhatsApp</h2><p>Recupera las comandas del grupo y conviértelas en historial.</p></div></div><div className="import-steps"><div className={importStep>=1?'step-active':''}><i>1</i><span>Archivo y lectura</span></div><b/><div className={importStep>=2?'step-active':''}><i>2</i><span>Revisión</span></div><b/><div className={importStep>=3?'step-active':''}><i>3</i><span>Importación</span></div></div>{importStep===1&&<section className="import-card"><div className="upload-symbol"><FileUp/></div><h3>Importa el chat del equipo</h3><p>DeepSeek separará los pedidos reales de los avisos y la conversación, y normalizará mesas y artículos usando la carta del local. Todo se revisa antes de importarlo.</p><div className="ai-import-privacy">El texto del chat se envía a la API de DeepSeek para analizarlo. La clave se mantiene en el servidor y el chat no se guarda por este análisis.</div><label className="file-picker">Seleccionar archivo .txt<input type="file" accept=".txt,text/plain" onChange={async e=>{const f=e.target.files?.[0];if(f)setImportText(await f.text())}}/></label><span className="file-note">{importText?`${importText.length.toLocaleString('es-ES')} caracteres listos`:'Solo TXT · el análisis usa la API de DeepSeek'}</span><button className="text-button" onClick={()=>setImportText(sampleChat)}>Cargar .txt de ejemplo de El Quite del Calvario</button><textarea aria-label="Contenido del chat de WhatsApp" placeholder="O pega aquí el contenido exportado…" value={importText} onChange={e=>setImportText(e.target.value)}/>{analysisError&&<p className="ai-import-error" role="alert">{analysisError}</p>}<button className="primary-action" disabled={!importText.trim()||isAnalyzing} onClick={()=>void parseImport()}>{isAnalyzing?'DeepSeek está revisando…':'Analizar conversación'} <span>→</span></button></section>}{importStep===2&&<><WhatsAppImportReview orders={imported} products={data.products} summary={analysisSummary} mode={importMode} onModeChange={setImportMode} onOrdersChange={setImported} onConfirm={()=>void confirmImport()} money={money}/><section className="review-card" style={{display:'none'}}><div className="review-head"><div><span className="eyebrow">PASO 2 · REVISIÓN VISUAL</span><h3>{imported.length} comandas reconstruidas</h3><p>Comprueba mesas, remitentes y productos antes de añadir al historial.</p></div><button className="icon-button" aria-label="Volver a cargar chat" onClick={()=>setImportStep(1)}><X/></button></div><div className="review-tabs">{['Comandas','Camareros','Mesas y motes','Carta y alias'].map(tab=><button key={tab} className={reviewTab===tab?'active':''} onClick={()=>setReviewTab(tab)}>{tab}{tab==='Comandas'?` (${imported.length})`:tab==='Camareros'?` (${new Set(imported.map(o=>o.rawWaiter)).size})`:tab==='Mesas y motes'?` (${new Set(imported.map(o=>o.location)).size})`:''}</button>)}</div>{reviewTab==='Camareros'?<div className="sender-map">{[...new Map(imported.map(o=>[o.rawWaiter,o.waiter])).entries()].map(([sender,label])=><div key={sender}><span className="sender-avatar">{label.replace('Camarero ','')}</span><b>{label}</b><small>Identidad original: {sender}</small><span className="sender-count">{imported.filter(o=>o.rawWaiter===sender).length} comandas</span></div>)}</div>:reviewTab==='Mesas y motes'?<div className="review-orders">{[...new Set(imported.map(o=>o.location))].map(place=><article key={place}><div><b>{place}</b><span>{imported.filter(o=>o.location===place).length} comandas</span></div><strong>{/^s\s*\d|^t\s*\d|^b\s*a?rra|terraza/i.test(place)?'Mesa':'Habitual / mote'}</strong></article>)}</div>:reviewTab==='Carta y alias'?<div className="review-orders">{[...new Set(imported.flatMap(o=>o.items.map(i=>i.name)))].map(item=><article key={item}><div><b>{item}</b><span>{imported.reduce((sum,o)=>sum+o.items.filter(i=>i.name===item).length,0)} apariciones</span></div><strong>{money(data.products.find(p=>p.name===item)?.price??0)}</strong></article>)}</div>:<div className="review-orders">{imported.map(o=><article key={o.id}><div><b>{o.location}</b><span> · {o.waiter} · {o.items.length} artículos</span></div><ul>{o.items.map(i=><li key={i.id}>{i.quantity} × {i.name}{i.modifiers.length>0&&<small> · {i.modifiers.join(', ')}</small>}</li>)}</ul><strong>{money(total(o.items))}</strong></article>)}</div>}<div className="import-confirm"><label>Importación<select value={importMode} onChange={e=>setImportMode(e.target.value as 'merge'|'replace')}><option value="merge">Fusionar con historial actual</option><option value="replace">Reemplazar historial</option></select></label><button className="primary-action" onClick={()=>void confirmImport()}>Confirmar e importar todo <span>→</span></button></div></section></>}{importStep===3&&<section className="import-card success-card"><span className="success-check"><Check/></span><h3>{importMode==='favorites'?'Habituales actualizados':'Historial sincronizado'}</h3><p>{importMode==='favorites'?'Los motes y clientes habituales del chat se añadieron sin tocar el historial.':'Las comandas del chat se guardaron y están disponibles en estadísticas.'}</p><button className="secondary-button" onClick={()=>{setImportStep(1);setImportText('');setImported([])}}>Importar otro archivo</button></section>}</>}
  </div></section><nav className="mobile-nav">{views.filter(v=>v!=='Tutorial').map(v=>{const Icon=icons[views.indexOf(v)];return <button key={v} className={view===v?'active':''} onClick={()=>setView(v)}><Icon size={19}/><span>{viewLabels[v]}</span></button>})}<button className={`mobile-more ${view==='Importar WhatsApp'||view==='Tutorial'||toolsOpen?'active':''}`} data-tour="mas" aria-expanded={toolsOpen} onClick={()=>setToolsOpen(!toolsOpen)}><Settings2 size={19}/><span>Más</span></button></nav>{toolsOpen&&<div className="mobile-tools-menu"><div className="mobile-tools-profile"><span>{authRequired?'Sesión':'Camarero'}</span>{authRequired?<b>{session.name}</b>:<select aria-label="Camarero" value={waiter} onChange={event=>setWaiter(event.target.value)}>{['Topete','Diego','Rosi','M'].map(name=><option key={name}>{name}</option>)}</select>}{authRequired&&<button className="profile-logout" onClick={()=>{void logout();setToolsOpen(false)}} aria-label="Cerrar sesión"><LogOut size={15}/></button>}</div><button onClick={()=>{setDark(!dark);setToolsOpen(false)}}>{dark?<Sun size={17}/>:<Moon size={17}/>}{dark?'Modo claro':'Modo oscuro'}</button>{isAdmin&&<><button onClick={()=>{void exportBackup();setToolsOpen(false)}}><Download size={17}/>Descargar copia</button><label className="mobile-tools-label"><Upload size={17}/>{restoring?'Restaurando…':'Restaurar copia'}<input type="file" accept="application/json,.json" onChange={event=>{const file=event.target.files?.[0];if(file){void importBackup(file);setToolsOpen(false)}event.target.value=''}}/></label></>}<button className={view==='Tutorial'?'active':''} onClick={()=>{setView('Tutorial');setToolsOpen(false)}}><BookOpen size={17}/>Tutorial</button>{isAdmin&&<button className={view==='Importar WhatsApp'?'active':''} onClick={()=>{setView('Importar WhatsApp');setToolsOpen(false)}}><FileUp size={17}/>Importar WhatsApp</button>}</div>}{tourActive&&tourSteps[tourStep]&&<><div className="tour-blocker"/>{spot&&<div className="tour-spot" style={{top:spot.top,left:spot.left,width:spot.width,height:spot.height}}/>}<div className={`tour-card ${tourTipAbove?'tour-card-top':''}`} role="dialog" aria-modal="true" aria-label="Tutorial guiado"><span className="eyebrow">TUTORIAL · {tourStep+1} / {tourSteps.length}</span><h3>{tourSteps[tourStep].title}</h3><p>{tourSteps[tourStep].text}</p><div className="tour-progress" aria-hidden="true">{tourSteps.map((_,index)=><i key={index} className={index===tourStep?'current':index<tourStep?'completed':''}/>)}</div><div className="tour-actions"><button className="tour-exit" onClick={endTour}>Salir</button>{tourStep>0&&<button className="secondary-button" onClick={()=>goTour(-1)}>Anterior</button>}<button className="primary-action" onClick={()=>tourStep===tourSteps.length-1?endTour():goTour(1)}>{tourStep===tourSteps.length-1?'Terminar':'Siguiente'} <span>→</span></button></div></div></>}{receiptOrder&&<ReceiptModal order={receiptOrder} onClose={()=>setReceiptOrder(null)} onReopen={isAdmin?order=>void reopenOrder(order):undefined}/>}
   {billOrder&&<PaymentModal order={billOrder} busy={billing} onClose={()=>setBillOrder(null)} onConfirm={(payment,cashReceived)=>void confirmBill(payment,cashReceived)}/>}<QuitiAi waiter={waiter} view={viewLabels[view]} zone={zone} selected={selected}/>{toast&&<div className="toast" role="status"><Check size={16}/>{toast}</div>}
 </main>
}
