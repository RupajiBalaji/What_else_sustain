import React, { useState, useEffect, useMemo, useRef } from 'react'
import { rankFindings } from '../../core/ranking.js'
import { getMistakes, getQuestions, loadQuestions } from '../../content/index.js'
import { getStrings } from './strings'
import {
  pickLang,
  getQuestionsForRole,
  getSelectedOptionLabels,
  getMistakesForRoleOrAll,
} from './helpers'
import MistakeCard from './MistakeCard'
import './finder.css'

function BackChevron() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="m15 18-6-6 6-6" />
    </svg>
  )
}

export default function FindMyMistakes({
  role = 'citizen',
  language = 'en',
  onSeeIt, draft, onStep,
  onBack, navigation,
  onEvent,
}) {
  const str = getStrings(language)
  const allMistakes = useMemo(() => getMistakes(), [])
  const [allQuestions, setAllQuestions] = useState(getQuestions)
  const questions = useMemo(() => getQuestionsForRole(role, allQuestions), [role, allQuestions])

  useEffect(() => {
    let cancelled = false
    loadQuestions().then((qs) => {
      if (!cancelled) setAllQuestions(qs)
    })
    return () => {
      cancelled = true
    }
  }, [])

  const [stepIndex, setStepIndex] = useState(draft?.stepIndex ?? 0)
  const [answers, setAnswers] = useState(draft?.answers ?? {})
  const [phase, setPhase] = useState(draft?.phase ?? 'questions') // 'questions' | 'results' | 'browse'
  useEffect(() => {
    if (draft) Object.assign(draft, { stepIndex, answers, phase })
  }, [stepIndex, answers, phase, draft])
  const advance = (nextAnswers, index, nextPhase = 'questions') => {
    if (onStep) return onStep({ answers: nextAnswers, stepIndex: index, phase: nextPhase })
    setStepIndex(index)
    setPhase(nextPhase)
  }
  const startedRef = useRef(false)

  useEffect(() => {
    if (!startedRef.current) {
      startedRef.current = true
      onEvent?.('finder_started', { role })
    }
  }, [onEvent, role])

  const findings = useMemo(
    () => rankFindings(answers, questions, allMistakes, role),
    [answers, questions, allMistakes, role]
  )

  const mistakesById = useMemo(
    () => new Map(allMistakes.map((m) => [m.id, m])),
    [allMistakes]
  )

  const currentQuestion = questions[stepIndex] || null

  const finishQuestions = (nextAnswers) => {
    const computed = rankFindings(nextAnswers, questions, allMistakes, role)
    const likelyIds = computed.filter((f) => f.level === 'likely').map((f) => f.mistakeId)
    const possibleIds = computed.filter((f) => f.level === 'possible').map((f) => f.mistakeId)
    onEvent?.('finder_completed', { likelyIds, possibleIds })
    advance(nextAnswers, stepIndex, 'results')
  }

  const handleToggleOption = (optId) => {
    if (!currentQuestion) return
    const qId = currentQuestion.id
    onEvent?.('finder_answered', { questionId: qId })

    if (currentQuestion.multi) {
      setAnswers((prev) => {
        const cur = Array.isArray(prev[qId]) ? prev[qId] : []
        const exists = cur.includes(optId)
        const updated = exists ? cur.filter((id) => id !== optId) : [...cur, optId]
        return { ...prev, [qId]: updated }
      })
    } else {
      const nextAnswers = { ...answers, [qId]: optId }
      setAnswers(nextAnswers)
      if (stepIndex + 1 < questions.length) {
        advance(nextAnswers, stepIndex + 1)
      } else {
        finishQuestions(nextAnswers)
      }
    }
  }

  const handleNext = () => {
    if (stepIndex + 1 < questions.length) {
      advance(answers, stepIndex + 1)
    } else {
      finishQuestions(answers)
    }
  }

  const handleSkip = () => {
    if (!currentQuestion) return
    const nextAnswers = { ...answers }
    delete nextAnswers[currentQuestion.id]
    setAnswers(nextAnswers)
    if (stepIndex + 1 < questions.length) {
      advance(nextAnswers, stepIndex + 1)
    } else {
      finishQuestions(nextAnswers)
    }
  }

  const handleQuestionBack = () => {
    if (onStep) return onBack()
    if (phase === 'results' || phase === 'browse') {
      onBack?.()
      return
    }
    if (stepIndex > 0) {
      setStepIndex(stepIndex - 1)
    } else {
      onBack?.()
    }
  }

  if (phase === 'browse') {
    const browseList = getMistakesForRoleOrAll(role, allMistakes)
    return (
      <div className="f-root" data-testid="finder-browse-page">
        <div className="f-container">
          <div className="f-topbar">
          {navigation}
            <button type="button" className="f-btn f-btn-secondary" onClick={handleQuestionBack}>
              <BackChevron />
              <span>{str.back}</span>
            </button>
          </div>
          <h1 className="f-h1">{str.allMistakesHeading}</h1>
          <div className="f-results-group">
            {browseList.map((m) => (
              <MistakeCard
                key={m.id}
                mistake={m}
                language={language}
                onSeeIt={onSeeIt}
                onEvent={onEvent}
                HeadingTag="h2"
              />
            ))}
          </div>
        </div>
      </div>
    )
  }

  if (phase === 'results') {
    const likely = findings.filter((f) => f.level === 'likely')
    const possible = findings.filter((f) => f.level === 'possible')

    return (
      <div className="f-root" data-testid="finder-results-page">
        <div className="f-container">
          <div className="f-topbar">
          {navigation}
            <button
              type="button"
              data-testid="finder-results-back"
              className="f-btn f-btn-secondary"
              onClick={handleQuestionBack}
            >
              <BackChevron />
              <span>{str.back}</span>
            </button>
            <button
              type="button"
              data-testid="finder-retake-button"
              className="f-btn f-btn-secondary"
              onClick={() => {
                advance({}, 0)
              }}
            >
              {str.retake}
            </button>
          </div>

          <main>
            <h1 className="f-h1" data-testid="finder-results-heading">
              {str.resultsHeading}
            </h1>
            <p className="f-muted" data-testid="finder-results-sub">
              {str.resultsSub}
            </p>

            {findings.length === 0 ? (
              <div className="f-card" style={{ marginTop: '24px' }} data-testid="finder-empty-state">
                <h2 className="f-h2">{str.emptyTitle}</h2>
                <p className="f-muted" style={{ marginBottom: '16px' }}>{str.emptyDesc}</p>
                <button
                  type="button"
                  data-testid="finder-browse-all-button"
                  className="f-btn f-btn-primary"
                  onClick={() => advance(answers, stepIndex, 'browse')}
                >
                  {str.browseAll}
                </button>
              </div>
            ) : (
              <>
                {likely.length > 0 && (
                  <section aria-labelledby="finder-likely-heading" className="f-results-group">
                    <h2 id="finder-likely-heading" className="f-h2">
                      {str.likelyGroup}
                    </h2>
                    {likely.map((f) => {
                      const m = mistakesById.get(f.mistakeId)
                      if (!m) return null
                      const becauseLabels = getSelectedOptionLabels(f.becauseQuestionIds, answers, questions, language)
                      return (
                        <MistakeCard
                          key={f.mistakeId}
                          mistake={m}
                          level="likely"
                          becauseLabels={becauseLabels}
                          language={language}
                          onSeeIt={onSeeIt}
                          onEvent={onEvent}
                        />
                      )
                    })}
                  </section>
                )}

                {possible.length > 0 && (
                  <section aria-labelledby="finder-possible-heading" className="f-results-group">
                    <h2 id="finder-possible-heading" className="f-h2">
                      {str.possibleGroup}
                    </h2>
                    {possible.map((f) => {
                      const m = mistakesById.get(f.mistakeId)
                      if (!m) return null
                      const becauseLabels = getSelectedOptionLabels(f.becauseQuestionIds, answers, questions, language)
                      return (
                        <MistakeCard
                          key={f.mistakeId}
                          mistake={m}
                          level="possible"
                          becauseLabels={becauseLabels}
                          language={language}
                          onSeeIt={onSeeIt}
                          onEvent={onEvent}
                        />
                      )
                    })}
                  </section>
                )}
              </>
            )}
          </main>
        </div>
      </div>
    )
  }

  const progressText = str.questionOf
    .replace('{current}', String(stepIndex + 1))
    .replace('{total}', String(questions.length))
  const progressPct = questions.length > 0 ? Math.round(((stepIndex + 1) / questions.length) * 100) : 100
  const rawSelected = currentQuestion ? answers[currentQuestion.id] : null
  const selectedIds = Array.isArray(rawSelected) ? rawSelected : rawSelected ? [rawSelected] : []

  return (
    <div className="f-root" data-testid="finder-question-page">
      <div className="f-container" style={{ maxWidth: '760px' }}>
        <div className="f-topbar">
          {navigation}
          <button
            type="button"
            data-testid="finder-question-back"
            className="f-btn f-btn-secondary"
            onClick={handleQuestionBack}
          >
            <BackChevron />
            <span>{str.back}</span>
          </button>

          <span className="f-progress-text" data-testid="finder-progress">
            {progressText}
          </span>
        </div>

        <div className="f-progress-track" aria-hidden="true">
          <div className="f-progress-fill" style={{ width: `${progressPct}%` }} />
        </div>

        <div aria-live="polite" className="f-sr-only">
          {progressText}: {currentQuestion ? pickLang(currentQuestion.text, language) : ''}
        </div>

        {currentQuestion && (
          <main className="f-card">
            <h1 className="f-h1" data-testid="finder-question-text">
              {pickLang(currentQuestion.text, language)}
            </h1>
            {currentQuestion.multi && (
              <p className="f-muted" style={{ fontSize: '0.88rem' }}>
                {str.multiHint}
              </p>
            )}

            <div className="f-options-list" role="group" aria-label={pickLang(currentQuestion.text, language)}>
              {(currentQuestion.options || []).map((opt) => {
                const pressed = selectedIds.includes(opt.id)
                return (
                  <button
                    key={opt.id}
                    type="button"
                    aria-pressed={pressed}
                    data-testid={`finder-option-${opt.id}`}
                    className="f-option-btn"
                    onClick={() => handleToggleOption(opt.id)}
                  >
                    <span>{pickLang(opt.label, language)}</span>
                  </button>
                )
              })}
            </div>

            <div className="f-question-footer">
              <button
                type="button"
                data-testid="finder-skip-button"
                className="f-btn f-btn-secondary"
                onClick={handleSkip}
              >
                {str.skipQuestion}
              </button>

              {currentQuestion.multi && (
                <button
                  type="button"
                  data-testid="finder-next-button"
                  className="f-btn f-btn-primary"
                  onClick={handleNext}
                >
                  {stepIndex + 1 < questions.length ? str.next : str.seeResults}
                </button>
              )}
            </div>
          </main>
        )}
      </div>
    </div>
  )
}
