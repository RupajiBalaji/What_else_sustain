import React, { useEffect, useRef, useState } from 'react'
import { useGame3D } from '../context/Game3DContext'

export default function GrowingTimeLapse({ onComplete }) {
  const { seasonPhase, activeSeasonalEvent } = useGame3D()
  const [progress, setProgress] = useState(0)
  const onCompleteRef = useRef(onComplete)
  const activeEventRef = useRef(activeSeasonalEvent)
  const completedRef = useRef(false)

  onCompleteRef.current = onComplete
  activeEventRef.current = activeSeasonalEvent

  useEffect(() => {
    if (seasonPhase !== 'growing') {
      completedRef.current = false
      return
    }

    completedRef.current = false
    setProgress(0)

    const startTime = performance.now()
    const duration = 4500 // 4.5s time-lapse

    const interval = setInterval(() => {
      const elapsed = performance.now() - startTime
      const p = Math.min(100, Math.round((elapsed / duration) * 100))
      setProgress(p)
      if (p >= 100) {
        clearInterval(interval)
        completedRef.current = true
        if (!activeEventRef.current) {
          onCompleteRef.current?.()
        }
      }
    }, 100) // <= 10 text updates per second

    return () => clearInterval(interval)
  }, [seasonPhase])

  // If timer already reached 100% while a seasonal event modal was open, auto-complete once resolved
  useEffect(() => {
    if (seasonPhase === 'growing' && completedRef.current && !activeSeasonalEvent) {
      onCompleteRef.current?.()
    }
  }, [seasonPhase, activeSeasonalEvent])

  if (seasonPhase !== 'growing') return null

  return (
    <div
      data-testid="growing-timelapse-banner"
      style={{
        position: 'absolute',
        top: 'calc(75px + env(safe-area-inset-top, 0px))',
        left: '50%',
        transform: 'translateX(-50%)',
        zIndex: 85,
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        gap: '6px',
        width: 'max-content',
        maxWidth: '92vw',
        pointerEvents: 'auto',
        userSelect: 'none'
      }}
    >
      <div
        style={{
          backgroundColor: 'rgba(27, 94, 32, 0.94)',
          color: '#FFFFFF',
          padding: '8px 18px',
          borderRadius: '9999px',
          border: '2px solid #81C784',
          boxShadow: '0 4px 16px rgba(0,0,0,0.3)',
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'stretch',
          gap: '6px',
          fontWeight: 800,
          fontSize: '0.88rem'
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
          <span>☀️</span>
          <span data-testid="growing-timelapse-text">GROWING CYCLE • Time-Lapse ({progress}%)</span>
          <button
            type="button"
            data-testid="skip-growing-button"
            onClick={() => onCompleteRef.current?.()}
            style={{
              backgroundColor: '#FFD54F',
              color: '#16382B',
              border: 'none',
              borderRadius: '9999px',
              padding: '4px 12px',
              fontWeight: 900,
              fontSize: '0.78rem',
              cursor: 'pointer',
              marginLeft: '4px'
            }}
          >
            Skip ⏭️
          </button>
        </div>
        <div
          style={{
            width: '100%',
            height: '4px',
            backgroundColor: 'rgba(255, 255, 255, 0.2)',
            borderRadius: '9999px',
            overflow: 'hidden'
          }}
        >
          <div
            style={{
              width: `${progress}%`,
              height: '100%',
              backgroundColor: '#81C784',
              transition: 'width 120ms linear'
            }}
          />
        </div>
      </div>
    </div>
  )
}
