import React, { useEffect, useMemo, useReducer } from 'react'
import { formatFigureDisplay } from '../../content/index.js'
import MiniSimScene from './MiniSimScene'
import { createInitialState, minisimReducer } from './reducer'
import { getMiniSimStrings } from './strings'
import './minisim.css'

// Presentation only, not data
const LEVEL_BAR_PERCENT = {
  much_worse: 10,
  worse: 30,
  same: 50,
  better: 70,
  much_better: 90,
}

const PLEDGE_STORAGE_KEY = 'wes_minisim_pledges'

function pickLocalized(obj, lang) {
  if (!obj || typeof obj !== 'object') return ''
  return obj[lang] || obj.en || ''
}

function saveLocalPledge(simId, choiceId) {
  try {
    const raw = localStorage.getItem(PLEDGE_STORAGE_KEY)
    const map = raw ? JSON.parse(raw) : {}
    map[simId] = { choiceId, savedAt: new Date().toISOString() }
    localStorage.setItem(PLEDGE_STORAGE_KEY, JSON.stringify(map))
  } catch {
    // Ignore storage errors
  }
}

export default function MiniSimPlayer({
  simSpec,
  mistake,
  role,
  language = 'en',
  onDone, draft, passport,
  onBack, navigation,
  onEvent,
}) {
  const [state, dispatch] = useReducer(minisimReducer, draft?.simulation, saved => saved || createInitialState())
  useEffect(() => {
    if (draft) draft.simulation = state
  }, [state, draft])
  const ui = useMemo(() => getMiniSimStrings(language), [language])

  const reducedMotion =
    typeof window !== 'undefined' &&
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches

  useEffect(() => {
    if (simSpec?.id) {
      onEvent?.({ name: 'sim_started', simId: simSpec.id, mistakeId: simSpec.mistakeId, role })
    }
  }, [simSpec?.id, simSpec?.mistakeId, role, onEvent])

  const selectedChoice = useMemo(() => {
    return simSpec?.choices?.find((c) => c.id === state.selectedChoiceId) || null
  }, [simSpec, state.selectedChoiceId])

  useEffect(() => {
    if (state.phase !== 'playing' || !selectedChoice) return undefined
    const steps = selectedChoice.steps || []
    const timers = []

    steps.forEach((step, idx) => {
      if (idx === 0) return
      timers.push(
        setTimeout(() => {
          dispatch({ type: 'STEP_TICK', stepIndex: idx })
        }, Math.max(0, Number(step.atMs) || idx * 1800))
      )
    })

    const lastAt = steps.reduce((mx, s) => Math.max(mx, Number(s.atMs) || 0), 0)
    timers.push(
      setTimeout(() => {
        dispatch({ type: 'FINISH_PLAYING' })
      }, Math.max(2200, lastAt + 1800))
    )

    return () => {
      timers.forEach(clearTimeout)
    }
  }, [state.phase, selectedChoice])

  if (!simSpec) return null

  const title = mistake ? pickLocalized(mistake.title, language) : simSpec.id
  const activeStep =
    state.phase === 'playing' && selectedChoice
      ? selectedChoice.steps[state.stepIndex] || selectedChoice.steps[0]
      : state.phase === 'outcome' && selectedChoice
        ? selectedChoice.steps[selectedChoice.steps.length - 1]
        : null

  const sceneCaption = activeStep
    ? pickLocalized(activeStep.caption, language)
    : state.phase === 'outcome' && selectedChoice
      ? pickLocalized(selectedChoice.outcome?.summary, language)
      : pickLocalized(simSpec.scene?.before, language)

  const handleSelectChoice = (choice) => {
    onEvent?.({
      name: 'sim_choice',
      simId: simSpec.id,
      mistakeId: simSpec.mistakeId,
      choiceId: choice.id,
      kind: choice.kind,
    })
    dispatch({
      type: 'START_CHOICE',
      choiceId: choice.id,
      kind: choice.kind,
      reducedMotion,
    })
  }

  const handleOpenWhatElse = () => {
    onEvent?.({ name: 'sim_whatelse', simId: simSpec.id, mistakeId: simSpec.mistakeId })
    dispatch({ type: 'OPEN_WHAT_ELSE' })
  }

  const handleOpenCompare = () => {
    onEvent?.({ name: 'sim_compare', simId: simSpec.id, mistakeId: simSpec.mistakeId })
    dispatch({ type: 'OPEN_COMPARE' })
  }

  const handleRewind = () => {
    onEvent?.({ name: 'rewind_used', simId: simSpec.id, mistakeId: simSpec.mistakeId })
    dispatch({ type: 'REWIND' })
  }

  const handleTakePledge = () => {
    const choiceId = state.selectedChoiceId || state.lastAlternativeId || simSpec.choices[0]?.id
    saveLocalPledge(simSpec.id, choiceId)
    onEvent?.({
      name: 'sim_pledge',
      simId: simSpec.id,
      mistakeId: simSpec.mistakeId,
      choiceId,
    })
    dispatch({ type: 'TAKE_PLEDGE', choiceId })
  }

  const canCompare = Boolean(state.lastMistakeId && state.lastAlternativeId)
  const mistakeChoice = simSpec.choices.find((c) => c.id === state.lastMistakeId)
  const altChoice = simSpec.choices.find((c) => c.id === state.lastAlternativeId)
  const altChoices = simSpec.choices.filter((c) => c.kind === 'alternative')

  return (
    <section className="ms-root" data-testid="minisim-player">
      <div className="ms-container">
        <div className="ms-topbar">
          {navigation}
          <button
            type="button"
            className="ms-back-btn"
            onClick={onBack}
            data-testid="minisim-back-btn"
          >
            {ui.back}
          </button>
        </div>

        <h1 className="ms-title">{title}</h1>
        <p className="ms-subtitle">{pickLocalized(simSpec.scene?.after, language)}</p>

        <MiniSimScene
          simId={simSpec.id}
          phase={state.phase}
          isHarmful={selectedChoice?.kind === 'mistake'}
          reducedMotion={reducedMotion}
          caption={sceneCaption}
          modelCaption={ui.gameModelCaption}
        />

        {(state.phase === 'situation' || state.phase === 'what_else') && (
          <div>
            <h2 className="ms-title" style={{ fontSize: '1.15rem' }}>
              {state.phase === 'situation' ? ui.situationTitle : ui.whatElseTitle}
            </h2>
            <div className="ms-grid">
              {(state.phase === 'situation' ? simSpec.choices : altChoices).map((choice) => {
                const isHarmful = choice.kind === 'mistake'
                const tried = state.triedChoiceIds.includes(choice.id)
                return (
                  <button
                    key={choice.id}
                    type="button"
                    className={`ms-choice-btn ${isHarmful ? 'ms-choice-btn--harmful' : 'ms-choice-btn--alt'}`}
                    onClick={() => handleSelectChoice(choice)}
                    data-testid={`minisim-choice-${choice.id}`}
                  >
                    <div className="ms-meta-row">
                      <span className={`ms-badge ${isHarmful ? 'ms-badge--harmful' : 'ms-badge--alt'}`}>
                        {isHarmful ? ui.mistakeTag : ui.alternativeTag}
                      </span>
                      {tried && <span className="ms-badge ms-badge--tried">{ui.triedBadge}</span>}
                    </div>
                    <span>{pickLocalized(choice.label, language)}</span>
                    {!isHarmful && (
                      <div className="ms-meta-row">
                        <span>
                          {ui.effortLabel}: {ui.words[choice.effort] || choice.effort}
                        </span>
                        <span>
                          {ui.costLabel}: {ui.words[choice.cost] || choice.cost}
                        </span>
                      </div>
                    )}
                  </button>
                )
              })}
            </div>
          </div>
        )}

        {state.phase === 'playing' && (
          <div className="ms-actions">
            <button
              type="button"
              className="ms-btn-secondary"
              onClick={() => dispatch({ type: 'SKIP_PLAYING' })}
              data-testid="minisim-skip-btn"
            >
              {ui.skipAnimation}
            </button>
          </div>
        )}

        {state.phase === 'outcome' && selectedChoice && (
          <div className="ms-stage-card" data-testid="minisim-outcome">
            <h2 className="ms-title" style={{ fontSize: '1.15rem' }}>
              {ui.outcomeTitle}
            </h2>
            <p className="ms-scene-caption">{pickLocalized(selectedChoice.outcome?.summary, language)}</p>

            <div className="ms-meters">
              {(simSpec.meters || []).map((meter) => {
                const eff = selectedChoice.outcome?.meterEffects?.find((e) => e.meterId === meter.id)
                const level = eff?.level || 'same'
                const widthPct = LEVEL_BAR_PERCENT[level] ?? 50
                return (
                  <div key={meter.id} className="ms-meter-row">
                    <div className="ms-meter-head">
                      <span>{pickLocalized(meter.label, language)}</span>
                      <span>{ui.levels[level] || level}</span>
                    </div>
                    <div className="ms-meter-track" aria-hidden="true">
                      <div
                        className={`ms-meter-fill ms-meter-fill--${level}`}
                        style={{ width: `${widthPct}%` }}
                      />
                    </div>
                  </div>
                )
              })}
            </div>

            {mistake?.whatHappens?.length > 0 && (
              <ul className="ms-what-list">
                {mistake.whatHappens.map((item, idx) => {
                  const fig = item.figure ? formatFigureDisplay(item.figure) : null
                  const raw = pickLocalized(item.text, language)
                  const rendered = fig ? raw.replace('{{fig}}', `${fig.valueText} (${fig.basisLabel})`) : raw
                  return <li key={idx}>{rendered}</li>
                })}
              </ul>
            )}

            <div className="ms-actions">
              <button
                type="button"
                className="ms-btn-primary"
                onClick={handleOpenWhatElse}
                data-testid="minisim-what-else-btn"
              >
                {ui.whatElseBtn}
              </button>
              <button
                type="button"
                className="ms-btn-secondary"
                onClick={handleOpenCompare}
                disabled={!canCompare}
                title={canCompare ? undefined : ui.noCompareYet}
                data-testid="minisim-compare-btn"
              >
                {ui.compareBtn}
              </button>
              <button
                type="button"
                className="ms-btn-secondary"
                onClick={handleRewind}
                data-testid="minisim-rewind-btn"
              >
                {ui.rewindBtn}
              </button>
              {selectedChoice.kind === 'alternative' && (
                <button
                  type="button"
                  className="ms-btn-secondary"
                  onClick={handleTakePledge}
                  data-testid="minisim-pledge-btn"
                >
                  {ui.pledgeBtn}
                </button>
              )}
            </div>
          </div>
        )}

        {state.phase === 'compare' && mistakeChoice && altChoice && (
          <div className="ms-stage-card" data-testid="minisim-compare">
            <h2 className="ms-title" style={{ fontSize: '1.15rem' }}>
              {ui.compareTitle}
            </h2>
            <div className="ms-grid ms-grid-two">
              <div className="ms-compare-card">
                <span className="ms-badge ms-badge--harmful">{ui.harmfulSide}</span>
                <p className="ms-scene-caption">{pickLocalized(mistakeChoice.label, language)}</p>
                <p className="ms-subtitle">{pickLocalized(mistakeChoice.outcome?.summary, language)}</p>
                <div className="ms-meters">
                  {(simSpec.meters || []).map((meter) => {
                    const eff = mistakeChoice.outcome?.meterEffects?.find((e) => e.meterId === meter.id)
                    const level = eff?.level || 'same'
                    return (
                      <div key={meter.id} className="ms-meter-head">
                        <span>{pickLocalized(meter.label, language)}</span>
                        <span>{ui.levels[level] || level}</span>
                      </div>
                    )
                  })}
                </div>
              </div>

              <div className="ms-compare-card">
                <span className="ms-badge ms-badge--alt">{ui.alternativeSide}</span>
                <p className="ms-scene-caption">{pickLocalized(altChoice.label, language)}</p>
                <p className="ms-subtitle">{pickLocalized(altChoice.outcome?.summary, language)}</p>
                <div className="ms-meters">
                  {(simSpec.meters || []).map((meter) => {
                    const eff = altChoice.outcome?.meterEffects?.find((e) => e.meterId === meter.id)
                    const level = eff?.level || 'same'
                    return (
                      <div key={meter.id} className="ms-meter-head">
                        <span>{pickLocalized(meter.label, language)}</span>
                        <span>{ui.levels[level] || level}</span>
                      </div>
                    )
                  })}
                </div>
              </div>
            </div>

            <div className="ms-actions">
              <button
                type="button"
                className="ms-btn-primary"
                onClick={handleTakePledge}
                data-testid="minisim-pledge-btn"
              >
                {ui.pledgeBtn}
              </button>
              <button
                type="button"
                className="ms-btn-secondary"
                onClick={handleRewind}
                data-testid="minisim-rewind-btn"
              >
                {ui.rewindBtn}
              </button>
            </div>
          </div>
        )}

        {state.phase === 'pledge' && (
          <div className="ms-stage-card" data-testid="minisim-pledge">
            <p className="ms-scene-caption">{pickLocalized(simSpec.pledge, language)}</p>
            <p className="ms-subtitle">{ui.pledgeSaved}</p>
            {passport}
            <div className="ms-actions">
              <button
                type="button"
                className="ms-btn-primary"
                onClick={onDone}
                data-testid="minisim-done-btn"
              >
                {ui.doneBtn}
              </button>
              <button
                type="button"
                className="ms-btn-secondary"
                onClick={handleRewind}
                data-testid="minisim-rewind-btn"
              >
                {ui.rewindBtn}
              </button>
            </div>
          </div>
        )}
      </div>
    </section>
  )
}
