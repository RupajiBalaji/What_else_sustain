import React from 'react'
import { useLanguage } from '../../context/LanguageContext'
import { useGame3D } from '../context/Game3DContext'

export default function SmokeMeterHUD() {
  const { t } = useLanguage()
  const { burnState, burnProgress, smokeData, isWatchingVillage, watchVillageProgress, colorBlindSafe } = useGame3D()

  const isVisible = burnState === 'burning' || burnState === 'consequence'
  if (!isVisible) return null

  // Player exposure rises immediately as farmer is near the field
  const playerRatio = burnState === 'consequence' ? 1.0 : Math.min(1.0, (burnProgress || 0) * 1.35)

  // Village exposure rises as the smoke plume travels and reaches the village (~3.5s in, prog >= 0.18)
  // During "Watch the village", it visibly climbs from its arrival level to full index
  const plumeArrivalProgress = 0.18
  let villageRatio = 0
  if (burnState === 'consequence') {
    if (isWatchingVillage) {
      villageRatio = 0.45 + (watchVillageProgress || 0) * 0.55
    } else {
      villageRatio = 1.0
    }
  } else if ((burnProgress || 0) >= plumeArrivalProgress) {
    villageRatio = Math.min(1.0, ((burnProgress || 0) - plumeArrivalProgress) / (1.0 - plumeArrivalProgress))
  }

  const playerTarget = Number(smokeData?.playerExposure) || 84
  const villageTarget = Number(smokeData?.villageExposure) || 62

  const currentPlayerVal = Math.round(playerTarget * playerRatio)
  const currentVillageVal = Math.round(villageTarget * villageRatio)

  const isMobile = typeof window !== 'undefined' && window.innerWidth < 640

  const playerBarColor = colorBlindSafe ? '#29B6F6' : '#FF5722'
  const villageBarColor = colorBlindSafe ? '#FFD54F' : '#FFA726'
  const borderColor = colorBlindSafe ? '#42A5F5' : '#FF7043'
  const headerColor = colorBlindSafe ? '#90CAF9' : '#FFAB91'

  return (
    <div
      data-testid="smoke-meter-hud"
      style={{
        position: 'absolute',
        top: isMobile ? 'calc(54px + env(safe-area-inset-top, 0px))' : 'calc(64px + env(safe-area-inset-top, 0px))',
        left: isMobile ? '12px' : '20px',
        transform: 'none',
        backgroundColor: 'rgba(30, 38, 44, 0.94)',
        backdropFilter: 'blur(8px)',
        border: `1.5px solid ${borderColor}`,
        borderRadius: '14px',
        padding: '8px 12px',
        color: '#FFFFFF',
        zIndex: 40,
        boxShadow: '0 8px 24px rgba(0,0,0,0.4)',
        width: isMobile ? 'min(220px, calc(100vw - 70px))' : '260px',
        pointerEvents: 'auto',
        fontFamily: 'system-ui, -apple-system, sans-serif'
      }}
    >
      {/* Title */}
      <div data-testid="smoke-meter-title" style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '8px' }}>
        <span style={{ fontSize: '0.8rem', fontWeight: 900, color: headerColor, letterSpacing: '0.2px' }}>
          💨 {t('game3d.smokeMeterTitle')}
        </span>
        <span style={{ fontSize: '0.65rem', backgroundColor: '#37474F', padding: '2px 6px', borderRadius: '6px', color: '#B0BEC5' }}>
          0-100 Index
        </span>
      </div>

      {/* 1. Player Exposure Meter */}
      <div style={{ marginBottom: '6px' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.74rem', fontWeight: 800, marginBottom: '2px' }}>
          <span>{t('game3d.smokeMeterPlayer')}</span>
          <span style={{ color: playerBarColor }}>{currentPlayerVal} / 100</span>
        </div>
        <div style={{ width: '100%', height: '8px', backgroundColor: '#455A64', borderRadius: '4px', overflow: 'hidden' }}>
          <div
            style={{
              width: `${currentPlayerVal}%`,
              height: '100%',
              backgroundColor: playerBarColor,
              transition: 'width 0.2s ease',
              borderRadius: '4px'
            }}
          />
        </div>
      </div>

      {/* 2. Village Exposure Meter */}
      <div style={{ marginBottom: '8px' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.74rem', fontWeight: 800, marginBottom: '2px' }}>
          <span>{t('game3d.smokeMeterVillage')}</span>
          <span style={{ color: villageBarColor }}>{currentVillageVal} / 100</span>
        </div>
        <div style={{ width: '100%', height: '8px', backgroundColor: '#455A64', borderRadius: '4px', overflow: 'hidden' }}>
          <div
            style={{
              width: `${currentVillageVal}%`,
              height: '100%',
              backgroundColor: villageBarColor,
              transition: 'width 0.2s ease',
              borderRadius: '4px'
            }}
          />
        </div>
      </div>

      {/* Modelled Game Estimate Disclaimer (Strictly no AQI numbers without verified: true) */}
      <div
        style={{
          fontSize: '0.65rem',
          color: '#CFD8DC',
          lineHeight: 1.25,
          borderTop: '1px solid rgba(255,255,255,0.15)',
          paddingTop: '6px',
          textAlign: 'center',
          fontStyle: 'italic'
        }}
      >
        {smokeData?.disclaimer || t('game3d.smokeDisclaimer')}
      </div>
    </div>
  )
}
