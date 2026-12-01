'use client'

import { useEffect, useRef } from 'react'
import type { Time, UTCTimestamp } from 'lightweight-charts'

type ChartType = 'Línea' | 'Área' | 'Barras'
type Point = { label: string; value: number }
type Props = { data: Point[]; type: ChartType; unit: string; dark: boolean }

const euro = (value: number) => new Intl.NumberFormat('es-ES', { style: 'currency', currency: 'EUR', maximumFractionDigits: 0 }).format(value)

export function SalesChart({ data, type, unit, dark }: Props) {
  const boxRef = useRef<HTMLDivElement>(null)
  const tipRef = useRef<HTMLDivElement>(null)
  const signature = data.map(point => `${point.label}:${point.value.toFixed(2)}`).join('|')

  useEffect(() => {
    const box = boxRef.current
    if (!box) return
    let disposed = false
    let chart: { remove: () => void } | null = null

    void (async () => {
      const lib = await import('lightweight-charts')
      if (disposed || !boxRef.current) return

      const base = Date.UTC(2026, 0, 1, 0, 0, 0) / 1000
      const step = 60
      const labelFor = (time: number) => data[Math.round((time - base) / step)]?.label ?? ''
      const textColor = dark ? '#c3beb7' : '#554f4a'

      const chartApi = lib.createChart(box, {
        autoSize: true,
        layout: {
          background: { type: lib.ColorType.Solid, color: 'transparent' },
          textColor,
          fontFamily: 'Arial, Helvetica, sans-serif',
          fontSize: 12,
        },
        grid: {
          vertLines: { visible: false },
          horzLines: { color: dark ? 'rgba(255,255,255,.07)' : 'rgba(35,32,29,.08)' },
        },
        rightPriceScale: { borderVisible: false, scaleMargins: { top: 0.18, bottom: 0.08 } },
        timeScale: {
          borderVisible: false,
          rightOffset: 1,
          barSpacing: 8,
          fixLeftEdge: true,
          fixRightEdge: true,
          timeVisible: true,
          secondsVisible: false,
          tickMarkFormatter: (time: Time) => labelFor(Number(time)) || null,
        },
        crosshair: {
          mode: lib.CrosshairMode.Normal,
          vertLine: { color: 'rgba(212,106,125,.7)', width: 1, style: lib.LineStyle.Dashed, labelBackgroundColor: '#8c2f43' },
          horzLine: { color: 'rgba(212,106,125,.4)', width: 1, style: lib.LineStyle.Dashed, labelBackgroundColor: '#8c2f43' },
        },
        localization: { priceFormatter: euro, timeFormatter: (time: Time) => labelFor(Number(time)) },
        handleScroll: false,
        handleScale: false,
      })
      chart = chartApi

      const points = data.map((point, index) => ({ time: (base + index * step) as UTCTimestamp, value: point.value }))
      const common = { priceFormat: { type: 'custom' as const, formatter: euro }, lastValueVisible: false, priceLineVisible: false }
      const series = type === 'Barras'
        ? chartApi.addSeries(lib.HistogramSeries, { ...common, color: 'rgba(212,106,125,.55)', base: 0 })
        : type === 'Área'
          ? chartApi.addSeries(lib.AreaSeries, { ...common, lineColor: '#d46a7d', topColor: 'rgba(176,67,90,.42)', bottomColor: 'rgba(176,67,90,.02)', lineWidth: 3 })
          : chartApi.addSeries(lib.LineSeries, { ...common, color: '#d46a7d', lineWidth: 3 })

      series.setData(points)
      chartApi.timeScale().fitContent()

      const tip = tipRef.current
      chartApi.subscribeCrosshairMove(param => {
        if (!tip) return
        if (!param.time || !param.point) {
          tip.style.opacity = '0'
          return
        }
        const value = (param.seriesData.get(series) as { value?: number } | undefined)?.value
        const label = labelFor(Number(param.time))
        tip.style.opacity = '1'
        tip.textContent = value === undefined ? label : `${label} · ${euro(value)}`
      })
    })()

    return () => {
      disposed = true
      chart?.remove()
      chart = null
    }
  }, [signature, type, dark])

  return (
    <div className="tv-chart">
      <div ref={boxRef} className="tv-canvas" />
      <div ref={tipRef} className="tv-tip" aria-hidden="true" />
      <span className="tv-unit">por {unit}</span>
    </div>
  )
}
