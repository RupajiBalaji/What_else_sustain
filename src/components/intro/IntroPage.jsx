import FieldPreview from './FieldPreview'
import LanguagePicker from '../LanguagePicker'
import { entryText } from './entryText'
import React, { useState, useEffect, useMemo, useRef } from 'react'
import scenariosData from '../../data/scenarios.json'
import { useLanguage } from '../../context/LanguageContext'
import { logSessionEvent } from '../../utils/profileStorage'
import {
  PATHS,
  AREAS,
  PLANNED_MISTAKES,
  HERO_SCREENSHOTS,
  SDGS,
  getMistakeCounts,
} from './landingConfig'
import { SproutMarkIcon, PathRoleIcon, MenuIcon } from './LandingIcons'
import './landing.css'

// The two-column illustration sheet is ordered by subject, independently of the Hub.
const tiles = [
  'kitchen_food_scraps_bin', 'kitchen_overcooking',
  'plastic_bags_mixed', 'plastic_single_use_bottles',
  'water_running_taps', 'power_standby',
  'waste_mixed_wet_dry', 'waste_burning_leaves_garbage',
  'waste_ewaste_bin', 'farm_burning_crop_residue'
]

function ActivityArt({ id }) {
  const index = tiles.indexOf(id)
  if (index < 0) return null
  return (
    <span className="activity-art" aria-hidden="true">
      <img src="/intro/activities.webp" alt="" loading="lazy" decoding="async"
        style={{ left: -(index % 2) * 100 + '%', top: -Math.floor(index / 2) * 100 + '%' }} />
    </span>
  )
}

function findFirstVerifiedStat(node) {
  if (!node || typeof node !== 'object') return null
  if (node.verified === true && typeof node.value === 'string' && typeof node.source === 'string') {
    return { value: node.value, source: node.source }
  }
  const values = Array.isArray(node) ? node : Object.values(node)
  for (const child of values) {
    const found = findFirstVerifiedStat(child)
    if (found) return found
  }
  return null
}

function extractVerifiedBurnStat(scenarios) {
  const farm = scenarios.find((s) => s.id === 'farm_crop_residue') || scenarios[0]
  return findFirstVerifiedStat(farm)
}

export default function IntroPage({
  existingProfile,
  onEnter,
  onActivity,
  onContinueExisting,
  onResetProfile,
  onQuickPlay,
  onWatchDemo,
  onOpenPrivacy,
}) {
  const { language, t } = useLanguage()
  const activities = useRef(null)
  const [showArt, setShowArt] = useState(() => typeof IntersectionObserver === 'undefined')
  useEffect(() => {
    if (showArt || !activities.current) return
    const observer = new IntersectionObserver(([entry]) => {
      if (entry.isIntersecting) setShowArt(true)
    }, { rootMargin: '320px 0px' })
    observer.observe(activities.current)
    return () => observer.disconnect()
  }, [showArt])
  const copy = entryText[language]
  const tryChoice = { en: 'Try a choice', te: 'ఒక ఎంపిక ప్రయత్నించండి', hi: 'एक विकल्प आज़माएँ' }[language]
  const [backendReady, setBackendReady] = useState(true)
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false)
  const verifiedStat = useMemo(() => extractVerifiedBurnStat(scenariosData), [])
  const mistakeCounts = useMemo(() => getMistakeCounts(), [])

  const rawNickname = (existingProfile?.nickname || '').trim()
  const hasRealNickname = Boolean(rawNickname && rawNickname.toLowerCase() !== 'guest')
  const continueLabel = hasRealNickname
    ? `${t('intro.continueAs')} ${rawNickname}`
    : t('intro.continuePlain')

  useEffect(() => {
    if (typeof document !== 'undefined') {
      document.documentElement.lang = language
    }
  }, [language])

  useEffect(() => {
    logSessionEvent('intro_viewed', { language })
    let cancelled = false
    const controller = new AbortController()
    const timer = setTimeout(() => {
      if (!cancelled) setBackendReady(false)
    }, 350)

    fetch('/api/health', { signal: controller.signal })
      .then((res) => {
        clearTimeout(timer)
        if (!cancelled && res.ok) setBackendReady(true)
      })
      .catch(() => {
        // Quietly keep non-blocking state
      })

    return () => {
      cancelled = true
      clearTimeout(timer)
      controller.abort()
    }
  }, [language])

  const handlePrimaryAction = () => {
    if (existingProfile) {
      onContinueExisting()
    } else {
      onEnter()
    }
  }

  const handleChoosePath = (pathItem) => {
    if (!pathItem.available) return
    onEnter(pathItem.id)
  }

  const handlePlayableMistake = item => {
    if (item.available) onActivity(item.id)
  }

  const handleClassroomEntry = () => {
    onEnter('student')
  }

  const howItWorksSteps = [
    {
      num: '01',
      title: t('intro.step1Title'),
      desc: t('intro.step1Desc'),
      img: HERO_SCREENSHOTS[0],
    },
    {
      num: '02',
      title: t('intro.step2Title'),
      desc: t('intro.step2Desc'),
      img: HERO_SCREENSHOTS[1],
    },
    {
      num: '03',
      title: t('intro.step3Title'),
      desc: t('intro.step3Desc'),
      img: HERO_SCREENSHOTS[2],
    },
  ]

  const learnSummary = t('landing.learnSummaryTemplate')
    .replace('{total}', String(mistakeCounts.totalPlanned))
    .replace('{playable}', String(mistakeCounts.playableNow))

  return (
    <div data-testid="intro-page" className="l1-root harvest-home">
      <a href="#l1-main" className="l1-skip-link">
        {t('landing.skipToMain')}
      </a>

      {/* (a) Slim Sticky Header */}
      <header className="l1-header" onKeyDown={e => { if (e.key === "Escape" && mobileMenuOpen) { setMobileMenuOpen(false); e.currentTarget.querySelector(".l1-menu-toggle").focus() } }}>
        <div className="l1-container l1-header-inner">
          <a href="#l1-main" className="l1-wordmark">
            <SproutMarkIcon />
            <span>What Else Sustain</span>
          </a>

          <nav className="l1-nav-links" aria-label={copy.menu}>
            <a href="#how-it-works">{t('landing.navHow')}</a>
            <a href="#paths">{t('landing.navPaths')}</a>
            <a href="#what-you-will-learn">{t('landing.navLearn')}</a>
          </nav>

          <div className="l1-header-actions">
            <LanguagePicker id="l1-header-lang" testId="intro-lang-select" />

            <button
              type="button"
              className="l1-btn l1-btn-primary l1-header-cta"
              onClick={existingProfile ? handlePrimaryAction : handleClassroomEntry}
            >
              {existingProfile ? t('intro.continuePlain') : ({en:'Join a class',te:'తరగతిలో చేరండి',hi:'कक्षा में शामिल हों'})[language]}
            </button>

            <button
              type="button"
              className="l1-menu-toggle"
              aria-expanded={mobileMenuOpen}
              aria-label={copy.menu}
              onClick={() => setMobileMenuOpen((v) => !v)}
            >
              <MenuIcon open={mobileMenuOpen} />
            </button>
          </div>
        </div>

        {mobileMenuOpen && (
          <nav className="l1-mobile-menu" aria-label={copy.menu}>
            <a href="#how-it-works" onClick={() => setMobileMenuOpen(false)}>
              {t('landing.navHow')}
            </a>
            <a href="#paths" onClick={() => setMobileMenuOpen(false)}>
              {t('landing.navPaths')}
            </a>
            <a href="#what-you-will-learn" onClick={() => setMobileMenuOpen(false)}>
              {t('landing.navLearn')}
            </a>
          </nav>
        )}
      </header>

      <main id="l1-main" tabIndex={-1}>
        {/* (b) Hero */}
        <section className="l1-hero" aria-labelledby="intro-tagline-heading">
          <img
            src="/intro/harvest.webp"
            srcSet="/intro/harvest-small.webp 1080w, /intro/harvest.webp 1942w"
            sizes="(max-width: 680px) 100vw, 155vw"
            alt=""
            width="1942"
            height="809"
            fetchPriority="high"
            decoding="async"
            className="l1-hero-bg"
          />
          <div className="harvest-sky" aria-hidden="true">
            <svg viewBox="0 0 160 54" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
              <path d="M8 30q10 -3 16 4q5 -9 16 -9" />
              <path d="M54 12q7 0 12 6q5 -7 13 -8" />
              <path d="M92 34q6 -2 10 3q3 -6 10 -6" />
              <path d="M131 20q4 -1 8 2q1 -4 7 -5" />
            </svg>
          </div>
          <div aria-hidden="true" className="l1-hero-scrim" />

          <div className="l1-container l1-hero-grid">
            <div>

              <h1 id="intro-tagline-heading" data-testid="intro-tagline" className="l1-h1">
                <span className="l1-h1-line">{t('landing.heroLine1')} </span>
                <span className="l1-h1-line">{t('landing.heroLine2')} </span>
                <span className="l1-h1-line l1-h1-accent">{t('landing.heroLine3')}</span>
              </h1>
              <p className="l1-subline">{copy.welcome}</p>

              <div className="l1-hero-actions">
                {existingProfile ? (
                  <>
                    <button
                      type="button"
                      data-testid="intro-continue-button"
                      className="l1-btn l1-btn-primary"
                      onClick={onContinueExisting}
                    >
                      {continueLabel}
                    </button>
                    <button
                      type="button"
                      data-testid="intro-not-you-button"
                      className="l1-btn l1-btn-quiet"
                      onClick={onResetProfile}
                    >
                      {t('intro.notYou')}
                    </button>
                  </>
                ) : (
                  <button
                    type="button"
                    data-testid="intro-quick-farm"
                    className="l1-btn l1-btn-primary"
                    onClick={onQuickPlay}
                  >
                    <span>{({en:'Play the farm',te:'పొలం ఆట ఆడండి',hi:'खेती का खेल खेलें'})[language]}</span>
                    <svg width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true"><path d="M3 12h17m-7-7 7 7-7 7" /></svg>
                    {!backendReady && (
                      <span data-testid="intro-warming-label" style={{ fontSize: '0.8rem', opacity: 0.85 }}>
                        ({t('intro.warmingUp')})
                      </span>
                    )}
                  </button>
                )}

                <button
                  type="button"
                  data-testid="intro-demo-button"
                  className="l1-btn l1-btn-secondary"
                  onClick={onWatchDemo}
                >
                  <svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M6 3 21 12 6 21Z" /></svg>
                  {t('intro.watchDemo')}
                </button>
                {!existingProfile && <button type="button" data-testid="intro-enter-button"
                  className="l1-btn l1-btn-quiet" style={{fontSize:'1rem',color:'#fff',textDecoration:'underline',textUnderlineOffset:4}}
                  onClick={handlePrimaryAction}>
                  {{en:'Choose a role',te:'పాత్ర ఎంచుకోండి',hi:'भूमिका चुनें'}[language]}
                </button>}
              </div>
            </div>

          </div>
          <a href="#field-choice" className="harvest-down">
            {tryChoice}
            <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden="true"><path d="M5 9l7 7 7-7" /></svg>
          </a>
        </section>

        <div className="l1-container">
          <FieldPreview />
        </div>

        {/* (c) Choose Your Path */}
        <section id="paths" className="l1-section" aria-labelledby="paths-heading">
          <div className="l1-container">
            <div className="l1-section-head">
              <h2 id="paths-heading" className="l1-h2">
                {t('landing.pathsTitle')}
              </h2>
              <p className="l1-section-desc">{t('landing.pathsSub')}</p>
            </div>

            <div className="l1-paths-grid">
              {PATHS.map((p) => (
                <button
                  key={p.id}
                  type="button"
                  data-testid={`landing-path-${p.id}`}
                  aria-disabled={!p.available ? 'true' : undefined}
                  className="l1-card l1-path-btn"
                  onClick={() => handleChoosePath(p)}
                >
                  <div className="l1-card-top">
                    <span className="l1-icon-box">
                      <PathRoleIcon roleId={p.id} />
                    </span>
                    {p.available ? (
                      <svg width="23" height="23" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden="true"><path d="M6 18 18 6M6 6h12v12" /></svg>
                    ) : <span className="l1-badge l1-badge-soon">{t('intro.comingSoon')}</span>}
                  </div>
                  <h3 className="l1-h3">{t(p.labelKey)}</h3>
                  <p className="l1-card-text">{t(p.descKey)}</p>
                  <p className="l1-start-with">{t(p.startWithKey)}</p>
                </button>
              ))}
            </div>
          </div>
        </section>

        {/* (d) What You Will Learn */}
        <section id="what-you-will-learn" className="l1-section" aria-labelledby="learn-heading">
          <div className="l1-container">
            <div className="l1-section-head">
              <h2 id="learn-heading" className="l1-h2">
                {t('landing.learnTitle')}
              </h2>
              <p data-testid="landing-learn-summary" className="l1-section-desc">
                {learnSummary}
              </p>
            </div>

            <div className="l1-areas-stack" ref={activities}>
              {AREAS.map((area) => {
                const items = PLANNED_MISTAKES.filter((m) => m.area === area.id)
                return (
                  <div key={area.id} className="l1-area-group">
                    <h3 className="l1-area-heading">{t(area.labelKey)}</h3>
                    <div className="l1-mistakes-grid">
                      {items.map((item) => {
                        const itemTitle = item.title?.[language] || item.title?.en || (item.titleKey ? t(item.titleKey) : item.id)
                        const itemDesc = item.summary?.[language] || item.summary?.en || (item.descKey ? t(item.descKey) : '')
                        return item.available ? (
                          <button
                            key={item.id}
                            type="button"
                            data-testid={`landing-mistake-${item.id}`}
                            className="l1-mistake-card illustrated-activity"
                            onClick={() => handlePlayableMistake(item)}
                          >
                            {showArt ? <ActivityArt id={item.id} /> : <span className="activity-art" aria-hidden="true" />}
                            <div className="l1-card-top">
                              <span className="l1-h3">{itemTitle}</span>
                              <span className="l1-badge l1-badge-playable">{t('landing.playableNow')}</span>
                            </div>
                            <p className="l1-card-text">{itemDesc}</p>
                          </button>
                        ) : (
                          <div
                            key={item.id}
                            role="group"
                            aria-disabled="true"
                            data-testid={`landing-mistake-${item.id}`}
                            className="l1-mistake-card"
                          >
                            <div className="l1-card-top">
                              <span className="l1-h3">{itemTitle}</span>
                              <span className="l1-badge l1-badge-soon">{t('intro.comingSoon')}</span>
                            </div>
                            <p className="l1-card-text">{itemDesc}</p>
                          </div>
                        )
                      })}
                    </div>
                  </div>
                )
              })}
            </div>
          </div>
        </section>

        {/* (e) How It Works */}
        <section id="how-it-works" className="l1-section" aria-labelledby="how-heading">
          <div className="l1-container">
            <div className="l1-section-head">
              <h2 id="how-heading" className="l1-h2">
                {t('intro.howItWorksTitle')}
              </h2>
            </div>

            <div className="l1-steps-grid">
              {howItWorksSteps.map((step) => (
                <article key={step.num} data-testid={`intro-step-${step.num}`} className="l1-step-card">
                  <img
                    src={step.img.src}
                    srcSet={step.img.srcSet}
                    sizes="(min-width: 768px) 360px, 100vw"
                    alt={t(step.img.altKey)}
                    width="640"
                    height="360"
                    loading="lazy"
                    decoding="async"
                  />
                  <div className="l1-step-body">
                    <span className="l1-step-num">{step.num}</span>
                    <h3 className="l1-h3">{step.title}</h3>
                    <p className="l1-card-text">{step.desc}</p>
                  </div>
                </article>
              ))}
            </div>
          </div>
        </section>

        {/* (f) Why It Matters + (g) For Classrooms */}
        <section className="l1-section" aria-labelledby="why-matters-heading">
          <div className="l1-container l1-split-cards">
            <div className="l1-card">
              <h2 id="why-matters-heading" className="l1-h2">
                {t('intro.whyMattersTitle')}
              </h2>
              <p className="l1-card-text">{t('intro.awarenessGap')}</p>
              {verifiedStat && (
                <div data-testid="intro-verified-stat" className="l1-stat-box">
                  <p className="l1-stat-value">{verifiedStat.value}</p>
                  <p className="l1-stat-source">
                    {verifiedStat.source} · {t('landing.researchLabel')}
                  </p>
                </div>
              )}
            </div>

            <div className="l1-card" aria-labelledby="classrooms-heading">
              <h2 id="classrooms-heading" className="l1-h2">
                {t('landing.classroomsTitle')}
              </h2>
              <p className="l1-card-text">{t('landing.classroomsDesc')}</p>
              <div style={{ marginTop: 'auto', paddingTop: '8px' }}>
                <button
                  type="button"
                  data-testid="landing-classroom-button"
                  className="l1-btn l1-btn-secondary"
                  onClick={handleClassroomEntry}
                >
                  {t('landing.classroomsCta')}
                </button>
              </div>
            </div>
          </div>
        </section>
      </main>

      {/* (h) Footer */}
      <footer className="l1-footer">
        <div className="l1-container">
          <div className="l1-footer-inner">
            <div>{t('landing.companyName')}</div>
            <div style={{display:'flex',gap:8,flexWrap:'wrap'}}>
              <a className="l1-btn l1-btn-secondary" href="/teacher">
                {{ en:'Teacher dashboard', hi:'शिक्षक डैशबोर्ड', te:'ఉపాధ్యాయుల డ్యాష్‌బోర్డ్' }[language]}
              </a>
              <a className="l1-btn l1-btn-quiet" href="/profile/student">
                {{ en:'Join a class', hi:'कक्षा में जुड़ें', te:'తరగతిలో చేరండి' }[language]}
              </a>
            </div>
            <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: '12px' }}>
              <button
                type="button"
                data-testid="intro-privacy-button"
                className="l1-btn l1-btn-quiet"
                onClick={onOpenPrivacy}
              >
                {t('intro.privacyLink')}
              </button>
              <LanguagePicker id="l1-footer-lang" />
            </div>
          </div>

          {SDGS.length > 0 && (
            <div className="l1-sdg-row" aria-label={t('landing.sdgLabel')}>
              {SDGS.map((num) => (
                <span key={num} className="l1-sdg-chip">
                  SDG {num}
                </span>
              ))}
            </div>
          )}
        </div>
      </footer>
    </div>
  )
}
