import SeederStatus from './SeederStatus'
import { seederCoverage } from '../world/residue'
import React from 'react'
import { useLanguage } from '../../context/LanguageContext'
import { useGame3D } from '../context/Game3DContext'
import { formatSignedRupees } from '../../utils/formatCurrency'
import { computeChoiceFinancials } from '../config/economy'
import { farmText } from './farmText'

const stages = {
  en: ['Baling straw', 'Loading bales', 'Transporting bales', 'Game estimate', 'Time-lapse'],
  hi: ['गट्ठर बन रहे हैं', 'गट्ठर लाद रहे हैं', 'गट्ठर ले जा रहे हैं', 'खेल का अनुमान', 'समय संक्षेप'],
  te: ['గడ్డి కట్టలు కడుతున్నారు', 'కట్టలు ఎక్కిస్తున్నారు', 'కట్టల రవాణా', 'ఆటలో అంచనా', 'వేగవంతమైన దృశ్యం']
}

export default function RupeeCounterHUD() {
  const { language } = useLanguage()
  const { activeAlternative: method, altCompleted, rupeeCount, alternativeProgress: progress, farmConfig,
    persistentState, crmSubsidyMode, showComparison, showSeasonReport, isAnyModalOpen } = useGame3D()
  if (!method || showComparison || showSeasonReport || isAnyModalOpen) return null

  const [title, description] = farmText[language][method]
  const labels = stages[language]
  const { decisionRevenue } = computeChoiceFinancials(method, {
    acres: farmConfig?.acres || 5, seasonIndex: persistentState?.seasonIndex || 1, crmSubsidyMode
  })
  const amount = method === 'bale_sell' && !altCompleted ? rupeeCount : decisionRevenue
  const phase = method === 'bale_sell' && !altCompleted
    ? labels[progress < .38 ? 0 : progress < .7 ? 1 : 2] : title
  const coverage = method === 'happy_seeder' ? seederCoverage(progress) : null
  const timeLapse = method === 'compost' || method === 'happy_seeder'
  return (
    <div data-testid="rupee-counter-hud" style={{
      position: 'absolute', top: 'calc(64px + env(safe-area-inset-top, 0px))', left: 12,
      width: 'min(328px, calc(100vw - 74px))', boxSizing: 'border-box', padding: '9px 12px',
      background: 'rgba(20,35,29,.95)', border: '1px solid #8bb991', borderRadius: 14,
      color: '#fff', fontSize: '.76rem', lineHeight: 1.32, pointerEvents: 'none', zIndex: 45
    }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', gap: 6, alignItems: 'center' }}>
        <strong data-testid={altCompleted ? undefined : 'active-alt-status-banner'}>{phase}</strong>
        <strong style={{ color: '#ffda8a', whiteSpace: 'nowrap' }}>{formatSignedRupees(amount)}</strong>
      </div>
      <div style={{ color: '#b6d7be', fontSize: '.69rem' }}>{labels[3]}{timeLapse && ' · ' + labels[4]}</div>
      <div style={{ marginTop: 4 }}>{description}</div>
      {coverage && <SeederStatus coverage={coverage} language={language} />}
      {!altCompleted && <div style={{ height: 3, background: '#455c4f', marginTop: 7 }}>
        <div style={{ width: (coverage?.percent ?? Math.round(progress * 100)) + '%', height: '100%', background: '#97d8a4' }} />
      </div>}
    </div>
  )
}
