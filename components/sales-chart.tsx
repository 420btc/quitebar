'use client'

import { useEffect, useRef } from 'react'
import type { Time, UTCTimestamp } from 'lightweight-charts'

type ChartType = 'Línea' | 'Área' | 'Barras'
export type ChartMetric = 'Euros' | 'Personas' | 'Cantidad'
type Point = { label: string; value: number }
type Props = { data: Point[]; type: ChartType; unit: string; dark: boolean; metric: ChartMetric }

const euro = (value: number) => new Intl.NumberFormat('es-ES', { style: 'currency', currency: 'EUR', maximumFractionDigits: 0 }).format(value)
const count = (value: number) => Math.round(value).toLocaleString('es-ES')
const tones: Record<ChartMetric, { line: string; top: string; bottom: string; bar: string; badge: string }> = {
  Euros: { line: '#d46a7d', top: 'rgba(176,67,90,.42)', bottom: 'rgba(176,67,90,.02)', bar: 'rgba(212,106,125,.55)', badge: 'rgba(140,47,67,.94)' },
  Personas: { line: '#d5a762', top: 'rgba(213,167,98,.4)', bottom: 'rgba(213,167,98,.02)', bar: 'rgba(213,167,98,.55)', badge: 'rgba(141,104,44,.95)' },
  Cantidad: { line: '#83a9d0', top: 'rgba(131,169,208,.4)', bottom: 'rgba(131,169,208,.02)', bar: 'rgba(131,169,208,.55)', badge: 'rgba(63,99,139,.95)' },
}

export function SalesChart({ data, type, unit, dark, metric }: Props) {
  const tone = tones[metric]
  const formatValue = (value: number) => metric === 'Euros' ? euro(value) : count(value)
  const boxRef = useRef<HTMLDivElement>(null)
  const tipRef = useRef<HTMLDivElement>(null)
  const badgeRef = useRef<HTMLDivElement>(null)
  const signature = data.map(point => `${point.label}:${point.value.toFixed(2)}`).join('|')
  const peakValue = data.reduce((max, point) => Math.max(max, point.value), 0)

  useEffect(() => {
    const box = boxRef.current
    if (!box) return
    let disposed = false
    let chart: { remove: () => void } | null = null
    let stopBadge: (() => void) | null = null
    let resizeObserver: ResizeObserver | null = null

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
        localization: { priceFormatter: formatValue, timeFormatter: (time: Time) => labelFor(Number(time)) },
        handleScroll: false,
        handleScale: false,
      })
      chart = chartApi

      const points = data.map((point, index) => ({ time: (base + index * step) as UTCTimestamp, value: point.value }))
      const common = { priceFormat: { type: 'custom' as const, formatter: formatValue }, lastValueVisible: false, priceLineVisible: false }
      const series = type === 'Barras'
        ? chartApi.addSeries(lib.HistogramSeries, { ...common, color: tone.bar, base: 0 })
        : type === 'Área'
          ? chartApi.addSeries(lib.AreaSeries, { ...common, lineColor: tone.line, topColor: tone.top, bottomColor: tone.bottom, lineWidth: 3 })
          : chartApi.addSeries(lib.LineSeries, { ...common, color: tone.line, lineWidth: 3 })

      series.setData(points)
      chartApi.timeScale().fitContent()

      const maxIndex = data.reduce((best, point, index) => point.value > data[best].value ? index : best, 0)
      const placeBadge = () => {
        const badge = badgeRef.current
        if (!badge) return
        if (!data[maxIndex] || data[maxIndex].value <= 0) { badge.style.opacity = '0'; return }
        const x = chartApi.timeScale().timeToCoordinate(points[maxIndex].time)
        const y = series.priceToCoordinate(data[maxIndex].value)
        if (x === null || y === null) { badge.style.opacity = '0'; return }
        const xClamped = Math.min(Math.max(x, 56), Math.max(56, box.clientWidth - 56))
        badge.style.transform = `translate(${xClamped}px, ${y}px)`
        badge.dataset.side = y < 34 ? 'below' : 'above'
        badge.style.opacity = '1'
      }
      chartApi.timeScale().subscribeVisibleTimeRangeChange(placeBadge)
      stopBadge = () => chartApi.timeScale().unsubscribeVisibleTimeRangeChange(placeBadge)
      resizeObserver = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(() => placeBadge()) : null
      resizeObserver?.observe(box)
      requestAnimationFrame(placeBadge)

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
        tip.textContent = value === undefined ? label : `${label} · ${formatValue(value)}`
      })
    })()

    return () => {
      disposed = true
      stopBadge?.()
      resizeObserver?.disconnect()
      chart?.remove()
      chart = null
    }
  }, [signature, type, dark, metric])

  return (
    <div className="tv-chart">
      <div ref={boxRef} className="tv-canvas" />
      {peakValue > 0 && <div className="tv-peak" data-metric={metric} ref={badgeRef} aria-hidden="true"><span style={{ background: tone.badge }}>Máx {formatValue(peakValue)}{metric === 'Personas' ? ' pers.' : metric === 'Cantidad' ? ' ud.' : ''}</span></div>}
      <div ref={tipRef} className="tv-tip" aria-hidden="true" />
      <span className="tv-unit">{metric === 'Euros' ? '€' : metric.toLowerCase()} por {unit}</span>
    </div>
  )
}
