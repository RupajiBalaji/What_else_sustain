import React from 'react'
import { useLanguage } from '../../context/LanguageContext'
import { useGame3D } from '../context/Game3DContext'
import { formatSignedRupees } from '../../utils/formatCurrency'

export default function RupeeCounterHUD() {
  const { t } = useLanguage()
  const { activeAlternative, altCompleted, rupeeCount, alternativeProgress } = useGame3D()

  if (!activeAlternative) return null
  const isMobile = typeof window !== 'undefined' && window.innerWidth < 640

  return (
    <div
      data-testid="rupee-counter-hud"
      style={{
        position: 'absolute',
        top: isMobile ? (altCompleted ? '138px' : '110px') : '124px',
        left: isMobile ? 'calc(50% - 22px)' : '50%',
        transform: 'translateX(-50%)',
        maxWidth: isMobile ? 'calc(100vw - 112px)' : 'none',
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        gap: '6px',
        zIndex: 45,
        pointerEvents: 'none',
        fontFamily: 'system-ui, -apple-system, sans-serif'
      }}
    >
      {/* 1. Live Biomass Revenue Counter (During Bale & Sell) */}
      {activeAlternative === 'bale_sell' && (
        <div
          style={{
            backgroundColor: 'rgba(13, 71, 161, 0.92)',
            border: '2.5px solid #64B5F6',
            color: '#FFFFFF',
            borderRadius: isMobile ? '14px' : '9999px',
            padding: isMobile ? '6px 12px' : '8px 20px',
            boxShadow: '0 6px 20px rgba(13, 71, 161, 0.45)',
            display: 'flex',
            alignItems: 'center',
            gap: isMobile ? '6px' : '10px',
            animation: 'pulse 1s infinite'
          }}
        >
          <span style={{ fontSize: isMobile ? '1.1rem' : '1.4rem' }}>💰</span>
          <span style={{ fontSize: isMobile ? '0.74rem' : '0.86rem', fontWeight: 800, color: '#BBDEFB' }}>
            Bale &amp; transport net only (game estimate):
          </span>
          <span style={{ fontSize: isMobile ? '1.05rem' : '1.25rem', fontWeight: 900, color: '#FFD54F', whiteSpace: 'nowrap' }}>
            {formatSignedRupees(rupeeCount)}
          </span>
        </div>
      )}

      {/* 2. Active Sustainable Alternative Status Banner (replaced by Sequence complete toast when altCompleted) */}
      {!altCompleted && (
        <div
          data-testid="active-alt-status-banner"
          style={{
            backgroundColor: 'rgba(27, 94, 32, 0.9)',
            border: '2px solid #81C784',
            color: '#E8F5E9',
            borderRadius: '9999px',
            padding: '6px 16px',
            fontSize: '0.78rem',
            fontWeight: 800,
            boxShadow: '0 4px 12px rgba(0,0,0,0.25)',
            display: 'flex',
            alignItems: 'center',
            gap: '8px',
            textAlign: 'center'
          }}
        >
          <span>🌱</span>
          <span>
            {activeAlternative === 'happy_seeder'
              ? t('game3d.happySeederActive')
              : activeAlternative === 'bale_sell'
              ? (alternativeProgress < 0.35
                ? 'Baling the straw'
                : alternativeProgress < 0.7
                ? 'Loading the bales'
                : 'Truck heading to the biomass plant')
              : activeAlternative === 'mulch'
              ? t('game3d.mulchActive')
              : t('game3d.compostActive')}
          </span>
        </div>
      )}
    </div>
  )
}
