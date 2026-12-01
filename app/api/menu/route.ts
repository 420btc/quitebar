import { NextResponse } from 'next/server'
import { updateState, type Product } from '@/lib/bar-db'
export const runtime='nodejs'
export async function PATCH(request:Request){try{const product=await request.json() as Product;if(!product?.id)return NextResponse.json({error:'Producto no válido'},{status:400});const state=await updateState(s=>{const i=s.products.findIndex(p=>p.id===product.id);if(i<0)s.products.push(product);else s.products[i]=product});return NextResponse.json(state)}catch{return NextResponse.json({error:'No se pudo actualizar la carta'},{status:400})}}
