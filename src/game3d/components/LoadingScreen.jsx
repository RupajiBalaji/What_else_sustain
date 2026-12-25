import React, { useState, useEffect, useRef } from 'react'
import { useProgress } from '@react-three/drei'
import { useLanguage } from '../../context/LanguageContext'
import { sound } from '../../game/soundManager'
import { audioManager } from '../audio/AudioManager'
import ModeChoice from '../../components/intro/ModeChoice'

export default function LoadingScreen({ onStart, onSwitchToLite, farmConfig, setFarmConfig, scenarioData }) {
  const { t } = useLanguage()
  const { progress: dreiProgress, active, total } = useProgress()
  const [forceReady, setForceReady] = useState(false)
  const [pendingStartMode] = useState(() => {
    try {
      if (location.pathname === '/farm/quick') return 'decision'
      if (location.pathname === '/farm/season') return 'sowing'
      const pending = sessionStorage.getItem('wes_pending_3d_start')
      if (pending === 'decision' || pending === 'sowing') {
        return pending
      }
    } catch {}
    return null
  })
  const autoStartedRef = useRef(false)

  useEffect(() => {
    const forceTimer = setTimeout(() => {
      setForceReady(true)
    }, 6000)
    return () => clearTimeout(forceTimer)
  }, [])

  const actualProgress = !active || total === 0 ? 100 : Math.min(100, Math.round(dreiProgress || 0))
  const isReady = forceReady || !active || actualProgress >= 100

  const handleStart = (mode = 'sowing') => {
    try {
      Promise.resolve(audioManager.unlock()).catch(() => {})
    } catch {}
    try {
      sound.initAudio()
      sound.playTap()
    } catch {}
    onStart(mode)
  }

  useEffect(() => {
    if (pendingStartMode && isReady && !autoStartedRef.current) {
      autoStartedRef.current = true
      // Only consume the selection once the scene commits, even on a render retry.
      try { sessionStorage.removeItem('wes_pending_3d_start') } catch {}
      handleStart(pendingStartMode)
    }
  })

  if (pendingStartMode) {
    return (
      <div
        data-testid="loading-3d-overlay"
        className="l1-root l2-page"
        style={{ position: 'fixed', inset: 0, zIndex: 100 }}
      >
        <div className="l1-container" style={{ maxWidth: '480px' }}>
          <div className="l2-progress-wrap">
            <div style={{ display: 'flex', justifyContent: 'space-between', fontWeight: 700 }}>
              <span>{t('modechoice.loading3d')}</span>
              <span>{actualProgress}%</span>
            </div>
            <div className="l2-progress-track">
              <div className="l2-progress-fill" style={{ width: `${actualProgress}%` }} />
            </div>
          </div>
        </div>
      </div>
    )
  }

  return (
    <div style={{ position: 'fixed', inset: 0, zIndex: 100, overflowY: 'auto' }}>
      <ModeChoice
        onStart3D={handleStart}
        onSwitchToLite={onSwitchToLite}
        farmConfig={farmConfig}
        setFarmConfig={setFarmConfig}
        scenarioData={scenarioData}
        isReady={isReady}
        actualProgress={actualProgress}
      />
    </div>
  )
}
