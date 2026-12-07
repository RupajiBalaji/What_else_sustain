import React, { useState, useEffect, useRef, useCallback } from 'react'
import { useLanguage } from '../../context/LanguageContext'
import { useGame3D } from '../context/Game3DContext'
import { playerInput } from './FarmerPlayer'
import ChoiceWheel from './ChoiceWheel'
import InWorldChoicePanel from './InWorldChoicePanel'
import SmokeMeterHUD from './SmokeMeterHUD'
import ConsequenceCallouts from './ConsequenceCallouts'
import OneSeasonLaterModal from './OneSeasonLaterModal'
import RewindGlitchOverlay from './RewindGlitchOverlay'
import RupeeCounterHUD from './RupeeCounterHUD'
import ComparisonSliderModal from './ComparisonSliderModal'
import PledgeCardModal from './PledgeCardModal'
import QuizModal from './QuizModal'
import SettingsDrawer from './SettingsDrawer'
import SowingMiniGame from './SowingMiniGame'
import GrowingTimeLapse from './GrowingTimeLapse'
import SeasonalEventModal from './SeasonalEventModal'
import SeasonReportModal from './SeasonReportModal'
import AchievementsPanel from './AchievementsPanel'
import { HINT_TEXTS } from '../../services/directorClient'
import { recordComponentRender } from '../perf/MemoryStatsOverlay'

export default function HUDOverlay({ onSwitchToLite }) {
  recordComponentRender('HUDOverlay')
  const { t, language = 'en' } = useLanguage()
  const {
    persistentState,
    seasonPhase,
    activeSeasonalEvent,
    resolveSeasonalEvent,
    showSeasonReport,
    setShowSeasonReport,
    showAchievements,
    setShowAchievements,
    nextSeason,
    replaySeason,
    windState,
    quality,
    toggleQuality,
    interactionTarget,
    nearestPileInfo,
    activeAlternative,
    altCompleted,
    hasMadeChoice,
    harvestState,
    harvestProgress,
    skipHarvest,
    jumpToDecisionPhase,
    setInteractionTarget,
    handleInteract,
    rotateCamera,
    zoomCamera,
    resetCamera,
    watchVillage,
    proceedToSeasonReport,
    burnState,
    useInWorldChoices,
    showOneSeasonModal,
    setShowOneSeasonModal,
    showPledgeModal,
    setShowPledgeModal,
    quizState,
    setQuizState,
    openQuiz,
    closeQuiz,
    setPersistentState,
    showComparison,
    setShowComparison,
    showFps,
    toggleFps,
    fps,
    frameTimeMs,
    showSettings,
    setShowSettings,
    toastNotice,
    invertLook,
    scenarioData,
    isAnyModalOpen,
    isRewinding,
    dismissedDirectorHint,
    setDismissedDirectorHint,
    isTourActive,
    tourStuckPrompt,
    skipPileTour
  } = useGame3D()

  const handleGrowingComplete = useCallback(() => {
    resolveSeasonalEvent(null)
  }, [resolveSeasonalEvent])

  // Mobile virtual joystick state
  const [isTouchDevice, setIsTouchDevice] = useState(false)
  const [isMobile, setIsMobile] = useState(() => (typeof window !== 'undefined' ? window.innerWidth < 640 : false))
  const [isShortLandscape, setIsShortLandscape] = useState(() => (typeof window !== 'undefined' ? window.innerHeight < 500 : false))
  const joystickBaseRef = useRef(null)
  const [knobPos, setKnobPos] = useState({ x: 0, y: 0 })
  const isDraggingJoystickRef = useRef(false)
  const joystickTouchIdRef = useRef(null)

  // Look touch surface state
  const lookTouchIdRef = useRef(null)
  const lastLookXRef = useRef(0)

  const isChoicePanelOpen =
    Boolean(useInWorldChoices) &&
    (harvestState === 'harvested' || seasonPhase === 'decision') &&
    burnState === 'idle' &&
    activeAlternative === null &&
    !hasMadeChoice

  useEffect(() => {
    setIsTouchDevice('ontouchstart' in window || navigator.maxTouchPoints > 0)
    const handleResize = () => {
      setIsMobile(window.innerWidth < 640)
      setIsShortLandscape(window.innerHeight < 500)
    }
    window.addEventListener('resize', handleResize)
    return () => window.removeEventListener('resize', handleResize)
  }, [])

  useEffect(() => {
    // Keyboard 'E' listener for straw interaction
    const handleKeyDown = (e) => {
      if (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA') return
      if (e.key === 'e' || e.key === 'E') {
        if (interactionTarget) {
          handleInteract()
        }
      }
    }
    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [interactionTarget, handleInteract])

  // Touch handlers for virtual joystick
  const handleJoystickTouchStart = (e) => {
    e.preventDefault()
    const touch = e.changedTouches[0]
    joystickTouchIdRef.current = touch.identifier
    isDraggingJoystickRef.current = true
    updateJoystick(touch.clientX, touch.clientY)
  }

  const handleJoystickTouchMove = (e) => {
    e.preventDefault()
    if (!isDraggingJoystickRef.current) return
    for (let i = 0; i < e.changedTouches.length; i++) {
      const touch = e.changedTouches[i]
      if (touch.identifier === joystickTouchIdRef.current) {
        updateJoystick(touch.clientX, touch.clientY)
        break
      }
    }
  }

  const handleJoystickTouchEnd = (e) => {
    for (let i = 0; i < e.changedTouches.length; i++) {
      if (e.changedTouches[i].identifier === joystickTouchIdRef.current) {
        isDraggingJoystickRef.current = false
        joystickTouchIdRef.current = null
        setKnobPos({ x: 0, y: 0 })
        playerInput.joystickX = 0
        playerInput.joystickY = 0
        break
      }
    }
  }

  // Reset virtual joystick on blur, visibilitychange (document.hidden), or when modals / choice panel open
  useEffect(() => {
    const resetTouchJoystick = () => {
      isDraggingJoystickRef.current = false
      joystickTouchIdRef.current = null
      setKnobPos({ x: 0, y: 0 })
      playerInput.joystickX = 0
      playerInput.joystickY = 0
    }

    if (isAnyModalOpen || isChoicePanelOpen) {
      resetTouchJoystick()
    }

    const handleVisibility = () => {
      if (document.hidden) resetTouchJoystick()
    }

    window.addEventListener('blur', resetTouchJoystick)
    document.addEventListener('visibilitychange', handleVisibility)
    return () => {
      window.removeEventListener('blur', resetTouchJoystick)
      document.removeEventListener('visibilitychange', handleVisibility)
    }
  }, [isAnyModalOpen, isChoicePanelOpen])

  const updateJoystick = (clientX, clientY) => {
    if (!joystickBaseRef.current) return
    const rect = joystickBaseRef.current.getBoundingClientRect()
    const centerX = rect.left + rect.width / 2
    const centerY = rect.top + rect.height / 2

    const dx = clientX - centerX
    const dy = clientY - centerY
    const dist = Math.sqrt(dx * dx + dy * dy)
    const maxRadius = 45
    const deadzone = 7 // 0.15 * 45px deadzone to eliminate touch drift

    if (dist < deadzone) {
      setKnobPos({ x: 0, y: 0 })
      playerInput.joystickX = 0
      playerInput.joystickY = 0
      return
    }

    const clampedDist = Math.min(dist, maxRadius)
    const angle = Math.atan2(dy, dx)
    const knobX = Math.cos(angle) * clampedDist
    const knobY = Math.sin(angle) * clampedDist

    setKnobPos({ x: knobX, y: knobY })
    // Remap deadzone range smoothly to 0..1
    const normalizedMag = (clampedDist - deadzone) / (maxRadius - deadzone)
    playerInput.joystickX = Math.cos(angle) * normalizedMag
    playerInput.joystickY = Math.sin(angle) * normalizedMag
  }

  // Touch handlers for Drag-to-Look area (right side)
  const handleLookTouchStart = (e) => {
    const touch = e.changedTouches[0]
    lookTouchIdRef.current = touch.identifier
    lastLookXRef.current = touch.clientX
  }

  const handleLookTouchMove = (e) => {
    for (let i = 0; i < e.changedTouches.length; i++) {
      const touch = e.changedTouches[i]
      if (touch.identifier === lookTouchIdRef.current) {
        const dx = touch.clientX - lastLookXRef.current
        lastLookXRef.current = touch.clientX
        playerInput.lookDeltaX = invertLook ? -dx : dx
        break
      }
    }
  }

  const handleLookTouchEnd = (e) => {
    for (let i = 0; i < e.changedTouches.length; i++) {
      if (e.changedTouches[i].identifier === lookTouchIdRef.current) {
        lookTouchIdRef.current = null
        playerInput.lookDeltaX = 0
        break
      }
    }
  }

  if (typeof window !== 'undefined' && new URLSearchParams(window.location.search).get('hideUi') === '1') {
    return null
  }

  return (
    <div
      style={{
        position: 'absolute',
        inset: 0,
        pointerEvents: 'none',
        display: 'flex',
        flexDirection: 'column',
        justifyContent: 'space-between',
        padding: 'calc(14px + env(safe-area-inset-top, 0px)) calc(14px + env(safe-area-inset-right, 0px)) calc(14px + env(safe-area-inset-bottom, 0px)) calc(14px + env(safe-area-inset-left, 0px))',
        zIndex: 50,
        fontFamily: 'system-ui, -apple-system, sans-serif',
        userSelect: 'none'
      }}
    >
      {/* TOP HEADER CLUSTER (Respects safe-area insets) */}
      <div
        style={{
          display: 'flex',
          flexDirection: 'column',
          gap: '6px',
          width: '100%',
          pointerEvents: 'none'
        }}
      >
        {/* 1. TOP HUD BAR: Single non-wrapping row, icons with short numbers only, secondary items in Settings */}
        <div
          data-testid="top-hud-bar"
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: '4px',
            flexWrap: 'nowrap',
            width: '100%',
            pointerEvents: 'auto'
          }}
        >
          {/* Status Chips: Single compact row */}
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '4px',
              flexWrap: 'nowrap',
              overflowX: 'hidden'
            }}
          >
            {/* Season Badge */}
            <div
              data-testid="hud-season-chip"
              title={`Season ${persistentState?.seasonIndex || 1}, Year ${persistentState?.yearIndex || 1}`}
              style={{
                backgroundColor: 'rgba(27, 94, 32, 0.92)',
                color: '#FFFFFF',
                padding: '3px 7px',
                borderRadius: '9999px',
                fontWeight: 900,
                fontSize: '0.74rem',
                border: '1.5px solid #81C784',
                display: 'flex',
                alignItems: 'center',
                gap: '3px',
                flexShrink: 0,
                whiteSpace: 'nowrap'
              }}
            >
              <span>🌾</span>
              <span>S{persistentState?.seasonIndex || 1}</span>
            </div>

            {/* Soil Health */}
            <div
              data-testid="hud-soil-chip"
              title="Soil Health"
              style={{
                backgroundColor: 'rgba(255, 255, 255, 0.94)',
                color: '#3E2723',
                border: '1.5px solid #8D6E63',
                borderRadius: '9999px',
                padding: '3px 6px',
                fontWeight: 800,
                fontSize: '0.74rem',
                display: 'flex',
                alignItems: 'center',
                gap: '3px',
                flexShrink: 0,
                whiteSpace: 'nowrap'
              }}
            >
              <span>🪱</span>
              <span>{Math.round(persistentState?.soilHealth ?? 70)}%</span>
            </div>

            {/* Village Health */}
            <div
              data-testid="hud-village-chip"
              title="Village Air & Health"
              style={{
                backgroundColor: 'rgba(255, 255, 255, 0.94)',
                color: '#1B5E20',
                border: '1.5px solid #81C784',
                borderRadius: '9999px',
                padding: '3px 6px',
                fontWeight: 800,
                fontSize: '0.74rem',
                display: 'flex',
                alignItems: 'center',
                gap: '3px',
                flexShrink: 0,
                whiteSpace: 'nowrap'
              }}
            >
              <span>🏡</span>
              <span>{Math.round(persistentState?.villageHealth ?? 75)}%</span>
            </div>

            {/* Money */}
            <div
              data-testid="hud-money-chip"
              title={`Capital: ₹${(persistentState?.money ?? 12000).toLocaleString('en-IN')}`}
              style={{
                backgroundColor: 'rgba(255, 255, 255, 0.94)',
                color: '#BF360C',
                border: '1.5px solid #FFB74D',
                borderRadius: '9999px',
                padding: '3px 6px',
                fontWeight: 800,
                fontSize: '0.74rem',
                display: 'flex',
                alignItems: 'center',
                gap: '3px',
                flexShrink: 0,
                whiteSpace: 'nowrap'
              }}
            >
              <span>💰</span>
              <span>₹{Math.round((persistentState?.money ?? 12000) / 1000)}k</span>
            </div>

            {/* Reputation (Desktop / Tablet only to prevent mobile row clipping) */}
            {!isMobile && (
              <div
                data-testid="hud-reputation-chip"
                title="Reputation"
                style={{
                  backgroundColor: 'rgba(255, 255, 255, 0.94)',
                  color: '#4A148C',
                  border: '1.5px solid #BA68C8',
                  borderRadius: '9999px',
                  padding: '3px 6px',
                  fontWeight: 800,
                  fontSize: '0.74rem',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '3px',
                  flexShrink: 0,
                  whiteSpace: 'nowrap'
                }}
              >
                <span>👑</span>
                <span>{Math.round(persistentState?.reputation ?? 50)}</span>
              </div>
            )}

            {/* Wind Indicator (Desktop / Tablet only to prevent mobile row clipping) */}
            {!isMobile && (
              <div
                data-testid="hud-wind-chip"
                style={{
                  padding: '3px 6px',
                  borderRadius: '9999px',
                  backgroundColor: 'rgba(255, 255, 255, 0.94)',
                  border: '1.5px solid #0288D1',
                  color: '#01579B',
                  fontWeight: 800,
                  fontSize: '0.74rem',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '3px',
                  flexShrink: 0,
                  whiteSpace: 'nowrap'
                }}
                title="Current Wind Direction & Speed (affects smoke dispersion)"
              >
                <span>🧭</span>
                <span
                  style={{
                    display: 'inline-block',
                    transform: `rotate(${windState?.directionDeg || 75}deg)`,
                    fontSize: '0.85rem',
                    transition: 'transform 0.4s ease'
                  }}
                >
                  ⬆️
                </span>
                <span>{windState?.speedMs || 3.8}m/s</span>
              </div>
            )}
          </div>

          {/* Right: Settings Drawer Trigger Button */}
          <div style={{ display: 'flex', alignItems: 'center', gap: '4px', flexShrink: 0 }}>
            {showFps && (
              <button
                type="button"
                onClick={toggleFps}
                style={{
                  padding: '3px 6px',
                  borderRadius: '9999px',
                  backgroundColor: '#E8F5E9',
                  border: '1px solid #37474F',
                  fontWeight: 800,
                  fontSize: '0.7rem',
                  color: '#263238',
                  cursor: 'pointer',
                  whiteSpace: 'nowrap'
                }}
              >
                {fps}F
              </button>
            )}
            <button
              type="button"
              data-testid="settings-toggle-button"
              onClick={() => setShowSettings(true)}
              style={{
                minHeight: '34px',
                padding: '3px 8px',
                borderRadius: '9999px',
                backgroundColor: 'rgba(255, 255, 255, 0.95)',
                border: '1.5px solid #2E7D32',
                fontWeight: 800,
                fontSize: '0.76rem',
                color: '#16382B',
                cursor: 'pointer',
                display: 'flex',
                alignItems: 'center',
                gap: '3px',
                whiteSpace: 'nowrap',
                boxShadow: '0 2px 6px rgba(0,0,0,0.15)'
              }}
              title="Open Settings (Quality, Audio, Mode, Badges)"
              aria-label="Open Settings"
            >
              <span>⚙️</span>
              <span style={{ display: 'inline' }}>Settings</span>
            </button>
          </div>
        </div>

        {/* 2. ONE OBJECTIVE BANNER (Shown only when harvest is active or done without in-world choice panel open) */}
        {seasonPhase === 'harvest' && harvestState === 'harvesting' && (
          <div
            style={{
              alignSelf: 'center',
              display: 'flex',
              alignItems: 'center',
              gap: '10px',
              backgroundColor: 'rgba(27, 94, 32, 0.95)',
              color: '#FFFFFF',
              border: '2.5px solid #81C784',
              borderRadius: '9999px',
              padding: '6px 16px',
              boxShadow: '0 4px 14px rgba(0,0,0,0.25)',
              pointerEvents: 'auto',
              maxWidth: '92vw'
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: '6px', fontWeight: 800, fontSize: '0.86rem' }}>
              <span>🚜</span>
              <span>{t('game3d.harvestingBanner')}</span>
              <span style={{ fontSize: '0.78rem', color: '#C8E6C9' }}>{Math.round((harvestProgress || 0) * 100)}%</span>
            </div>
            <button
              type="button"
              key="skip-harvest-button"
              data-testid="skip-harvest-button"
              onClick={skipHarvest}
              style={{
                padding: '4px 12px',
                borderRadius: '9999px',
                backgroundColor: '#FFD54F',
                color: '#16382B',
                border: 'none',
                fontWeight: 900,
                fontSize: '0.8rem',
                cursor: 'pointer'
              }}
            >
              {t('game3d.skipHarvestBtn')}
            </button>
          </div>
        )}

        {/* Objective Banner: Walk to straw pile (Hidden whenever in-world choice panel is open) */}
        {!hasMadeChoice && burnState === 'idle' && (seasonPhase === 'decision' || harvestState === 'harvested') && seasonPhase !== 'sowing' && seasonPhase !== 'growing' && !interactionTarget && (
          <div
            style={{
              alignSelf: 'center',
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              gap: '4px',
              maxWidth: '92vw',
              pointerEvents: 'none'
            }}
          >
            <div
              style={{
                backgroundColor: 'rgba(22, 56, 43, 0.92)',
                color: '#FFFFFF',
                border: '2px solid rgba(255, 255, 255, 0.45)',
                borderRadius: '9999px',
                padding: '6px 16px',
                fontWeight: 800,
                fontSize: '0.86rem',
                boxShadow: '0 4px 14px rgba(0,0,0,0.25)',
                display: 'flex',
                alignItems: 'center',
                gap: '8px',
                whiteSpace: 'nowrap',
                pointerEvents: 'auto'
              }}
            >
              <span>🌾</span>
              <span>{t('game3d.objectiveWalkToPile')}</span>
              <button
                type="button"
                data-testid="open-choices-banner-btn"
                onClick={() => setInteractionTarget({ id: 'straw_1', x: -3.2, z: 12.5, scale: 1.0, label: 'Nearby Golden Straw Mound' })}
                style={{
                  padding: '3px 10px',
                  borderRadius: '9999px',
                  backgroundColor: '#FFD54F',
                  color: '#16382B',
                  border: 'none',
                  fontWeight: 900,
                  fontSize: '0.78rem',
                  cursor: 'pointer'
                }}
              >
                Open Choices ➔
              </button>
            </div>
            {nearestPileInfo && (
              <div
                style={{
                  backgroundColor: 'rgba(255, 255, 255, 0.94)',
                  color: '#16382B',
                  border: '1.5px solid #FFB300',
                  borderRadius: '9999px',
                  padding: '2px 10px',
                  fontSize: '0.75rem',
                  fontWeight: 800,
                  display: 'flex',
                  alignItems: 'center',
                  gap: '4px'
                }}
              >
                <span>{Math.round(nearestPileInfo.distance)}m</span>
                <span
                  style={{
                    display: 'inline-block',
                    transform: `rotate(${nearestPileInfo.angleDeg}deg)`,
                    fontSize: '0.95rem'
                  }}
                >
                  ⬆️
                </span>
              </div>
            )}
          </div>
        )}

        {/* Local Agronomic Hint from Scenario Director (Dismissible once per session; hidden during rewind/consequence/alternatives) */}
        {!isRewinding && !dismissedDirectorHint && scenarioData?.localHint && (seasonPhase === 'decision' || harvestState === 'harvested') && burnState === 'idle' && !activeAlternative && !hasMadeChoice && (
          <div
            data-testid="director-local-hint"
            style={{
              position: 'absolute',
              top: isMobile ? 'calc(54px + env(safe-area-inset-top, 0px))' : 'auto',
              bottom: isMobile ? 'auto' : '100px',
              left: isMobile ? '12px' : '16px',
              right: isMobile ? '52px' : 'auto',
              maxWidth: isMobile ? 'calc(100vw - 64px)' : '320px',
              backgroundColor: 'rgba(20, 26, 32, 0.95)',
              border: '1.5px solid #81C784',
              borderRadius: '12px',
              padding: '10px 14px',
              boxShadow: '0 8px 24px rgba(0,0,0,0.3)',
              color: '#FFFFFF',
              zIndex: 100,
              display: 'flex',
              alignItems: 'flex-start',
              justifyContent: 'space-between',
              gap: '10px',
              pointerEvents: 'auto'
            }}
          >
            <div>
              <div style={{ color: '#81C784', fontWeight: 800, fontSize: '0.68rem', textTransform: 'uppercase', marginBottom: '2px' }}>
                💡 Regional Advisory
              </div>
              <div style={{ fontSize: '0.78rem', lineHeight: 1.35 }}>
                {HINT_TEXTS[scenarioData.localHint]?.[language] || HINT_TEXTS[scenarioData.localHint]?.en || scenarioData.localHint}
              </div>
            </div>
            <button
              type="button"
              data-testid="dismiss-local-hint-button"
              aria-label="Dismiss advisory hint"
              onClick={() => setDismissedDirectorHint(true)}
              style={{
                background: 'none',
                border: 'none',
                color: '#B0BEC5',
                fontSize: '1.1rem',
                cursor: 'pointer',
                padding: '4px 8px',
                minWidth: '32px',
                minHeight: '32px',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                lineHeight: 1,
                touchAction: 'manipulation',
                pointerEvents: 'auto'
              }}
            >
              ✕
            </button>
          </div>
        )}

        {/* If in Lite/Wheel mode (not in-world choices) and at interaction target: show one prompt banner */}
        {!hasMadeChoice && burnState === 'idle' && harvestState === 'harvested' && interactionTarget && !useInWorldChoices && (
          <div
            style={{
              alignSelf: 'center',
              backgroundColor: '#FFD54F',
              color: '#16382B',
              border: '2.5px solid #E65100',
              borderRadius: '9999px',
              padding: '6px 16px',
              fontWeight: 800,
              fontSize: '0.86rem',
              boxShadow: '0 4px 14px rgba(0,0,0,0.25)',
              display: 'flex',
              alignItems: 'center',
              gap: '6px',
              whiteSpace: 'nowrap'
            }}
          >
            <span>🌾</span>
            <span>{isTouchDevice ? t('game3d.objectiveInteractTouch') : t('game3d.objectiveInteractDesktop')}</span>
          </div>
        )}
      </div>

      {/* LIVE SMOKE EXPOSURE METERS (During fire & consequence, hidden during rewind) */}
      {!isRewinding && <SmokeMeterHUD />}

      {/* SEQUENCED TIMED CONSEQUENCE CALLOUTS (Left column on desktop, compact above touch controls on mobile) */}
      <ConsequenceCallouts />

      {/* CENTER INTERACTION PROMPT: Only shown when in wheel/Lite fallback mode */}
      {!useInWorldChoices && interactionTarget && burnState === 'idle' && (
        <div
          style={{
            position: 'absolute',
            bottom: isTouchDevice ? 'calc(140px + env(safe-area-inset-bottom, 0px))' : 'calc(80px + env(safe-area-inset-bottom, 0px))',
            left: '50%',
            transform: 'translateX(-50%)',
            pointerEvents: 'auto',
            animation: 'pulse 1.5s infinite',
            zIndex: 65
          }}
        >
          <button
            type="button"
            onClick={handleInteract}
            style={{
              minHeight: '52px',
              padding: '10px 24px',
              borderRadius: '9999px',
              backgroundColor: '#FFD54F',
              color: '#16382B',
              border: '3px solid #E65100',
              fontWeight: 900,
              fontSize: '1rem',
              cursor: 'pointer',
              display: 'flex',
              alignItems: 'center',
              gap: '8px',
              boxShadow: '0 8px 20px rgba(0,0,0,0.3)',
              whiteSpace: 'nowrap'
            }}
          >
            <span>🌾</span>
            <span>
              {isTouchDevice
                ? t('game3d.objectiveInteractTouch')
                : t('game3d.objectiveInteractDesktop')}
            </span>
          </button>
        </div>
      )}

      {/* 5-OPTION RADIAL CHOICE WHEEL (Legacy fallback behind flag) */}
      {!useInWorldChoices && <ChoiceWheel />}

      {/* BURN CONSEQUENCE ACTIONS: WATCH THE VILLAGE & CONTINUE TO REPORT */}
      {/* CONSEQUENCE ACTION BUTTONS (Consistent End of Sequence: Continue to Report + Watch Village on Burn) */}
      {!isRewinding && (burnState === 'consequence' || altCompleted) && !showSeasonReport && (
        <div
          style={{
            position: 'absolute',
            bottom: isShortLandscape
              ? 'calc(56px + env(safe-area-inset-bottom, 0px))'
              : isTouchDevice
                ? 'calc(196px + env(safe-area-inset-bottom, 0px))'
                : 'calc(76px + env(safe-area-inset-bottom, 0px))',
            left: '50%',
            transform: 'translateX(-50%)',
            pointerEvents: 'auto',
            zIndex: 80,
            display: 'flex',
            alignItems: 'center',
            gap: isMobile ? '8px' : '12px',
            animation: 'fadeInUp 0.4s ease'
          }}
        >
          {burnState === 'consequence' && (
            <button
              type="button"
              data-testid="watch-village-button"
              onClick={watchVillage}
              style={{
                minHeight: '44px',
                padding: isMobile ? '8px 12px' : '10px 20px',
                borderRadius: '9999px',
                backgroundColor: '#1B5E20',
                color: '#FFFFFF',
                border: '2px solid #81C784',
                fontWeight: 900,
                fontSize: isMobile ? '0.78rem' : '0.92rem',
                whiteSpace: 'nowrap',
                cursor: 'pointer',
                display: 'flex',
                alignItems: 'center',
                gap: isMobile ? '5px' : '8px',
                boxShadow: '0 6px 18px rgba(0,0,0,0.3)'
              }}
            >
              <span>🏘️</span>
              <span>Watch the village</span>
            </button>
          )}

          <button
            type="button"
            data-testid="continue-to-report-button"
            onClick={proceedToSeasonReport}
            style={{
              minHeight: '44px',
              padding: isMobile ? '8px 14px' : '10px 24px',
              borderRadius: '9999px',
              backgroundColor: '#D84315',
              color: '#FFFFFF',
              border: '2px solid #FFAB91',
              fontWeight: 900,
              fontSize: isMobile ? '0.8rem' : '0.95rem',
              whiteSpace: 'nowrap',
              cursor: 'pointer',
              display: 'flex',
              alignItems: 'center',
              gap: isMobile ? '5px' : '8px',
              boxShadow: '0 6px 18px rgba(0,0,0,0.35)'
            }}
          >
            <span>Continue ➔</span>
          </button>
        </div>
      )}

      {/* ONE SEASON LATER CONSEQUENCE MODAL */}
      <OneSeasonLaterModal onSwitchToLite={onSwitchToLite} />

      {/* PERSISTENT QUIET "WHAT ELSE?" REWIND & COMPARISON BUTTONS (Section 4.3 S8) */}
      {!isRewinding && hasMadeChoice && !showSeasonReport && !showComparison && (
        <div
          data-testid="what-else-controls"
          style={{
            position: 'absolute',
            bottom: isShortLandscape
              ? 'calc(12px + env(safe-area-inset-bottom, 0px))'
              : isTouchDevice
                ? 'calc(148px + env(safe-area-inset-bottom, 0px))'
                : 'calc(24px + env(safe-area-inset-bottom, 0px))',
            left: isShortLandscape ? '50%' : 'calc(16px + env(safe-area-inset-left, 0px))',
            transform: isShortLandscape ? 'translateX(-50%)' : 'none',
            display: 'flex',
            alignItems: 'center',
            gap: '8px',
            pointerEvents: 'auto',
            zIndex: 60
          }}
        >
          <button
            type="button"
            data-testid="what-else-rewind-button"
            onClick={replaySeason}
            style={{
              backgroundColor: 'rgba(20, 26, 32, 0.90)',
              color: '#A5D6A7',
              border: '1px solid rgba(129, 199, 132, 0.4)',
              borderRadius: '9999px',
              padding: '8px 16px',
              fontSize: '0.80rem',
              fontWeight: 800,
              cursor: 'pointer',
              display: 'flex',
              alignItems: 'center',
              gap: '6px',
              backdropFilter: 'blur(8px)',
              boxShadow: '0 4px 12px rgba(0,0,0,0.35)'
            }}
          >
            <span>⏪</span>
            <span>What else?</span>
          </button>

          <button
            type="button"
            data-testid="open-comparison-button"
            onClick={() => setShowComparison(true)}
            style={{
              backgroundColor: 'rgba(20, 26, 32, 0.90)',
              color: '#FFF176',
              border: '1px solid rgba(255, 241, 118, 0.4)',
              borderRadius: '9999px',
              padding: '8px 16px',
              fontSize: '0.80rem',
              fontWeight: 800,
              cursor: 'pointer',
              display: 'flex',
              alignItems: 'center',
              gap: '6px',
              backdropFilter: 'blur(8px)',
              boxShadow: '0 4px 12px rgba(0,0,0,0.35)'
            }}
          >
            <span>⚖️</span>
            <span>Compare</span>
          </button>

          {isTourActive && (
            <button
              type="button"
              data-testid="skip-tour-button"
              onClick={skipPileTour}
              style={{
                backgroundColor: tourStuckPrompt ? '#FF6F00' : '#FFD54F',
                color: tourStuckPrompt ? '#FFFFFF' : '#16382B',
                border: tourStuckPrompt ? '2px solid #FFF8E1' : '2px solid #F57F17',
                borderRadius: '9999px',
                padding: tourStuckPrompt ? '9px 18px' : '7px 14px',
                fontSize: tourStuckPrompt ? '0.92rem' : '0.80rem',
                fontWeight: 900,
                cursor: 'pointer',
                boxShadow: tourStuckPrompt ? '0 0 18px rgba(255,111,0,0.65)' : '0 4px 12px rgba(0,0,0,0.35)'
              }}
            >
              {tourStuckPrompt ? 'Skip Tour ⏩' : 'Skip ⏩'}
            </button>
          )}
        </div>
      )}

      {isTourActive && (burnState === 'lighting' || burnState === 'burning') && (
        <div
          data-testid="burn-tour-status-banner"
          style={{
            position: 'absolute',
            ...(isMobile
              ? { bottom: 'calc(198px + env(safe-area-inset-bottom, 0px))' }
              : { top: 'calc(118px + env(safe-area-inset-top, 0px))' }),
            left: '50%',
            transform: 'translateX(-50%)',
            backgroundColor: 'rgba(183, 28, 28, 0.9)',
            border: '2px solid #FFAB91',
            color: '#FFF8E1',
            borderRadius: '9999px',
            padding: '5px 14px',
            fontSize: '0.78rem',
            fontWeight: 800,
            zIndex: 55,
            pointerEvents: 'none',
            boxShadow: '0 4px 12px rgba(0,0,0,0.25)'
          }}
        >
          🔥 Lighting the straw
        </div>
      )}

      {/* VHS REWIND VISUAL GLITCH OVERLAY */}
      <RewindGlitchOverlay />

      {/* LIVE BIOMASS REVENUE COUNTER & CLEAN AIR HUD */}
      {!isRewinding && <RupeeCounterHUD />}

      {/* BEFORE & AFTER COMPARISON SPLIT SLIDER */}
      <ComparisonSliderModal onSwitchToLite={onSwitchToLite} />

      {/* SUSTAINABILITY PLEDGE MODAL */}
      <PledgeCardModal
        isOpen={showPledgeModal}
        onClose={() => setShowPledgeModal(false)}
      />

      {/* KNOWLEDGE PRE-CHECK & POST-CHECK QUIZ MODAL */}
      <QuizModal
        isOpen={Boolean(quizState?.isOpen)}
        mode={quizState?.mode || 'pre'}
        onComplete={(res) => {
          if (res.mode === 'pre') {
            setPersistentState((prev) => ({ ...prev, preCheckCompleted: true }))
            closeQuiz?.()
          } else if (res.mode === 'results') {
            setPersistentState((prev) => ({ ...prev, postCheckCompleted: true }))
            closeQuiz?.()
            if (quizState?.triggerNextSeason) {
              nextSeason?.()
            }
          }
        }}
        onSkip={(res) => {
          if (res?.mode === 'pre') {
            setPersistentState((prev) => ({ ...prev, preCheckSkipped: true }))
          } else if (res?.mode === 'post') {
            setPersistentState((prev) => ({ ...prev, postCheckSkipped: true }))
            if (quizState?.triggerNextSeason) {
              nextSeason?.()
            }
          }
          closeQuiz?.()
        }}
      />

      {/* BOTTOM TOUCH CONTROLS (for mobile / touchscreens; hidden when choice sheet is open) */}
      {isTouchDevice && !isChoicePanelOpen && (
        <div
          style={{
            display: 'flex',
            alignItems: 'flex-end',
            justifyContent: 'space-between',
            pointerEvents: 'none',
            paddingBottom: 'calc(8px + env(safe-area-inset-bottom, 0px))',
            width: '100%'
          }}
        >
          {/* Virtual Joystick (Left) */}
          <div
            data-testid="virtual-joystick"
            ref={joystickBaseRef}
            onTouchStart={handleJoystickTouchStart}
            onTouchMove={handleJoystickTouchMove}
            onTouchEnd={handleJoystickTouchEnd}
            onTouchCancel={handleJoystickTouchEnd}
            style={{
              width: '120px',
              height: '120px',
              borderRadius: '50%',
              backgroundColor: 'rgba(255, 255, 255, 0.35)',
              border: '3px solid rgba(255, 255, 255, 0.7)',
              position: 'relative',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              pointerEvents: 'auto',
              touchAction: 'none'
            }}
          >
            {/* Movable Knob */}
            <div
              style={{
                width: '50px',
                height: '50px',
                borderRadius: '50%',
                backgroundColor: '#4CAF50',
                border: '2px solid #FFFFFF',
                boxShadow: '0 4px 8px rgba(0,0,0,0.3)',
                transform: `translate(${knobPos.x}px, ${knobPos.y}px)`,
                pointerEvents: 'none'
              }}
            />
          </div>

          {/* Drag-to-Look Area (Right) */}
          <div
            onTouchStart={handleLookTouchStart}
            onTouchMove={handleLookTouchMove}
            onTouchEnd={handleLookTouchEnd}
            onTouchCancel={handleLookTouchEnd}
            style={{
              width: '140px',
              height: '120px',
              borderRadius: '24px',
              backgroundColor: 'rgba(255, 255, 255, 0.25)',
              border: '2px dashed rgba(255, 255, 255, 0.6)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              color: '#FFFFFF',
              fontWeight: 800,
              fontSize: '0.8rem',
              pointerEvents: 'auto',
              touchAction: 'none',
              textAlign: 'center'
            }}
          >
            <span>↔️ Drag to Look</span>
          </div>
        </div>
      )}

      {/* Dynamic Performance & Tier Adjustment Toast Notice (Docked center-top under HUD bar, hidden during rewind) */}
      {!isRewinding && toastNotice && (
        <div
          data-testid="hud-toast-notice"
          style={{
            position: 'absolute',
            top: isMobile && (burnState === 'burning' || burnState === 'consequence')
              ? 'calc(266px + env(safe-area-inset-top, 0px))'
              : 'calc(58px + env(safe-area-inset-top, 0px))',
            bottom: 'auto',
            left: isMobile && (burnState === 'burning' || burnState === 'consequence')
              ? '12px'
              : !isMobile && (burnState === 'burning' || burnState === 'consequence')
                ? '292px'
                : isMobile ? 'calc(50% - 22px)' : '50%',
            transform: (burnState === 'burning' || burnState === 'consequence') ? 'none' : 'translateX(-50%)',
            backgroundColor: 'rgba(22, 56, 43, 0.94)',
            color: '#FFFFFF',
            border: '2px solid #81C784',
            borderRadius: '16px',
            padding: (isMobile || isShortLandscape) ? '4px 10px' : '8px 18px',
            fontSize: isMobile ? '0.68rem' : isShortLandscape ? '0.74rem' : '0.86rem',
            fontWeight: 800,
            boxShadow: '0 6px 18px rgba(0,0,0,0.3)',
            zIndex: 110,
            display: 'flex',
            alignItems: 'center',
            gap: '6px',
            pointerEvents: 'none',
            maxWidth: isMobile && (burnState === 'burning' || burnState === 'consequence')
              ? 'calc(100vw - 24px)'
              : isShortLandscape && (burnState === 'burning' || burnState === 'consequence')
                ? 'calc(100vw - 578px)'
                : !isMobile && (burnState === 'burning' || burnState === 'consequence')
                  ? 'min(420px, calc(100vw - 360px))'
                  : isMobile ? 'calc(100vw - 112px)' : 'min(90vw, 420px)',
            width: 'max-content',
            whiteSpace: 'normal',
            wordBreak: 'break-word',
            textAlign: 'center'
          }}
        >
          <span>⚡</span>
          <span>{toastNotice}</span>
        </div>
      )}

      {/* ON-SCREEN ORBIT CAMERA CONTROLS: Small, top-right, vertical, semi-transparent */}
      <div
        data-testid="camera-controls-cluster"
        style={{
          position: 'absolute',
          top: 'calc(54px + env(safe-area-inset-top, 0px))',
          right: 'calc(12px + env(safe-area-inset-right, 0px))',
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          gap: '4px',
          backgroundColor: 'rgba(20, 26, 32, 0.72)',
          padding: '4px',
          borderRadius: '10px',
          border: '1px solid rgba(255, 255, 255, 0.25)',
          boxShadow: '0 4px 12px rgba(0,0,0,0.3)',
          pointerEvents: 'auto',
          zIndex: 70
        }}
      >
        <button
          type="button"
          data-testid="cam-rotate-left"
          onClick={() => rotateCamera(0.35)}
          style={{
            width: '28px',
            height: '28px',
            borderRadius: '6px',
            backgroundColor: 'rgba(255, 255, 255, 0.15)',
            color: '#FFFFFF',
            border: '1px solid rgba(255, 255, 255, 0.2)',
            fontSize: '0.82rem',
            cursor: 'pointer',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: 0
          }}
          title="Rotate left"
          aria-label="Rotate camera left"
        >
          ↺
        </button>
        <button
          type="button"
          data-testid="cam-rotate-right"
          onClick={() => rotateCamera(-0.35)}
          style={{
            width: '28px',
            height: '28px',
            borderRadius: '6px',
            backgroundColor: 'rgba(255, 255, 255, 0.15)',
            color: '#FFFFFF',
            border: '1px solid rgba(255, 255, 255, 0.2)',
            fontSize: '0.82rem',
            cursor: 'pointer',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: 0
          }}
          title="Rotate right"
          aria-label="Rotate camera right"
        >
          ↻
        </button>
        <button
          type="button"
          data-testid="cam-zoom-in"
          onClick={() => zoomCamera(-1.0)}
          style={{
            width: '28px',
            height: '28px',
            borderRadius: '6px',
            backgroundColor: 'rgba(255, 255, 255, 0.15)',
            color: '#FFFFFF',
            border: '1px solid rgba(255, 255, 255, 0.2)',
            fontSize: '0.86rem',
            fontWeight: 800,
            cursor: 'pointer',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: 0
          }}
          title="Zoom in"
          aria-label="Zoom in"
        >
          +
        </button>
        <button
          type="button"
          data-testid="cam-zoom-out"
          onClick={() => zoomCamera(1.0)}
          style={{
            width: '28px',
            height: '28px',
            borderRadius: '6px',
            backgroundColor: 'rgba(255, 255, 255, 0.15)',
            color: '#FFFFFF',
            border: '1px solid rgba(255, 255, 255, 0.2)',
            fontSize: '0.86rem',
            fontWeight: 800,
            cursor: 'pointer',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: 0
          }}
          title="Zoom out"
          aria-label="Zoom out"
        >
          −
        </button>
        <button
          type="button"
          data-testid="cam-reset"
          onClick={resetCamera}
          style={{
            width: '28px',
            height: '22px',
            borderRadius: '6px',
            backgroundColor: 'rgba(255, 213, 79, 0.85)',
            color: '#16382B',
            border: 'none',
            fontSize: '0.68rem',
            fontWeight: 900,
            cursor: 'pointer',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: 0
          }}
          title="Reset view (R)"
          aria-label="Reset view"
        >
          R
        </button>
      </div>

      {/* FIXED 2D CROP RESIDUE CHOICE PANEL (Screen-space right card / bottom sheet) */}
      <InWorldChoicePanel />

      {/* SOWING MINI-GAME (Hold-to-plant timing meter) */}
      {seasonPhase === 'sowing' && <SowingMiniGame />}

      {/* GROWING TIME-LAPSE & SEASONAL WEATHER CYCLE */}
      <GrowingTimeLapse onComplete={handleGrowingComplete} />

      {/* SEASONAL RANDOM EVENT MODAL */}
      <SeasonalEventModal
        event={activeSeasonalEvent}
        onResolve={resolveSeasonalEvent}
      />

      {/* COMPREHENSIVE SEASON REPORT SCREEN */}
      {showSeasonReport && (
        <SeasonReportModal
          onNextSeason={() => {
            if (!persistentState?.postCheckCompleted && !persistentState?.postCheckSkipped) {
              setShowSeasonReport(false)
              setQuizState({ isOpen: true, mode: 'post', triggerNextSeason: true })
            } else {
              nextSeason()
            }
          }}
          onRewindSeason={replaySeason}
          onOpenAchievements={() => setShowAchievements(true)}
        />
      )}

      {/* 12 STRUCTURED ACHIEVEMENTS PANEL */}
      <AchievementsPanel
        isOpen={showAchievements}
        onClose={() => setShowAchievements(false)}
      />

      {/* Settings Drawer Slide-Over */}
      <SettingsDrawer
        isOpen={showSettings}
        onClose={() => setShowSettings(false)}
        onSwitchToLite={onSwitchToLite}
        onOpenAchievements={() => setShowAchievements(true)}
      />
    </div>
  )
}
