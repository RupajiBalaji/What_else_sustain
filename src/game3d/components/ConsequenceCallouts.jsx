import React, { useState, useEffect, useLayoutEffect } from 'react'
import { useGame3D } from '../context/Game3DContext'
import { useOverlayManager } from '../ui/OverlayManager'
import { computeChoiceFinancials } from '../config/economy'

/**
 * ConsequenceCallouts.jsx
 * Docked sequence of consequence insights for Money, Soil, Air, and People.
 * Rules:
 * - Appears as a timed sequence: ONE card at a time, ~3 seconds each
 * - Docked in a fixed left column on desktop, compact strip above bottom area on phone
 * - Never floats over or covers the farmer in 3D world space
 * - Cleared completely when any modal or season report opens
 * - Accurate NPMCR 2021 sourced nutrient figures, game estimates clearly labeled
 */
export default function ConsequenceCallouts() {
  const {
    burnState,
    activeAlternative,
    smokeData,
    isAnyModalOpen,
    showSeasonReport,
    isRewinding,
    farmConfig,
    persistentState,
    crmSubsidyMode
  } = useGame3D()

  const isBurnt = burnState === 'consequence'
  const isAlternativeActive = Boolean(activeAlternative)
  const overlayManager = useOverlayManager()

  // Step ticker: 0 (idle) -> 1 (Money) -> 2 (Soil) -> 3 (Air) -> 4 (People) -> 0 (finished)
  const [activeStep, setActiveStep] = useState(0)
  const [expanded, setExpanded] = useState(false)

  useEffect(() => {
    setExpanded(false)
  }, [isBurnt, activeStep])

  useLayoutEffect(() => {
    overlayManager?.resolveCollisions?.()
  }, [overlayManager, activeStep, isRewinding, isAnyModalOpen, showSeasonReport])

  useEffect(() => {
    if (isAnyModalOpen || showSeasonReport || (!isBurnt && !isAlternativeActive)) {
      setActiveStep(0)
      return
    }

    // Step 1: 0 - 3s (Money Loss / Gain)
    setActiveStep(1)

    // Step 2: 3 - 6s (Soil Nutrients)
    const timer1 = setTimeout(() => setActiveStep(2), 3000)

    // Step 3: 6 - 9s (Air Exposure)
    const timer2 = setTimeout(() => setActiveStep(3), 6000)

    // Step 4: 9 - 12s (People / Health)
    const timer3 = setTimeout(() => setActiveStep(4), 9000)

    // End sequence after 12s
    const timer4 = setTimeout(() => setActiveStep(0), 12000)

    return () => {
      clearTimeout(timer1)
      clearTimeout(timer2)
      clearTimeout(timer3)
      clearTimeout(timer4)
    }
  }, [isBurnt, isAlternativeActive, isAnyModalOpen, showSeasonReport])

  useEffect(() => {
    if (typeof window !== 'undefined' && window.__wes_debug?.resolveCollisions) {
      window.__wes_debug.resolveCollisions()
    }
  }, [activeStep, isBurnt, isAlternativeActive])

  if (typeof document === 'undefined') return null
  if (isRewinding || isAnyModalOpen || showSeasonReport || activeStep === 0 || (!isBurnt && !isAlternativeActive)) {
    return null
  }

  const isMobile = typeof window !== 'undefined' && window.innerWidth < 640

  const choiceKey = isBurnt ? 'burn' : (activeAlternative || 'burn')
  const fin = computeChoiceFinancials(choiceKey, {
    acres: farmConfig?.acres || 5,
    seasonIndex: persistentState?.seasonIndex || 1,
    crmSubsidyMode
  })
  const revSign = fin.decisionRevenue >= 0 ? '+' : '-'
  const absRev = Math.abs(fin.decisionRevenue).toLocaleString('en-IN')

  // Sourced data for each callout card (matches HUD & Season Report to the exact rupee)
  const calloutData = {
    1: {
      id: 'callout_money',
      icon: isBurnt ? '💸' : '💰',
      title: isBurnt
        ? `Residue Choice: -₹${absRev} (${fin.acres} ac)`
        : activeAlternative === 'bale_sell'
          ? `Bale & Transport Net Only: ${revSign}₹${absRev} (${fin.acres} ac)`
          : `Input Cost: ${revSign}₹${absRev} (${fin.acres} ac)`,
      detail: isBurnt
        ? `Estimated fertilizer replacement drain across ${fin.acres} acres (game estimate: ~₹3,000–₹4,500/ac total impact).`
        : activeAlternative === 'bale_sell'
          ? `Bale & transport net only (excludes grain crop income). Punjab range: -₹200 to +₹800/ac, game estimate.`
          : `Upfront hire/input cost across ${fin.acres} ac; preserves soil fertility for harvest yield (game estimate).`,
      tag: activeAlternative === 'bale_sell'
        ? 'Source: PAU & MNRE (Punjab)'
        : isBurnt
          ? 'Game estimate'
          : 'Source: ICAR / PAU • Game estimate',
      borderColor: isBurnt ? '#D32F2F' : '#2E7D32',
      color: isBurnt ? '#FF8A80' : '#A5D6A7'
    },
    2: {
      id: 'callout_soil',
      icon: '🪱',
      title: isBurnt ? 'Nutrient Loss: Stubble Burn' : 'Soil: Microbial Surge',
      detail: isBurnt
        ? 'Burning 1t stubble loses organic carbon + 5.5kg N, 2.3kg P, 25kg K, 1.2kg S.'
        : 'Earthworms and fungal enzymes thrive, turning retained straw into rich humus.',
      tag: isBurnt ? 'NPMCR, via 2021 review' : '15-25% Moisture Retained (NPMCR)',
      borderColor: isBurnt ? '#E65100' : '#388E3C',
      color: isBurnt ? '#FFB74D' : '#81C784'
    },
    3: {
      id: 'callout_air',
      icon: '💨',
      title: isBurnt ? `Village Air: Exposure ~${smokeData?.villageExposure || 62}/100` : 'Village Air: Clean Baseline (1/100)',
      detail: isBurnt
        ? 'Dense particulate smoke plume blankets village homes in toxic smog.'
        : 'Zero smoke plume; clean air maintained across the village settlement.',
      tag: isBurnt ? 'Modelled game estimate' : 'Clean Air Verified',
      borderColor: isBurnt ? '#D84315' : '#0288D1',
      color: isBurnt ? '#FFAB91' : '#81D4FA'
    },
    4: {
      id: 'callout_people',
      icon: isBurnt ? '😷' : '👋',
      title: isBurnt ? 'People: Severe Coughing' : 'People: Cheerful Community',
      detail: isBurnt
        ? 'Children and elders in downwind homes experience respiratory distress.'
        : 'Villagers breathe fresh air, waving cheerfully across the fields.',
      tag: isBurnt ? 'Respiratory distress model' : 'Healthy rural community',
      borderColor: isBurnt ? '#C2185B' : '#43A047',
      color: isBurnt ? '#F48FB1' : '#A5D6A7'
    }
  }

  const isShortLandscape = typeof window !== 'undefined' && window.innerHeight < 500 && !isMobile
  const current = calloutData[activeStep]
  if (!current) return null

  // Compact chip on small phones during burn so farmer, smoke HUD, and action buttons stay clear
  if (isMobile && isBurnt && !expanded) {
    return (
      <button
        type="button"
        aria-label="Consequence callout"
        data-testid="consequence-callout-card"
        onClick={() => setExpanded(true)}
        style={{
          position: 'absolute',
          left: '12px',
          top: 'calc(318px + env(safe-area-inset-top, 0px))',
          width: 'auto',
          maxWidth: '176px',
          zIndex: 75,
          backgroundColor: 'rgba(22, 28, 34, 0.95)',
          backdropFilter: 'blur(8px)',
          border: `1.5px solid ${current.borderColor}`,
          borderRadius: '12px',
          padding: '6px 10px',
          boxShadow: '0 6px 18px rgba(0,0,0,0.4)',
          color: '#FFFFFF',
          fontFamily: 'system-ui, -apple-system, sans-serif',
          pointerEvents: 'auto',
          cursor: 'pointer',
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'flex-start',
          gap: '2px',
          textAlign: 'left'
        }}
      >
        <div style={{ fontWeight: 900, fontSize: '0.74rem', color: current.color, whiteSpace: 'nowrap' }}>
          {current.icon} {activeStep === 1 ? `-₹${absRev} (${fin.acres} ac)` : current.title}
        </div>
        <div style={{ fontSize: '0.62rem', fontWeight: 700, color: '#CFD8DC', whiteSpace: 'nowrap' }}>
          {current.tag} • Tap
        </div>
      </button>
    )
  }

  return (
    <div
      role="region"
      aria-label="Consequence callout"
      data-testid="consequence-callout-card"
      onClick={isMobile && isBurnt ? () => setExpanded(false) : undefined}
      style={{
        position: 'absolute',
        left: isShortLandscape ? 'auto' : (isMobile ? '12px' : '20px'),
        right: isShortLandscape ? '16px' : 'auto',
        transform: 'none',
        top: isShortLandscape ? '56px' : (isMobile ? (isBurnt ? '318px' : 'calc(138px + env(safe-area-inset-top, 0px))') : (isBurnt ? '256px' : '190px')),
        bottom: 'auto',
        width: isShortLandscape ? '210px' : (isMobile ? 'min(260px, calc(100vw - 80px))' : '290px'),
        zIndex: 75,
        backgroundColor: 'rgba(22, 28, 34, 0.95)',
        backdropFilter: 'blur(8px)',
        border: `1.5px solid ${current.borderColor}`,
        borderRadius: '14px',
        padding: '10px 14px',
        boxShadow: '0 8px 24px rgba(0,0,0,0.4)',
        color: '#FFFFFF',
        fontFamily: 'system-ui, -apple-system, sans-serif',
        pointerEvents: isMobile && isBurnt ? 'auto' : 'none',
        display: 'flex',
        flexDirection: 'column',
        gap: '4px',
        animation: 'fadeIn 0.3s ease'
      }}
    >
      {/* Header */}
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '6px', fontWeight: 900, fontSize: '0.82rem', color: current.color }}>
          <span style={{ fontSize: '1rem' }}>{current.icon}</span>
          <span>{current.title}</span>
        </div>
        <div style={{ fontSize: '0.65rem', color: '#90A4AE', fontWeight: 700 }}>
          {activeStep}/4
        </div>
      </div>

      {/* Description */}
      <div style={{ fontSize: '0.74rem', color: '#ECEFF1', lineHeight: 1.35, fontWeight: 500 }}>
        {current.detail}
      </div>

      {/* Citation / Source Tag */}
      <div style={{ fontSize: '0.65rem', fontWeight: 800, color: current.color, opacity: 0.9, marginTop: '2px' }}>
        🏷️ {current.tag}
      </div>
    </div>
  )
}
