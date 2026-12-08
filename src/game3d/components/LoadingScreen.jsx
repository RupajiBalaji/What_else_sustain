import React, { useState, useEffect } from 'react'
import { useProgress } from '@react-three/drei'
import { useLanguage } from '../../context/LanguageContext'
import { sound } from '../../game/soundManager'
import { audioManager } from '../audio/AudioManager'
import SproutMascot from '../../game/SproutMascot'
import { safeStorage } from '../../utils/safeStorage'
import YourFarmModal from './YourFarmModal'

const SUSTAINABILITY_TIPS = [
  'Mulching with paddy straw retains 15–25% more soil moisture during early crop growth (Source: NPMCR).',
  'Happy Seeder sows wheat directly into standing stubble with zero burning.',
  'Baling straw can earn farmers up to ₹3,000/acre while supplying clean biomass fuel (game estimate).',
  'Bio-decomposer sprays convert stubble into organic compost in 20–25 days (Source: IARI / ICAR).',
  'Open burning destroys essential nitrogen, phosphorus, and friendly earthworms (Source: NPMCR).'
]

export default function LoadingScreen({ onStart, onSwitchToLite, farmConfig, setFarmConfig, scenarioData }) {
  const { t } = useLanguage()
  const [showYourFarm, setShowYourFarm] = useState(false)
  const { progress: dreiProgress, active, total } = useProgress()
  const [tipIndex, setTipIndex] = useState(0)
  const [isTouchDevice, setIsTouchDevice] = useState(false)
  const [isWide, setIsWide] = useState(typeof window !== 'undefined' ? window.innerWidth >= 768 : true)
  const [classCode, setClassCode] = useState(() => {
    try {
      return safeStorage.getItem('wes_student_class_code') || ''
    } catch {
      return ''
    }
  })
  const [classStatus, setClassStatus] = useState(null)
  const [forceReady, setForceReady] = useState(false)

  useEffect(() => {
    setIsTouchDevice('ontouchstart' in window || navigator.maxTouchPoints > 0)
    const onResize = () => setIsWide(window.innerWidth >= 768)
    window.addEventListener('resize', onResize)

    const tipTimer = setInterval(() => {
      setTipIndex((prev) => (prev + 1) % SUSTAINABILITY_TIPS.length)
    }, 4500)

    const forceTimer = setTimeout(() => {
      setForceReady(true)
    }, 6000)

    return () => {
      window.removeEventListener('resize', onResize)
      clearInterval(tipTimer)
      clearTimeout(forceTimer)
    }
  }, [])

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
      setClassStatus({ valid: false, message: 'Class code not found — you can still play without a code.' })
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
        background: 'linear-gradient(180deg, #F8F5EC 0%, #EFE6D2 100%)',
        zIndex: 100,
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'flex-start',
        padding: 'calc(18px + env(safe-area-inset-top, 0px)) 20px calc(24px + env(safe-area-inset-bottom, 0px)) 20px',
        fontFamily: 'system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif',
        overflowY: 'auto',
        overflowX: 'hidden',
        WebkitOverflowScrolling: 'touch',
        color: '#1A2E22'
      }}
    >
      <div
        style={{
          margin: 'auto 0',
          width: '100%',
          maxWidth: '860px',
          display: 'flex',
          flexDirection: 'column',
          gap: '16px'
        }}
      >
        {/* Header: Clear Welcome for First-Time Visitors */}
        <div
          style={{
            display: 'flex',
            flexDirection: isWide ? 'row' : 'column',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: '14px',
            backgroundColor: '#FFFFFF',
            border: '1px solid #D7CFC0',
            borderRadius: '18px',
            padding: '16px 20px',
            boxShadow: '0 4px 16px rgba(22, 56, 43, 0.06)'
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '14px', textAlign: 'left' }}>
            <div style={{ flexShrink: 0 }}>
              <SproutMascot
                expression={isReady ? 'cheering' : 'happy'}
                speech=""
                size="sm"
                bubblePosition="top"
              />
            </div>
            <div>
              <div style={{ fontSize: '0.72rem', fontWeight: 800, textTransform: 'uppercase', letterSpacing: '0.06em', color: '#2E7D32' }}>
                What Else Sustain • Choose How to Explore
              </div>
              <h2 style={{ fontSize: isWide ? '1.45rem' : '1.22rem', fontWeight: 900, color: '#16382B', margin: '2px 0 4px 0' }}>
                {isReady ? 'Test farm choices safely before they happen in real life' : t('game3d.loadingTitle')}
              </h2>
              <p style={{ margin: 0, fontSize: '0.86rem', color: '#4A5D52', lineHeight: 1.4 }}>
                Pick <strong>3D Interactive Farm</strong> to walk the village and see smoke &amp; soil effects live, or <strong>General / 2D Lite</strong> for quick challenges on any device.
              </p>
            </div>
          </div>
        </div>

        {/* Loading Progress (shown only while 3D assets load) */}
        {!isReady && (
          <div
            style={{
              backgroundColor: '#FFFFFF',
              border: '1px solid #D7CFC0',
              borderRadius: '14px',
              padding: '12px 16px'
            }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.84rem', fontWeight: 800, color: '#1B5E20', marginBottom: '6px' }}>
              <span>Loading 3D Farm Scene...</span>
              <span>{actualProgress}%</span>
            </div>
            <div style={{ width: '100%', height: '10px', backgroundColor: '#E8E0CE', borderRadius: '9999px', overflow: 'hidden' }}>
              <div
                style={{
                  width: `${actualProgress}%`,
                  height: '100%',
                  backgroundColor: '#2E7D32',
                  borderRadius: '9999px',
                  transition: 'width 0.25s ease'
                }}
              />
            </div>
          </div>
        )}

        {/* Two Clear Mode Cards: 3D Farm vs General / 2D Lite */}
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: isWide ? '1.35fr 1fr' : '1fr',
            gap: '16px',
            alignItems: 'stretch'
          }}
        >
          {/* Card 1: 3D Interactive Farm */}
          <div
            style={{
              backgroundColor: '#FFFFFF',
              border: '2px solid #2E7D32',
              borderRadius: '18px',
              padding: '18px 20px',
              display: 'flex',
              flexDirection: 'column',
              justifyContent: 'space-between',
              gap: '12px',
              boxShadow: '0 8px 24px rgba(46, 125, 50, 0.10)',
              textAlign: 'left'
            }}
          >
            <div>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '8px', marginBottom: '6px' }}>
                <span style={{ fontSize: '0.72rem', fontWeight: 800, textTransform: 'uppercase', letterSpacing: '0.06em', backgroundColor: '#E8F5E9', color: '#1B5E20', padding: '4px 10px', borderRadius: '9999px' }}>
                  3D Mode • Recommended
                </span>
                <button
                  type="button"
                  data-testid="open-your-farm-button"
                  onClick={() => setShowYourFarm(true)}
                  style={{
                    background: '#F4F7F5',
                    border: '1px solid #C8D6CC',
                    borderRadius: '9999px',
                    padding: '4px 10px',
                    color: '#1B5E20',
                    fontWeight: 700,
                    fontSize: '0.76rem',
                    cursor: 'pointer'
                  }}
                >
                  {farmConfig?.state || 'Punjab'} • {farmConfig?.acres || 5} Ac ({farmConfig?.crop || 'Paddy'}) ✎
                </button>
              </div>

              <h3 style={{ margin: '0 0 4px 0', fontSize: '1.18rem', fontWeight: 900, color: '#16382B' }}>
                3D Interactive Farm
              </h3>
              <p style={{ margin: '0 0 10px 0', fontSize: '0.84rem', color: '#4A5D52', lineHeight: 1.45 }}>
                Walk through a 3D village, compare burning vs. Happy Seeder, baling, mulching, and bio-decomposer, and watch air &amp; soil health respond.
              </p>

              {/* Compact Controls Summary */}
              <div
                style={{
                  backgroundColor: '#F7F9F7',
                  border: '1px solid #DCE5DE',
                  borderRadius: '10px',
                  padding: '8px 12px',
                  fontSize: '0.78rem',
                  color: '#314539',
                  fontWeight: 600,
                  marginBottom: '10px'
                }}
              >
                {!isTouchDevice
                  ? 'Controls: WASD / Arrows to walk · Drag mouse to look · E or Click to act'
                  : 'Controls: Joystick to walk · Drag right side to look · Tap pile to act'}
              </div>

              {scenarioData?.introStory && (
                <div
                  data-testid="season-intro-story"
                  style={{
                    backgroundColor: '#FBF8F1',
                    border: '1px solid #E5DCC9',
                    borderRadius: '10px',
                    padding: '8px 12px',
                    fontSize: '0.78rem',
                    color: '#4E3B2B',
                    lineHeight: 1.4
                  }}
                >
                  <strong>{farmConfig?.state || 'Punjab'} Dispatch:</strong> {scenarioData.introStory}
                </div>
              )}
            </div>

            {/* Action Buttons */}
            <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', marginTop: '4px' }}>
              <button
                data-testid="start-quick-play-button"
                data-legacy-id="start-3d-button"
                id="start-quick-play-btn"
                type="button"
                disabled={!isReady}
                onClick={() => handleStart('decision')}
                style={{
                  width: '100%',
                  minHeight: '48px',
                  borderRadius: '12px',
                  backgroundColor: isReady ? '#1B5E20' : '#94A89A',
                  color: '#FFFFFF',
                  border: 'none',
                  fontWeight: 800,
                  fontSize: '0.96rem',
                  cursor: isReady ? 'pointer' : 'not-allowed',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: '8px',
                  padding: '10px 14px'
                }}
              >
                <span>⚡</span>
                <span>Quick Play in 3D (Jump to Straw Decision)</span>
              </button>

              <button
                data-testid="start-full-season-button"
                type="button"
                disabled={!isReady}
                onClick={() => handleStart('sowing')}
                style={{
                  width: '100%',
                  minHeight: '44px',
                  borderRadius: '12px',
                  backgroundColor: '#F3F7F4',
                  color: '#1B5E20',
                  border: '1.5px solid #81C784',
                  fontWeight: 800,
                  fontSize: '0.88rem',
                  cursor: isReady ? 'pointer' : 'not-allowed',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: '8px',
                  padding: '8px 14px'
                }}
              >
                <span>🌱</span>
                <span>Full Season in 3D (Sowing ➔ Harvest ➔ Decision)</span>
              </button>
            </div>
          </div>

          {/* Card 2: General / 2D Lite Mode */}
          <div
            style={{
              backgroundColor: '#FFFFFF',
              border: '1.5px solid #C8D6CC',
              borderRadius: '18px',
              padding: '18px 20px',
              display: 'flex',
              flexDirection: 'column',
              justifyContent: 'space-between',
              gap: '12px',
              boxShadow: '0 4px 16px rgba(22, 56, 43, 0.05)',
              textAlign: 'left'
            }}
          >
            <div>
              <span style={{ display: 'inline-block', fontSize: '0.72rem', fontWeight: 800, textTransform: 'uppercase', letterSpacing: '0.06em', backgroundColor: '#EEF2F6', color: '#334E68', padding: '4px 10px', borderRadius: '9999px', marginBottom: '8px' }}>
                General / 2D Mode • Fast &amp; Lightweight
              </span>
              <h3 style={{ margin: '0 0 6px 0', fontSize: '1.15rem', fontWeight: 900, color: '#16382B' }}>
                General &amp; Lite Challenges
              </h3>
              <p style={{ margin: '0 0 12px 0', fontSize: '0.84rem', color: '#4A5D52', lineHeight: 1.45 }}>
                Explore everyday sustainability topics — farm straw, home plastic sorting, and village scenarios — in a fast 2D view without heavy 3D graphics.
              </p>

              <ul style={{ margin: 0, paddingLeft: '18px', fontSize: '0.8rem', color: '#3B4D43', lineHeight: 1.55 }}>
                <li>Works smoothly on older phones &amp; low bandwidth</li>
                <li>Includes Farm Straw + Home Plastic challenges</li>
                <li>Switch back to 3D anytime</li>
              </ul>
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
              <button
                type="button"
                data-testid="switch-to-lite-button"
                onClick={onSwitchToLite}
                style={{
                  width: '100%',
                  minHeight: '46px',
                  borderRadius: '12px',
                  backgroundColor: '#2B4C7E',
                  color: '#FFFFFF',
                  border: 'none',
                  fontWeight: 800,
                  fontSize: '0.92rem',
                  cursor: 'pointer',
                  padding: '10px 14px'
                }}
              >
                Open General / 2D Mode →
              </button>

              {/* Optional Class Code Input */}
              <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
                <input
                  type="text"
                  data-testid="student-class-code-input"
                  placeholder="Optional class code (e.g. PUNJAB)"
                  value={classCode}
                  onChange={(e) => handleClassCodeChange(e.target.value)}
                  maxLength={8}
                  style={{
                    width: '100%',
                    minHeight: '40px',
                    padding: '8px 12px',
                    borderRadius: '10px',
                    border: '1px solid #C8D6CC',
                    backgroundColor: '#FAFBF9',
                    fontSize: '0.82rem',
                    fontWeight: 700,
                    textAlign: 'center',
                    textTransform: 'uppercase',
                    color: '#1A2E22',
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
                      color: classStatus.valid ? '#2E7D32' : '#C62828',
                      textAlign: 'center'
                    }}
                  >
                    {classStatus.valid ? `✓ Joined Class: ${classStatus.name}` : classStatus.message}
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>

        {/* Footer Fact Tip */}
        <div
          style={{
            backgroundColor: '#E8F5E9',
            border: '1px solid #A5D6A7',
            borderRadius: '12px',
            padding: '10px 14px',
            fontSize: '0.82rem',
            color: '#1B5E20',
            fontWeight: 700,
            textAlign: 'center'
          }}
        >
          💡 {SUSTAINABILITY_TIPS[tipIndex]}
        </div>
      </div>

      {/* Your Farm Configuration Modal */}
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
  )
}
