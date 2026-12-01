import { NextResponse } from 'next/server'
import { updateState, type Order, type Product } from '@/lib/bar-db'
export const runtime='nodejs'
export async function POST(request:Request){try{const {orders,products,mode}=await request.json() as {orders:Order[];products:Product[];mode:'merge'|'replace'};if(!Array.isArray(orders)||!Array.isArray(products))return NextResponse.json({error:'Importación no válida'},{status:400});const state=await updateState(s=>{s.history=mode==='replace'?orders:[...orders,...s.history];for(const p of products){const i=s.products.findIndex(x=>x.id===p.id);if(i<0)s.products.push(p);else s.products[i]=p}});return NextResponse.json(state)}catch{return NextResponse.json({error:'No se pudo importar el archivo'},{status:400})}}
