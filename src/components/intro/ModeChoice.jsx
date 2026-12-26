import PassportButton from '../PassportButton'
import { futureText } from '../../game3d/components/futureText'
import FarmDialog from '../FarmDialog'
import PageLinks from '../PageLinks'
import LanguagePicker from '../LanguagePicker'
import { entryText, displayName } from './entryText'
import { lazy, Suspense, useState, useEffect, useRef } from 'react'
import { useLanguage } from '../../context/LanguageContext'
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


const VillageFutures = lazy(() => import('../../game3d/components/VillageFutures'))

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
  onChangeRole, onHome, onBack,
  farmConfig: propFarmConfig,
  setFarmConfig: propSetFarmConfig,
  scenarioData,
  isReady = true,
  actualProgress = 100,
}) {
  const { language, t } = useLanguage()
  const copy = entryText[language]
  const [profile] = useState(() => loadUserProfile())
  const [localFarmConfig, setLocalFarmConfig] = useState(() => readInitialFarmConfig(propFarmConfig))
  const [showFutures, setShowFutures] = useState(false)
  const [showFarmModal, setShowFarmModal] = useState(false)
  const [draftFarm, setDraftFarm] = useState(localFarmConfig)
  const [classCode, setClassCode] = useState(() => {
    try {
      return safeStorage.getItem('wes_student_class_code') || ''
    } catch {
      return ''
    }
  })
  const [classStatus, setClassStatus] = useState(null)

  const farmConfig = propFarmConfig || localFarmConfig
  const modelLimit = {
    en: 'For larger fields, the game estimates costs for 20 acres.',
    te: 'పెద్ద పొలాలకు ఆటలో 20 ఎకరాల ఖర్చును అంచనా వేస్తాం.',
    hi: 'बड़े खेतों के लिए खेल में 20 एकड़ की लागत का अनुमान दिखता है।'
  }[language]
  const startFarm = mode => {
    safeStorage.setItem('wes_farm_config', JSON.stringify(farmConfig))
    onStart3D?.(mode)
  }
  const activeRole = profile?.role || 'farmer'
  const [isLowEndDevice] = useState(() => detectLowEndDevice())
  const recommendedMode = isLowEndDevice ? 'lite' : '3d'

  useEffect(() => {
    if (typeof document !== 'undefined') {
      document.documentElement.lang = language
    }
  }, [language])



  const pendingClass = useRef(null)
  useEffect(() => () => pendingClass.current?.abort(), [])

  const handleClassCodeChange = async (val) => {
    const clean = val.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 8)
    if (clean === classCode) return
    pendingClass.current?.abort()
    setClassCode(clean)
    setClassStatus(null)
    // Switching or clearing a code must never move past scores to another class.
    if (safeStorage.getItem('wes_student_class_code')) {
      safeStorage.removeItem('wes_student_class_code')
      safeStorage.removeItem('wes_session_id')
      safeStorage.removeItem('wes_quiz_sessions_v1')
      if (profile?.role === 'student') saveUserProfile({ ...profile, classCode: null })
    }
    if (clean.length < 4) return
    const request = new AbortController()
    pendingClass.current = request
    const timeout = setTimeout(() => {
      request.abort()
      setClassStatus({ unavailable: true })
    }, 8000)
    request.signal.addEventListener('abort', () => clearTimeout(timeout), { once: true })
    setClassStatus({ pending: true })
    try {
      const res = await fetch('/api/classes/' + clean, { signal: request.signal })
      const data = res.ok ? await res.json() : null
      if (request.signal.aborted) return
      if (data?.valid) {
        const joined = await fetch('/api/sessions', {
          method: 'POST', signal: request.signal,
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            class_code: clean,
            student_age_band: profile?.role === 'student' ? profile.ageBand : undefined
          })
        })
        const session = joined.ok ? await joined.json() : null
        if (request.signal.aborted) return
        if (session?.class_code !== clean || !session.session_id) {
          setClassStatus({ unavailable: true })
          return
        }
        safeStorage.setItem('wes_session_id', session.session_id)
        safeStorage.removeItem('wes_quiz_sessions_v1')
        if (profile?.role === 'student') saveUserProfile({ ...profile, classCode: clean })
        setClassStatus({ valid: true, name: data.name })
        safeStorage.setItem('wes_student_class_code', clean)
        return
      }
      setClassStatus({ unavailable: res.status >= 500 })
    } catch {
      if (!request.signal.aborted) setClassStatus({ unavailable: true })
    } finally {
      clearTimeout(timeout)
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
    homemaker: t('landing.pathHomemakerTitle'),
    student: t('profile.roleStudent'),
    citizen: t('profile.roleCitizen'),
  }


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

          <div style={{ display: "flex", flexWrap: "wrap", gap: 10 }}>
            <PageLinks onHome={onHome} onBack={onBack} />
            <LanguagePicker id="l2-lang-select" testId="mode-choice-lang-select" />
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
                  {copy.choose}
                </p>
                <p className="l2-hint">{t('modechoice.card3dHint')}</p>
                {isLowEndDevice && (
                  <p data-testid="mode-choice-slow-device-hint" className="l2-hint" style={{ color: 'var(--l1-amber)' }}>
                    {t('modechoice.slowDeviceHint')}
                  </p>
                )}

                <div className="l2-farm-chip" style={{ marginTop: '12px' }}>
                  <span>
                    {displayName(farmConfig?.state || 'Punjab', language)} · {farmConfig?.acres || 5} {t('modechoice.acresLabel')} · {displayName(farmConfig?.crop || 'Paddy (Rice)', language)}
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

                {Number(farmConfig.acres) > 20 && <p className="l2-hint">{modelLimit}</p>}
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
                  onClick={() => startFarm('decision')}
                >
                  {copy.quick}
                </button>
                <button
                  type="button"
                  data-testid="start-full-season-button"
                  disabled={!isReady}
                  className="l1-btn l1-btn-secondary"
                  onClick={() => startFarm('sowing')}
                >
                  {copy.full}
                </button>
                <button type="button" data-testid="preview-futures" aria-haspopup="dialog"
                  className="l1-btn l1-btn-secondary" onClick={() => setShowFutures(true)}>
                  {futureText[language].title} →
                </button>
                <PassportButton />
              </div>
            </section>

            {/* Card 2: Everyday Mini-Simulations (Hub) */}
            <section
              aria-labelledby="card-hub-heading"
              data-testid="mode-choice-card-hub"
              className={`l2-card ${recommendedMode === 'lite' ? 'l2-card-recommended' : ''}`}
            >
              <div>
                <div className="l2-card-header">
                  <div className="l2-card-title-row">
                    <span className="l1-icon-box">
                      <Layers2DIcon />
                    </span>
                    <h2 id="card-hub-heading" className="l1-h3">
                      {copy.mini}
                    </h2>
                  </div>
                  {recommendedMode === 'lite' && (
                    <span data-testid="mode-choice-recommended-badge" className="l1-badge l1-badge-playable">
                      {t('modechoice.recommendedBadge')}
                    </span>
                  )}
                </div>

                <p className="l1-card-text" style={{ marginTop: '10px' }}>
                  {copy.about}
                </p>
              </div>

              <div className="l2-actions">
                <button
                  type="button"
                  data-testid="open-minisim-hub-button"
                  className="l1-btn l1-btn-secondary"
                  onClick={onSwitchToLite}
                >
                  {copy.open}
                </button>

                <div>
                  <label htmlFor="mode-choice-class-code" className="l1-skip-link">
                    {t('modechoice.classCodePlaceholder')}
                  </label>
                  <input
                    disabled={profile?.ageBand === 'under_13'}
                    id="mode-choice-class-code"
                    type="text"
                    data-testid="student-class-code-input"
                    className="l2-input"
                    placeholder={t('modechoice.classCodePlaceholder')}
                    aria-describedby={classStatus ? 'class-feedback' : undefined}
                    aria-invalid={classStatus && !classStatus.pending && !classStatus.valid && !classStatus.unavailable || undefined}
                    value={classCode}
                    onChange={(e) => handleClassCodeChange(e.target.value)}
                    maxLength={8}
                  />
                  {classStatus && (
                    <div
                      data-testid="class-code-feedback" id="class-feedback" role="status"
                      style={{
                        marginTop: '6px',
                        fontSize: '0.78rem',
                        fontWeight: 700,
                        color: classStatus.pending ? 'var(--l1-text)' : classStatus.valid ? 'var(--l1-green)' : '#f28b82',
                      }}
                    >
                      {classStatus.valid ? `${t('modechoice.classCodeJoined')} ${classStatus.name}` : classStatus.pending
                          ? { en: 'Checking code…', te: 'కోడ్ తనిఖీ చేస్తున్నాం…', hi: 'कोड जाँच रहे हैं…' }[language]
                          : classStatus.unavailable
                            ? { en: 'Unable to check the code. Check your connection and try again.', te: 'కోడ్ తనిఖీ కాలేదు. కనెక్షన్ చూసి మళ్లీ ప్రయత్నించండి.', hi: 'कोड जाँचा नहीं जा सका। कनेक्शन जाँचकर फिर कोशिश करें।' }[language]
                            : t('modechoice.classCodeNotFound')}
                    </div>
                  )}
                </div>
              </div>
            </section>
          </div>

          <footer className="l2-tip-footnote" data-testid="mode-choice-tip">
            {copy.tip}
          </footer>
        </main>
      </div>

      {showFutures && <Suspense fallback={<span role="status">{futureText[language].open}…</span>}>
        <VillageFutures acres={farmConfig.acres} onClose={() => setShowFutures(false)} />
      </Suspense>}
      {showFarmModal && (
        <FarmDialog onClose={() => setShowFarmModal(false)} className="l2-modal-backdrop" role="dialog" aria-modal="true" aria-labelledby="l2-farm-modal-title">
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
                  <option key={displayName(st, language)} value={st}>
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
                  <option key={displayName(c, language)} value={c}>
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
        </FarmDialog>
      )}
    </div>
  )
}
