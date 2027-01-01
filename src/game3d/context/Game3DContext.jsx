import { harvestClock } from '../world/harvest'
import React, { createContext, useContext, useState, useEffect, useMemo, useCallback, useRef } from 'react'
import * as THREE from 'three'
import { sound } from '../../game/soundManager'
import { audioManager } from '../audio/AudioManager'
import { createSeasonMachine, SEASON_STATES } from '../state/seasonMachine'
import {
  captureDecisionSnapshot,
  restoreDecisionSnapshot,
  recordOneTimeDiscovery
} from '../state/rewindSnapshot'
import { useGame } from '../../context/GameContext'
import { simulateSmokeApi, recordPlaySession } from '../../utils/api'
import { logSessionEvent } from '../../utils/profileStorage'
import { getQualityConfig, autoDetectQualityTier } from '../config/qualityConfig'
import { drawDeck, openingDeck, seasonLife, respondToEvent } from '../config/seasonLife'
import { GAME_BALANCE } from '../config/gameBalance'
import {
  computeChoiceFinancials,
  computeSeasonOutcome,
  getSeasonGoal
} from '../config/economy'
import { STRAW_PILES_DATA } from '../config/strawData'
import { buildNearestNeighbourTour, createEmptyTourState } from '../state/pileTour'
import { useLanguage } from '../../context/LanguageContext'
import { fetchScenarioDirector, offlineScenario, recentChoices } from '../../services/directorClient'
import { formatSignedRupees } from '../../utils/formatCurrency'

export const Game3DContext = createContext(null)

export function Game3DProvider({ children, onFallbackToLite, directPlay }) {
  const game = useGame()
  const { language = 'en' } = useLanguage() || {}

  // ==========================================
  // 1. PERSISTENT STATE & STORAGE (Carried over across seasons)
  // ==========================================
  const [entry] = useState(() => directPlay ? window.history.state?.wes?.key : null)
  const checkpoint = useRef(null)
  const [persistentState, setPersistentState] = useState(() => {
    try {
      const raw = localStorage.getItem('wes_season_save')
      if (raw) {
        const parsed = JSON.parse(raw)
        const saved = parsed.quickFarm
        delete parsed.quickFarm
        if (saved && saved.entry === entry && entry) checkpoint.current = saved
        // An unfinished choice belongs only to its own history entry.
        if (saved && !saved.report && !checkpoint.current) {
          Object.assign(parsed, restoreDecisionSnapshot(parsed, saved.before))
        }
        return { ...GAME_BALANCE.INITIAL_STATE, eventDeck: openingDeck(), ...parsed }
      }
    } catch (e) {
      console.warn('[Game3D] Failed to read wes_season_save, using initial balance:', e)
    }
    return { ...GAME_BALANCE.INITIAL_STATE, eventDeck: openingDeck() }
  })

  const savePersistentState = useCallback((stateToSave) => {
    try {
      localStorage.setItem('wes_season_save', JSON.stringify({
        ...stateToSave, quickFarm: checkpoint.current || undefined
      }))
    } catch (e) {
      console.warn('[Game3D] Failed to persist state to localStorage:', e)
    }
  }, [])

  // ==========================================
  // 2. SEASON STATE MACHINE (Backed by explicit SeasonMachine)
  // 'sowing' -> 'growing' -> 'harvest' -> 'decision' -> 'consequence' -> 'season_report'
  // ==========================================
  const seasonMachineRef = useRef(createSeasonMachine(SEASON_STATES.SOWING))
  const [seasonPhase, setSeasonPhaseState] = useState(SEASON_STATES.SOWING)
  const decisionSnapshotRef = useRef(null)
  const isRewindingRef = useRef(false)
  const persistentStateRef = useRef(persistentState)
  persistentStateRef.current = persistentState

  const setSeasonPhase = useCallback((targetPhase, payload = {}) => {
    try {
      if (seasonMachineRef.current.canTransitionTo(targetPhase)) {
        seasonMachineRef.current.transition(targetPhase, payload)
      }
    } catch (e) {
      console.warn('[SeasonMachine] Transition warning:', e.message)
    }
    if (
      targetPhase === SEASON_STATES.DECISION &&
      !isRewindingRef.current &&
      !decisionSnapshotRef.current
    ) {
      decisionSnapshotRef.current = captureDecisionSnapshot(persistentStateRef.current)
    }
    setSeasonPhaseState(targetPhase)
  }, [])
  const conditions = useMemo(() => seasonLife(persistentState), [persistentState])
  const [seasonReportData, setSeasonReportData] = useState(null)
  const [showSeasonReport, setShowSeasonReport] = useState(false)
  const [showAchievements, setShowAchievements] = useState(false)
  const [dismissedDirectorHint, setDismissedDirectorHint] = useState(false)
  const lastSowingWasPerfectRef = useRef(false)

  // ==========================================
  // 3. SHARED WORLD & ATMOSPHERE
  // ==========================================
  const [baseWind, setWindState] = useState({
    directionDeg: 12, // 0 = North, 90 = East (drifts smoke towards village)
    speedMs: 3.8
  })

  const windState = useMemo(() => seasonPhase === 'growing'
    ? { ...baseWind, speedMs: conditions.speedMs }
    : baseWind, [baseWind, conditions, seasonPhase])

  // Quality tier settings: 'high' | 'medium' | 'low'
  const [quality, setQuality] = useState(() => {
    try {
      const saved = localStorage.getItem('wes_3d_quality')
      if (saved && (saved === 'high' || saved === 'medium' || saved === 'low')) {
        return saved
      }
      return autoDetectQualityTier()
    } catch {
      return autoDetectQualityTier()
    }
  })

  const [isTierLocked, setIsTierLocked] = useState(() => {
    try {
      return localStorage.getItem('wes_tier_locked') === 'true'
    } catch {
      return false
    }
  })

  const [dprScale, setDprScale] = useState(1.0)

  useEffect(() => {
    try {
      localStorage.setItem('wes_tier_locked', isTierLocked ? 'true' : 'false')
      localStorage.setItem('wes_3d_quality', quality)
    } catch {
      // Safe fallback
    }
  }, [isTierLocked, quality])

  const qualityConfig = useMemo(() => getQualityConfig(quality), [quality])

  // Toast Notification System
  const [toastNotice, setToastNotice] = useState(null)
  const toastTimeoutRef = useRef(null)
  const triggerToast = useCallback((msg) => {
    if (toastTimeoutRef.current) clearTimeout(toastTimeoutRef.current)
    setToastNotice(msg)
    toastTimeoutRef.current = setTimeout(() => {
      setToastNotice(null)
    }, 3400)
  }, [])

  // Check achievements helper
  const checkAndUnlockAchievements = useCallback((stateSnapshot) => {
    const unlocked = stateSnapshot.unlockedAchievements || []
    const newUnlocked = [...unlocked]
    let newlyFound = false

    GAME_BALANCE.ACHIEVEMENTS.forEach((ach) => {
      if (!newUnlocked.includes(ach.id) && ach.condition(stateSnapshot)) {
        newUnlocked.push(ach.id)
        newlyFound = true
        triggerToast(`🏆 Achievement Unlocked: ${ach.title}!`)
        sound.initAudio()
        sound.playWin()
      }
    })

    if (newlyFound) {
      const updated = { ...stateSnapshot, unlockedAchievements: newUnlocked }
      setPersistentState(updated)
      savePersistentState(updated)
      return updated
    }
    return stateSnapshot
  }, [triggerToast, savePersistentState])

  // Add Farmer XP & Level progression
  const addFarmerXP = useCallback((xpAmount) => {
    setPersistentState((prev) => {
      const currentXP = (prev.farmerXP || 0) + xpAmount
      let newLevel = prev.farmerLevel || 1
      for (let i = GAME_BALANCE.LEVELS.length - 1; i >= 0; i--) {
        if (currentXP >= GAME_BALANCE.LEVELS[i].xpNeeded) {
          newLevel = GAME_BALANCE.LEVELS[i].level
          break
        }
      }
      if (newLevel > (prev.farmerLevel || 1)) {
        const lvlDef = GAME_BALANCE.LEVELS.find((l) => l.level === newLevel)
        triggerToast(`🎉 Level Up! You are now a ${lvlDef?.title || 'Master Farmer'}!`)
        sound.initAudio()
        sound.playSuccessChime()
      }
      const updated = { ...prev, farmerXP: currentXP, farmerLevel: newLevel }
      savePersistentState(updated)
      return updated
    })
  }, [triggerToast, savePersistentState])

  const incrementPerfectSowing = useCallback(() => {
    setPersistentState((prev) => {
      const count = (prev.perfectSowingCount || 0) + 1
      const updated = { ...prev, perfectSowingCount: count }
      savePersistentState(updated)
      return updated
    })
  }, [savePersistentState])

  // Settings Drawer & Diagnostics (?perf=1 enables corner perf readout)
  const [showSettings, setShowSettings] = useState(false)
  const [showDevStats, setShowDevStats] = useState(() => {
    try {
      return typeof window !== 'undefined' && new URLSearchParams(window.location.search).get('perf') === '1'
    } catch {
      return false
    }
  })
  const toggleDevStats = useCallback(() => {
    setShowDevStats((p) => !p)
  }, [])

  // Audio Channels State
  const [soundVolume, setSoundVolume] = useState(0.8)
  const [musicVolume, setMusicVolume] = useState(0.6)
  const [isMuted, setIsMuted] = useState(false)

  const toggleMute = useCallback(() => {
    setIsMuted((prev) => {
      const next = !prev
      sound.setMuted(next)
      audioManager.setMuted(next)
      return next
    })
  }, [])

  // Accessibility & Controls
  const [reducedMotion, setReducedMotion] = useState(() => {
    if (typeof window !== 'undefined' && window.matchMedia) {
      return window.matchMedia('(prefers-reduced-motion: reduce)').matches
    }
    return false
  })

  const [invertLook, setInvertLook] = useState(false)
  const [crmSubsidyMode, setCrmSubsidyMode] = useState('none')
  const crmSubsidyModeRef = useRef('none')
  crmSubsidyModeRef.current = crmSubsidyMode

  const triggerHaptic = useCallback((pattern) => {
    if (reducedMotion) return
    if (typeof navigator !== 'undefined' && navigator.vibrate) {
      try {
        navigator.vibrate(pattern)
      } catch {
        // Safe fallback
      }
    }
  }, [reducedMotion])

  // Day-night cycle state
  const [isDayCyclePaused, setIsDayCyclePaused] = useState(false)
  const toggleDayCycle = useCallback(() => {
    setIsDayCyclePaused((p) => !p)
  }, [])

  // Cinematic Camera & Slow-Motion States
  const [cinematicMode, setCinematicMode] = useState('flyover')
  const [isFlyoverActive, setIsFlyoverActive] = useState(true)
  const [timeScale, setTimeScale] = useState(1.0)

  const skipFlyover = useCallback(() => {
    setIsFlyoverActive(false)
    setCinematicMode('normal')
  }, [])

  // Diagnostics & FPS Monitor
  const [showFps, setShowFps] = useState(false)
  const [fps, setFps] = useState(60)
  const [frameTimeMs, setFrameTimeMs] = useState(16.6)
  const lowFpsStartTimeRef = useRef(null)
  useEffect(() => {
    const resetFallback = () => { lowFpsStartTimeRef.current = null }
    document.addEventListener('visibilitychange', resetFallback)
    return () => document.removeEventListener('visibilitychange', resetFallback)
  }, [])

  const toggleFps = useCallback(() => {
    sound.initAudio()
    sound.playTap()
    setShowFps((prev) => !prev)
  }, [])

  useEffect(() => {
    const handleKeyDown = (e) => {
      if (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA') return
      if (e.key === 'f' || e.key === 'F') {
        toggleFps()
      } else if (e.key === 'g' || e.key === 'G') {
        toggleDevStats()
      }
    }
    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [toggleFps, toggleDevStats])

  useEffect(() => {
    audioManager.updateWind(windState.speedMs)
  }, [windState.speedMs])

  useEffect(() => {
    if (typeof window !== 'undefined') {
      if (!window.__wes_debug) window.__wes_debug = {}
      window.__wes_debug.getQualityTier = () => quality
      window.__wes_debug.getFps = () => fps
      window.__wes_debug.setInvertLook = setInvertLook
      window.__wes_debug.getInvertLook = () => invertLook
      window.__wes_debug.getPersistentState = () => persistentStateRef.current
      window.__wes_debug.getDecisionSnapshot = () => decisionSnapshotRef.current
    }
  }, [quality, fps])

  const isNoFpsFallback = useMemo(() => {
    try {
      return typeof window !== 'undefined' && (
        new URLSearchParams(window.location.search).has('noFpsFallback') ||
        sessionStorage.getItem('wes_no_fps_fallback') === '1'
      )
    } catch {
      return false
    }
  }, [])

  const reviewingChoiceRef = useRef(false)
  const lastFpsStateUpdateRef = useRef(0)
  const isSceneStartedRef = useRef(false)
  const setSceneStarted = useCallback((started) => {
    isSceneStartedRef.current = Boolean(started)
    if (!started) {
      lowFpsStartTimeRef.current = null
    }
  }, [])

  const reportFps = useCallback((currentFps, frameTime) => {
    const now = typeof performance !== 'undefined' ? performance.now() : Date.now()
    if (showFps && now - lastFpsStateUpdateRef.current >= 500) {
      lastFpsStateUpdateRef.current = now
      setFps(currentFps)
      setFrameTimeMs(frameTime)
    }

    // Do not discard a pending decision while the player reads or reviews an option.
    if (isNoFpsFallback || reviewingChoiceRef.current || !isSceneStartedRef.current || document.hidden) {
      lowFpsStartTimeRef.current = null
      return
    }

    if (currentFps < 8 && currentFps > 0) {
      if (!lowFpsStartTimeRef.current) {
        lowFpsStartTimeRef.current = Date.now()
      } else if (Date.now() - lowFpsStartTimeRef.current >= 12000) {
        console.warn('[Game3D] Sustained low FPS (<8 for 12s). Triggering fallback to Lite mode.')
        if (onFallbackToLite) {
          onFallbackToLite('Performance protection: switched to Lite mode for smooth experience.')
        }
      }
    } else {
      lowFpsStartTimeRef.current = null
    }
  }, [onFallbackToLite, isNoFpsFallback, showFps, showDevStats])

  const toggleQuality = useCallback(() => {
    sound.initAudio()
    sound.playTap()
    setQuality((prev) => {
      const cycle = { high: 'medium', medium: 'low', low: 'high' }
      const next = cycle[prev] || 'high'
      try {
        localStorage.setItem('wes_3d_quality', next)
      } catch {
        // Safe fallback
      }
      return next
    })
  }, [])

  // ==========================================
  // 4. GAMEPLAY INTERACTION & RESIDUE STATES
  // ==========================================
  const [interactionTarget, setInteractionTarget] = useState(null)
  const [activePile, setActivePile] = useState(null)
  const [showChoiceWheel, setShowChoiceWheel] = useState(false)
  const [hasMadeChoice, setHasMadeChoice] = useState(false)
  const [useInWorldChoices, setUseInWorldChoices] = useState(true)
  const [selectedChoiceId, setSelectedChoiceId] = useState(() =>
    entry ? window.history.state?.farmReview || null : null)
  const [nearestPileInfo, setNearestPileInfo] = useState(null)

  // Player position ref for camera tracking without re-rendering
  const playerPositionRef = useRef(new THREE.Vector3(-1.2, 0, 10.0))
  const cameraControlsRef = useRef(null)

  const registerCameraControls = useCallback((controls) => {
    cameraControlsRef.current = controls
  }, [])

  const rotateCamera = useCallback((deltaYaw) => {
    cameraControlsRef.current?.rotate(deltaYaw)
  }, [])

  const pitchCamera = useCallback((deltaPitch) => {
    cameraControlsRef.current?.pitch(deltaPitch)
  }, [])

  const zoomCamera = useCallback((deltaDist) => {
    cameraControlsRef.current?.zoom(deltaDist)
  }, [])

  const resetCamera = useCallback(() => {
    cameraControlsRef.current?.reset()
  }, [])

  const [isWatchingVillage, setIsWatchingVillage] = useState(false)
  const [watchVillageProgress, setWatchVillageProgress] = useState(0)
  const watchVillageTimerRef = useRef(null)

  const watchVillage = useCallback(() => {
    // The prompt has served its purpose once the player opens the view.
    setToastNotice(message => message?.includes('Watch the smoke plume') ? null : message)
    setIsWatchingVillage(true)
    setWatchVillageProgress(0)
    cameraControlsRef.current?.watchVillage()
    const startT = Date.now()
    const dur = 4500
    if (watchVillageTimerRef.current) clearInterval(watchVillageTimerRef.current)
    watchVillageTimerRef.current = setInterval(() => {
      const elapsed = Date.now() - startT
      const prog = Math.min(1.0, elapsed / dur)
      setWatchVillageProgress(prog)
      if (prog >= 1.0) {
        clearInterval(watchVillageTimerRef.current)
      }
    }, 100)
  }, [])
  const [showOneSeasonModal, setShowOneSeasonModal] = useState(false)

  // Harvest cycle state: 'standing' | 'harvesting' | 'harvested'
  const [harvestState, setHarvestState] = useState('standing')
  const [harvestProgress, setHarvestProgress] = useState(0)
  const passRef = useRef(null)
  const [harvestPaused, setHarvestPaused] = useState(false)
  const getHarvestProgress = useCallback(() => passRef.current?.progress(performance.now()) ?? 1, [])
  const toggleHarvest = useCallback(() => {
    if (!passRef.current) return
    const paused = passRef.current.toggle(performance.now())
    setHarvestPaused(paused)
    if (paused) sound.stopTractorEngine()
    else sound.startTractorEngine()
  }, [])
  const harvestIntervalRef = useRef(null)

  useEffect(() => {
    if (typeof window !== 'undefined') {
      if (!window.__wes_debug) window.__wes_debug = {}
      window.__wes_debug.setSeasonPhase = setSeasonPhase
      window.__wes_debug.setHarvestState = setHarvestState
    }
  }, [setSeasonPhase, setHarvestState])

  // Burn sequence state: 'idle' | 'lighting' | 'burning' | 'consequence'
  const [burnState, setBurnState] = useState('idle')
  const [burnProgress, setBurnProgress] = useState(0)
  const [ignitedPiles, setIgnitedPiles] = useState([])
  const ignitedPilesRef = useRef([])
  const ignitedAtMapRef = useRef({})
  const [triedChoices, setTriedChoices] = useState([])
  const burnTimerRef = useRef(null)
  const burnIntervalRef = useRef(null)
  const tourCapTimerRef = useRef(null)
  const burnFirstIgnitedRef = useRef(false)
  const burnCompletedRef = useRef(false)
  const compostCompletedRef = useRef(false)

  // Shared pile tour state (Burn & Compost)
  const [isTourActive, setIsTourActive] = useState(false)
  const [tourStuckPrompt, setTourStuckPrompt] = useState(false)
  const isTourActiveRef = useRef(false)
  const pileTourRef = useRef(createEmptyTourState())

  useEffect(() => {
    ignitedPilesRef.current = ignitedPiles
  }, [ignitedPiles])

  useEffect(() => {
    isTourActiveRef.current = isTourActive
  }, [isTourActive])

  // Smoke Simulation Data
  const [smokeData, setSmokeData] = useState({
    playerExposure: null,
    villageExposure: null,
    disclaimer: 'Modelled game estimate, not a measured air-quality reading.',
    allParamsVerified: false
  })

  // VHS Rewind state
  const [isRewinding, setIsRewinding] = useState(false)
  const [playerResetTrigger, setPlayerResetTrigger] = useState(0)

  // Live Alternatives state: null | 'happy_seeder' | 'bale_sell' | 'mulch' | 'compost'
  const [activeAlternative, setActiveAlternative] = useState(null)
  const reviewingChoice = useInWorldChoices && (seasonPhase === 'decision' || harvestState === 'harvested') &&
    !hasMadeChoice && burnState === 'idle' && activeAlternative === null
  useEffect(() => {
    reviewingChoiceRef.current = reviewingChoice
    if (reviewingChoice) lowFpsStartTimeRef.current = null
  }, [reviewingChoice])
  const [altCompleted, setAltCompleted] = useState(false)
  const [alternativeProgress, setAlternativeProgress] = useState(0)
  const [rupeeCount, setRupeeCount] = useState(0)

  const [showComparison, setShowComparison] = useState(false)
  useEffect(() => {
    if (showComparison) {
      logSessionEvent('comparison_opened', {})
    }
  }, [showComparison])
  const [showPledgeModal, setShowPledgeModal] = useState(false)
  const [quizState, setQuizState] = useState({ isOpen: false, mode: 'pre' })

  const isChoicePanelOpen =
    Boolean(useInWorldChoices) &&
    (harvestState === 'harvested' || seasonPhase === 'decision') &&
    burnState === 'idle' &&
    activeAlternative === null &&
    !hasMadeChoice &&
    !quizState?.isOpen

  // Accessibility & Farm Configuration (Task P4-01 & P4-02)
  const [colorBlindSafe, setColorBlindSafeState] = useState(() => {
    try {
      return localStorage.getItem('wes_colorblind') === 'true'
    } catch {
      return false
    }
  })

  const setColorBlindSafe = useCallback((val) => {
    setColorBlindSafeState(val)
    try {
      localStorage.setItem('wes_colorblind', String(val))
    } catch {}
  }, [])

  const [subtitlesEnabled, setSubtitlesEnabledState] = useState(() => {
    try {
      return localStorage.getItem('wes_subtitles') !== 'false'
    } catch {
      return true
    }
  })

  const setSubtitlesEnabled = useCallback((val) => {
    setSubtitlesEnabledState(val)
    try {
      localStorage.setItem('wes_subtitles', String(val))
    } catch {}
  }, [])

  const [largeTextEnabled, setLargeTextEnabledState] = useState(() => {
    try {
      return localStorage.getItem('wes_largetext') === 'true'
    } catch {
      return false
    }
  })

  const setLargeTextEnabled = useCallback((val) => {
    setLargeTextEnabledState(val)
    try {
      localStorage.setItem('wes_largetext', String(val))
    } catch {}
  }, [])

  const [farmConfig, setFarmConfigState] = useState(() => {
    try {
      const raw = localStorage.getItem('wes_farm_config')
      return raw ? JSON.parse(raw) : { state: 'Punjab', crop: 'Paddy', acres: 5 }
    } catch {
      return { state: 'Punjab', crop: 'Paddy', acres: 5 }
    }
  })

  const setFarmConfig = useCallback((val) => {
    setFarmConfigState(val)
    try {
      localStorage.setItem('wes_farm_config', JSON.stringify(val))
    } catch {}
  }, [])

  // Scenario Director integration (Section 7.2)
  const season = persistentState.seasonIndex || 1
  const playerHistorySummary = recentChoices(persistentState.history, season).join(',')
  const directorInput = useMemo(() => ({
    state: farmConfig?.state || 'Punjab',
    crop: farmConfig?.crop || 'Paddy',
    acres: farmConfig?.acres || 5,
    language, season, playerHistorySummary
  }), [farmConfig?.state, farmConfig?.crop, farmConfig?.acres, language, season, playerHistorySummary])
  const [scenario, setScenario] = useState(null)
  const localScenario = useMemo(() => offlineScenario(directorInput), [directorInput])
  const current = scenario?.input === directorInput ? scenario : null
  const scenarioData = current?.data ?? localScenario
  const isOfflineScenario = current?.isOffline ?? true

  useEffect(() => {
    let cancelled = false
    fetchScenarioDirector(directorInput).then(result => {
      if (!cancelled) setScenario({ ...result, input: directorInput })
    })
    return () => { cancelled = true }
  }, [directorInput])

  const openQuiz = useCallback((mode = 'pre') => {
    setQuizState({ isOpen: true, mode })
  }, [])

  const closeQuiz = useCallback(() => {
    setQuizState((prev) => ({ ...prev, isOpen: false }))
  }, [])

  const altIntervalRef = useRef(null)
  const altTimerRef = useRef(null)

  // ==========================================
  // 5. SEASON FLOW ACTIONS
  // ==========================================

  // Step A: Complete Sowing (from SowingMiniGame)
  const completeSowing = useCallback((isPerfect) => {
    lastSowingWasPerfectRef.current = isPerfect
    setSeasonPhase('growing')
  }, [setSeasonPhase])

  const skipHarvest = useCallback(() => {
    clearInterval(harvestIntervalRef.current)
    passRef.current = null
    setHarvestPaused(false)
    sound.stopTractorEngine()
    sound.playSuccessChime()
    setHarvestProgress(1)
    setHarvestState('harvested')
    setSeasonPhase('decision')
  }, [setSeasonPhase])

  const startHarvestSequence = useCallback(() => {
    if (passRef.current) return
    sound.initAudio()
    sound.startTractorEngine()
    passRef.current = harvestClock(performance.now())
    setHarvestPaused(false)
    setHarvestState('harvesting')
    setHarvestProgress(0)
    // Only the HUD needs React updates. The scene samples the clock each frame.
    harvestIntervalRef.current = setInterval(() => {
      const progress = getHarvestProgress()
      if (progress >= 1) skipHarvest()
      else setHarvestProgress(progress)
    }, 100)
  }, [getHarvestProgress, skipHarvest])

  const completeGrowth = useCallback(() => {
    setSeasonPhase('harvest')
    startHarvestSequence()
  }, [startHarvestSequence, setSeasonPhase])

  const answerVillage = useCallback(key => {
    if (seasonPhase !== 'season_report') return
    const current = persistentStateRef.current
    const updated = respondToEvent(current, key)
    if (current === updated) return
    persistentStateRef.current = updated
    const cash = updated.money - current.money
    setSeasonReportData(report => ({
      ...report, eventCash: cash,
      netSeasonBalance: report.netSeasonBalance + cash,
      soilDelta: report.soilDelta + updated.soilHealth - current.soilHealth,
      villageDelta: report.villageDelta + updated.villageHealth - current.villageHealth,
      xpGained: report.xpGained + updated.farmerXP - current.farmerXP
    }))
    setPersistentState(updated)
    savePersistentState(updated)
    checkAndUnlockAchievements(updated)
  }, [seasonPhase, savePersistentState, checkAndUnlockAchievements])

  // Fast-forward directly to Decision phase with straw piles and choice panel ready
  const jumpToDecisionPhase = useCallback((skipQuiz = false) => {
    passRef.current = null
    if (harvestIntervalRef.current) clearInterval(harvestIntervalRef.current)
    sound.stopTractorEngine()
    sound.playSuccessChime()
    skipFlyover()
    setHarvestProgress(1.0)
    setHarvestState('harvested')
    setSeasonPhase('decision')
    setInteractionTarget({ id: 'straw_1', x: -3.2, z: 12.5, scale: 1.0, label: 'Nearby Golden Straw Mound' })
    const saved = checkpoint.current
    if (skipQuiz && saved) {
      decisionSnapshotRef.current = saved.before
      setTriedChoices(saved.tried)
      setCrmSubsidyMode(saved.subsidy)
      setHasMadeChoice(true)
      setSelectedChoiceId(null)
      setDismissedDirectorHint(true)
      setSmokeData(saved.smoke)
      setSeasonPhase(saved.report ? 'season_report' : 'consequence')
      if (saved.choice === 'burn') {
        setBurnProgress(1)
        setBurnState('consequence')
        setIgnitedPiles(STRAW_PILES_DATA.map(p => p.id))
      } else {
        setActiveAlternative(saved.choice)
        setAlternativeProgress(1)
        setRupeeCount(saved.rupees)
        setAltCompleted(true)
      }
      if (saved.report) {
        setSeasonReportData(saved.report)
        setShowSeasonReport(true)
      } else setShowComparison(Boolean(window.history.state?.farmCompare))
    }
    if (!skipQuiz && !persistentState?.preCheckCompleted && !persistentState?.preCheckSkipped) {
      setQuizState({ isOpen: true, mode: 'pre' })
    }
  }, [persistentState, skipFlyover, setSeasonPhase])

  // Step D: Finish Season & Calculate Carry-Over Consequences
  const finishSeason = useCallback((choiceKey) => {
    const curState = persistentStateRef.current
    const acres = farmConfig?.acres || 5
    const outcome = computeSeasonOutcome(choiceKey, curState, {
      acres,
      isPerfectSow: lastSowingWasPerfectRef.current,
      crmSubsidyMode: crmSubsidyModeRef.current
    })

    const {
      cropRevenue,
      operatingCost,
      setback,
      decisionRevenue,
      netSeasonBalance,
      harvestAddition,
      soilDelta,
      villageDelta,
      repDelta,
      xpGained,
      nextStreak,
      nextSoil,
      nextVillage,
      nextRep
    } = outcome

    // Calculate score (0-100) for letter rank
    const compositeScore = Math.max(
      0,
      Math.min(
        100,
        Math.round(
          nextSoil * 0.4 +
          nextVillage * 0.4 +
          (choiceKey !== 'burn' ? 20 : 0) +
          nextStreak * 2
        )
      )
    )

    let rank = GAME_BALANCE.RANKS.C
    if (compositeScore >= GAME_BALANCE.RANKS.S.minScore) rank = GAME_BALANCE.RANKS.S
    else if (compositeScore >= GAME_BALANCE.RANKS.A.minScore) rank = GAME_BALANCE.RANKS.A
    else if (compositeScore >= GAME_BALANCE.RANKS.B.minScore) rank = GAME_BALANCE.RANKS.B

    const summaryText =
      choiceKey === 'burn'
        ? `Stubble was burnt. Heavy smog drifted into the village, and soil microbes perished (-₹${Math.abs(decisionRevenue).toLocaleString('en-IN')} fertilizer drain, game estimate).`
        : choiceKey === 'happy_seeder'
        ? `Happy Seeder zero-till drilling preserved field moisture and kept the village skies pure (-₹${Math.abs(decisionRevenue).toLocaleString('en-IN')} hire across ${acres} ac, game estimate).`
        : choiceKey === 'bale_sell'
        ? `Residue was baled and sold to the bio-energy refinery (${formatSignedRupees(decisionRevenue)} net across ${acres} ac; Punjab range -₹200 to +₹800/ac, Source: PAU & MNRE).`
        : choiceKey === 'mulch'
        ? `Mulching shielded topsoil moisture, nurtured earthworms, and boosted next season root vitality (-₹${Math.abs(decisionRevenue).toLocaleString('en-IN')} across ${acres} ac, game estimate).`
        : `Compost (bio-decomposer) converted straw into fertile organic humus (-₹${Math.abs(decisionRevenue).toLocaleString('en-IN')} across ${acres} ac, game estimate).`

    const report = {
      rank,
      choiceKey,
      acres,
      cropRevenue,
      operatingCost,
      setback,
      decisionRevenue,
      netSeasonBalance,
      soilDelta,
      villageDelta,
      repDelta,
      xpGained,
      streak: nextStreak,
      seasonGoal: getSeasonGoal(curState.seasonIndex || 1),
      summaryText
    }

    setSeasonReportData(report)
    if (checkpoint.current) checkpoint.current.report = report

    setPersistentState((prev) => {
      const nextXP = (prev.farmerXP || 0) + xpGained
      const nextMoney = Math.max(0, (prev.money ?? 12000) + harvestAddition)

      let nextLevel = prev.farmerLevel || 1
      for (let i = GAME_BALANCE.LEVELS.length - 1; i >= 0; i--) {
        if (nextXP >= GAME_BALANCE.LEVELS[i].xpNeeded) {
          nextLevel = GAME_BALANCE.LEVELS[i].level
          break
        }
      }

      const disc = recordOneTimeDiscovery({
        ...prev,
        soilHealth: nextSoil,
        villageHealth: nextVillage,
        money: nextMoney,
        reputation: nextRep,
        streak: nextStreak,
        farmerXP: nextXP,
        farmerLevel: nextLevel,
        totalBaleIncome: (prev.totalBaleIncome || 0) + (choiceKey === 'bale_sell' ? Math.max(0, decisionRevenue) : 0),
        happySeederUses: (prev.happySeederUses || 0) + (choiceKey === 'happy_seeder' ? 1 : 0),
        compostUses: (prev.compostUses || 0) + (choiceKey === 'compost' ? 1 : 0),
        mulchUses: (prev.mulchUses || 0) + (choiceKey === 'mulch' ? 1 : 0),
        history: [...(prev.history || []), { seasonIndex: prev.seasonIndex || 1, choiceKey, netSeasonBalance, rank: rank.rank }]
      }, choiceKey)
      const updated = disc.state

      savePersistentState(updated)
      checkAndUnlockAchievements(updated)
      return updated
    })

    // Advance to season report
    setIsWatchingVillage(false)
    setWatchVillageProgress(0)
    logSessionEvent('season_completed', { choice: choiceKey, rank: rank.rank, netSeasonBalance })
    setSeasonPhase('season_report')
    setShowSeasonReport(true)
  }, [farmConfig?.acres, crmSubsidyMode, savePersistentState, checkAndUnlockAchievements, setSeasonPhase])

  // Step E: Next Season Transition
  const nextSeason = useCallback(() => {
    checkpoint.current = null
    const nextDeck = drawDeck()
    setDismissedDirectorHint(false)
    setShowSeasonReport(false)
    setShowComparison(false)
    setShowOneSeasonModal(false)
    setIsWatchingVillage(false)
    setWatchVillageProgress(0)
    if (tourCapTimerRef.current) clearTimeout(tourCapTimerRef.current)
    pileTourRef.current = { ...createEmptyTourState(), farmerPos: [...pileTourRef.current.farmerPos] }
    setIsTourActive(false)
    setBurnState('idle')
    setBurnProgress(0)
    setIgnitedPiles([])
    setActiveAlternative(null)
    setAltCompleted(false)
    setAlternativeProgress(0)
    setRupeeCount(0)
    setHasMadeChoice(false)
    setSelectedChoiceId(null)
    setHarvestState('standing')
    setHarvestProgress(0)
    setPlayerResetTrigger((p) => p + 1)
    audioManager.setMusicState('calm')

    setPersistentState((prev) => {
      const nextSeasonIdx = (prev.seasonIndex || 1) + 1
      const nextYearIdx = Math.floor((nextSeasonIdx - 1) / 2) + 1
      const updated = {
        ...prev,
        eventDeck: prev.seasonIndex % nextDeck.length === 0 ? nextDeck : prev.eventDeck,
        seasonIndex: nextSeasonIdx,
        yearIndex: nextYearIdx
      }
      savePersistentState(updated)
      triggerToast(`🌾 Welcome to Season ${nextSeasonIdx} • Year ${nextYearIdx}! Time to sow.`)
      return updated
    })

    decisionSnapshotRef.current = null
    setSeasonPhase('sowing')
  }, [savePersistentState, triggerToast, setSeasonPhase])

  // Replay Current Season (Rewind & Try Alternate Choice)
  const replaySeason = useCallback(() => {
    checkpoint.current = null
    setDismissedDirectorHint(false)
    logSessionEvent('rewind_used', {})
    isRewindingRef.current = true
    setShowSeasonReport(false)
    setShowComparison(false)
    setShowOneSeasonModal(false)
    setSeasonReportData(null)
    setIsWatchingVillage(false)
    setWatchVillageProgress(0)
    sound.stopFireCrackle()
    sound.stopTractorEngine()
    sound.stopBalerSound()
    sound.playRewindWhoosh()
    audioManager.setMusicState('calm')
    setIsRewinding(true)

    if (burnTimerRef.current) clearTimeout(burnTimerRef.current)
    if (burnIntervalRef.current) clearInterval(burnIntervalRef.current)
    if (altTimerRef.current) clearTimeout(altTimerRef.current)
    if (altIntervalRef.current) clearInterval(altIntervalRef.current)
    if (tourCapTimerRef.current) clearTimeout(tourCapTimerRef.current)
    pileTourRef.current = { ...createEmptyTourState(), farmerPos: [...pileTourRef.current.farmerPos] }
    setIsTourActive(false)

    if (decisionSnapshotRef.current) {
      setPersistentState((prev) => {
        const restored = restoreDecisionSnapshot(prev, decisionSnapshotRef.current)
        savePersistentState(restored)
        return restored
      })
    }

    setTimeout(() => {
      setIsRewinding(false)
      setBurnState('idle')
      setBurnProgress(0)
      setIgnitedPiles([])
      setActiveAlternative(null)
      setAltCompleted(false)
      setAlternativeProgress(0)
      setRupeeCount(0)
      setSmokeData({
        playerExposure: null,
        villageExposure: null,
        disclaimer: 'Modelled game estimate, not a measured air-quality reading.',
        allParamsVerified: false
      })
      setPlayerResetTrigger((p) => p + 1)
      setHasMadeChoice(false)
      setSelectedChoiceId(null)
      setHarvestState('harvested')
      setHarvestProgress(1.0)
      setSeasonPhase('decision')
      isRewindingRef.current = false
      setShowChoiceWheel(true)
      triggerToast('Rewound to harvest! Explore an alternative approach.')
    }, 1800)
  }, [triggerToast, savePersistentState, setSeasonPhase])

  useEffect(() => {
    if (typeof window !== 'undefined') {
      window.__WES_SEASON_MACHINE__ = {
        nextSeason,
        replaySeason,
        jumpToDecisionPhase
      }
    }
  }, [nextSeason, replaySeason, jumpToDecisionPhase])

  // Start New Game (Reset all progression)
  const resetNewGame = useCallback(() => {
    checkpoint.current = null
    try {
      localStorage.removeItem('wes_season_save')
    } catch {
      // Safe fallback
    }
    decisionSnapshotRef.current = null
    setTriedChoices([])
    const fresh = { ...GAME_BALANCE.INITIAL_STATE, eventDeck: openingDeck() }
    setPersistentState(fresh)
    setShowSeasonReport(false)
    setShowComparison(false)
    setShowOneSeasonModal(false)
    setIsWatchingVillage(false)
    setWatchVillageProgress(0)
    if (tourCapTimerRef.current) clearTimeout(tourCapTimerRef.current)
    pileTourRef.current = { ...createEmptyTourState(), farmerPos: [...pileTourRef.current.farmerPos] }
    setIsTourActive(false)
    setBurnState('idle')
    setBurnProgress(0)
    setIgnitedPiles([])
    setActiveAlternative(null)
    setAltCompleted(false)
    setAlternativeProgress(0)
    setRupeeCount(0)
    setHasMadeChoice(false)
    setSelectedChoiceId(null)
    setHarvestState('standing')
    setHarvestProgress(0)
    setSeasonPhase('sowing')
    setPlayerResetTrigger((p) => p + 1)
    audioManager.setMusicState('calm')
    triggerToast('🔄 New Farm Game started! First sowing season ready.')
  }, [triggerToast])

  const stopPileTour = useCallback(() => {
    if (tourCapTimerRef.current) {
      clearTimeout(tourCapTimerRef.current)
      tourCapTimerRef.current = null
    }
    const prev = pileTourRef.current || createEmptyTourState()
    pileTourRef.current = {
      ...prev,
      active: false,
      isSpraying: false,
      currentPileId: null
    }
    setIsTourActive(false)
    setTourStuckPrompt(false)
  }, [])

  const finishBurnConsequence = useCallback(() => {
    if (burnCompletedRef.current) return
    burnCompletedRef.current = true
    if (burnIntervalRef.current) clearInterval(burnIntervalRef.current)
    if (burnTimerRef.current) clearTimeout(burnTimerRef.current)
    if (tourCapTimerRef.current) clearTimeout(tourCapTimerRef.current)
    setBurnProgress(1.0)
    setBurnState('consequence')
    setCinematicMode('normal')
    setTimeScale(1.0)
    sound.stopFireCrackle()

    if (game?.modifyNatureHealth) game.modifyNatureHealth(-25)
    if (game?.addPoints) game.addPoints(10)
    if (game?.recordMistakeExplored) game.recordMistakeExplored('choice_burn_stubble')

    recordPlaySession({
      session_id: `session_${Date.now()}_${Math.random().toString(36).substring(2, 8)}`,
      scenario: 'farm_crop_residue',
      choice: 'choice_burn_stubble',
      smoke_index: 62.0,
      language: 'en'
    })

    triggerToast('🔥 Burn complete. Watch the smoke plume reach the village, then tap Continue.')
  }, [game, triggerToast])

  const finishCompostSequence = useCallback(() => {
    if (compostCompletedRef.current) return
    compostCompletedRef.current = true
    if (altIntervalRef.current) clearInterval(altIntervalRef.current)
    if (altTimerRef.current) clearTimeout(altTimerRef.current)
    if (tourCapTimerRef.current) clearTimeout(tourCapTimerRef.current)
    sound.playSuccessChime()
    triggerHaptic(60)
    setAlternativeProgress(1.0)
    setAltCompleted(true)

    if (game?.modifyNatureHealth) game.modifyNatureHealth(25)
    if (game?.addPoints) game.addPoints(50)
    if (game?.unlockBadge) {
      game.unlockBadge('soil_saver')
      game.unlockBadge('curious_mind')
    }
    if (game?.markScenarioCompleted) game.markScenarioCompleted('farm_crop_residue')

    recordPlaySession({
      session_id: `session_${Date.now()}_${Math.random().toString(36).substring(2, 8)}`,
      scenario: 'farm_crop_residue',
      choice: 'choice_compost_decomposer',
      smoke_index: 1.0,
      language: 'en'
    })

    triggerToast('✅ Sequence complete! Tap Continue to Season Report, or What else? to compare.')
  }, [game, triggerHaptic, triggerToast])

  const onTourPileAct = useCallback((pileId) => {
    const tour = pileTourRef.current
    if (!tour || !tour.active) return false

    // Strict 2.5m proximity guard: never light or spray a pile from > 2.5m
    const pPos = playerPositionRef.current
    const pileObj = STRAW_PILES_DATA.find((p) => p.id === pileId)
    if (pileObj && pPos) {
      const dist = Math.hypot(pileObj.x - pPos.x, pileObj.z - pPos.z)
      if (dist > 2.5) return false
    }

    if (tour.mode === 'burn') {
      ignitedAtMapRef.current[pileId] = Date.now()
      if (!ignitedPilesRef.current.includes(pileId)) {
        ignitedPilesRef.current = [...ignitedPilesRef.current, pileId]
      }
      setIgnitedPiles((prev) => (prev.includes(pileId) ? prev : [...prev, pileId]))

      if (!burnFirstIgnitedRef.current) {
        burnFirstIgnitedRef.current = true
        tour.firstIgnitionMs = Date.now()
        setBurnState('burning')
        setTimeScale(1.0)
        setCinematicMode('normal')
        sound.startFireCrackle()

        simulateSmokeApi({
          acres: 5.0,
          windSpeedMs: windState.speedMs,
          windDirDeg: windState.directionDeg,
          distanceToVillageM: 180.0,
          burnMinutes: 60.0
        })
          .then((data) => {
            const pVal = Number(data?.player_smoke_index ?? data?.playerExposure ?? data?.exposure_index ?? 84)
            const vVal = Number(data?.village_smoke_index ?? data?.villageExposure ?? data?.exposure_index ?? 62)
            setSmokeData({
              playerExposure: Number.isFinite(pVal) ? Math.round(pVal) : 84,
              villageExposure: Number.isFinite(vVal) ? Math.round(vVal) : 62,
              disclaimer: data?.disclaimer || 'Modelled game estimate, not a measured air-quality reading.',
              allParamsVerified: Boolean(data?.all_params_verified)
            })
          })
          .catch((err) => {
            console.warn('[Game3D] Simulation API offline, using local calibrated estimate:', err)
            setSmokeData({
              playerExposure: 84,
              villageExposure: 62,
              disclaimer: 'Modelled game estimate, not a measured air-quality reading.',
              allParamsVerified: false
            })
          })

        const startMs = Date.now()
        if (burnIntervalRef.current) clearInterval(burnIntervalRef.current)
        burnIntervalRef.current = setInterval(() => {
          const elapsed = Date.now() - startMs
          setBurnProgress(Math.min(1.0, elapsed / 22000))
        }, 120)
      }

      const nextPile = tour.piles.find((p) => !p.acted)
      if (nextPile) {
        setActivePile(nextPile)
      } else {
        // All piles lit by the farmer: end burn 8s after the LAST pile is lit
        stopPileTour()
        if (burnTimerRef.current) clearTimeout(burnTimerRef.current)
        burnTimerRef.current = setTimeout(() => {
          finishBurnConsequence()
        }, 8000)
      }
      return true
    } else if (tour.mode === 'compost') {
      const doneCount = tour.piles.filter((p) => p.acted).length
      const total = tour.piles.length || 1
      setAlternativeProgress(Math.min(1.0, doneCount / total))
      if (doneCount >= total) {
        stopPileTour()
        finishCompostSequence()
      }
      return true
    }
    return false
  }, [windState, stopPileTour, finishBurnConsequence, finishCompostSequence])

  const skipPileTour = useCallback(() => {
    const tour = pileTourRef.current
    if (!tour || !tour.active) return
    const mode = tour.mode
    const now = Date.now()
    for (const p of tour.piles) {
      if (!p.acted) {
        p.acted = true
        p.status = 'done'
        p.actedAtMs = now
        p.sprayProgress = 1
        if (mode === 'burn') {
          ignitedAtMapRef.current[p.id] = ignitedAtMapRef.current[p.id] || now
        }
      }
    }

    if (mode === 'burn') {
      setIgnitedPiles(STRAW_PILES_DATA.map((p) => p.id))
      setSmokeData((prev) =>
        prev.playerExposure != null
          ? prev
          : {
              playerExposure: 84,
              villageExposure: 62,
              disclaimer: 'Modelled game estimate, not a measured air-quality reading.',
              allParamsVerified: false
            }
      )
      stopPileTour()
      finishBurnConsequence()
    } else if (mode === 'compost') {
      stopPileTour()
      finishCompostSequence()
    }
  }, [stopPileTour, finishBurnConsequence, finishCompostSequence])

  // Initiate Burn Sequence with pile-by-pile farmer tour
  const startBurnSequence = useCallback((pile) => {
    setShowChoiceWheel(false)
    setShowOneSeasonModal(false)
    setDismissedDirectorHint(true)
    setHasMadeChoice(true)
    setSeasonPhase('consequence')
    setTriedChoices((prev) => [...new Set([...prev, 'burn'])])
    logSessionEvent('choice_made', { choice: 'burn' })

    ignitedAtMapRef.current = {}
    burnFirstIgnitedRef.current = false
    burnCompletedRef.current = false
    if (burnTimerRef.current) clearTimeout(burnTimerRef.current)
    if (burnIntervalRef.current) clearInterval(burnIntervalRef.current)
    if (tourCapTimerRef.current) clearTimeout(tourCapTimerRef.current)

    const pPos = playerPositionRef.current || { x: -1.2, z: 10.0 }
    const ordered = buildNearestNeighbourTour(STRAW_PILES_DATA, pPos.x, pPos.z)
    const firstPile = ordered[0] || pile || activePile || interactionTarget || STRAW_PILES_DATA[0]

    setActivePile(firstPile)
    setIgnitedPiles([])
    setBurnProgress(0)
    setBurnState('lighting')
    setCinematicMode('burn_focus')
    setTimeScale(1.0)
    sound.initAudio()
    sound.playTap()
    triggerHaptic([40, 30, 40])
    audioManager.setMusicState('tense')

    // Burning has ₹0 upfront cost (fertilizer penalty applies in season consequence)
    const burnFin = computeChoiceFinancials('burn', {
      acres: farmConfig?.acres || 5,
      seasonIndex: persistentStateRef.current?.seasonIndex || 1
    })
    if (burnFin.upfrontCost > 0) {
      setPersistentState((prev) => {
        const updated = {
          ...prev,
          money: Math.max(0, (prev.money ?? 12000) - burnFin.upfrontCost)
        }
        savePersistentState(updated)
        return updated
      })
    }

    pileTourRef.current = {
      ...createEmptyTourState(),
      mode: 'burn',
      active: true,
      piles: ordered,
      currentIndex: 0,
      phaseStartMs: Date.now(),
      tourStartMs: Date.now(),
      farmerPos: [pPos.x, pPos.z],
      currentPileId: ordered[0]?.id || null
    }
    setIsTourActive(true)
    setTourStuckPrompt(false)

    // 90s last-resort stuck guard: only shows prominent Skip prompt without modifying any pile
    tourCapTimerRef.current = setTimeout(() => {
      if (pileTourRef.current.active && pileTourRef.current.mode === 'burn') {
        setTourStuckPrompt(true)
      }
    }, 90000)
  }, [activePile, interactionTarget, farmConfig?.acres, savePersistentState, triggerHaptic])

  const proceedToSeasonReport = useCallback(() => {
    if (seasonPhase !== 'consequence') return
    finishSeason(activeAlternative || 'burn')
  }, [finishSeason, activeAlternative, seasonPhase])

  // Trigger VHS-style Rewind
  const triggerRewind = useCallback(() => {
    replaySeason()
  }, [replaySeason])

  // Start one of the 4 sustainable alternatives
  const startAlternative = useCallback((altKey) => {
    setShowChoiceWheel(false)
    setDismissedDirectorHint(true)
    setHasMadeChoice(true)
    setSeasonPhase('consequence')
    setTriedChoices((prev) => [...new Set([...prev, altKey])])
    logSessionEvent('choice_made', { choice: altKey })
    sound.initAudio()
    sound.playTap()
    audioManager.setMusicState('hopeful')
    setActiveAlternative(altKey)
    setAltCompleted(false)
    setAlternativeProgress(0)
    setRupeeCount(0)

    // Immediately update farm capital for alternative upfront input costs (from scenarios.json * acres)
    const altFin = computeChoiceFinancials(altKey, {
      acres: farmConfig?.acres || 5,
      seasonIndex: persistentStateRef.current?.seasonIndex || 1,
      crmSubsidyMode: crmSubsidyModeRef.current
    })
    const upfrontCost = altFin.upfrontCost
    if (upfrontCost > 0) {
      setPersistentState((prev) => {
        const updated = {
          ...prev,
          money: Math.max(0, (prev.money ?? 12000) - upfrontCost)
        }
        // Quick play commits the charge with the outcome, never mid-animation.
        if (!entry) savePersistentState(updated)
        return updated
      })
    }

    setCinematicMode('alt_showcase')
    setTimeout(() => {
      setCinematicMode('normal')
    }, 4500)

    setSmokeData({
      playerExposure: 2,
      villageExposure: 1,
      disclaimer: 'Modelled game estimate: Clean Air from zero open burning.',
      allParamsVerified: true
    })

    if (altKey === 'happy_seeder') {
      sound.startTractorEngine()
    } else if (altKey === 'bale_sell') {
      sound.startBalerSound()
    } else if (altKey === 'compost') {
      compostCompletedRef.current = false
      if (altIntervalRef.current) clearInterval(altIntervalRef.current)
      if (altTimerRef.current) clearTimeout(altTimerRef.current)
      if (tourCapTimerRef.current) clearTimeout(tourCapTimerRef.current)

      const pPos = playerPositionRef.current || { x: -1.2, z: 10.0 }
      const ordered = buildNearestNeighbourTour(STRAW_PILES_DATA, pPos.x, pPos.z)
      pileTourRef.current = {
        ...createEmptyTourState(),
        mode: 'compost',
        active: true,
        piles: ordered,
        currentIndex: 0,
        phaseStartMs: Date.now(),
        tourStartMs: Date.now(),
        farmerPos: [pPos.x, pPos.z],
        currentPileId: ordered[0]?.id || null
      }
      setIsTourActive(true)
      setTourStuckPrompt(false)

      tourCapTimerRef.current = setTimeout(() => {
        if (pileTourRef.current.active && pileTourRef.current.mode === 'compost') {
          setTourStuckPrompt(true)
        }
      }, 90000)
      return
    }

    const durationMs = 14500
    const startTime = Date.now()

    if (altIntervalRef.current) clearInterval(altIntervalRef.current)
    altIntervalRef.current = setInterval(() => {
      const elapsed = Date.now() - startTime
      const prog = Math.min(1.0, elapsed / durationMs)
      setAlternativeProgress(prog)

      if (altKey === 'bale_sell') {
        const targetRupees = altFin.endReturn
        const currentRupees = Math.round(targetRupees * Math.pow(prog, 1.2))
        setRupeeCount(currentRupees)
      }
    }, 100)

    if (altTimerRef.current) clearTimeout(altTimerRef.current)
    altTimerRef.current = setTimeout(() => {
      if (altIntervalRef.current) clearInterval(altIntervalRef.current)
      sound.stopTractorEngine()
      sound.stopBalerSound()
      sound.playSuccessChime()
      triggerHaptic(60)
      setAlternativeProgress(1.0)
      if (altKey === 'bale_sell') {
        setRupeeCount(altFin.endReturn)
        sound.playCoin()
      }

      if (game?.modifyNatureHealth) game.modifyNatureHealth(25)
      if (game?.addPoints) game.addPoints(50)
      if (game?.unlockBadge) {
        game.unlockBadge('soil_saver')
        game.unlockBadge('curious_mind')
      }
      if (game?.markScenarioCompleted) game.markScenarioCompleted('farm_crop_residue')

      const choiceId =
        altKey === 'bale_sell'
          ? 'choice_sell_biomass'
          : altKey === 'compost'
          ? 'choice_compost_decomposer'
          : 'choice_mulch_soil'

      recordPlaySession({
        session_id: `session_${Date.now()}_${Math.random().toString(36).substring(2, 8)}`,
        scenario: 'farm_crop_residue',
        choice: choiceId,
        smoke_index: 1.0,
        language: 'en'
      })

      // Consistent end-of-sequence: never auto-open Season Report; wait for Continue
      setAltCompleted(true)
      triggerToast('✅ Sequence complete! Tap Continue to Season Report, or What else? to compare.')
    }, durationMs)
  }, [game, triggerHaptic, triggerToast, farmConfig?.acres, crmSubsidyMode, entry, savePersistentState, setSeasonPhase])

  const handleInteract = useCallback(() => {
    if (!interactionTarget) return
    sound.initAudio()
    sound.playPop()
    setActivePile(interactionTarget)
    if (!useInWorldChoices) {
      setShowChoiceWheel(true)
    }
  }, [interactionTarget, useInWorldChoices])

  const resetBurn = useCallback(() => {
    triggerRewind()
  }, [triggerRewind])

  useEffect(() => {
    return () => {
      sound.stopFireCrackle()
      sound.stopTractorEngine()
      sound.stopBalerSound()
      if (burnTimerRef.current) clearTimeout(burnTimerRef.current)
      if (burnIntervalRef.current) clearInterval(burnIntervalRef.current)
      if (altTimerRef.current) clearTimeout(altTimerRef.current)
      if (altIntervalRef.current) clearInterval(altIntervalRef.current)
      passRef.current = null
      if (harvestIntervalRef.current) clearInterval(harvestIntervalRef.current)
      if (tourCapTimerRef.current) clearTimeout(tourCapTimerRef.current)
      pileTourRef.current = createEmptyTourState()
    }
  }, [])

  useEffect(() => {
    if (typeof window !== 'undefined') {
      if (!window.__wes_debug) window.__wes_debug = {}
      window.__wes_debug.getIgnitedPiles = () => [...ignitedPilesRef.current]
      window.__wes_debug.getPileTourState = () => {
        const t = pileTourRef.current
        const base = {
          mode: t.mode,
          piles: (t.piles || []).map((p) => ({
            id: p.id,
            status: p.status,
            acted: Boolean(p.acted),
            sprayProgress: p.sprayProgress ?? 0
          })),
          farmerPos: [...(t.farmerPos || [0, 0])],
          handPos: [...(t.handPos || [0, 0, 0])],
          skipAvailable: Boolean(isTourActiveRef.current)
        }
        if (t.mode === 'compost') {
          base.sprayOrigin = [...(t.sprayOrigin || [0, 0, 0])]
        } else if (t.mode === 'burn') {
          base.torchTip = [...(t.torchTip || [0, 0, 0])]
        }
        return base
      }
    }
  }, [])

  // Only method IDs and panel flags belong in browser history. The financial
  // snapshot stays with the existing season save and is removed on reset.
  const reviewMethod = useCallback(id => {
    if (entry && history.state?.wes?.key === entry) {
      if (!id && history.state.farmReview) {
        history.back()
        return
      }
      const method = history.state.farmReview ? 'replaceState' : 'pushState'
      if (id) history[method]({ ...history.state, farmReview: id }, '')
    }
    setSelectedChoiceId(id)
  }, [entry])

  const compareMethods = useCallback(open => {
    if (entry && history.state?.wes?.key === entry) {
      if (open && !history.state.farmCompare) {
        history.pushState({ ...history.state, farmCompare: true }, '')
      } else if (!open && history.state.farmCompare) history.back()
    }
    setShowComparison(open)
  }, [entry])

  useEffect(() => {
    if (!entry) return
    const restorePanel = event => {
      const state = event.state
      if (state?.wes?.key !== entry) return
      if (hasMadeChoice && !state.farmOutcome && !isRewinding) {
        replaySeason()
        return
      }
      setShowComparison(Boolean(hasMadeChoice && state.farmCompare && !showSeasonReport))
      if (!hasMadeChoice) setSelectedChoiceId(state.farmReview || null)
    }
    window.addEventListener('popstate', restorePanel)
    return () => window.removeEventListener('popstate', restorePanel)
  }, [entry, hasMadeChoice, isRewinding, replaySeason, showSeasonReport])

  useEffect(() => {
    if (!entry || history.state?.wes?.key !== entry || isRewinding) return
    if (!hasMadeChoice) {
      if (history.state.farmOutcome && !checkpoint.current) {
        history.replaceState({ wes: history.state.wes }, '')
      }
      return
    }
    if (!history.state.farmOutcome) {
      history.replaceState({ ...history.state, farmReview: null, farmOutcome: true }, '')
    }
    if (!altCompleted && burnState !== 'consequence') return
    checkpoint.current = {
      entry, before: decisionSnapshotRef.current, choice: activeAlternative || 'burn',
      smoke: smokeData, tried: triedChoices, rupees: rupeeCount, subsidy: crmSubsidyMode,
      report: showSeasonReport ? seasonReportData : null
    }
    savePersistentState(persistentState)
  }, [entry, hasMadeChoice, isRewinding, altCompleted, burnState, activeAlternative,
    smokeData, triedChoices, rupeeCount, crmSubsidyMode, showSeasonReport,
    seasonReportData, persistentState, savePersistentState])

  const isAnyModalOpen = Boolean(
    showSeasonReport ||
    showPledgeModal ||
    showAchievements ||
    showSettings ||
    showComparison ||
    showOneSeasonModal ||
    quizState.isOpen
  )

  return (
    <Game3DContext.Provider
      value={{
        isAnyModalOpen,
        isNoFpsFallback,
        persistentState,
        setPersistentState,
        seasonPhase,
        setSeasonPhase,
        conditions,
        answerVillage,
        seasonReportData,
        showSeasonReport,
        setShowSeasonReport,
        showAchievements,
        setShowAchievements,
        dismissedDirectorHint,
        setDismissedDirectorHint,
        completeSowing,
        completeGrowth,
        finishSeason,
        nextSeason,
        replaySeason,
        resetNewGame,
        addFarmerXP,
        incrementPerfectSowing,
        windState,
        setWindState,
        quality,
        setQuality,
        qualityConfig,
        toggleQuality,
        isTierLocked,
        setIsTierLocked,
        dprScale,
        setDprScale,
        toastNotice,
        triggerToast,
        showSettings,
        setShowSettings,
        showDevStats,
        setShowDevStats,
        toggleDevStats,
        soundVolume,
        setSoundVolume,
        musicVolume,
        setMusicVolume,
        isMuted,
        toggleMute,
        reducedMotion,
        setReducedMotion,
        invertLook,
        setInvertLook,
        crmSubsidyMode,
        setCrmSubsidyMode,
        triggerHaptic,
        isDayCyclePaused,
        toggleDayCycle,
        cinematicMode,
        setCinematicMode,
        isFlyoverActive,
        skipFlyover,
        timeScale,
        interactionTarget,
        setInteractionTarget,
        activePile,
        setActivePile,
        showChoiceWheel,
        setShowChoiceWheel,
        useInWorldChoices,
        setUseInWorldChoices,
        selectedChoiceId,
        setSelectedChoiceId: reviewMethod,
        hasMadeChoice,
        nearestPileInfo,
        setNearestPileInfo,
        harvestState,
        harvestProgress,
        harvestPaused,
        toggleHarvest,
        getHarvestProgress,
        startHarvestSequence,
        skipHarvest,
        jumpToDecisionPhase,
        proceedToSeasonReport,
        playerPositionRef,
        registerCameraControls,
        rotateCamera,
        pitchCamera,
        zoomCamera,
        resetCamera,
        watchVillage,
        isWatchingVillage,
        setIsWatchingVillage,
        watchVillageProgress,
        burnState,
        burnProgress,
        ignitedPiles,
        setIgnitedPiles,
        smokeData,
        startBurnSequence,
        resetBurn,
        isFieldBurnt: burnState === 'consequence',
        isRewinding,
        triggerRewind,
        playerResetTrigger,
        activeAlternative,
        altCompleted,
        alternativeProgress,
        startAlternative,
        triedChoices,
        rupeeCount,
        showOneSeasonModal,
        setShowOneSeasonModal,
        decisionStart: decisionSnapshotRef.current,
        showComparison,
        setShowComparison: compareMethods,
        showPledgeModal,
        setShowPledgeModal,
        colorBlindSafe,
        setColorBlindSafe,
        subtitlesEnabled,
        setSubtitlesEnabled,
        largeTextEnabled,
        setLargeTextEnabled,
        farmConfig,
        setFarmConfig,
        scenarioData,
        isOfflineScenario,
        quizState,
        setQuizState,
        openQuiz,
        closeQuiz,
        showFps,
        toggleFps,
        fps,
        frameTimeMs,
        reportFps,
        setSceneStarted,
        handleInteract,
        onFallbackToLite,
        isChoicePanelOpen,
        isTourActive,
        tourStuckPrompt,
        pileTourRef,
        ignitedAtMapRef,
        onTourPileAct,
        skipPileTour
      }}
    >
      {children}
    </Game3DContext.Provider>
  )
}

export function useGame3D() {
  const context = useContext(Game3DContext)
  if (!context) {
    throw new Error('useGame3D must be used within Game3DProvider')
  }
  return context
}
