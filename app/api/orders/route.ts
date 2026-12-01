import { NextResponse } from 'next/server'
import { updateState, type Order } from '@/lib/bar-db'

export const runtime='nodejs'
type OrderUpdate={id:string;status?:'ready'|'bill';action?:'item'|'ready'|'serve'|'bill';itemId?:string;ready?:boolean}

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
  const validAction=['item','ready','serve','bill'].includes(update.action??'')
  const validStatus=['ready','bill'].includes(update.status??'')
  if(!update.id||(!validAction&&!validStatus))return NextResponse.json({error:'Actualización no válida'},{status:400})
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
    const allReady=order.items.every(entry=>entry.ready)
    order.status=allReady?'ready':'active'
    order.readyAt=allReady?(order.readyAt??new Date().toISOString()):undefined
    order.served=false;order.servedAt=undefined
   }else if(update.action==='ready'||update.status==='ready'){
    order.items=order.items.map(item=>({...item,ready:true}))
    order.status='ready';order.readyAt=new Date().toISOString();order.served=false;order.servedAt=undefined
   }else if(update.action==='serve'){
    if(order.status==='ready'){order.served=true;order.servedAt=new Date().toISOString()}else{invalidTransition=true}
   }else if(update.action==='bill'||update.status==='bill'){
    order.status='bill';s.history.unshift(order);s.orders.splice(index,1)
   }
  })
  if(notFound)return NextResponse.json({error:'Comanda o artículo no encontrado'},{status:404})
  if(invalidTransition)return NextResponse.json({error:'El ticket todavía no está listo para entregar'},{status:409})
  return NextResponse.json(state)
 }catch{return NextResponse.json({error:'No se pudo actualizar'},{status:400})}
}
