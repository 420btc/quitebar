import type { Metadata, Viewport } from 'next'
import { Analytics } from '@vercel/analytics/react'
import './globals.css'
import './whatsapp-ai.css'

export const metadata:Metadata={title:'El Quite del Calvario · TPV',description:'Gestión de comandas y TPV local para El Quite del Calvario.',applicationName:'El Quite · TPV',manifest:'/manifest.webmanifest',appleWebApp:{capable:true,statusBarStyle:'black-translucent',title:'El Quite'},icons:{icon:[{url:'/icon.svg',type:'image/svg+xml'},{url:'/icon-192.png',sizes:'192x192',type:'image/png'},{url:'/icon-512.png',sizes:'512x512',type:'image/png'}],apple:'/apple-icon.png'}}
export const viewport:Viewport={width:'device-width',initialScale:1,maximumScale:1,userScalable:false,themeColor:'#1b1918'}
export default function RootLayout({children}:{children:React.ReactNode}){return <html lang="es"><body>{children}<Analytics/></body></html>}
