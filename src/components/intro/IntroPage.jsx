import React, { useState, useEffect, useMemo, useRef, useCallback } from 'react'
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

function setPendingRole(roleId) {
  try {
    if (roleId) {
      sessionStorage.setItem('wes_pending_role', roleId)
    } else {
      sessionStorage.removeItem('wes_pending_role')
    }
  } catch {
    // Ignore storage errors
  }
}

export default function IntroPage({
  existingProfile,
  onEnter,
  onContinueExisting,
  onResetProfile,
  onWatchDemo,
  onOpenPrivacy,
}) {
  const { language, setLanguage, t } = useLanguage()
  const [backendReady, setBackendReady] = useState(true)
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false)
  const prefetchedRef = useRef(false)

  const prefetch3D = useCallback(() => {
    if (prefetchedRef.current) return
    prefetchedRef.current = true
    import('../../game3d/FarmScene').catch(() => {})
  }, [])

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
    const prefetchTimer = setTimeout(() => {
      if (!cancelled) prefetch3D()
    }, 3000)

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
      clearTimeout(prefetchTimer)
      controller.abort()
    }
  }, [language, prefetch3D])

  const handlePrimaryAction = () => {
    setPendingRole(null)
    if (existingProfile) {
      onContinueExisting()
    } else {
      onEnter()
    }
  }

  const handleChoosePath = (pathItem) => {
    if (!pathItem.available) return
    setPendingRole(pathItem.id)
    onEnter()
  }

  const handlePlayableMistake = (item) => {
    if (!item.available) return
    setPendingRole(null)
    if (existingProfile) {
      onContinueExisting()
    } else {
      onEnter()
    }
  }

  const handleClassroomEntry = () => {
    setPendingRole('student')
    onEnter()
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
    <div data-testid="intro-page" className="l1-root">
      <a href="#l1-main" className="l1-skip-link">
        {t('landing.skipToMain')}
      </a>

      {/* (a) Slim Sticky Header */}
      <header className="l1-header">
        <div className="l1-container l1-header-inner">
          <a href="#l1-main" className="l1-wordmark">
            <SproutMarkIcon />
            <span>What Else Sustain</span>
          </a>

          <nav className="l1-nav-links" aria-label="Primary">
            <a href="#how-it-works">{t('landing.navHow')}</a>
            <a href="#paths">{t('landing.navPaths')}</a>
            <a href="#what-you-will-learn">{t('landing.navLearn')}</a>
          </nav>

          <div className="l1-header-actions">
            <label htmlFor="l1-header-lang" className="l1-skip-link">
              Language
            </label>
            <select
              id="l1-header-lang"
              aria-label="Language"
              data-testid="intro-lang-select"
              className="l1-lang-select"
              value={language}
              onChange={(e) => setLanguage(e.target.value)}
            >
              <option value="en">EN</option>
              <option value="te">తెలుగు</option>
              <option value="hi">हिन्दी</option>
            </select>

            <button
              type="button"
              className="l1-btn l1-btn-primary l1-header-cta"
              onClick={handlePrimaryAction}
              onMouseEnter={prefetch3D}
              onFocus={prefetch3D}
            >
              {existingProfile ? t('intro.continuePlain') : t('intro.enter')}
            </button>

            <button
              type="button"
              className="l1-menu-toggle"
              aria-expanded={mobileMenuOpen}
              aria-label="Toggle navigation menu"
              onClick={() => setMobileMenuOpen((v) => !v)}
            >
              <MenuIcon open={mobileMenuOpen} />
            </button>
          </div>
        </div>

        {mobileMenuOpen && (
          <nav className="l1-mobile-menu" aria-label="Mobile">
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

      <main id="l1-main">
        {/* (b) Hero */}
        <section className="l1-hero" aria-labelledby="intro-tagline-heading">
          <img
            src="/intro/hero.webp"
            alt={t('landing.altHero')}
            width="1280"
            height="720"
            fetchPriority="high"
            decoding="async"
            className="l1-hero-bg"
          />
          <div aria-hidden="true" className="l1-hero-scrim" />

          <div className="l1-container l1-hero-grid">
            <div>
              <p className="l1-eyebrow">What Else Sustain</p>
              <h1 id="intro-tagline-heading" data-testid="intro-tagline" className="l1-h1">
                <span className="l1-h1-line">{t('landing.heroLine1')} </span>
                <span className="l1-h1-line">{t('landing.heroLine2')} </span>
                <span className="l1-h1-line l1-h1-accent">{t('landing.heroLine3')}</span>
              </h1>
              <p className="l1-subline">{t('intro.purpose')}</p>

              <div className="l1-hero-actions">
                {existingProfile ? (
                  <>
                    <button
                      type="button"
                      data-testid="intro-continue-button"
                      className="l1-btn l1-btn-primary"
                      onClick={onContinueExisting}
                      onMouseEnter={prefetch3D}
                      onFocus={prefetch3D}
                    >
                      {continueLabel}
                    </button>
                    <button
                      type="button"
                      data-testid="intro-not-you-button"
                      className="l1-btn l1-btn-quiet"
                      onClick={() => {
                        setPendingRole(null)
                        onResetProfile()
                      }}
                    >
                      {t('intro.notYou')}
                    </button>
                  </>
                ) : (
                  <button
                    type="button"
                    data-testid="intro-enter-button"
                    className="l1-btn l1-btn-primary"
                    onClick={() => {
                      setPendingRole(null)
                      onEnter()
                    }}
                    onMouseEnter={prefetch3D}
                    onFocus={prefetch3D}
                  >
                    <span>{t('intro.startPlaying')}</span>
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
                  {t('intro.watchDemo')}
                </button>
              </div>
            </div>

            <div className="l1-shot-stack">
              {HERO_SCREENSHOTS.map((shot) => (
                <figure key={shot.id} className="l1-shot-card">
                  <img
                    src={shot.src}
                    srcSet={shot.srcSet}
                    sizes="(min-width: 960px) 260px, 32vw"
                    alt={t(shot.altKey)}
                    width="640"
                    height="360"
                    loading="lazy"
                    decoding="async"
                  />
                  <figcaption>{t(shot.captionKey)}</figcaption>
                </figure>
              ))}
            </div>
          </div>
        </section>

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
                    <span className={`l1-badge ${p.available ? 'l1-badge-playable' : 'l1-badge-soon'}`}>
                      {p.available ? t('landing.playableNow') : t('intro.comingSoon')}
                    </span>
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

            <div className="l1-areas-stack">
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
                            className="l1-mistake-card"
                            onClick={() => handlePlayableMistake(item)}
                          >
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
            <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: '12px' }}>
              <button
                type="button"
                data-testid="intro-privacy-button"
                className="l1-btn l1-btn-quiet"
                onClick={onOpenPrivacy}
              >
                {t('intro.privacyLink')}
              </button>
              <label htmlFor="l1-footer-lang" className="l1-skip-link">
                Language
              </label>
              <select
                id="l1-footer-lang"
                aria-label="Footer language"
                className="l1-lang-select"
                value={language}
                onChange={(e) => setLanguage(e.target.value)}
              >
                <option value="en">EN</option>
                <option value="te">తెలుగు</option>
                <option value="hi">हिन्दी</option>
              </select>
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
