import { useRef, useState, useEffect } from 'react'
import { useFrame } from '@react-three/fiber'
import { useGame3D } from '../context/Game3DContext'
import { renderStatsRef } from '../perf/MemoryStatsOverlay'

import { createGovernor } from '../perf/PerformanceGovernor.js'

export default function FpsMonitor({ hasStarted }) {
  const { reportFps, quality, setQuality, isTierLocked, dprScale, setDprScale,
    isFlyoverActive, cinematicMode, triggerToast } = useGame3D()
  const [sample] = useState(() => createGovernor({
    mobile: window.innerWidth < 768 || navigator.maxTouchPoints > 0
  }))
  const frameCountRef = useRef(0)
  const lastSampleTimeRef = useRef(performance.now())
  const lastFrameTimeRef = useRef(performance.now())
  // Bounded five-second history. Avoid allocating frame objects or shifting arrays.
  const [history] = useState(() => ({
    time: new Float64Array(1024), duration: new Float32Array(1024),
    sorted: new Float32Array(1024), next: 0, count: 0
  }))

  const active = hasStarted && !isFlyoverActive && cinematicMode === 'normal'
  useEffect(() => {
    function resetWindow() {
      frameCountRef.current = 0
      lastFrameTimeRef.current = lastSampleTimeRef.current = performance.now()
      history.next = history.count = 0
      sample({ active: false })
    }
    resetWindow()
    document.addEventListener('visibilitychange', resetWindow)
    return () => document.removeEventListener('visibilitychange', resetWindow)
  }, [active, isTierLocked, sample, history])

  useFrame(() => {
    const now = performance.now()
    const dt = now - lastFrameTimeRef.current
    lastFrameTimeRef.current = now

    if (dt > 0 && dt < 5000) {
      history.time[history.next] = now
      history.duration[history.next] = dt
      history.next = (history.next + 1) % history.time.length
      history.count = Math.min(history.count + 1, history.time.length)
    }

    frameCountRef.current++
    const elapsed = now - lastSampleTimeRef.current

    // Update every 400ms for smooth readable metric
    if (elapsed >= 400) {
      const fps = (frameCountRef.current * 1000) / elapsed
      const currentFps = Math.round(fps)
      const frameTime = parseFloat((elapsed / frameCountRef.current).toFixed(1))

      let length = 0
      for (let i = 0; i < history.count; i++) {
        if (history.time[i] >= now - 5000) history.sorted[length++] = history.duration[i]
      }
      const dts = history.sorted.subarray(0, length).sort()
      const p95Idx = Math.min(dts.length - 1, Math.floor(dts.length * 0.95))
      const p95Ms = dts.length > 0 ? parseFloat(dts[p95Idx].toFixed(1)) : frameTime
      const maxMs = dts.length > 0 ? parseFloat(dts[dts.length - 1].toFixed(1)) : frameTime

      renderStatsRef.fps = currentFps
      renderStatsRef.p95Ms = p95Ms
      renderStatsRef.maxMs = maxMs

      reportFps(currentFps, frameTime)
      const next = sample({
        active: active && !document.hidden, locked: isTierLocked, elapsed, fps, quality, dprScale
      })
      if (next) {
        setQuality(next.quality)
        setDprScale(next.dprScale)
        if (next.quality !== quality || next.dprScale < dprScale) {
          triggerToast('Adjusted graphics for smooth play')
        }
      }
      frameCountRef.current = 0
      lastSampleTimeRef.current = now
    }
  })

  return null
}
