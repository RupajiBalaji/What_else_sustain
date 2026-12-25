import { lifeText } from './lifeText'
import { useLanguage } from '../../context/LanguageContext'
import { useEffect, useRef, useState } from 'react'
import { useGame3D } from '../context/Game3DContext'

export default function GrowingTimeLapse({ onComplete }) {
  const { language } = useLanguage()
  const [title, skip] = {
    en: ['Crop growth · Time-lapse', 'Skip'],
    hi: ['फसल की बढ़त · तेज़ दृश्य', 'आगे बढ़ें'],
    te: ['పంట పెరుగుదల · వేగవంతమైన దృశ్యం', 'ముందుకు వెళ్లండి']
  }[language]
  const { seasonPhase, conditions } = useGame3D()
  const [progress, setProgress] = useState(0)
  const onCompleteRef = useRef(onComplete)
  const completedRef = useRef(false)

  onCompleteRef.current = onComplete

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
      if (completedRef.current) return
      const elapsed = performance.now() - startTime
      const p = Math.min(100, Math.round((elapsed / duration) * 100))
      setProgress(p)
      if (p >= 100) {
        clearInterval(interval)
        completedRef.current = true
        onCompleteRef.current?.()
      }
    }, 100) // <= 10 text updates per second

    return () => clearInterval(interval)
  }, [seasonPhase])

  if (seasonPhase !== 'growing') return null

  return (
    <div
      data-testid="growing-timelapse-banner"
      style={{
        position: 'absolute',
        bottom: 'calc(160px + env(safe-area-inset-bottom, 0px))',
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
      <div className="weather-note" data-testid="season-weather" data-sky={conditions.sky} role="status">
        {lifeText[language].sky[conditions.sky]} · {conditions.speedMs} m/s
      </div>
      <div
        style={{
          backgroundColor: '#19201f',
          color: '#FFFFFF',
          padding: '8px 18px',
          borderRadius: '9999px',
          border: '1px solid #866640',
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

          <span data-testid="growing-timelapse-text">{title} <span style={{ display: 'inline-block', width: '5ch', textAlign: 'right', fontVariantNumeric: 'tabular-nums' }}>{progress}%</span></span>
          <button
            type="button"
            data-testid="skip-growing-button"
            onClick={() => {
              if (completedRef.current) return
              completedRef.current = true
              onCompleteRef.current?.()
            }}
            style={{
              backgroundColor: '#edb35e',
              minHeight: '44px',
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
            {skip}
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
