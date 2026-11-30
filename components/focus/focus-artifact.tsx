'use client'

import { useEffect, useRef } from 'react'
import type { FocusMode, FocusStatus } from '@/lib/focus-store'
import { VesselEngine } from './vessel-engine'

type Props = {
  progress: number
  status: FocusStatus
  mode: FocusMode
  motion: boolean
  dischargeKey: string | null
}

export function FocusArtifact({ progress, status, mode, motion, dischargeKey }: Props) {
  const boxRef = useRef<HTMLDivElement>(null)
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const engineRef = useRef<VesselEngine | null>(null)
  const firstKey = useRef(dischargeKey)

  useEffect(() => {
    const box = boxRef.current
    const canvas = canvasRef.current
    if (!box || !canvas) return
    const engine = new VesselEngine(canvas)
    engineRef.current = engine
    const ro = new ResizeObserver(() => engine.resize(box.clientWidth, box.clientHeight))
    ro.observe(box)
    engine.resize(box.clientWidth, box.clientHeight)
    const io = new IntersectionObserver(([e]) => engine.setVisible(e.isIntersecting))
    io.observe(box)
    const onVis = () => engine.setPageVisible(!document.hidden)
    document.addEventListener('visibilitychange', onVis)
    return () => {
      ro.disconnect()
      io.disconnect()
      document.removeEventListener('visibilitychange', onVis)
      engine.destroy()
      engineRef.current = null
    }
  }, [])

  const placed = useRef(false)
  useEffect(() => {
    engineRef.current?.set({ progress, status, mode }, !placed.current)
    placed.current = true
  }, [progress, status, mode])

  useEffect(() => {
    engineRef.current?.setMotion(motion)
  }, [motion])

  useEffect(() => {
    if (dischargeKey && dischargeKey !== firstKey.current) engineRef.current?.fireDischarge()
    firstKey.current = dischargeKey
  }, [dischargeKey])

  return (
    <div ref={boxRef} className="focus-chamber relative h-full w-full overflow-hidden" aria-hidden="true">
      <canvas ref={canvasRef} className="absolute inset-0 block" />
      <div className="lab-vignette pointer-events-none absolute inset-0" />
    </div>
  )
}
