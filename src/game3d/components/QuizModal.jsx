import { labelFor } from './labels'
import { useLanguage } from '../../context/LanguageContext'
import LanguagePicker from '../../components/LanguagePicker'
import { checkLabels, checkText } from './checkText'
import React, { useState, useEffect, useMemo } from 'react'
import { motion } from 'framer-motion'
import quizQuestions from '../../data/quiz.json'
import {
  calculateQuizScore,
  evaluateQuizComparison,
  buildQuizAnalyticsPayload,
  shuffleQuestions
} from '../../utils/quizAnalytics'
import { sound } from '../../game/soundManager'
import { safeStorage } from '../../utils/safeStorage'
import { offlineQueue } from '../../utils/offlineQueue'

const QUIZ_STORAGE_KEY = 'wes_quiz_sessions_v1'

export default function QuizModal({
  isOpen,
  mode = 'pre', // 'pre' | 'post' | 'results'
  onComplete,
  onSkip
}) {
  const { language } = useLanguage()
  const label = labelFor(language)
  const labels = checkLabels[language]
  const review = concept => {
    const q = quizQuestions.find(item => item.concept === concept)
    if (!q) return null
    return <><strong>{checkText(q, language)}</strong> {checkText(q, language, q.options.find(o => o.isCorrect))}</>
  }
  const [currentIndex, setCurrentIndex] = useState(0)
  const dialog = React.useRef(null)
  React.useLayoutEffect(() => {
    if (!isOpen) return
    const node = dialog.current
    node.showModal()
    return () => node.close()
  }, [isOpen])
  React.useLayoutEffect(() => {
    if (isOpen) {
      const title = dialog.current.querySelector('h3')
      title?.focus({ preventScroll: true })
      dialog.current.firstElementChild.scrollTop = 0
    }
  }, [isOpen, currentIndex, mode])
  const [selectedOptionId, setSelectedOptionId] = useState(null)
  const [answers, setAnswers] = useState({})
  const [startTime, setStartTime] = useState(() => Date.now())
  const [viewState, setViewState] = useState(mode) // 'pre' | 'post' | 'results'

  // Load existing pre & post answers from local storage
  const [storedData, setStoredData] = useState(() => {
    try {
      const raw = safeStorage.getItem(QUIZ_STORAGE_KEY)
      if (raw) {
        return JSON.parse(raw) || {}
      }
    } catch {
      // safe fallback
    }
    return {}
  })

  // Shuffled questions for post-check (same 5 questions, shuffled question & option order)
  const [shuffledPostQuestions, setShuffledPostQuestions] = useState(() => shuffleQuestions(quizQuestions))

  // Questions to display for the active viewState
  const questions = useMemo(() => {
    if (viewState === 'post') {
      return shuffledPostQuestions
    }
    return quizQuestions
  }, [viewState, shuffledPostQuestions])

  const hasBaseline = Boolean(storedData?.preCompleted && !storedData?.preSkipped &&
    quizQuestions.every(q => storedData.preAnswers?.[q.id]))
  const noBaseline = {
    en: 'The first check was skipped. Only the final score is available.',
    te: 'మొదటి ప్రశ్నలు దాటవేశారు. చివరి ఫలితం మాత్రమే అందుబాటులో ఉంది.',
    hi: 'पहले सवाल छोड़ दिए गए थे। केवल अंतिम अंक उपलब्ध हैं।'
  }[language]
  // Results View Calculation (must be called unconditionally before any early returns)
  const evaluation = useMemo(() => {
    if (viewState !== 'results') return null
    const preAns = storedData?.preAnswers || {}
    const postAns = Object.keys(answers).length > 0 ? answers : (storedData?.postAnswers || {})
    return evaluateQuizComparison({
      preAnswers: preAns,
      postAnswers: postAns,
      questions: quizQuestions
    })
  }, [viewState, storedData, answers])

  // Sync viewState when mode prop updates
  useEffect(() => {
    setViewState(mode)
    setCurrentIndex(0)
    setSelectedOptionId(null)
    setAnswers({})
    setStartTime(Date.now())
    if (mode === 'post') {
      setShuffledPostQuestions(shuffleQuestions(quizQuestions))
    }
    // Refresh stored data
    try {
      const raw = safeStorage.getItem(QUIZ_STORAGE_KEY)
      if (raw) {
        setStoredData(JSON.parse(raw) || {})
      }
    } catch {
      // safe fallback
    }
  }, [mode, isOpen])

  // Keyboard navigation: 1-4 to select option, Enter to proceed
  useEffect(() => {
    if (!isOpen || viewState === 'results') return

    const handleKeyDown = (e) => {
      if (e.repeat || e.altKey || e.ctrlKey || e.metaKey || e.target.closest?.('select,input,textarea')) return
      const currentQ = questions[currentIndex]
      if (!currentQ) return

      if (['1', '2', '3', '4'].includes(e.key)) {
        const idx = parseInt(e.key, 10) - 1
        if (currentQ.options && currentQ.options[idx]) {
          sound.initAudio()
          sound.playTap()
          setSelectedOptionId(currentQ.options[idx].id)
        }
      } else if (e.key === 'Enter' && selectedOptionId && !e.target.closest?.('button')) {
        e.preventDefault()
        handleNextQuestion()
      }
    }

    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [isOpen, viewState, currentIndex, selectedOptionId, questions])

  const currentQ = questions[currentIndex]

  const handleSelectOption = (optId) => {
    sound.initAudio()
    sound.playTap()
    setSelectedOptionId(optId)
  }

  const handleNextQuestion = () => {
    if (!selectedOptionId || !currentQ) return

    sound.initAudio()
    sound.playCoin()

    const updatedAnswers = { ...answers, [currentQ.id]: selectedOptionId }
    setAnswers(updatedAnswers)
    setSelectedOptionId(null)

    if (currentIndex + 1 < questions.length) {
      setCurrentIndex((prev) => prev + 1)
    } else {
      // Completed all 5 questions
      const durationMs = Date.now() - startTime
      const score = calculateQuizScore(updatedAnswers, quizQuestions)
      const sessionId = storedData?.sessionId || `wes_${Date.now()}`

      if (viewState === 'pre') {
        const sessionPayload = {
          ...storedData,
          sessionId,
          preAnswers: updatedAnswers,
          preScore: score,
          preDurationMs: durationMs,
          preCompleted: true, preSkipped: false, postCompleted: false, postSkipped: false,
          updatedAt: new Date().toISOString()
        }
        try {
          safeStorage.setItem(QUIZ_STORAGE_KEY, JSON.stringify(sessionPayload))
          setStoredData(sessionPayload)
        } catch {}

        // Send to backend via offline queue
        offlineQueue.sendQuizAttempt(sessionId, {
          stage: 'pre',
          score,
          total: 5,
          duration_ms: durationMs,
          answers: updatedAnswers
        }).catch(() => {})

        onComplete?.({ mode: 'pre', answers: updatedAnswers, durationMs, score })
      } else if (viewState === 'post') {
        const preAns = storedData?.preAnswers || {}
        const analyticsPayload = hasBaseline ? buildQuizAnalyticsPayload({
          sessionId,
          preSession: { answers: preAns, durationMs: storedData?.preDurationMs || 0 },
          postSession: { answers: updatedAnswers, durationMs },
          questions: quizQuestions
        }) : {}

        const sessionPayload = {
          ...storedData,
          ...analyticsPayload,
          postAnswers: updatedAnswers,
          postScore: score,
          postDurationMs: durationMs,
          postCompleted: true, postSkipped: false,
          updatedAt: new Date().toISOString()
        }
        try {
          safeStorage.setItem(QUIZ_STORAGE_KEY, JSON.stringify(sessionPayload))
          setStoredData(sessionPayload)
        } catch {}

        // Send to backend via offline queue
        offlineQueue.sendQuizAttempt(sessionId, {
          stage: 'post',
          score,
          total: 5,
          duration_ms: durationMs,
          answers: updatedAnswers
        }).catch(() => {})

        setViewState('results')
      }
    }
  }

  const handleConfirmSkip = () => {
    sound.initAudio()
    sound.playTap()
    const sessionId = storedData?.sessionId || `wes_${Date.now()}`
    const durationMs = Date.now() - startTime

    if (viewState === 'pre') {
      const sessionPayload = {
        ...storedData,
        sessionId,
        preSkipped: true, preCompleted: false, preAnswers: {}, postCompleted: false,
        updatedAt: new Date().toISOString()
      }
      try {
        safeStorage.setItem(QUIZ_STORAGE_KEY, JSON.stringify(sessionPayload))
        setStoredData(sessionPayload)
      } catch {}

      offlineQueue.sendQuizAttempt(sessionId, {
        stage: 'pre',
        score: 0,
        total: 5,
        duration_ms: durationMs,
        skipped: true,
        answers: {}
      }).catch(() => {})
    } else if (viewState === 'post') {
      const sessionPayload = {
        ...storedData,
        sessionId,
        postSkipped: true, postCompleted: false,
        updatedAt: new Date().toISOString()
      }
      try {
        safeStorage.setItem(QUIZ_STORAGE_KEY, JSON.stringify(sessionPayload))
        setStoredData(sessionPayload)
      } catch {}

      offlineQueue.sendQuizAttempt(sessionId, {
        stage: 'post',
        score: 0,
        total: 5,
        duration_ms: durationMs,
        skipped: true,
        answers: {}
      }).catch(() => {})
    }

    onSkip?.({ mode: viewState, skipped: true })
  }

  if (!isOpen) return null

  return (
    <dialog ref={dialog} onCancel={e => e.preventDefault()} aria-label={labels[viewState === 'pre' ? 0 : 1]}
      data-testid="quiz-modal"
      style={{
        width: '100%', height: '100dvh', maxWidth: 'none', maxHeight: 'none', margin: 0, border: 0, boxSizing: 'border-box',
        position: 'fixed',
        inset: 0,
        zIndex: 145,
        backgroundColor: 'rgba(10, 15, 20, 0.90)',
        backdropFilter: 'blur(10px)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: '16px',
        overflowY: 'auto',
        pointerEvents: 'auto',
        fontFamily: 'system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif'
      }}
    >
      <motion.div
        initial={{ opacity: 0, scale: 0.94 }}
        animate={{ opacity: 1, scale: 1 }}
        style={{
          width: '100%',
          maxWidth: '580px',
          backgroundColor: 'rgba(20, 26, 32, 0.96)',
          borderRadius: '20px',
          border: '1.5px solid rgba(255, 255, 255, 0.16)',
          boxShadow: '0 24px 64px rgba(0,0,0,0.6)',
          color: '#FFFFFF',
          padding: 'clamp(14px, 3vw, 24px)', boxSizing: 'border-box',
          display: 'flex',
          flexDirection: 'column',
          gap: '16px',
          maxHeight: '92vh',
          overflowY: 'auto'
        }}
      >
        {/* RESULTS VIEW */}
        {viewState === 'results' && evaluation && (
          <div data-testid="quiz-results-card" style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
            <div style={{ borderBottom: '1px solid rgba(255, 255, 255, 0.12)', paddingBottom: '12px' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>

                <div>
                  <h2 style={{ fontSize: '1.25rem', fontWeight: 900, color: '#ffcd82', margin: 0 }}>
                    {label('Learning Impact Results')}
                  </h2>
                  <div style={{ fontSize: '0.75rem', color: '#B0BEC5', marginTop: '2px' }}>
                    {hasBaseline ? label('Comparing identical 5 questions before vs after field exploration') : noBaseline}
                  </div>
                </div>
              </div>
            </div>

            {!hasBaseline && <strong data-testid="quiz-post-score">{label('Post-Check')} {evaluation.postScore} / {quizQuestions.length}</strong>}
            {hasBaseline && <>
            <div
              style={{
                backgroundColor: 'rgba(255, 255, 255, 0.04)',
                borderRadius: '14px',
                border: '1px solid rgba(255, 255, 255, 0.12)',
                padding: '16px',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-around', flexWrap: 'wrap', gap: 8,
                textAlign: 'center'
              }}
            >
              <div>
                <div style={{ fontSize: '0.72rem', color: '#90A4AE', textTransform: 'uppercase', fontWeight: 800 }}>
                  {label('Pre-Check')}
                </div>
                <div data-testid="quiz-pre-score" style={{ fontSize: '1.6rem', fontWeight: 900, color: '#FFFFFF' }}>
                  {evaluation.preScore} / {quizQuestions.length}
                </div>
              </div>

              <div style={{ fontSize: '1.4rem', color: '#ffcd82', fontWeight: 900 }}>
                ➔
              </div>

              <div>
                <div style={{ fontSize: '0.72rem', color: '#90A4AE', textTransform: 'uppercase', fontWeight: 800 }}>
                  {label('Post-Check')}
                </div>
                <div data-testid="quiz-post-score" style={{ fontSize: '1.6rem', fontWeight: 900, color: '#ffcd82' }}>
                  {evaluation.postScore} / {quizQuestions.length}
                </div>
              </div>

              <div
                data-testid="quiz-delta-score"
                style={{
                  backgroundColor: evaluation.delta > 0 ? 'rgba(76, 175, 80, 0.2)' : 'rgba(255, 255, 255, 0.08)',
                  border: `1px solid ${evaluation.delta > 0 ? '#ffcd82' : 'rgba(255,255,255,0.2)'}`,
                  borderRadius: '10px',
                  padding: '6px 12px',
                  fontWeight: 900,
                  fontSize: '0.88rem',
                  color: evaluation.delta > 0 ? '#ffcd82' : '#B0BEC5'
                }}
              >
                {label('Change')} {evaluation.delta > 0 ? '+' : ''}{evaluation.delta}
              </div>
            </div>

            {/* Feedback Message (Honest, supportive, non-blaming) */}
            <div
              data-testid="quiz-feedback-message"
              style={{
                padding: '12px 14px',
                backgroundColor: evaluation.delta > 0 ? 'rgba(46, 125, 50, 0.14)' : 'rgba(38, 50, 56, 0.5)',
                border: `1px solid ${evaluation.delta > 0 ? 'rgba(129, 199, 132, 0.3)' : 'rgba(176, 190, 197, 0.2)'}`,
                borderRadius: '10px',
                fontSize: '0.82rem',
                color: '#E8F5E9',
                lineHeight: 1.45,
                fontWeight: 600
              }}
            >
              {language === 'en' ? evaluation.feedbackMessage : language === 'te'
                ? 'మీ సమాధానాలు చూసి మరో మార్గాన్ని ప్రయత్నించండి.'
                : 'अपने जवाब देखिए और दूसरा तरीका आज़माइए।'}
            </div>

            {/* Concepts Learned (Learned through exploration) */}
            {evaluation.conceptsLearned.length > 0 && (
              <div data-testid="quiz-concepts-learned">
                <div style={{ fontSize: '0.78rem', color: '#ffcd82', fontWeight: 800, textTransform: 'uppercase', marginBottom: '8px' }}>
                  {label('Learned Concepts')} ({evaluation.conceptsLearned.length}):
                </div>
                <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                  {evaluation.conceptsLearned.map((c) => (
                    <div
                      key={c.id}
                      style={{
                        backgroundColor: 'rgba(76, 175, 80, 0.08)',
                        border: '1px solid rgba(129, 199, 132, 0.25)',
                        borderRadius: '8px',
                        padding: '8px 12px',
                        fontSize: '.94rem',
                        color: '#CFD8DC',
                        lineHeight: 1.4
                      }}
                    >
                      {review(c.concept)}
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Concepts Already Known */}
            {evaluation.conceptsKnown.length > 0 && (
              <div data-testid="quiz-concepts-known">
                <div style={{ fontSize: '0.78rem', color: '#90CAF9', fontWeight: 800, textTransform: 'uppercase', marginBottom: '8px' }}>
                  {label('Already Understood')} ({evaluation.conceptsKnown.length}):
                </div>
                <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                  {evaluation.conceptsKnown.map((c) => (
                    <div
                      key={c.id}
                      style={{
                        backgroundColor: 'rgba(33, 150, 243, 0.08)',
                        border: '1px solid rgba(144, 202, 249, 0.25)',
                        borderRadius: '8px',
                        padding: '8px 12px',
                        fontSize: '.94rem',
                        color: '#CFD8DC',
                        lineHeight: 1.4
                      }}
                    >
                      {review(c.concept)}
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Concepts Confused / Needs Review */}
            {evaluation.conceptsConfused.length > 0 && (
              <div data-testid="quiz-concepts-confused">
                <div style={{ fontSize: '0.78rem', color: '#FFB74D', fontWeight: 800, textTransform: 'uppercase', marginBottom: '8px' }}>
                  {label('Needs Further Exploration')} ({evaluation.conceptsConfused.length}):
                </div>
                <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                  {evaluation.conceptsConfused.map((c) => (
                    <div
                      key={c.id}
                      style={{
                        backgroundColor: 'rgba(255, 152, 0, 0.08)',
                        border: '1px solid rgba(255, 183, 77, 0.25)',
                        borderRadius: '8px',
                        padding: '8px 12px',
                        fontSize: '.94rem',
                        color: '#CFD8DC',
                        lineHeight: 1.4
                      }}
                    >
                      {review(c.concept)}
                    </div>
                  ))}
                </div>
              </div>
            )}

            </>}
            {/* Action button to finish */}
            <button
              type="button"
              data-testid="finish-quiz-results-btn"
              onClick={() => onComplete?.({ mode: 'results', evaluation })}
              style={{
                width: '100%',
                minHeight: '48px',
                backgroundColor: '#efb459',
                color: '#10171e',
                border: 'none',
                borderRadius: '12px',
                fontWeight: 800,
                fontSize: '0.95rem',
                cursor: 'pointer',
                boxShadow: '0 4px 16px rgba(46, 125, 50, 0.4)',
                marginTop: '8px'
              }}
            >
              {label('Continue Farming ➔')}
            </button>
          </div>
        )}

        {/* QUESTION VIEW (Pre or Post) */}
        {viewState !== 'results' && currentQ && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
            {/* Top Bar with Mode and Progress */}
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', borderBottom: '1px solid rgba(255, 255, 255, 0.12)', paddingBottom: '10px' }}>
              <div>
                <span style={{ fontSize: '.92rem', textTransform: 'uppercase', color: '#f5bd65', fontWeight: 900, letterSpacing: '0.04em' }}>
                  {labels[viewState === 'pre' ? 0 : 1]}
                </span>
                <div style={{ fontSize: '.92rem', color: '#90A4AE', marginTop: '1px' }}>
                  {language === 'en' ? 'Question ' + (currentIndex + 1) + ' of ' + questions.length : (currentIndex + 1) + ' / ' + questions.length}
                </div>
              </div>

              <LanguagePicker testId="quiz-language" />
            </div>

            {/* Question Text */}
            <h3 tabIndex={-1} style={{ fontSize: '1.05rem', fontWeight: 800, color: '#FFFFFF', lineHeight: 1.45, margin: '4px 0' }}>
              {checkText(currentQ, language)}
            </h3>

            {/* Options List */}
            <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
              {currentQ.options?.map((opt, oIdx) => {
                const isSelected = selectedOptionId === opt.id
                return (
                  <button
                    key={opt.id} aria-pressed={isSelected}
                    type="button"
                    data-testid={`quiz-option-${oIdx}`}
                    onClick={() => handleSelectOption(opt.id)}
                    style={{
                      width: '100%',
                      minHeight: '48px',
                      padding: '12px 14px',
                      backgroundColor: isSelected ? 'rgba(239,180,89,0.14)' : 'rgba(255, 255, 255, 0.05)',
                      border: `1.5px solid ${isSelected ? '#f5bd65' : 'rgba(255, 255, 255, 0.12)'}`,
                      borderRadius: '12px',
                      color: isSelected ? '#FFFFFF' : '#CFD8DC',
                      textAlign: 'left',
                      fontSize: '1rem',
                      lineHeight: 1.4,
                      fontWeight: isSelected ? 700 : 500,
                      cursor: 'pointer',
                      display: 'flex',
                      alignItems: 'center',
                      gap: '12px',
                      transition: 'border-color 0.15s, background-color 0.15s'
                    }}
                  >
                    <span
                      style={{
                        width: '24px',
                        height: '24px',
                        borderRadius: '50%',
                        backgroundColor: isSelected ? '#f5bd65' : 'rgba(255, 255, 255, 0.1)',
                        color: isSelected ? '#16382B' : '#FFFFFF',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        fontSize: '.92rem',
                        fontWeight: 900,
                        flexShrink: 0
                      }}
                    >
                      {oIdx + 1}
                    </span>
                    <span style={{ flex: 1 }}>{checkText(currentQ, language, opt)}</span>
                  </button>
                )
              })}
            </div>

            {/* Controls: Next Question & Skip */}
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginTop: '8px', gap: '8px', flexWrap: 'wrap' }}>
              <button
                type="button"
                data-testid="skip-quiz-button"
                onClick={handleConfirmSkip}
                style={{
                  background: 'none',
                  border: 'none',
                  color: '#90A4AE',
                  fontSize: '.92rem',
                  textDecoration: 'underline',
                  cursor: 'pointer',
                  padding: '6px', minHeight: '44px'
                }}
              >
                {labels[2]}
              </button>

              <button
                type="button"
                data-testid="quiz-next-button"
                disabled={!selectedOptionId}
                onClick={handleNextQuestion}
                style={{
                  minHeight: '44px',
                  padding: '6px 14px',
                  backgroundColor: selectedOptionId ? '#efb459' : 'rgba(255, 255, 255, 0.1)',
                  color: selectedOptionId ? '#101820' : '#78909C',
                  border: 'none',
                  borderRadius: '10px',
                  fontWeight: 800,
                  fontSize: '.92rem',
                  cursor: selectedOptionId ? 'pointer' : 'not-allowed',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '6px'
                }}
              >
                <span>{currentIndex + 1 === questions.length ? (viewState === 'pre' ? labels[4] : labels[5]) : labels[3]}</span>
                <span>➔</span>
              </button>
            </div>
          </div>
        )}
      </motion.div>
    </dialog>
  )
}
