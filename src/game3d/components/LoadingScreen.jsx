import React, { useState, useEffect } from 'react'
import { motion } from 'framer-motion'
import { useProgress } from '@react-three/drei'
import { useLanguage } from '../../context/LanguageContext'
import { sound } from '../../game/soundManager'
import { audioManager } from '../audio/AudioManager'
import SproutMascot from '../../game/SproutMascot'
import { safeStorage } from '../../utils/safeStorage'
import YourFarmModal from './YourFarmModal'

const SUSTAINABILITY_TIPS = [
  '🌱 Mulching with paddy straw retains 15–25% more soil moisture during early crop growth (Source: NPMCR).',
  '🌾 Happy Seeder sows wheat directly into standing stubble with zero burning.',
  '🚜 Baling straw earns farmers up to ₹3,000/acre while supplying clean biomass fuel (game estimate).',
  '🧪 Bio-decomposer sprays convert stubble into rich organic compost in 20–25 days (Source: IARI / ICAR).',
  '💨 Open burning destroys essential nitrogen, phosphorus, and friendly earthworms (Source: NPMCR).'
]

export default function LoadingScreen({ onStart, onSwitchToLite, farmConfig, setFarmConfig, scenarioData }) {
  const { t } = useLanguage()
  const [showYourFarm, setShowYourFarm] = useState(false)
  const { progress: dreiProgress, active, total } = useProgress()
  const [tipIndex, setTipIndex] = useState(0)
  const [isTouchDevice, setIsTouchDevice] = useState(false)
  const [classCode, setClassCode] = useState(() => {
    try {
      return safeStorage.getItem('wes_student_class_code') || ''
    } catch {
      return ''
    }
  })
  const [classStatus, setClassStatus] = useState(null) // null | { valid: true, name } | { valid: false, message }

  const [forceReady, setForceReady] = useState(false)

  useEffect(() => {
    setIsTouchDevice('ontouchstart' in window || navigator.maxTouchPoints > 0)

    const tipTimer = setInterval(() => {
      setTipIndex((prev) => (prev + 1) % SUSTAINABILITY_TIPS.length)
    }, 3800)

    const forceTimer = setTimeout(() => {
      setForceReady(true)
    }, 6000)

    return () => {
      clearInterval(tipTimer)
      clearTimeout(forceTimer)
    }
  }, [])

  // Honest progress from THREE.DefaultLoadingManager (no fake timer delay)
  const actualProgress = !active || total === 0 ? 100 : Math.min(100, Math.round(dreiProgress || 0))
  const isReady = forceReady || !active || actualProgress >= 100

  const handleClassCodeChange = async (val) => {
    const clean = val.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 8)
    setClassCode(clean)
    if (clean.length >= 4) {
      try {
        const res = await fetch(`/api/classes/${clean}`)
        if (res.ok) {
          const data = await res.json()
          if (data.valid) {
            setClassStatus({ valid: true, name: data.name })
            safeStorage.setItem('wes_student_class_code', clean)
            return
          }
        }
      } catch {
        // network error fallback
      }
      setClassStatus({ valid: false, message: 'Class code not found — you can still play without a code!' })
    } else {
      setClassStatus(null)
      if (!clean) safeStorage.removeItem('wes_student_class_code')
    }
  }

  const handleStart = (mode = 'sowing') => {
    try {
      Promise.resolve(audioManager.unlock()).catch(() => {})
    } catch {
      // Safe fallback
    }
    try {
      sound.initAudio()
      sound.playTap()
    } catch {
      // Safe fallback
    }
    onStart(mode)
  }

  return (
    <div
      style={{
        position: 'fixed',
        inset: 0,
        backgroundColor: '#F6E2B3',
        zIndex: 100,
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'flex-start',
        padding: 'calc(16px + env(safe-area-inset-top, 0px)) 20px calc(24px + env(safe-area-inset-bottom, 0px)) 20px',
        fontFamily: 'system-ui, -apple-system, sans-serif',
        textAlign: 'center',
        overflowY: 'auto',
        overflowX: 'hidden',
        WebkitOverflowScrolling: 'touch'
      }}
    >
      <div
        style={{
          margin: 'auto 0',
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          width: '100%',
          maxWidth: '400px'
        }}
      >
      <SproutMascot
        expression={isReady ? 'cheering' : 'happy'}
        speech={
          isReady
            ? 'The farm is ready! Tap Start to walk in 3D!'
            : 'Loading 3D harvest fields... get ready to explore!'
        }
        size="lg"
        bubblePosition="top"
      />

      <div style={{ marginTop: '12px', maxWidth: '380px', width: '100%' }}>
        <h2 style={{ fontSize: '1.35rem', fontWeight: 900, color: '#16382B', margin: '0 0 6px 0' }}>
          {isReady ? '3D Village Ready!' : t('game3d.loadingTitle')}
        </h2>

        {/* Sustainability Tip Carousel */}
        <div
          style={{
            backgroundColor: '#E8F5E9',
            border: '1.5px solid #81C784',
            borderRadius: '12px',
            padding: '8px 12px',
            margin: '6px 0 10px 0',
            fontSize: '0.8rem',
            color: '#1B5E20',
            fontWeight: 700,
            lineHeight: 1.4,
            minHeight: '44px',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center'
          }}
        >
          {SUSTAINABILITY_TIPS[tipIndex]}
        </div>

        {/* One-time Controls Card */}
        <div
          style={{
            backgroundColor: '#FFFFFF',
            border: '2px solid #8D6E63',
            borderRadius: '16px',
            padding: '10px 14px',
            margin: '6px 0 14px 0',
            textAlign: 'left',
            boxShadow: '0 4px 12px rgba(0,0,0,0.06)'
          }}
        >
          <div
            style={{
              fontSize: '0.78rem',
              fontWeight: 900,
              color: '#2E7D32',
              textTransform: 'uppercase',
              letterSpacing: '0.04em',
              marginBottom: '6px',
              display: 'flex',
              alignItems: 'center',
              gap: '6px'
            }}
          >
            <span>🎮</span>
            <span>Controls Guide</span>
          </div>
          {!isTouchDevice ? (
            <div
              style={{
                display: 'flex',
                flexDirection: 'column',
                gap: '3px',
                fontSize: '0.82rem',
                color: '#3E2723',
                fontWeight: 700
              }}
            >
              <div>
                <span style={{ color: '#E65100' }}>⌨️ Move:</span> WASD or arrow keys to move
              </div>
              <div>
                <span style={{ color: '#0288D1' }}>🖱️ Look:</span> Drag the mouse to look around
              </div>
              <div>
                <span style={{ color: '#2E7D32' }}>🔘 Action:</span> E or Click to interact
              </div>
            </div>
          ) : (
            <div
              style={{
                display: 'flex',
                flexDirection: 'column',
                gap: '3px',
                fontSize: '0.82rem',
                color: '#3E2723',
                fontWeight: 700
              }}
            >
              <div>
                <span style={{ color: '#E65100' }}>🕹️ Move:</span> Use virtual joystick to move
              </div>
              <div>
                <span style={{ color: '#0288D1' }}>👆 Look:</span> Drag right side to look around
              </div>
              <div>
                <span style={{ color: '#2E7D32' }}>🔘 Action:</span> Tap button or straw pile to interact
              </div>
            </div>
          )}
        </div>

        {/* Progress Bar Track (hidden once ready so screen doesn't look stuck loading) */}
        {!isReady && (
          <div
            style={{
              width: '100%',
              height: '14px',
              backgroundColor: '#E0D0B0',
              borderRadius: '9999px',
              overflow: 'hidden',
              border: '2px solid #8D6E63',
              marginBottom: '18px'
            }}
          >
            <div
              style={{
                width: `${actualProgress}%`,
                height: '100%',
                backgroundColor: '#4CAF50',
                borderRadius: '9999px',
                transition: 'width 0.25s ease'
              }}
            />
          </div>
        )}

        {/* Start Button Options: Quick play (default) vs Full season */}
        {isReady ? (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '10px', width: '100%' }}>
            {/* Optional Class Code Input */}
            <div style={{ display: 'flex', flexDirection: 'column', gap: '4px', marginBottom: '2px' }}>
              <input
                type="text"
                data-testid="student-class-code-input"
                placeholder="Class code (optional, e.g. PUNJAB)"
                value={classCode}
                onChange={(e) => handleClassCodeChange(e.target.value)}
                maxLength={8}
                style={{
                  width: '100%',
                  padding: '8px 12px',
                  borderRadius: '10px',
                  border: '1.5px solid #A1887F',
                  backgroundColor: 'rgba(255, 255, 255, 0.9)',
                  fontSize: '0.85rem',
                  fontWeight: 700,
                  textAlign: 'center',
                  textTransform: 'uppercase',
                  color: '#3E2723',
                  outline: 'none',
                  boxSizing: 'border-box'
                }}
              />
              {classStatus && (
                <div
                  data-testid="class-code-feedback"
                  style={{
                    fontSize: '0.74rem',
                    fontWeight: 700,
                    color: classStatus.valid ? '#2E7D32' : '#D84315',
                    textAlign: 'center'
                  }}
                >
                  {classStatus.valid ? `✓ Joined Class: ${classStatus.name}` : classStatus.message}
                </div>
              )}
            </div>

            {/* S2. Your Farm Profile Pill */}
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                padding: '6px 12px',
                backgroundColor: 'rgba(255, 255, 255, 0.85)',
                borderRadius: '10px',
                border: '1.5px solid #A1887F',
                marginBottom: '4px'
              }}
            >
              <div style={{ fontSize: '0.80rem', fontWeight: 800, color: '#3E2723', display: 'flex', alignItems: 'center', gap: '6px' }}>
                <span>🚜</span>
                <span>{farmConfig?.state || 'Punjab'} • {farmConfig?.acres || 5} Acres {farmConfig?.crop || 'Paddy'}</span>
              </div>
              <button
                type="button"
                data-testid="open-your-farm-button"
                onClick={() => setShowYourFarm(true)}
                style={{
                  background: 'none',
                  border: 'none',
                  color: '#1B5E20',
                  fontWeight: 800,
                  fontSize: '0.78rem',
                  textDecoration: 'underline',
                  cursor: 'pointer'
                }}
              >
                Change Farm
              </button>
            </div>

            {/* Intro Story from Scenario Director */}
            {scenarioData?.introStory && (
              <div
                data-testid="season-intro-story"
                style={{
                  backgroundColor: 'rgba(255, 255, 255, 0.92)',
                  border: '1.5px solid #8D6E63',
                  borderRadius: '10px',
                  padding: '7px 12px',
                  margin: '4px 0 8px 0',
                  fontSize: '0.76rem',
                  color: '#3E2723',
                  lineHeight: 1.35,
                  textAlign: 'left'
                }}
              >
                <div style={{ fontSize: '0.68rem', fontWeight: 800, textTransform: 'uppercase', color: '#5D4037', marginBottom: '2px' }}>
                  🌾 Season Dispatch • {farmConfig?.state || 'Punjab'}
                </div>
                <div>{scenarioData.introStory}</div>
              </div>
            )}

            {/* Primary Default: Quick Play */}
            <button
              data-testid="start-quick-play-button"
              data-legacy-id="start-3d-button"
              id="start-quick-play-btn"
              type="button"
              onClick={() => handleStart('decision')}
              style={{
                width: '100%',
                minHeight: '54px',
                borderRadius: '9999px',
                backgroundColor: '#2E7D32',
                color: '#FFFFFF',
                border: '3px solid #1B5E20',
                fontWeight: 900,
                fontSize: '1.05rem',
                cursor: 'pointer',
                boxShadow: '0 5px 0 rgba(0,0,0,0.2)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: '8px'
              }}
            >
              <span>⚡</span>
              <span>Quick Play (Go straight to the straw decision)</span>
            </button>

            {/* Secondary: Full Season */}
            <button
              data-testid="start-full-season-button"
              type="button"
              onClick={() => handleStart('sowing')}
              style={{
                width: '100%',
                minHeight: '44px',
                borderRadius: '9999px',
                backgroundColor: '#FFF8E1',
                color: '#E65100',
                border: '2px solid #FFB74D',
                fontWeight: 800,
                fontSize: '0.9rem',
                cursor: 'pointer',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: '8px'
              }}
            >
              <span>🌱</span>
              <span>Full Season (Sowing ➔ Harvest ➔ Decision)</span>
            </button>
          </div>
        ) : (
          <div style={{ fontSize: '0.9rem', fontWeight: 800, color: '#2E7D32' }}>
            <span>🌱 Loading {actualProgress}%</span>
          </div>
        )}

        {/* Option to switch straight to Lite mode */}
        <div style={{ marginTop: '16px' }}>
          <button
            type="button"
            onClick={onSwitchToLite}
            style={{
              background: 'none',
              border: 'none',
              color: '#1B5E20',
              fontWeight: 700,
              fontSize: '0.85rem',
              textDecoration: 'underline',
              cursor: 'pointer'
            }}
          >
            {t('game3d.switchToLite')}
          </button>
        </div>
      </div>

      {/* S2. Your Farm Configuration Modal */}
      {showYourFarm && (
        <YourFarmModal
          initialProfile={farmConfig}
          onSave={(newProfile) => {
            setFarmConfig?.(newProfile)
            setShowYourFarm(false)
          }}
          onClose={() => setShowYourFarm(false)}
          isSettings={true}
        />
      )}
      </div>
    </div>
  )
}
