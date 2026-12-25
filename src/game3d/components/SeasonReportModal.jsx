import PassportButton from '../../components/PassportButton'
import { lifeText } from './lifeText'
import SeasonalEventCard from './SeasonalEventModal'
import { recommendation } from '../../services/offlineFarm'
import { recentChoices } from '../../services/directorClient'
import AskAdvisorPanel from '../../components/AskAdvisorPanel'
import { farmText } from './farmText'
import { labelFor } from './labels'
import React, { useState, useEffect } from 'react'
import { createPortal } from 'react-dom'
import { motion } from 'framer-motion'
import { useGame3D } from '../context/Game3DContext'
import { GAME_BALANCE } from '../config/gameBalance'
import { sound } from '../../game/soundManager'
import { shareOrDownloadCard } from '../../utils/shareCard'
import { loadUserProfile, getRoleFraming } from '../../utils/profileStorage'
import { useLanguage } from '../../context/LanguageContext'
import { formatSignedRupees } from '../../utils/formatCurrency'

export default function SeasonReportModal({ onNextSeason, onRewindSeason, onOpenAchievements }) {
  const { t, language } = useLanguage()
  const label = labelFor(language)
  const {
    seasonReportData,
    farmConfig,
    persistentState,
    setShowSeasonReport,
    openQuiz
  } = useGame3D()

  const [advisorOpen, setAdvisorOpen] = useState(false)
  const [counterAnim, setCounterAnim] = useState(0)

  useEffect(() => {
    sound.initAudio()
    sound.playWin()

    const timer = setInterval(() => {
      setCounterAnim((c) => Math.min(100, c + 5))
    }, 30)

    return () => clearInterval(timer)
  }, [])

  if (!seasonReportData || typeof document === 'undefined') return null

  const {
    rank,
    cropRevenue = 0,
    operatingCost = 0,
    setback = null,
    decisionRevenue = 0,
    netSeasonBalance = 0,
    soilDelta = 0,
    villageDelta = 0,
    xpGained = 50,
    streak = 0,
    seasonGoal = '',
    summaryText = 'Clean air maintained across the village.'
  } = seasonReportData

  const season = persistentState.seasonIndex || 1
  const choices = recentChoices(persistentState.history, season + 1)
  const tip = recommendation({ ...farmConfig, choices }, language)
  if (advisorOpen) {
    return createPortal(
      <AskAdvisorPanel onClose={() => setAdvisorOpen(false)} farm={{
        state: farmConfig.state, crop: farmConfig.crop, acres: Number(farmConfig.acres), season, choices
      }} />,
      document.body
    )
  }

  const currentLevel = GAME_BALANCE.LEVELS.find((l) => l.level === (persistentState?.farmerLevel || 1)) || GAME_BALANCE.LEVELS[0]
  const nextLevel = GAME_BALANCE.LEVELS.find((l) => l.level === (persistentState?.farmerLevel || 1) + 1)
  const xpNeeded = nextLevel ? nextLevel.xpNeeded : 9999
  const currentXP = persistentState?.farmerXP || 0

  const handleShare = async () => {
    sound.initAudio()
    sound.playTap()
    await shareOrDownloadCard({
      rank: rank?.rank || 'A',
      rankTitle: rank?.title || 'Sustainable Steward',
      seasonIndex: persistentState?.seasonIndex || 1,
      balance: netSeasonBalance,
      soilHealth: Math.round(persistentState?.soilHealth ?? 70),
      villageHealth: Math.round(persistentState?.villageHealth ?? 75),
      siteUrl: window.location.origin || 'https://what-else-sustain.web.app'
    })
  }

  return createPortal(
    <div role="dialog" aria-modal="true" aria-label={label("Season report")}
      style={{
        position: 'fixed',
        inset: 0,
        backgroundColor: 'rgba(10, 25, 20, 0.85)',
        zIndex: 140,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: '16px',
        backdropFilter: 'blur(6px)',
        fontFamily: 'system-ui, -apple-system, sans-serif',
        overflowY: 'auto',
        pointerEvents: 'auto'
      }}
    >
      <motion.div
        initial={{ scale: 0.85, opacity: 0, y: 20 }}
        animate={{ scale: 1, opacity: 1, y: 0 }}
        style={{
          width: '100%',
          maxWidth: '520px',
          maxHeight: '92vh',
          backgroundColor: '#10171e', color: '#f4f6fa', boxSizing: 'border-box',
          borderRadius: '24px',
          border: '3px solid #e6edf4',
          boxShadow: '0 16px 48px rgba(0,0,0,0.4)',
          overflowY: 'auto',
          display: 'flex',
          flexDirection: 'column'
        }}
      >
        {/* Top Header Banner: Title and Rank Badge in clean horizontal layout (Zero overlap!) */}
        <div
          style={{
            background: 'linear-gradient(135deg, #23313d, #151e28)',
            color: '#FFFFFF',
            padding: '12px 18px',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: '12px',
            flexShrink: 0
          }}
        >
          <div style={{ textAlign: 'left' }}>
            <div style={{ fontSize: '0.9rem', fontWeight: 900, letterSpacing: '0.06em', textTransform: 'uppercase', color: '#e6edf4' }}>
              {label('Season report')} · {persistentState?.seasonIndex || 1}
            </div>
            <h2 style={{ margin: '2px 0 0 0', fontSize: '1.25rem', fontWeight: 900, lineHeight: 1.2 }}>
              {getRoleFraming(loadUserProfile()?.role || 'farmer', t).reportHeadline}
            </h2>
          </div>

          {/* Letter Rank Badge: Cleanly right-aligned without covering title */}
          <div
            style={{
              width: '46px',
              height: '46px',
              borderRadius: '50%',
              backgroundColor: '#383026',
              color: '#e6edf4',
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              justifyContent: 'center',
              boxShadow: '0 4px 12px rgba(0,0,0,0.3)',
              border: '2.5px solid #516172',
              flexShrink: 0
            }}
          >
            <span style={{ fontSize: '1.3rem', fontWeight: 900, lineHeight: 1 }}>{rank?.rank || 'A'}</span>
            <span style={{ fontSize: '0.9rem', fontWeight: 900, textTransform: 'uppercase' }}>{label('Rank')}</span>
          </div>
        </div>

        {/* Content Body: Compact on 360x640 to ensure Next Season button is reachable without scrolling */}
        <div style={{ padding: '12px 16px', display: 'flex', flexDirection: 'column', gap: '8px' }}>
          {/* Summary Box */}
          <div
            style={{
              backgroundColor: '#202b36',
              border: '1.5px solid #516172',
              borderRadius: '12px',
              padding: '8px 12px',
              fontSize: '0.9rem',
              color: '#e6edf4',
              fontWeight: 700,
              lineHeight: 1.35
            }}
          >
            <strong>{label('What changed:')}</strong> {farmText[language][seasonReportData.choiceKey]?.[1] || summaryText}
            <p style={{ margin: '8px 0', fontWeight: 500 }}>
              {tip.text}
            </p>
            <button type="button" onClick={() => setAdvisorOpen(true)}
              style={{ background: '#B9E8C2', color: '#14322B', border: 0, borderRadius: 8, padding: '10px 14px', cursor: 'pointer', fontWeight: 700 }}>
              {t('advisor.title')}
            </button>
          </div>

          {/* Economics Breakdown */}
          <div
            style={{
              backgroundColor: '#202b36',
              border: '1px solid #516172',
              borderRadius: '12px',
              padding: '8px 12px'
            }}
          >
            <div style={{ fontSize: '0.9rem', fontWeight: 900, color: '#e6edf4', textTransform: 'uppercase', marginBottom: '4px' }}>
              {label('Financial Results (Game Estimate)')}
            </div>
            <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.9rem', color: '#e6edf4', marginBottom: '3px' }}>
              <span>{label('Crop Harvest Sale:')}</span>
              <strong style={{ color: '#e6edf4' }}>{formatSignedRupees(Math.round(cropRevenue * (counterAnim / 100)))}</strong>
            </div>
            {operatingCost > 0 && (
              <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.9rem', color: '#e6edf4', marginBottom: '3px' }}>
                <span>{label('Season Operating Cost:')}</span>
                <strong style={{ color: '#ffbfa7' }}>-₹{Math.round(operatingCost * (counterAnim / 100)).toLocaleString('en-IN')}</strong>
              </div>
            )}
            <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.9rem', color: '#e6edf4', marginBottom: '3px' }}>
              <span>{label('Residue Choice Balance:')}</span>
              <strong style={{ color: decisionRevenue >= 0 ? '#e6edf4' : '#ffbfa7' }}>
                {decisionRevenue >= 0 ? '+' : ''}₹{Math.round(decisionRevenue * (counterAnim / 100)).toLocaleString('en-IN')}
              </strong>
            </div>
            {setback && (
              <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.9rem', color: '#ffbfa7', marginBottom: '3px' }}>
                <span>{label(setback.id === 'equipment_repair' ? 'Equipment repair' : 'Lower sale price')}</span>
                <strong>-₹{Math.round(Math.abs(setback.amount) * (counterAnim / 100)).toLocaleString('en-IN')}</strong>
              </div>
            )}
            {Boolean(seasonReportData.eventCash) && (
              <div style={{ display:'flex', justifyContent:'space-between' }}>
                <span>{lifeText[language].heading}</span>
                <strong>{formatSignedRupees(seasonReportData.eventCash)}</strong>
              </div>
            )}
            <div style={{ borderTop: '1px solid #516172', paddingTop: '4px', marginTop: '4px', display: 'flex', justifyContent: 'space-between', fontSize: '0.88rem', fontWeight: 900 }}>
              <span style={{ color: '#e6edf4' }}>{label('Net Season Balance:')}</span>
              <span style={{ color: netSeasonBalance >= 0 ? '#e6edf4' : '#ffbfa7' }}>
                {netSeasonBalance >= 0 ? '+' : ''}₹{Math.round(netSeasonBalance * (counterAnim / 100)).toLocaleString('en-IN')}
              </span>
            </div>
            {seasonGoal && (
              <div style={{ marginTop: '4px', fontSize: '0.9rem', color: '#e6edf4', fontWeight: 700 }}>
                {farmText[language].goal[(persistentState.seasonIndex || 1) === 1 ? 0 : persistentState.seasonIndex <= 3 ? 1 : persistentState.seasonIndex <= 7 ? 2 : 3]}
              </div>
            )}
          </div>

          {/* Carry-over Metrics Grid */}
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: '6px' }}>
            {/* Soil Health */}
            <div style={{ backgroundColor: '#202b36', borderRadius: '10px', padding: '6px', textAlign: 'center', border: '1px solid #516172' }}>
              <div style={{ fontSize: '0.9rem', fontWeight: 800, color: '#e6edf4' }}>{label('SOIL')}</div>
              <div style={{ fontSize: '1.05rem', fontWeight: 900, color: '#e6edf4' }}>
                {Math.round(persistentState?.soilHealth ?? 70)}
              </div>
              <div style={{ fontSize: '0.9rem', fontWeight: 800, color: soilDelta >= 0 ? '#e6edf4' : '#ffbfa7' }}>
                {soilDelta >= 0 ? `+${soilDelta}` : soilDelta}
              </div>
            </div>

            {/* Village Health */}
            <div style={{ backgroundColor: '#202b36', borderRadius: '10px', padding: '6px', textAlign: 'center', border: '1px solid #516172' }}>
              <div style={{ fontSize: '0.9rem', fontWeight: 800, color: '#e6edf4' }}>{label('VILLAGE AIR')}</div>
              <div style={{ fontSize: '1.05rem', fontWeight: 900, color: '#e6edf4' }}>
                {Math.round(persistentState?.villageHealth ?? 75)}
              </div>
              <div style={{ fontSize: '0.9rem', fontWeight: 800, color: villageDelta >= 0 ? '#e6edf4' : '#ffbfa7' }}>
                {villageDelta >= 0 ? `+${villageDelta}` : villageDelta}
              </div>
            </div>

            {/* Sustainable Streak */}
            <div style={{ backgroundColor: '#202b36', borderRadius: '10px', padding: '6px', textAlign: 'center', border: '1px solid #516172' }}>
              <div style={{ fontSize: '0.9rem', fontWeight: 800, color: '#e6edf4' }}>{label('STREAK')}</div>
              <div style={{ fontSize: '1.05rem', fontWeight: 900, color: '#e6edf4' }}>
                {streak}
              </div>
              <div style={{ fontSize: '0.9rem', fontWeight: 800, color: '#e6edf4' }}>
                {label(streak > 1 ? 'No burning' : 'Seasons')}
              </div>
            </div>
          </div>

          <SeasonalEventCard />

          {/* Action Buttons: Next Season reachable without scrolling on 360x640 */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: '6px', marginTop: '2px' }}>
            <button
              type="button"
              data-testid="next-season-button"
              onClick={onNextSeason}
              style={{
                width: '100%',
                minHeight: '44px',
                backgroundColor: '#efb459', color: '#111820',
                border: 'none',
                borderRadius: '12px',
                fontWeight: 900,
                fontSize: '0.98rem',
                cursor: 'pointer',
                boxShadow: '0 4px 12px rgba(46,125,50,0.3)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: '8px'
              }}
            >
              <span>{label('Next Season ➔')}</span>
            </button>

            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(100px,1fr))', gap: '6px' }}>
              <button
                type="button"
                onClick={onRewindSeason}
                style={{
                  padding: '8px 4px',
                  backgroundColor: '#202b36',
                  color: '#e6edf4',
                  border: '1.5px solid #516172',
                  borderRadius: '10px',
                  fontWeight: 800,
                  fontSize: '0.9rem',
                  cursor: 'pointer',
                  textAlign: 'center'
                }}
              >
                {label('Replay')}
              </button>
              <button
                type="button"
                data-testid="report-quiz-button"
                onClick={() => {
                  setShowSeasonReport(false)
                  openQuiz?.('post')
                }}
                style={{
                  padding: '8px 4px',
                  backgroundColor: '#202b36',
                  color: '#e6edf4',
                  border: '1.5px solid #516172',
                  borderRadius: '10px',
                  fontWeight: 800,
                  fontSize: '0.9rem',
                  cursor: 'pointer',
                  textAlign: 'center'
                }}
              >
                {label('Quiz')}
              </button>
              <button
                type="button"
                onClick={handleShare}
                style={{
                  padding: '8px 4px',
                  backgroundColor: '#202b36',
                  color: '#e6edf4',
                  border: '1.5px solid #516172',
                  borderRadius: '10px',
                  fontWeight: 800,
                  fontSize: '0.9rem',
                  cursor: 'pointer',
                  textAlign: 'center'
                }}
              >
                {label('Share')}
              </button>
              <button
                type="button"
                onClick={onOpenAchievements}
                style={{
                  padding: '8px 4px',
                  backgroundColor: '#202b36',
                  color: '#e6edf4',
                  border: '1.5px solid #516172',
                  borderRadius: '10px',
                  fontWeight: 800,
                  fontSize: '0.9rem',
                  cursor: 'pointer',
                  textAlign: 'center'
                }}
              >
                {label('Badges')}
              </button>
            </div>
            <PassportButton farm={persistentState} />
          </div>
        </div>
      </motion.div>
    </div>,
    document.body
  )
}
