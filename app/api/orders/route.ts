import { NextResponse } from 'next/server'
import { updateState, type Order, type OrderItem, type Product } from '@/lib/bar-db'

export const runtime='nodejs'
type Area='barra'|'cocina'
type OrderUpdate={id:string;status?:'ready'|'bill';action?:'item'|'ready'|'serve'|'bill'|'area';itemId?:string;ready?:boolean;area?:Area;payment?:string}
const foodCategories=['Pitufos','Churros','Tostadas']
function itemArea(item:OrderItem,products:Product[]):Area{
 const product=products.find(entry=>entry.id===item.productId)??products.find(entry=>entry.name.toLowerCase()===item.name.toLowerCase())
 return product&&foodCategories.includes(product.category)?'cocina':'barra'
}
function syncOrder(order:Order){
 const allReady=order.items.every(entry=>entry.ready)
 order.status=allReady?'ready':'active'
 order.readyAt=allReady?(order.readyAt??new Date().toISOString()):undefined
 order.served=false
 order.servedAt=undefined
}

export async function POST(request:Request){
 try{
  const order=await request.json() as Order
  if(!order?.id||!order.location||!Array.isArray(order.items)||!order.items.length)return NextResponse.json({error:'Comanda incompleta'},{status:400})
  order.status='active';order.items=order.items.map(item=>({...item,ready:false}))
  const state=await updateState(s=>{s.orders.unshift(order)})
  return NextResponse.json(state)
 }catch{return NextResponse.json({error:'No se pudo crear la comanda'},{status:400})}
}

export async function PATCH(request:Request){
 try{
  const update=await request.json() as OrderUpdate
  const validAction=['item','ready','serve','bill','area'].includes(update.action??'')
  const validStatus=['ready','bill'].includes(update.status??'')
  if(!update.id||(!validAction&&!validStatus))return NextResponse.json({error:'Actualización no válida'},{status:400})
  if(update.action==='area'&&update.area!=='barra'&&update.area!=='cocina')return NextResponse.json({error:'Área no válida'},{status:400})
  let notFound=false
  let invalidTransition=false
  const state=await updateState(s=>{
   const index=s.orders.findIndex(order=>order.id===update.id)
   if(index<0){notFound=true;return}
   const order=s.orders[index]
   if(update.action==='item'){
    const item=order.items.find(entry=>entry.id===update.itemId)
    if(!item||typeof update.ready!=='boolean'){notFound=true;return}
    item.ready=update.ready
    syncOrder(order)
   }else if(update.action==='area'){
    order.items=order.items.map(item=>itemArea(item,s.products)===update.area?{...item,ready:true}:item)
    syncOrder(order)
   }else if(update.action==='ready'||update.status==='ready'){
    order.items=order.items.map(item=>({...item,ready:true}))
    order.status='ready';order.readyAt=new Date().toISOString();order.served=false;order.servedAt=undefined
   }else if(update.action==='serve'){
    if(order.status==='ready'){order.served=true;order.servedAt=new Date().toISOString()}else{invalidTransition=true}
   }else if(update.action==='bill'||update.status==='bill'){
    order.status='bill'
    order.closedAt=new Date().toISOString()
    order.payment=update.payment??order.payment??'Contado'
    order.ticketNumber=order.ticketNumber??((s.ticketSeq??0)+1)
    s.ticketSeq=Math.max(s.ticketSeq??0,order.ticketNumber)
    s.history.unshift(order);s.orders.splice(index,1)
   }
  })
  if(notFound)return NextResponse.json({error:'Comanda o artículo no encontrado'},{status:404})
  if(invalidTransition)return NextResponse.json({error:'El ticket todavía no está listo para entregar'},{status:409})
  return NextResponse.json(state)
 }catch{return NextResponse.json({error:'No se pudo actualizar'},{status:400})}
}
