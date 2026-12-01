'use client'

import { Bell, Check, CheckCheck, ChefHat, Clock3, PackageCheck, Timer, Utensils } from 'lucide-react'
import type { Order, OrderItem, Product } from '@/lib/bar-db'

const foodCategories=['Pitufos','Churros','Tostadas']
type Props={orders:Order[];products:Product[];clock:number;filter:string;onFilter:(value:string)=>void;showReady:boolean;onShowReady:(value:boolean)=>void;sound:boolean;onToggleSound:()=>void;onToggleItem:(order:Order,item:OrderItem)=>void;onMarkReady:(order:Order)=>void;onServe:(order:Order)=>void}
function elapsed(from:string,clock:number){return Math.max(0,Math.floor((clock-new Date(from).getTime())/60000))}

export function KitchenScreen({orders,products,clock,filter,onFilter,showReady,onShowReady,sound,onToggleSound,onMarkReady,onServe,onToggleItem}:Props){
 const scoped=orders.filter(order=>filter==='Todo'||(filter==='Barra'?!order.items.some(item=>foodCategories.includes(products.find(product=>product.id===item.productId)?.category??'')):order.items.some(item=>foodCategories.includes(products.find(product=>product.id===item.productId)?.category??''))))
 const tickets=scoped.filter(order=>showReady?order.status==='ready'&&!order.served:order.status==='active')
 const pending=scoped.filter(order=>order.status==='active').length
 const ready=scoped.filter(order=>order.status==='ready'&&!order.served).length
 return <>
  <div className="page-heading compact-heading"><div><span className="eyebrow wine-text">PANTALLA DE PRODUCCIÓN</span><h2>Barra y cocina</h2><p>Marca cada artículo al terminar. El reloj se congela al completar el ticket.</p></div><button className={`sound-button ${sound?'sound-on':''}`} onClick={onToggleSound}><Bell size={16}/>{sound?'Aviso sonoro activado':'Activar aviso'}</button></div>
  <div className="kitchen-toolbar"><div className="filter-pills">{['Todo','Barra','Cocina'].map(value=><button key={value} className={filter===value?'active':''} onClick={()=>onFilter(value)}>{value}</button>)}</div><div className="kitchen-stages" role="group" aria-label="Estado de comandas"><button className={!showReady?'stage-selected':''} onClick={()=>onShowReady(false)}><Timer size={16}/> En preparación <b>{pending}</b></button><button className={showReady?'stage-selected stage-ready':''} onClick={()=>onShowReady(true)}><CheckCircleIcon/> Listas <b>{ready}</b></button></div></div>
  {!tickets.length?<div className="large-empty kitchen-empty"><span>{showReady?<PackageCheck size={22}/>:<ChefHat size={22}/>}</span><h3>{showReady?'No hay tickets listos':'Pase despejado'}</h3><p>{showReady?'Los tickets preparados aparecerán aquí hasta retirarlos del pase.':'Las nuevas comandas aparecen aquí en cuanto se envían desde sala.'}</p></div>:<div className={`kitchen-grid ${showReady?'ready-grid':''}`}>{tickets.map(order=>{const minutes=elapsed(order.createdAt,clock);const readyMinutes=order.readyAt?elapsed(order.readyAt,clock):null;const done=order.status==='ready'?order.items.length:order.items.filter(item=>item.ready).length;const progress=Math.round(done/Math.max(1,order.items.length)*100);return <article className={`kitchen-ticket ${showReady?'kitchen-ticket-ready':''}`} key={order.id}>
   <header className="kitchen-ticket-head"><div className="kitchen-location"><span className="kitchen-table">{order.location}</span><span className="kitchen-meta">{order.zone} <i/> {order.waiter}</span></div><div className={`kitchen-clock ${!showReady&&minutes>=10?'clock-late':!showReady&&minutes>=6?'clock-warn':'clock-ok'}`}>{showReady?<CheckCheck size={18}/>:<Clock3 size={18}/>}<b>{showReady?`Listo${readyMinutes===null?'':` · ${readyMinutes} min`}`:`${minutes} min`}</b></div></header>
   <div className="ticket-progress"><span style={{width:`${progress}%`}}/></div>
   <div className="kitchen-ticket-summary"><b>{showReady?'Ticket completo':'Detalle de comanda'}</b><span>{done}/{order.items.length} artículos listos</span></div>
   <ul className="kitchen-items">{order.items.map(item=>{const itemComplete=showReady||Boolean(item.ready);return <li key={item.id} className={itemComplete?'kitchen-item-done':''}><button disabled={showReady} className="kitchen-item-button" aria-label={`${showReady?'Listo':item.ready?'Desmarcar':'Marcar lista'} ${item.quantity} ${item.name}`} onClick={()=>onToggleItem(order,item)}><span className="kitchen-check">{itemComplete&&<Check size={18}/>}</span><span className="kitchen-item-copy"><b>{item.quantity}<i>×</i> {item.name}</b>{(item.modifiers.length>0||item.note)&&<small>{[...item.modifiers,item.note].filter(Boolean).join(' · ')}</small>}</span></button></li>})}</ul>
   <footer className="kitchen-ticket-actions">{showReady?<button className="dispatch-button" onClick={()=>onServe(order)}><PackageCheck size={18}/> Entregar y retirar del pase</button>:<button className="complete-button" onClick={()=>onMarkReady(order)}><CheckCheck size={18}/> Marcar todo listo</button>}</footer>
  </article>})}</div>}
 </>
}
function CheckCircleIcon(){return <span className="check-circle-icon"><Check size={13}/></span>}
