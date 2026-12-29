import { VillageVoice } from './SeasonalEventModal'
import { Flame, Sprout, Package, Leaf, Recycle, ChevronRight } from 'lucide-react'
import MethodScene from './MethodScene'
import { useCallback, useRef, useEffect, useMemo, useLayoutEffect } from 'react'
import { createPortal } from 'react-dom'
import { useLanguage } from '../../context/LanguageContext'
import { useGame3D } from '../context/Game3DContext'
import { sound } from '../../game/soundManager'
import { CHOICE_ECONOMICS, computeChoiceFinancials } from '../config/economy'
import { loadUserProfile, getRoleFraming } from '../../utils/profileStorage'

import LanguagePicker from '../../components/LanguagePicker'
import { farmText } from './farmText'
import { formatSignedRupees } from '../../utils/formatCurrency'
import './farm-choice.css'

const icons = { burn: Flame, happy_seeder: Sprout, bale_sell: Package, mulch: Leaf, compost: Recycle }

export const CHOICE_OPTIONS = [
  { id: 'burn', isBurn: true, effort: 'low' },
  { id: 'happy_seeder', effort: 'medium' },
  { id: 'bale_sell', effort: 'medium' },
  { id: 'mulch', effort: 'mixed' },
  { id: 'compost', effort: 'medium' }
]

const rupees = n => (n < 0 ? '−' : '') + '₹' + Math.abs(n).toLocaleString('en-IN')

export default function InWorldChoicePanel({ advice, notice }) {
  const { t, language } = useLanguage()
  const text = farmText[language]
  const {
    interactionTarget,
    harvestState,
    burnState,
    activeAlternative,
    hasMadeChoice,
    useInWorldChoices,
    startBurnSequence,
    startAlternative,
    activePile,
    setShowChoiceWheel,
    selectedChoiceId,
    setSelectedChoiceId,
    triedChoices = [],
    seasonPhase,
    crmSubsidyMode,
    scenarioData,
    farmConfig,
    persistentState,
    isAnyModalOpen
  } = useGame3D()

  const seasonIndex = persistentState?.seasonIndex || 1
  const seasonGoal = text.goal[seasonIndex === 1 ? 0 : seasonIndex <= 3 ? 1 : seasonIndex <= 7 ? 2 : 3]
  const panel = useRef(null)
  const previousChoice = useRef(null)

  const orderedOptions = useMemo(() => {
    if (!scenarioData?.featuredAlternatives || scenarioData.featuredAlternatives.length === 0) {
      return CHOICE_OPTIONS
    }
    const burnOpt = CHOICE_OPTIONS.find((o) => o.id === 'burn')
    const altMap = new Map(CHOICE_OPTIONS.filter((o) => o.id !== 'burn').map((o) => [o.id, o]))

    const sortedAlts = []
    for (const key of scenarioData.featuredAlternatives) {
      const mappedKey = key === 'bio_decomposer' ? 'compost' : key
      if (altMap.has(mappedKey)) {
        sortedAlts.push(altMap.get(mappedKey))
        altMap.delete(mappedKey)
      }
    }
    for (const remaining of altMap.values()) {
      sortedAlts.push(remaining)
    }

    return [burnOpt, ...sortedAlts].filter(Boolean)
  }, [scenarioData])

  const selectedId = selectedChoiceId
  const setSelectedId = setSelectedChoiceId

  // Visible when in decision phase, no action in progress, and no modal
  const isVisible =
    Boolean(useInWorldChoices) &&
    (harvestState === 'harvested' || seasonPhase === 'decision') &&
    burnState === 'idle' &&
    activeAlternative === null &&
    !hasMadeChoice &&
    !isAnyModalOpen

  const activeOption = selectedId ? CHOICE_OPTIONS.find((o) => o.id === selectedId) : null

  const handleSelectOption = useCallback((opt) => {
    sound.initAudio()
    sound.playTap()
    setSelectedId(opt.id)
  }, [setSelectedId])

  const handleConfirm = useCallback((opt) => {
    if (!opt) return
    sound.initAudio()
    sound.playPop()
    setShowChoiceWheel(false)
    if (opt.isBurn) {
      startBurnSequence(activePile || interactionTarget)
    } else {
      startAlternative(opt.id)
    }
  }, [setShowChoiceWheel, startBurnSequence, activePile, interactionTarget, startAlternative])

  useLayoutEffect(() => {
    if (!isVisible || !panel.current) return
    panel.current.scrollTop = 0
    const target = activeOption ? panel.current.querySelector('h2') :
      previousChoice.current && panel.current.querySelector('[data-testid="choice-option-' + previousChoice.current + '"]')
    if (target) target.focus()
    previousChoice.current = selectedId
  }, [isVisible, selectedId, activeOption])

  // Keyboard shortcut listener: 1-5 to select, Enter to confirm ONLY after selecting
  useEffect(() => {
    if (!isVisible) return

    const handleKeyDown = (e) => {
      if (e.defaultPrevented || document.querySelector('dialog[open]') || e.repeat || e.ctrlKey || e.metaKey || e.altKey || e.target?.closest?.('input, textarea, select, [contenteditable]')) return
      if (e.key === 'Escape' && activeOption) setSelectedId(null)

      const list = e.target?.closest?.('.farm-list')
      if (list && ['ArrowDown', 'ArrowUp', 'Home', 'End'].includes(e.key)) {
        e.preventDefault()
        const buttons = Array.from(list.querySelectorAll('button'))
        const index = buttons.indexOf(e.target)
        const step = e.key === 'ArrowDown' ? 1 : -1
        const next = e.key === 'Home' ? 0 : e.key === 'End' ? buttons.length - 1 :
          (index + step + buttons.length) % buttons.length
        buttons[next].focus()
        return
      }

      const num = parseInt(e.key, 10)
      if (num >= 1 && num <= 5) {
        e.preventDefault()
        const opt = orderedOptions[num - 1]
        if (opt) handleSelectOption(opt)
      } else if (e.key === 'Enter' && !e.target?.closest?.('button, a')) {
        if (activeOption) {
          e.preventDefault()
          handleConfirm(activeOption)
        }
      }
    }

    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [isVisible, activeOption, setSelectedId, orderedOptions, handleSelectOption, handleConfirm])

  if (!isVisible || typeof document === 'undefined') return null
  if (typeof window !== 'undefined' && new URLSearchParams(window.location.search).get('hideUi') === '1') return null

  const estimate = (id, acres = farmConfig?.acres || 5) =>
    computeChoiceFinancials(id, { acres, seasonIndex, crmSubsidyMode })
  const net = id => formatSignedRupees(estimate(id).decisionRevenue)
  const fin = activeOption && estimate(activeOption.id, 1)
  const featured = scenarioData?.featuredAlternatives?.[0]
  return createPortal(
    <section ref={panel} data-testid="in-world-choice-panel" data-interactive="true"
      className="farm-pick" aria-labelledby="farm-question">
      <header>
        <span>{getRoleFraming(loadUserProfile()?.role || 'farmer', t).decisionHeadline} · {farmConfig?.acres || 5} {t('modechoice.acresLabel')}</span>
        <LanguagePicker testId="choice-language" />
      </header>
      <h2 tabIndex={-1} id="farm-question">{activeOption ? text[activeOption.id][0] : text.title}</h2>
      {activeOption ? (
        <>
          <MethodScene method={activeOption.id} label={text[activeOption.id][0]} />
          <p>{text[activeOption.id][1]}</p>
          <div className="farm-total">
            <span>{text.total}</span>
            <strong data-testid="choice-net">{net(activeOption.id)}</strong>
          </div>
          <div className="farm-terms">
            <strong>{text.estimate}</strong>
            <dl>
              <div><dt>{text.cost}</dt><dd>{rupees(fin.upfrontCost)}</dd></div>
              {fin.endPenalty > 0 && <div><dt>{text.later}</dt><dd>{rupees(fin.endPenalty)}</dd></div>}
              {activeOption.id === 'bale_sell' && <div><dt>{text.net}</dt><dd>{CHOICE_ECONOMICS.bale_sell.netRangePerAcre.map(rupees).join(' – ')}</dd></div>}
              <div><dt>{text.effort}</dt><dd>{text[activeOption.effort]}</dd></div>
            </dl>
          </div>
          <VillageVoice method={activeOption.id} />
          <small className="farm-model">{text.model}</small>
          <div className="farm-actions">
            <button type="button" data-testid="confirm-choice-button" onClick={() => handleConfirm(activeOption)}>{text.confirm}</button>
            <button type="button" data-testid="change-choice" onClick={() => setSelectedId(null)}>{text.back}</button>
          </div>
        </>
      ) : (
        <>
          <p data-testid="season-goal-banner">{seasonGoal}</p>
          <p className="farm-hint">{{en:'Pick a method to see the cost. You can go back before you decide.',te:'ఖర్చు చూడటానికి ఒక పద్ధతి ఎంచుకోండి. నిర్ణయానికి ముందు వెనక్కి వెళ్లవచ్చు.',hi:'खर्च देखने के लिए तरीका चुनें। फैसला लेने से पहले वापस जा सकते हैं।'}[language]}</p>
          <div className="farm-list">
            {orderedOptions.map((opt, idx) => {
              const Icon = icons[opt.id]
              const suggested = !opt.isBurn && (featured === opt.id || (opt.id === 'compost' && featured === 'bio_decomposer'))
              return (
                <button type="button" key={opt.id} data-testid={'choice-option-' + opt.id}
                  aria-keyshortcuts={String(idx + 1)} data-featured-suggested={suggested || undefined}
                  onClick={() => handleSelectOption(opt)}>
                  <span className={'farm-symbol farm-' + opt.id} aria-hidden="true"><Icon size={19} /></span>
                  <span className="farm-name">{text[opt.id][0]}
                    {suggested && <small data-testid="suggested-badge">{text.suggested}</small>}
                    {triedChoices.includes(opt.id) && <small>{text.tried}</small>}
                    <span className="farm-impact">{text.impact[opt.id]}</span>
                  </span>
                  <span className="farm-amount" data-testid={'choice-net-' + opt.id}>{net(opt.id)}</span>
                  <kbd className="farm-key" aria-hidden="true">{idx + 1}</kbd>
                  <ChevronRight aria-hidden="true" size={16} />
                </button>
              )
            })}
          </div>
          {advice && <details>
            <summary style={{cursor:'pointer',color:'#b9e8c2',paddingBlock:12}}>{text.advice}</summary>
            {advice}
          </details>}
        </>
      )}
      {!activeOption && <small className="farm-model">{text.model}</small>}
      <div role="status" className="farm-notice">{notice}</div>
    </section>, document.body
  )
}
