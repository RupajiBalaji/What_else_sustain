import PassportButton from './components/PassportButton'
import PageLinks, { links } from './components/PageLinks'
import { clearDrafts, useNavigation } from './app/navigation'
import { getMistake, loadSim } from './content/index.js'
import React, { useState, useEffect, lazy, Suspense, useCallback } from 'react'
import { LanguageProvider, useLanguage } from './context/LanguageContext'
import { GameProvider } from './context/GameContext'
import ErrorBoundary from './components/ErrorBoundary'
import Header from './components/Header'
import NatureHealthBar from './components/NatureHealthBar'
import ScenarioList from './components/ScenarioList'
import Footer from './components/Footer'
import scenariosData from './data/scenarios.json'

// 3D Game World Mode (Code-split; not mounted until Enter/ProfileGate completes)
const FarmDemo = lazy(() => import('./game3d/FarmScene'))
const PlayFarm = lazy(() => import('./game3d/PlayFarm'))
const IntroPage = lazy(() => import('./components/intro/IntroPage'))
const ProfileGate = lazy(() => import('./components/intro/ProfileGate'))
const ModeChoice = lazy(() => import('./components/intro/ModeChoice'))
const Hub = lazy(() => import('./app/Hub'))
const FindMyMistakes = lazy(() => import('./modules/finder/index.js').then((m) => ({ default: m.FindMyMistakes })))
const MistakeDetail = lazy(() => import('./modules/finder/index.js').then((m) => ({ default: m.MistakeDetail })))
const MiniSimPlayer = lazy(() => import('./modules/minisim/index.js').then((m) => ({ default: m.MiniSimPlayer })))
const PrivacyModal = lazy(() => import('./components/PrivacyModal').then((m) => ({ default: m.PrivacyModal })))
import { loadUserProfile, clearUserProfile, logSessionEvent } from './utils/profileStorage'
import { recordSimPledge } from './app/rewards.js'

// Lite Mode (2D Cartoon Map & Playable Scenarios — lazy-loaded only when Lite mode is active)
const VillageMapHome = lazy(() => import('./game/VillageMapHome'))
const PlayableFarmScenario = lazy(() => import('./game/PlayableFarmScenario'))
const PlayablePlasticScenario = lazy(() => import('./game/PlayablePlasticScenario'))
const KidPledgeScreen = lazy(() => import('./game/KidPledgeScreen'))

// Lazy-load sub-screens for fast first load on slow 3G networks
const ScenarioPlayer = lazy(() => import('./components/ScenarioPlayer'))
const BadgeCollectionPage = lazy(() => import('./components/BadgeCollectionPage'))
const FinalScoreScreen = lazy(() => import('./components/FinalScoreScreen'))
const AskAdvisorPanel = lazy(() => import('./components/AskAdvisorPanel'))
const TeacherDashboard = lazy(() => import('./components/TeacherDashboard'))

function LoadingFallback() {
  const { language } = useLanguage()
  return (
    <div
      style={{
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        position: 'fixed', inset: 0, zIndex: 1000, padding: '40px 20px',
        color: '#efb459', background: '#10151b',
        fontSize: '0.95rem',
        fontWeight: 800,
        gap: '8px'
      }}
    >
      <span role="status">{links[language][5]}</span>
    </div>
  )
}

function MainContent() {
  // Mode: '3d' (default when supported) | 'lite' (fallback & 2D experience)
  const [mode, setMode] = useState(() => {
    // Check if user previously explicitly requested Lite mode
    try {
      if (localStorage.getItem('wes_prefer_lite') === 'true') {
        return 'lite'
      }
    } catch {
      // Safe fallback
    }
    return '3d'
  })

  // Lite Mode Views:
  // - 'game_home': Animated Village Map Home (Lite Mode default)
  // - 'game_farm': Playable Farm Scenario
  // - 'game_plastic': Playable Plastic Scenario
  // - 'game_pledge': Kid Pledge Screen
  // - 'list': Classic Mode scenario list
  // - 'playing': Classic Scenario Player / Demo Mode
  // - 'badges': Badge Collection Page
  // - 'scorecard': Final Score Screen
  const { page, go, back } = useNavigation()
  const entryStage = page.stage
  const liteView = page.lite || 'game_home'
  const setLiteView = view => go('/lite/' + view)
  const { language, t } = useLanguage()
  const playingScenario = scenariosData.find(item => item.id === page.scenario) || scenariosData[0]
  const [pledgeScenarioId, setPledgeScenarioId] = useState('farm_crop_residue')
  const isDemoMode = new URLSearchParams(location.search).get('demo') === '1'
  const [isAdvisorOpen, setIsAdvisorOpen] = useState(false)
  const [fallbackMessage, setFallbackMessage] = useState(null)
  const [showPrivacyModal, setShowPrivacyModal] = useState(false)
  const [existingProfile, setExistingProfile] = useState(() => loadUserProfile())
  const activeMistakeObj = getMistake(page.id)
  useEffect(() => {
    const titles = {
      hub: t('hub.heading'), profile: t('profile.whoAreYouTitle'), finder: links[language][3],
      mode_choice: links[language][4], game: page.lite ? links[language][2] : links[language][4],
      teacher: 'Teacher', mistake_detail: activeMistakeObj?.title?.[language], minisim: activeMistakeObj?.title?.[language]
    }
    document.title = [titles[entryStage], 'What Else Sustain'].filter(Boolean).join(' · ')
  }, [entryStage, activeMistakeObj, language, page.lite, t])
  const [loaded, setLoaded] = useState(null)
  const activeSimSpec = loaded && loaded.id === page.id ? loaded.spec : null
  useEffect(() => {
    setShowPrivacyModal(false)
    setIsAdvisorOpen(false)
    setExistingProfile(loadUserProfile())
    if (entryStage !== 'minisim') return
    let cancelled = false
    loadSim(activeMistakeObj.simulation.ref).then(spec => {
      if (!cancelled) setLoaded({ id: page.id, spec })
    })
    return () => { cancelled = true }
  }, [page.key, entryStage, page.id, activeMistakeObj])

  const handleStartScenario = (scenario) => {
    go('/lite/playing/' + scenario.id)
  }

  const handleStartDemoMode = () => {
    const farmerScenario = scenariosData.find((s) => s.id === 'farm_crop_residue') || scenariosData[0]

    go('/lite/playing/' + farmerScenario.id + '?demo=1')
  }

  const handleExitToGameHome = () => {
    setLiteView('game_home')
  }

  const handleSwitchToLite = useCallback(() => {
    try {
      localStorage.setItem('wes_prefer_lite', 'true')
    } catch {
      // Safe fallback
    }
    setMode('lite')
    go('/lite/game_home')
  }, [go])

  const handleSwitchTo3D = useCallback(() => {
    try {
      localStorage.removeItem('wes_prefer_lite')
    } catch {
      // Safe fallback
    }
    setFallbackMessage(null)
    setMode('3d')
  }, [])

  const handleFallbackToLite = useCallback((reason) => {
    console.warn('[App] 3D fallback to Lite mode:', reason)
    setFallbackMessage({
      en: '3D graphics are unavailable or running slowly. You can play in Lite mode.',
      te: '3D గ్రాఫిక్స్ అందుబాటులో లేవు లేదా నెమ్మదిగా పనిచేస్తున్నాయి. లైట్ మోడ్‌లో ఆడవచ్చు.',
      hi: '3D ग्राफ़िक्स उपलब्ध नहीं हैं या धीमे चल रहे हैं। आप लाइट मोड में खेल सकते हैं।'
    }[language])
    setMode('lite')
  }, [language])

  // Teacher Dashboard Route (/teacher)
  if (entryStage === 'teacher') {
    return (
      <Suspense fallback={<LoadingFallback />}>
        <TeacherDashboard
          onExitToGame={() => go('/')}
        />
      </Suspense>
    )
  }

  // Intro & Profile Gate (route "/" before entering 3D world; bypassed by ?demo=1, ?noFpsFallback=1, or Quick Play deep links)
  if (entryStage === 'intro') {
    return (
      <>
        <Suspense fallback={<LoadingFallback />}>
          <IntroPage
            existingProfile={existingProfile}
            onEnter={(role, target) => go(role ? '/profile/' + role : '/profile', { target })}
            onActivity={id => existingProfile ? go('/activities/' + id) : go('/profile', { target: id })}
            onContinueExisting={() => {
              logSessionEvent('game_started', { role: existingProfile?.role || 'farmer', returning: true })
              go('/hub')
            }}
            onResetProfile={() => {
              clearDrafts()
              clearUserProfile()
              setExistingProfile(null)
              go('/profile')
            }}
            onQuickPlay={() => go('/farm/quick', { draft: { directPlay: true } })}
            onWatchDemo={() => go('/demo?demo=1')}
            onOpenPrivacy={() => setShowPrivacyModal(true)}
          />
        </Suspense>
        <Suspense fallback={null}>
          {showPrivacyModal && <PrivacyModal onClose={() => setShowPrivacyModal(false)} />}
        </Suspense>
      </>
    )
  }

  if (entryStage === 'profile') {
    return (
      <>
        <Suspense fallback={<LoadingFallback />}>
          <ProfileGate
            key={page.key}
            initialRole={page.role}
            draft={page.draft}
            onSelectRole={role => go('/profile/' + role, { target: page.target })}
            onBack={() => page.role && page.from !== 'profile' ? go('/profile', { target: page.target, replace: true }) : back()}
            onComplete={(saved) => {
              setExistingProfile(saved)
              go(getMistake(page.target) ? '/activities/' + page.target : '/hub')
            }}
            onOpenPrivacy={() => setShowPrivacyModal(true)}
          />
        </Suspense>
        <Suspense fallback={null}>
          {showPrivacyModal && <PrivacyModal onClose={() => setShowPrivacyModal(false)} />}
        </Suspense>
      </>
    )
  }

  const handleSeeIt = id => {
    const sim = getMistake(id)?.simulation
    if (sim) go(sim.tier === '3d' ? '/farm' : '/play/' + id)
  }
  const home = () => go('/')
  const navigation = <PageLinks onHome={home} picker />
  const previous = () => back(existingProfile ? '/hub' : '/')

  if (entryStage === 'hub') {
    return (
      <Suspense fallback={<LoadingFallback />}>
        <Hub
          role={existingProfile?.role || 'citizen'}
          onChangeRole={() => go('/profile')}
          onOpenFinder={() => go('/find')}
          onOpenFarmSim={() => go('/farm')}
          onHome={home}
          onBack={() => back()}
          onOpenMistake={id => go('/activities/' + id)}
        />
      </Suspense>
    )
  }

  if (entryStage === 'finder') {
    return (
      <Suspense fallback={<LoadingFallback />}>
        <FindMyMistakes key={page.key} draft={page.draft} navigation={navigation}
          onStep={draft => go('/find' + (draft.phase === 'questions'
            ? '?step=' + (draft.stepIndex + 1) : '?view=' + draft.phase), { draft })}
          role={existingProfile?.role || 'citizen'}
          language={language}
          onBack={previous}
          onSeeIt={handleSeeIt}
          onEvent={(name, payload) => logSessionEvent(name, payload)}
        />
      </Suspense>
    )
  }

  if (entryStage === 'mistake_detail') {
    return (
      <Suspense fallback={<LoadingFallback />}>
        <MistakeDetail
          mistakeId={page.id} navigation={navigation}
          language={language}
          onBack={previous}
          onSeeIt={handleSeeIt}
          onEvent={(name, payload) => logSessionEvent(name, payload)}
        />
      </Suspense>
    )
  }

  if (entryStage === 'minisim') {
    if (!activeSimSpec) return loaded?.id === page.id
      ? <button className="l1-btn l1-btn-primary" onClick={previous}>{t('profile.back')}</button>
      : <LoadingFallback />
    return (
      <Suspense fallback={<LoadingFallback />}>
        <MiniSimPlayer key={page.key} draft={page.draft} navigation={navigation}
          passport={<PassportButton role={existingProfile?.role || 'citizen'} />}
          simSpec={activeSimSpec}
          mistake={activeMistakeObj}
          role={existingProfile?.role || 'citizen'}
          language={language}
          onBack={previous}
          onDone={() => go('/hub')}
          onEvent={(ev) => {
            if (!ev?.name) return
            logSessionEvent(ev.name, ev)
            if (ev.name === 'sim_pledge') {
              recordSimPledge(existingProfile?.role || 'citizen', activeSimSpec.id)
            }
          }}
        />
      </Suspense>
    )
  }

  if (entryStage === 'mode_choice') {
    return (
      <Suspense fallback={<LoadingFallback />}>
        <ModeChoice onHome={home} onBack={previous}
          onStart3D={(startMode) => {
            handleSwitchTo3D()
            go(startMode === 'decision' ? '/farm/quick' : '/farm/season')
          }}
          onSwitchToLite={() => {
            go('/hub')
          }}
          onChangeRole={() => go('/profile')}
        />
      </Suspense>
    )
  }

  // 1. PRIMARY 3D GAME MODE (Scene: The Farm - Fullscreen fixed 100dvh)
  if (mode === '3d' && !page.lite) {
    const demo = location.pathname === '/demo' || ['1','true'].includes(new URLSearchParams(location.search).get('demo'))
    const FarmScene = demo ? FarmDemo : PlayFarm
    return (
      <div style={{ position: 'fixed', inset: 0, width: '100vw', height: '100dvh', overflow: 'hidden' }}>
        <Suspense fallback={<LoadingFallback />}>
          <FarmScene
            key={page.key}
            demo={demo}
            directPlay={page.draft.directPlay && !existingProfile?.classCode}
            onPlay={() => go('/farm/quick', { draft: { directPlay: true } })}
            onExitDemo={home}
            onSwitchToLite={handleSwitchToLite}
            onFallbackToLite={handleFallbackToLite}
          />
        </Suspense>

        {/* AI Advisor Modal Drawer */}
        <Suspense fallback={null}>
          {isAdvisorOpen && (
            <AskAdvisorPanel onClose={() => setIsAdvisorOpen(false)} />
          )}
        </Suspense>
      </div>
    )
  }

  // 2. LITE MODE (2D Cartoon Map & Playable Scenarios)
  return (
    <div style={{ minHeight: '100vh', position: 'relative' }}>
      {/* Fallback notification toast if switched automatically */}
      {fallbackMessage && (
        <div
          style={{
            backgroundColor: '#FFF8E1',
            borderBottom: '2px solid #FFC107',
            padding: '10px 16px',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            fontSize: '0.88rem',
            color: '#8D6E63',
            fontWeight: 700,
            zIndex: 100,
            position: 'relative'
          }}
        >
          <span role="status" data-testid="graphics-fallback">{fallbackMessage}</span>
          <button
            type="button"
            aria-label={{ en: 'Dismiss', te: 'మూసివేయి', hi: 'बंद करें' }[language]}
              onClick={() => setFallbackMessage(null)}
            style={{
              background: 'none',
              border: 'none',
              fontSize: '1rem',
              cursor: 'pointer',
              color: '#8D6E63'
            }}
          >
            ✕
          </button>
        </div>
      )}

      {/* 2A. LITE VILLAGE MAP HOME */}
      {liteView === 'game_home' && (
        <div style={{ width: '100%', minHeight: '100vh', position: 'relative' }}>
          <VillageMapHome
            onSelectFarm={() => setLiteView('game_farm')}
            onSelectPlastic={() => setLiteView('game_plastic')}
            onOpenClassicMode={() => setLiteView('list')}
            onOpenBadges={() => setLiteView('badges')}
            onOpenScorecard={() => setLiteView('scorecard')}
            onOpenAdvisor={() => setIsAdvisorOpen(true)}
            onSwitchTo3D={() => { handleSwitchTo3D(); go('/farm') }}
          />

          <Suspense fallback={null}>
            {isAdvisorOpen && (
              <AskAdvisorPanel onClose={() => setIsAdvisorOpen(false)} />
            )}
          </Suspense>
        </div>
      )}

      {/* 2B. LITE PLAYABLE FARM SCENARIO */}
      {liteView === 'game_farm' && (
        <div style={{ width: '100%', minHeight: '100vh', position: 'relative' }}>
          <PlayableFarmScenario
            onExit={handleExitToGameHome}
            onTakePledge={() => {
              setPledgeScenarioId('farm_crop_residue')
              setLiteView('game_pledge')
            }}
          />

          <Suspense fallback={null}>
            {isAdvisorOpen && (
              <AskAdvisorPanel onClose={() => setIsAdvisorOpen(false)} />
            )}
          </Suspense>
        </div>
      )}

      {/* 2C. LITE PLAYABLE PLASTIC SCENARIO */}
      {liteView === 'game_plastic' && (
        <div style={{ width: '100%', minHeight: '100vh', position: 'relative' }}>
          <PlayablePlasticScenario
            onExit={handleExitToGameHome}
            onTakePledge={() => {
              setPledgeScenarioId('home_plastic_bottle')
              setLiteView('game_pledge')
            }}
          />

          <Suspense fallback={null}>
            {isAdvisorOpen && (
              <AskAdvisorPanel onClose={() => setIsAdvisorOpen(false)} />
            )}
          </Suspense>
        </div>
      )}

      {/* 2D. LITE PLEDGE SCREEN */}
      {liteView === 'game_pledge' && (
        <div style={{ width: '100%', minHeight: '100vh', position: 'relative' }}>
          <KidPledgeScreen
            scenarioId={pledgeScenarioId}
            onExitToMap={handleExitToGameHome}
            onOpenScorecard={() => setLiteView('scorecard')}
          />

          <Suspense fallback={null}>
            {isAdvisorOpen && (
              <AskAdvisorPanel onClose={() => setIsAdvisorOpen(false)} />
            )}
          </Suspense>
        </div>
      )}

      {/* 2E. CLASSIC LIST VIEW & SUB-PAGES */}
      {(liteView === 'list' || liteView === 'playing' || liteView === 'badges' || liteView === 'scorecard') && (
        <div className="app-container">
          {/* Header with Navigation & 3D Mode Toggle */}
          <Header
            onOpenStoryMode={() => { handleSwitchTo3D(); go('/farm') }}
            onOpenBadges={() => setLiteView('badges')}
            onOpenScorecard={() => setLiteView('scorecard')}
            onOpenAdvisor={() => setIsAdvisorOpen(true)}
          />

          {/* Persistent Nature Health Bar */}
          <NatureHealthBar />

          <Suspense fallback={<LoadingFallback />}>
            {liteView === 'playing' && playingScenario && (
              <ScenarioPlayer
                scenario={playingScenario}
                onExit={handleExitToGameHome}
                onCompleteAll={() => setLiteView('scorecard')}
                isDemoMode={isDemoMode}
              />
            )}

            {liteView === 'badges' && (
              <BadgeCollectionPage
                onBack={handleExitToGameHome}
                onOpenScorecard={() => setLiteView('scorecard')}
              />
            )}

            {liteView === 'scorecard' && (
              <FinalScoreScreen
                onBackToScenarios={handleExitToGameHome}
                onOpenBadges={() => setLiteView('badges')}
              />
            )}

            {liteView === 'list' && (
              <div>
                {/* Banner to switch back to 3D World or Village Map */}
                <div
                  style={{
                    background: 'linear-gradient(135deg, #1B5E20, #0277BD)',
                    color: '#FFFFFF',
                    borderRadius: 'var(--radius-lg)',
                    padding: '14px 18px',
                    marginBottom: '16px',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    boxShadow: 'var(--shadow-md)',
                    border: '2px solid #81C784',
                    flexWrap: 'wrap',
                    gap: '10px'
                  }}
                >
                  <div>
                    <span style={{ fontSize: '0.72rem', color: '#B3E5FC', fontWeight: 800 }}>
                      🌐 {language === 'te' ? '3D గేమ్ ప్రపంచం సిద్ధంగా ఉంది' : 'IMMERSIVE 3D WORLD READY'}
                    </span>
                    <h4 style={{ fontSize: '1.05rem', fontWeight: 900, margin: '2px 0 0 0' }}>
                      🌾 {language === 'te' ? '3D పొలం అన్వేషణ' : 'The Farm in 3D'}
                    </h4>
                  </div>
                  <button
                    type="button"
                    onClick={() => { handleSwitchTo3D(); go('/farm') }}
                    className="start-action-btn"
                    style={{
                      padding: '10px 18px',
                      fontSize: '0.9rem',
                      minHeight: '48px',
                      whiteSpace: 'nowrap',
                      backgroundColor: '#FFD54F',
                      color: '#16382B',
                      fontWeight: 900
                    }}
                  >
                    <span>🚀 {language === 'te' ? '3D లో ఆడండి' : 'Launch 3D World'}</span>
                  </button>
                </div>

                <ScenarioList
                  onSelectScenario={handleStartScenario}
                  onStartDemoMode={handleStartDemoMode}
                />
              </div>
            )}

            {isAdvisorOpen && (
              <AskAdvisorPanel onClose={() => setIsAdvisorOpen(false)} />
            )}
          </Suspense>

          <Footer />
        </div>
      )}
    </div>
  )
}

export default function App() {
  return (
    <ErrorBoundary>
      <LanguageProvider>
        <GameProvider>
          <MainContent />
        </GameProvider>
      </LanguageProvider>
    </ErrorBoundary>
  )
}
