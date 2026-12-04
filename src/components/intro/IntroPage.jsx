import React, { useState, useEffect, useMemo, useRef, useCallback } from 'react'
import scenariosData from '../../data/scenarios.json'
import { useLanguage } from '../../context/LanguageContext'
import { logSessionEvent } from '../../utils/profileStorage'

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
  onContinueExisting,
  onResetProfile,
  onWatchDemo,
  onOpenPrivacy
}) {
  const { language, setLanguage, t } = useLanguage()
  const [backendReady, setBackendReady] = useState(true)
  const prefetchedRef = useRef(false)

  const prefetch3D = useCallback(() => {
    if (prefetchedRef.current) return
    prefetchedRef.current = true
    import('../../game3d/FarmScene').catch(() => {})
  }, [])

  const verifiedStat = useMemo(() => extractVerifiedBurnStat(scenariosData), [])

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

  return (
    <div
      data-testid="intro-page"
      style={{
        minHeight: '100dvh',
        backgroundColor: '#0E1216',
        color: '#F3F4F6',
        fontFamily: 'system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif',
        display: 'flex',
        flexDirection: 'column',
        position: 'relative',
        overflowX: 'hidden'
      }}
    >
      <style>{`
        @keyframes introSlowZoom {
          0% { transform: scale(1.0); }
          100% { transform: scale(1.06); }
        }
        .intro-hero-bg {
          animation: introSlowZoom 28s ease-in-out infinite alternate;
        }
        @media (prefers-reduced-motion: reduce) {
          .intro-hero-bg {
            animation: none !important;
          }
        }
      `}</style>

      {/* Hero Section */}
      <header
        style={{
          position: 'relative',
          minHeight: '62vh',
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'flex-end',
          padding: 'clamp(24px, 5vw, 56px) clamp(16px, 5vw, 64px)',
          overflow: 'hidden',
          borderBottom: '1px solid rgba(255, 255, 255, 0.08)'
        }}
      >
        <img
          src="/intro/hero.jpg"
          alt=""
          aria-hidden="true"
          className="intro-hero-bg"
          style={{
            position: 'absolute',
            inset: 0,
            width: '100%',
            height: '100%',
            objectFit: 'cover',
            opacity: 0.38,
            pointerEvents: 'none'
          }}
        />
        <div
          aria-hidden="true"
          style={{
            position: 'absolute',
            inset: 0,
            background: 'linear-gradient(180deg, rgba(14,18,22,0.55) 0%, rgba(14,18,22,0.88) 70%, #0E1216 100%)',
            pointerEvents: 'none'
          }}
        />

        <div style={{ position: 'relative', zIndex: 2, maxWidth: '780px' }}>
          <div
            style={{
              fontSize: '0.8rem',
              letterSpacing: '0.12em',
              textTransform: 'uppercase',
              color: '#E09F3E',
              fontWeight: 700,
              marginBottom: '12px'
            }}
          >
            What Else Sustain
          </div>
          <h1
            data-testid="intro-tagline"
            style={{
              margin: '0 0 16px 0',
              fontSize: 'clamp(1.85rem, 4.5vw, 3.1rem)',
              lineHeight: 1.15,
              fontWeight: 800,
              color: '#FFFFFF',
              letterSpacing: '-0.02em'
            }}
          >
            {t('intro.tagline')}
          </h1>
          <p
            style={{
              margin: '0 0 28px 0',
              fontSize: 'clamp(1rem, 2vw, 1.2rem)',
              lineHeight: 1.55,
              color: '#D1D5DB',
              maxWidth: '640px'
            }}
          >
            {t('intro.purpose')}
          </p>

          {/* Primary Actions */}
          <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: '12px' }}>
            {existingProfile ? (
              <>
                <button
                  type="button"
                  data-testid="intro-continue-button"
                  onClick={onContinueExisting}
                  onMouseEnter={prefetch3D}
                  onFocus={prefetch3D}
                  style={{
                    backgroundColor: '#E09F3E',
                    color: '#0E1216',
                    border: 'none',
                    borderRadius: '8px',
                    padding: '14px 28px',
                    fontSize: '1rem',
                    fontWeight: 800,
                    cursor: 'pointer'
                  }}
                >
                  {t('intro.continueAs')} {existingProfile.nickname || 'Guest'}
                </button>
                <button
                  type="button"
                  data-testid="intro-not-you-button"
                  onClick={onResetProfile}
                  style={{
                    backgroundColor: 'transparent',
                    color: '#D1D5DB',
                    border: '1px solid rgba(255,255,255,0.25)',
                    borderRadius: '8px',
                    padding: '13px 20px',
                    fontSize: '0.92rem',
                    fontWeight: 600,
                    cursor: 'pointer'
                  }}
                >
                  {t('intro.notYou')}
                </button>
              </>
            ) : (
              <button
                type="button"
                data-testid="intro-enter-button"
                onClick={onEnter}
                onMouseEnter={prefetch3D}
                onFocus={prefetch3D}
                style={{
                  backgroundColor: '#E09F3E',
                  color: '#0E1216',
                  border: 'none',
                  borderRadius: '8px',
                  padding: '14px 32px',
                  fontSize: '1.05rem',
                  fontWeight: 800,
                  cursor: 'pointer',
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '10px'
                }}
              >
                <span>{t('intro.enter')}</span>
                {!backendReady && (
                  <span
                    data-testid="intro-warming-label"
                    style={{ fontSize: '0.78rem', fontWeight: 600, opacity: 0.8 }}
                  >
                    ({t('intro.warmingUp')})
                  </span>
                )}
              </button>
            )}

            <button
              type="button"
              data-testid="intro-demo-button"
              onClick={onWatchDemo}
              style={{
                backgroundColor: 'rgba(255, 255, 255, 0.06)',
                color: '#E5E7EB',
                border: '1px solid rgba(255, 255, 255, 0.2)',
                borderRadius: '8px',
                padding: '13px 20px',
                fontSize: '0.92rem',
                fontWeight: 600,
                cursor: 'pointer'
              }}
            >
              {t('intro.watchDemo')}
            </button>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main
        style={{
          flex: 1,
          padding: 'clamp(28px, 5vw, 52px) clamp(16px, 5vw, 64px)',
          maxWidth: '1080px',
          width: '100%',
          margin: '0 auto',
          display: 'flex',
          flexDirection: 'column',
          gap: '48px',
          boxSizing: 'border-box'
        }}
      >
        {/* How it works */}
        <section aria-labelledby="how-it-works-heading">
          <h2
            id="how-it-works-heading"
            style={{ fontSize: '1.25rem', fontWeight: 700, color: '#FFFFFF', margin: '0 0 18px 0' }}
          >
            {t('intro.howItWorksTitle')}
          </h2>
          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))',
              gap: '16px'
            }}
          >
            {[
              { num: '01', title: t('intro.step1Title'), desc: t('intro.step1Desc') },
              { num: '02', title: t('intro.step2Title'), desc: t('intro.step2Desc') },
              { num: '03', title: t('intro.step3Title'), desc: t('intro.step3Desc') }
            ].map((step) => (
              <div
                key={step.num}
                data-testid={`intro-step-${step.num}`}
                style={{
                  backgroundColor: '#161C22',
                  border: '1px solid rgba(255, 255, 255, 0.08)',
                  borderRadius: '10px',
                  padding: '20px'
                }}
              >
                <div style={{ fontSize: '0.8rem', fontWeight: 700, color: '#E09F3E', marginBottom: '6px' }}>
                  {step.num}
                </div>
                <div style={{ fontSize: '1.05rem', fontWeight: 700, color: '#FFFFFF', marginBottom: '6px' }}>
                  {step.title}
                </div>
                <div style={{ fontSize: '0.9rem', color: '#9CA3AF', lineHeight: 1.5 }}>
                  {step.desc}
                </div>
              </div>
            ))}
          </div>
        </section>

        {/* Why this matters */}
        <section
          aria-labelledby="why-matters-heading"
          style={{
            backgroundColor: '#161C22',
            borderLeft: '3px solid #E09F3E',
            borderRadius: '8px',
            padding: '24px'
          }}
        >
          <h2
            id="why-matters-heading"
            style={{ fontSize: '1.2rem', fontWeight: 700, color: '#FFFFFF', margin: '0 0 10px 0' }}
          >
            {t('intro.whyMattersTitle')}
          </h2>
          <p style={{ margin: '0 0 16px 0', fontSize: '0.98rem', color: '#D1D5DB', lineHeight: 1.6 }}>
            {t('intro.awarenessGap')}
          </p>
          {verifiedStat && (
            <div
              data-testid="intro-verified-stat"
              style={{
                backgroundColor: '#0E1216',
                border: '1px solid rgba(255,255,255,0.08)',
                borderRadius: '8px',
                padding: '14px 16px'
              }}
            >
              <div style={{ fontSize: '1rem', fontWeight: 700, color: '#F3F4F6', marginBottom: '4px' }}>
                {verifiedStat.value}
              </div>
              <div style={{ fontSize: '0.8rem', color: '#9CA3AF' }}>
                Source: {verifiedStat.source} — {t('intro.researchFigureLabel')}
              </div>
            </div>
          )}
        </section>

        {/* Topics */}
        <section aria-labelledby="topics-heading">
          <h2
            id="topics-heading"
            style={{ fontSize: '1.25rem', fontWeight: 700, color: '#FFFFFF', margin: '0 0 18px 0' }}
          >
            {t('intro.topicsTitle')}
          </h2>
          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))',
              gap: '16px'
            }}
          >
            <div
              data-testid="intro-topic-straw"
              style={{
                backgroundColor: '#161C22',
                border: '1px solid #E09F3E',
                borderRadius: '10px',
                padding: '20px'
              }}
            >
              <div style={{ fontSize: '0.75rem', fontWeight: 700, color: '#E09F3E', textTransform: 'uppercase', marginBottom: '6px' }}>
                {t('intro.topicActive')}
              </div>
              <div style={{ fontSize: '1.05rem', fontWeight: 700, color: '#FFFFFF', marginBottom: '6px' }}>
                {t('intro.topicStrawTitle')}
              </div>
              <div style={{ fontSize: '0.88rem', color: '#9CA3AF', lineHeight: 1.5 }}>
                {t('intro.topicStrawDesc')}
              </div>
            </div>

            {[
              { id: 'plastic', title: t('intro.topicPlasticTitle'), desc: t('intro.topicPlasticDesc') },
              { id: 'water', title: t('intro.topicWaterTitle'), desc: t('intro.topicWaterDesc') }
            ].map((topic) => (
              <div
                key={topic.id}
                aria-disabled="true"
                data-testid={`intro-topic-${topic.id}`}
                style={{
                  backgroundColor: '#12161B',
                  border: '1px solid rgba(255, 255, 255, 0.08)',
                  borderRadius: '10px',
                  padding: '20px',
                  opacity: 0.65
                }}
              >
                <div style={{ fontSize: '0.75rem', fontWeight: 700, color: '#9CA3AF', textTransform: 'uppercase', marginBottom: '6px' }}>
                  {t('intro.comingSoon')}
                </div>
                <div style={{ fontSize: '1.05rem', fontWeight: 700, color: '#E5E7EB', marginBottom: '6px' }}>
                  {topic.title}
                </div>
                <div style={{ fontSize: '0.88rem', color: '#9CA3AF', lineHeight: 1.5 }}>
                  {topic.desc}
                </div>
              </div>
            ))}
          </div>
        </section>
      </main>

      {/* Footer */}
      <footer
        style={{
          borderTop: '1px solid rgba(255, 255, 255, 0.08)',
          padding: '20px clamp(16px, 5vw, 64px)',
          display: 'flex',
          flexWrap: 'wrap',
          justifyContent: 'space-between',
          alignItems: 'center',
          gap: '12px',
          fontSize: '0.85rem',
          color: '#9CA3AF'
        }}
      >
        <div>Urvah Dynamics Pvt Ltd</div>
        <div style={{ display: 'flex', alignItems: 'center', gap: '16px', flexWrap: 'wrap' }}>
          <button
            type="button"
            data-testid="intro-privacy-link"
            onClick={onOpenPrivacy}
            style={{
              background: 'none',
              border: 'none',
              color: '#D1D5DB',
              textDecoration: 'underline',
              cursor: 'pointer',
              fontSize: '0.85rem',
              padding: 0
            }}
          >
            {t('intro.privacyLink')}
          </button>
          <div style={{ display: 'flex', gap: '6px' }} role="group" aria-label="Language switcher">
            {['en', 'te', 'hi'].map((code) => (
              <button
                key={code}
                type="button"
                data-testid={`intro-lang-${code}`}
                onClick={() => setLanguage(code)}
                style={{
                  backgroundColor: language === code ? '#E09F3E' : 'transparent',
                  color: language === code ? '#0E1216' : '#D1D5DB',
                  border: '1px solid rgba(255,255,255,0.2)',
                  borderRadius: '6px',
                  padding: '4px 10px',
                  fontSize: '0.8rem',
                  fontWeight: 700,
                  textTransform: 'uppercase',
                  cursor: 'pointer'
                }}
              >
                {code}
              </button>
            ))}
          </div>
        </div>
      </footer>
    </div>
  )
}
