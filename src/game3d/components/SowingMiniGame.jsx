import { useLanguage } from '../../context/LanguageContext'
import React, { useState, useEffect, useRef } from 'react'
import { motion } from 'framer-motion'
import { useGame3D } from '../context/Game3DContext'
import { GAME_BALANCE } from '../config/gameBalance'
import { sound } from '../../game/soundManager'

const sowing = {
  en: {
    row: 'Sowing · Row', skip: 'Skip to growth', hint: 'Hold to set seed depth. Release in the green zone.',
    target: 'Target', hold: 'Hold here or press Space', release: 'Release to sow',
    jump: 'Go straight to straw choices', perfect: 'Ideal seed depth', good: 'Good placement', planted: 'Seeds planted'
  },
  te: {
    row: 'విత్తడం · వరుస', skip: 'పంట పెరుగుదల చూడండి', hint: 'లోతు ఎంచుకోవడానికి నొక్కి ఉంచండి. ఆకుపచ్చ భాగంలో వదలండి.',
    target: 'లక్ష్యం', hold: 'ఇక్కడ లేదా Space నొక్కి ఉంచండి', release: 'విత్తడానికి వదలండి',
    jump: 'నేరుగా గడ్డి ఎంపికలకు వెళ్లండి', perfect: 'సరైన లోతు', good: 'బాగా వేశారు', planted: 'విత్తనాలు వేశారు'
  },
  hi: {
    row: 'बुआई · कतार', skip: 'फसल बढ़ते देखें', hint: 'गहराई चुनने के लिए दबाकर रखें। हरे हिस्से में छोड़ें।',
    target: 'लक्ष्य', hold: 'यहाँ या Space दबाकर रखें', release: 'बोने के लिए छोड़ें',
    jump: 'सीधे पराली के विकल्प देखें', perfect: 'बिल्कुल सही गहराई', good: 'अच्छी बुआई', planted: 'बीज बो दिए'
  }
}

export default function SowingMiniGame() {
  const { language } = useLanguage()
  const copy = sowing[language]
  const pending = useRef(null)
  useEffect(() => () => {
    clearTimeout(pending.current)
    cancelAnimationFrame(animationFrameRef.current)
  }, [])

  const {
    seasonPhase,
    completeSowing,
    jumpToDecisionPhase,
    addFarmerXP,
    triggerToast,
    incrementPerfectSowing
  } = useGame3D()

  const [currentRow, setCurrentRow] = useState(1)
  const totalRows = GAME_BALANCE.SOWING.ROW_COUNT || 4
  const [isHolding, setIsHolding] = useState(false)
  const [meterValue, setMeterValue] = useState(0) // 0 to 1
  const [feedback, setFeedback] = useState(null)
  const animationFrameRef = useRef(null)
  const startTimeRef = useRef(null)

  const sweetMin = GAME_BALANCE.SOWING.SWEET_SPOT_MIN
  const sweetMax = GAME_BALANCE.SOWING.SWEET_SPOT_MAX

  const startHold = () => {
    if (isHolding || feedback) return
    setIsHolding(true)
    startTimeRef.current = performance.now()
    sound.initAudio()
    sound.playTap()

    const step = (now) => {
      const elapsed = (now - startTimeRef.current) / 1000
      // Oscillation between 0 and 1 with a cycle of ~1.8 seconds
      const cycle = (elapsed % 1.8) / 1.8
      const val = Math.sin(cycle * Math.PI)
      setMeterValue(val)
      animationFrameRef.current = requestAnimationFrame(step)
    }

    animationFrameRef.current = requestAnimationFrame(step)
  }

  const releaseHold = () => {
    if (!isHolding) return
    setIsHolding(false)
    if (animationFrameRef.current) cancelAnimationFrame(animationFrameRef.current)

    const finalVal = meterValue
    const isPerfect = finalVal >= sweetMin && finalVal <= sweetMax
    const isGood = finalVal >= sweetMin - 0.15 && finalVal <= sweetMax + 0.12

    if (isPerfect) {
      sound.playSuccessChime()
      setFeedback('perfect')
      triggerToast(copy.perfect + ' +' + GAME_BALANCE.SOWING.PERFECT_XP_BONUS + ' XP')
      addFarmerXP(GAME_BALANCE.SOWING.PERFECT_XP_BONUS)
      incrementPerfectSowing()
    } else if (isGood) {
      sound.playCoin()
      setFeedback('good')
      addFarmerXP(GAME_BALANCE.SOWING.GOOD_XP_BONUS)
    } else {
      sound.playPop()
      setFeedback('planted')
      addFarmerXP(5)
    }

    pending.current = setTimeout(() => {
      setFeedback(null)
      setMeterValue(0)
      if (currentRow >= totalRows) {
        completeSowing(isPerfect)
      } else {
        setCurrentRow((r) => r + 1)
      }
    }, 700)
  }

  // Keyboard Spacebar listener
  useEffect(() => {
    if (seasonPhase !== 'sowing') return

    const onKeyDown = (e) => {
      if (e.target.closest?.('button:not([data-sow]), select, input, dialog')) return
      if (e.code === 'Space' && !e.repeat && !isHolding) {
        e.preventDefault()
        startHold()
      }
    }
    const onKeyUp = (e) => {
      if (e.code === 'Space' && isHolding) {
        e.preventDefault()
        releaseHold()
      }
    }
    window.addEventListener('keydown', onKeyDown)
    window.addEventListener('keyup', onKeyUp)
    return () => {
      window.removeEventListener('keydown', onKeyDown)
      window.removeEventListener('keyup', onKeyUp)
    }
  }, [seasonPhase, isHolding, meterValue, currentRow, feedback, language])

  if (seasonPhase !== 'sowing') return null

  return (
    <div
      style={{
        position: 'absolute',
        bottom: 'calc(20px + env(safe-area-inset-bottom, 0px))',
        maxHeight: 'calc(100dvh - 90px)',
        overflowY: 'auto',
        left: '50%',
        transform: 'translateX(-50%)',
        zIndex: 85,
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        gap: '8px',
        width: '92%',
        maxWidth: '420px',
        pointerEvents: 'auto',
        userSelect: 'none'
      }}
    >
      {/* Header Pill */}
      <div
        style={{
          backgroundColor: '#19201f',
          color: '#FFFFFF',
          padding: '6px 16px',
          borderRadius: '9999px',
          border: '2px solid #866640',
          fontWeight: 800,
          fontSize: '0.85rem',
          boxShadow: '0 4px 14px rgba(0,0,0,0.3)',
          display: 'flex',
          alignItems: 'center',
          gap: '8px'
        }}
      >
        <span style={{ whiteSpace: 'nowrap' }}>{copy.row} {currentRow} / {totalRows}</span>
        <button
          onClick={() => completeSowing(false)}
          style={{
            background: 'none',
            border: 'none',
            color: '#FFD54F',
            fontSize: '0.8rem',
            minHeight: '44px',
            fontWeight: 800,
            textDecoration: 'underline',
            cursor: 'pointer',
            marginLeft: '4px'
          }}
          title={copy.skip}
        >
          {copy.skip}
        </button>
      </div>

      {/* Timing Meter Box */}
      <div
        style={{
          width: '100%',
          backgroundColor: '#19201f',
          borderRadius: '18px',
          padding: '14px 18px',
          boxShadow: '0 8px 24px rgba(0,0,0,0.25)',
          border: '2.5px solid #866640',
          textAlign: 'center'
        }}
      >
        <div style={{ fontSize: '0.8rem', color: '#fff', fontWeight: 800, marginBottom: '8px' }}>
          {feedback ? (
            <span role="status">
              {copy[feedback]}
            </span>
          ) : (
            <span>{copy.hint}</span>
          )}
        </div>

        {/* Progress Track */}
        <div
          style={{
            position: 'relative',
            width: '100%',
            height: '24px',
            backgroundColor: '#E0E0E0',
            borderRadius: '9999px',
            overflow: 'hidden',
            border: '2px solid #9E9E9E',
            marginBottom: '12px'
          }}
        >
          {/* Sweet Spot Highlight */}
          <div
            style={{
              position: 'absolute',
              left: `${sweetMin * 100}%`,
              width: `${(sweetMax - sweetMin) * 100}%`,
              top: 0,
              bottom: 0,
              backgroundColor: '#81C784',
              borderLeft: '2px dashed #2E7D32',
              borderRight: '2px dashed #2E7D32',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              fontSize: '0.65rem',
              fontWeight: 900,
              color: '#1B5E20'
            }}
          >
            {copy.target}
          </div>

          {/* Moving Fill Gauge */}
          <div
            style={{
              width: `${meterValue * 100}%`,
              height: '100%',
              backgroundColor: meterValue >= sweetMin && meterValue <= sweetMax ? '#2E7D32' : '#FFA000',
              transition: isHolding ? 'none' : 'width 0.15s ease'
            }}
          />
        </div>

        {/* Hold Button */}
        <button
          type="button"
          data-sow=""
          onPointerDown={e => {
            e.currentTarget.setPointerCapture(e.pointerId)
            startHold()
          }}
          onPointerUp={releaseHold}
          onPointerCancel={() => {
            cancelAnimationFrame(animationFrameRef.current)
            setIsHolding(false)
            setMeterValue(0)
          }}
          style={{
            width: '100%',
            minHeight: '48px',
            backgroundColor: isHolding ? '#ffd891' : '#edb35e',
            touchAction: 'none',
            color: '#161616',
            border: 'none',
            borderRadius: '12px',
            fontSize: '1rem',
            fontWeight: 900,
            cursor: 'pointer',
            boxShadow: '0 4px 10px rgba(0,0,0,0.3)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            gap: '8px'
          }}
        >
          <span>{isHolding ? copy.release : copy.hold}</span>
        </button>

        {/* Fast-Forward Direct Jump to Crop Residue & Burn Choices */}
        <button
          type="button"
          data-testid="jump-to-decisions-sowing-btn"
          onClick={jumpToDecisionPhase}
          style={{
            marginTop: '10px',
            width: '100%',
            minHeight: '44px',
            padding: '8px 14px',
            borderRadius: '12px',
            backgroundColor: '#19201f',
            color: '#FFFFFF',
            border: '2px solid #866640',
            fontWeight: 900,
            fontSize: '0.88rem',
            cursor: 'pointer',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            gap: '8px',
            boxShadow: '0 4px 12px rgba(0,0,0,0.3)',
            transition: 'transform 0.1s ease'
          }}
        >
          <span>{copy.jump}</span>
        </button>
      </div>
    </div>
  )
}
