import React, { useState, useEffect } from 'react'
import { useLanguage } from '../../context/LanguageContext'
import scenariosData from '../../data/scenarios.json'
import { safeStorage } from '../../utils/safeStorage'
import {
  loadUserProfile,
  saveUserProfile,
  VALID_FARMER_STATES,
  VALID_FARMER_CROPS,
} from '../../utils/profileStorage'
import { SproutMarkIcon, PathRoleIcon } from './LandingIcons'
import './landing.css'
import './mode-choice.css'

const SUSTAINABILITY_TIPS = [
  {
    text: 'Mulching with paddy straw retains 15–25% more soil moisture during early crop growth.',
    source: 'NPMCR',
  },
  {
    text: 'Happy Seeder sows wheat directly into standing stubble with zero burning.',
    source: 'ICAR / IARI',
  },
  {
    text: 'Baling straw can earn farmers up to ₹3,000/acre while supplying biomass fuel.',
    source: 'game estimate',
  },
  {
    text: 'Bio-decomposer sprays convert stubble into organic compost in 20–25 days.',
    source: 'IARI / ICAR',
  },
  {
    text: 'Open burning destroys essential nitrogen, phosphorus, and friendly earthworms.',
    source: 'NPMCR',
  },
]

function detectLowEndDevice() {
  if (typeof navigator === 'undefined') return false
  const mem = navigator.deviceMemory
  const cores = navigator.hardwareConcurrency
  if (typeof mem === 'number' && mem <= 2) return true
  if (typeof cores === 'number' && cores <= 2) return true
  return false
}

function Cube3DIcon() {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M12 2 20 6.5v11L12 22l-8-4.5v-11L12 2Z" />
      <path d="M12 22V12" />
      <path d="m20 6.5-8 5.5-8-5.5" />
    </svg>
  )
}

function Layers2DIcon() {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="m12 3 9 4.5-9 4.5-9-4.5L12 3Z" />
      <path d="m3 12 9 4.5 9-4.5" />
      <path d="m3 16.5 9 4.5 9-4.5" />
    </svg>
  )
}

function readInitialFarmConfig(propConfig) {
  if (propConfig && propConfig.state) return propConfig
  const profile = loadUserProfile()
  return {
    state: profile?.state || 'Punjab',
    acres: Number(profile?.acres) || 5,
    crop: profile?.crop || 'Paddy (Rice)',
  }
}

export default function ModeChoice({
  onStart3D,
  onSwitchToLite,
  onChangeRole,
  farmConfig: propFarmConfig,
  setFarmConfig: propSetFarmConfig,
  scenarioData,
  isReady = true,
  actualProgress = 100,
}) {
  const { language, setLanguage, t } = useLanguage()
  const [profile] = useState(() => loadUserProfile())
  const [localFarmConfig, setLocalFarmConfig] = useState(() => readInitialFarmConfig(propFarmConfig))
  const [showFarmModal, setShowFarmModal] = useState(false)
  const [draftFarm, setDraftFarm] = useState(localFarmConfig)
  const [tipIndex, setTipIndex] = useState(0)
  const [classCode, setClassCode] = useState(() => {
    try {
      return safeStorage.getItem('wes_student_class_code') || ''
    } catch {
      return ''
    }
  })
  const [classStatus, setClassStatus] = useState(null)

  const farmConfig = propFarmConfig || localFarmConfig
  const activeRole = profile?.role || 'farmer'
  const [isLowEndDevice] = useState(() => detectLowEndDevice())
  const recommendedMode = isLowEndDevice ? 'lite' : '3d'

  useEffect(() => {
    if (typeof document !== 'undefined') {
      document.documentElement.lang = language
    }
  }, [language])

  useEffect(() => {
    const timer = setInterval(() => {
      setTipIndex((prev) => (prev + 1) % SUSTAINABILITY_TIPS.length)
    }, 5000)
    return () => clearInterval(timer)
  }, [])

  const handleClassCodeChange = async (val) => {
    const clean = val.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 8)
    setClassCode(clean)
    if (clean.length >= 4) {
      try {
        const res = await fetch(`/api/classes/${clean}`)
        if (res.ok) {
          const data = await res.json()
          if (data.valid) {
            setClassStatus({ valid: true, name: data.name })
            safeStorage.setItem('wes_student_class_code', clean)
            return
          }
        }
      } catch {
        // Offline fallback
      }
      setClassStatus({ valid: false, message: t('modechoice.classCodeNotFound') })
    } else {
      setClassStatus(null)
      if (!clean) safeStorage.removeItem('wes_student_class_code')
    }
  }

  const handleSaveFarm = (e) => {
    e.preventDefault()
    const next = {
      state: draftFarm.state || 'Punjab',
      acres: Math.max(1, Math.min(200, Number(draftFarm.acres) || 5)),
      crop: draftFarm.crop || 'Paddy (Rice)',
    }
    setLocalFarmConfig(next)
    propSetFarmConfig?.(next)
    try {
      const existing = loadUserProfile() || { role: activeRole }
      saveUserProfile({ ...existing, ...next })
      safeStorage.setItem('wes_farm_config', JSON.stringify(next))
    } catch {
      // Safe fallback
    }
    setShowFarmModal(false)
  }

  const roleLabelMap = {
    farmer: t('profile.roleFarmer'),
    student: t('profile.roleStudent'),
    citizen: t('profile.roleCitizen'),
  }

  const activeTip = SUSTAINABILITY_TIPS[tipIndex]

  return (
    <div data-testid="mode-choice-page" className="l1-root l2-page">
      <div className="l1-container">
        <header className="l2-header-bar">
          <div style={{ display: 'flex', alignItems: 'center', gap: '12px', flexWrap: 'wrap' }}>
            <span className="l1-wordmark">
              <SproutMarkIcon />
              <span>What Else Sustain</span>
            </span>

            <div className="l2-role-pill" data-testid="mode-choice-role-pill">
              <PathRoleIcon roleId={activeRole} />
              <span>
                {t('modechoice.roleLabel')}: <strong>{roleLabelMap[activeRole] || activeRole}</strong>
              </span>
              {onChangeRole && (
                <button
                  type="button"
                  data-testid="mode-choice-change-role"
                  className="l2-change-btn"
                  onClick={onChangeRole}
                >
                  {t('modechoice.changeRole')}
                </button>
              )}
            </div>
          </div>

          <div>
            <label htmlFor="l2-lang-select" className="l1-skip-link">
              Language
            </label>
            <select
              id="l2-lang-select"
              aria-label="Language"
              data-testid="mode-choice-lang-select"
              className="l1-lang-select"
              value={language}
              onChange={(e) => setLanguage(e.target.value)}
            >
              <option value="en">EN</option>
              <option value="te">తెలుగు</option>
              <option value="hi">हिन्दी</option>
            </select>
          </div>
        </header>

        <main>
          <div className="l2-title-block">
            <h1 data-testid="mode-choice-heading" className="l2-h1">
              {t('modechoice.heading')}
            </h1>
            <p className="l2-subline">{t('modechoice.subline')}</p>
          </div>

          <div className="l2-cards-grid">
            {/* Card 1: 3D Experience */}
            <section
              aria-labelledby="card-3d-heading"
              data-testid="mode-choice-card-3d"
              className={`l2-card ${recommendedMode === '3d' ? 'l2-card-recommended' : ''}`}
            >
              <div>
                <div className="l2-card-header">
                  <div className="l2-card-title-row">
                    <span className="l1-icon-box">
                      <Cube3DIcon />
                    </span>
                    <h2 id="card-3d-heading" className="l1-h3">
                      {t('modechoice.card3dTitle')}
                    </h2>
                  </div>
                  {recommendedMode === '3d' && (
                    <span data-testid="mode-choice-recommended-badge" className="l1-badge l1-badge-playable">
                      {t('modechoice.recommendedBadge')}
                    </span>
                  )}
                </div>

                <p className="l1-card-text" style={{ marginTop: '10px' }}>
                  {t('modechoice.card3dDesc')}
                </p>
                <p className="l2-hint">{t('modechoice.card3dHint')}</p>
                {isLowEndDevice && (
                  <p data-testid="mode-choice-slow-device-hint" className="l2-hint" style={{ color: 'var(--l1-amber)' }}>
                    {t('modechoice.slowDeviceHint')}
                  </p>
                )}

                <div className="l2-farm-chip" style={{ marginTop: '12px' }}>
                  <span>
                    {farmConfig?.state || 'Punjab'} · {farmConfig?.acres || 5} Acres {farmConfig?.crop || 'Paddy (Rice)'}
                  </span>
                  <button
                    type="button"
                    data-testid="open-your-farm-button"
                    className="l2-change-btn"
                    onClick={() => {
                      setDraftFarm(farmConfig)
                      setShowFarmModal(true)
                    }}
                  >
                    {t('modechoice.editFarm')}
                  </button>
                </div>

                {scenarioData?.introStory && (
                  <div data-testid="season-intro-story" className="l2-story-box" style={{ marginTop: '10px' }}>
                    {scenarioData.introStory}
                  </div>
                )}

                {!isReady && (
                  <div className="l2-progress-wrap" style={{ marginTop: '12px' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                      <span>{t('modechoice.loading3d')}</span>
                      <span>{actualProgress}%</span>
                    </div>
                    <div className="l2-progress-track">
                      <div className="l2-progress-fill" style={{ width: `${actualProgress}%` }} />
                    </div>
                  </div>
                )}
              </div>

              <div className="l2-actions">
                <button
                  type="button"
                  data-testid="start-quick-play-button"
                  data-legacy-id="start-3d-button"
                  id="start-quick-play-btn"
                  disabled={!isReady}
                  className="l1-btn l1-btn-primary"
                  onClick={() => onStart3D?.('decision')}
                >
                  {t('modechoice.quickPlayBtn')}
                </button>
                <button
                  type="button"
                  data-testid="start-full-season-button"
                  disabled={!isReady}
                  className="l1-btn l1-btn-secondary"
                  onClick={() => onStart3D?.('sowing')}
                >
                  {t('modechoice.fullSeasonBtn')}
                </button>
              </div>
            </section>

            {/* Card 2: Lightweight Mode */}
            <section
              aria-labelledby="card-lite-heading"
              data-testid="mode-choice-card-lite"
              className={`l2-card ${recommendedMode === 'lite' ? 'l2-card-recommended' : ''}`}
            >
              <div>
                <div className="l2-card-header">
                  <div className="l2-card-title-row">
                    <span className="l1-icon-box">
                      <Layers2DIcon />
                    </span>
                    <h2 id="card-lite-heading" className="l1-h3">
                      {t('modechoice.cardLiteTitle')}
                    </h2>
                  </div>
                  {recommendedMode === 'lite' && (
                    <span data-testid="mode-choice-recommended-badge" className="l1-badge l1-badge-playable">
                      {t('modechoice.recommendedBadge')}
                    </span>
                  )}
                </div>

                <p className="l1-card-text" style={{ marginTop: '10px' }}>
                  {t('modechoice.cardLiteDesc')}
                </p>

                <div style={{ marginTop: '14px' }}>
                  <div className="l1-area-heading">{t('modechoice.cardLiteListTitle')}</div>
                  <ul className="l2-challenge-list" data-testid="mode-choice-2d-challenges">
                    {scenariosData.map((s) => (
                      <li key={s.id} data-testid={`mode-choice-2d-item-${s.id}`}>
                        {s.title?.[language] || s.title?.en || s.id}
                      </li>
                    ))}
                  </ul>
                </div>
              </div>

              <div className="l2-actions">
                <button
                  type="button"
                  data-testid="switch-to-lite-button"
                  className="l1-btn l1-btn-primary"
                  onClick={onSwitchToLite}
                >
                  {t('modechoice.liteBtn')}
                </button>

                <div>
                  <label htmlFor="mode-choice-class-code" className="l1-skip-link">
                    {t('modechoice.classCodePlaceholder')}
                  </label>
                  <input
                    id="mode-choice-class-code"
                    type="text"
                    data-testid="student-class-code-input"
                    className="l2-input"
                    placeholder={t('modechoice.classCodePlaceholder')}
                    value={classCode}
                    onChange={(e) => handleClassCodeChange(e.target.value)}
                    maxLength={8}
                  />
                  {classStatus && (
                    <div
                      data-testid="class-code-feedback"
                      style={{
                        marginTop: '6px',
                        fontSize: '0.78rem',
                        fontWeight: 700,
                        color: classStatus.valid ? 'var(--l1-green)' : '#f28b82',
                      }}
                    >
                      {classStatus.valid ? `${t('modechoice.classCodeJoined')} ${classStatus.name}` : classStatus.message}
                    </div>
                  )}
                </div>
              </div>
            </section>
          </div>

          <footer className="l2-tip-footnote" data-testid="mode-choice-tip">
            <span>{activeTip.text}</span>
            <span>
              {t('modechoice.sourcePrefix')} {activeTip.source}
            </span>
          </footer>
        </main>
      </div>

      {showFarmModal && (
        <div className="l2-modal-backdrop" role="dialog" aria-modal="true" aria-labelledby="l2-farm-modal-title">
          <form className="l2-modal" onSubmit={handleSaveFarm}>
            <h2 id="l2-farm-modal-title" className="l1-h3">
              {t('modechoice.editFarm')}
            </h2>

            <div className="l2-field">
              <label htmlFor="l2-farm-state">{t('modechoice.stateLabel')}</label>
              <select
                id="l2-farm-state"
                value={draftFarm.state}
                onChange={(e) => setDraftFarm((p) => ({ ...p, state: e.target.value }))}
              >
                {VALID_FARMER_STATES.map((st) => (
                  <option key={st} value={st}>
                    {st}
                  </option>
                ))}
              </select>
            </div>

            <div className="l2-field">
              <label htmlFor="l2-farm-crop">{t('modechoice.cropLabel')}</label>
              <select
                id="l2-farm-crop"
                value={draftFarm.crop}
                onChange={(e) => setDraftFarm((p) => ({ ...p, crop: e.target.value }))}
              >
                {VALID_FARMER_CROPS.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>

            <div className="l2-field">
              <label htmlFor="l2-farm-acres">{t('modechoice.acresLabel')}</label>
              <input
                id="l2-farm-acres"
                type="number"
                min={1}
                max={200}
                value={draftFarm.acres}
                onChange={(e) => setDraftFarm((p) => ({ ...p, acres: e.target.value }))}
              />
            </div>

            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '10px', marginTop: '6px' }}>
              <button
                type="button"
                className="l1-btn l1-btn-secondary"
                onClick={() => setShowFarmModal(false)}
              >
                {t('modechoice.cancel')}
              </button>
              <button type="submit" className="l1-btn l1-btn-primary">
                {t('modechoice.saveFarm')}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  )
}
