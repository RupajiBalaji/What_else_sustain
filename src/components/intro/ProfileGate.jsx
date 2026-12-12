import React, { useState } from 'react'
import { useLanguage } from '../../context/LanguageContext'
import {
  VALID_AGE_BANDS,
  VALID_FARMER_STATES,
  VALID_FARMER_CROPS,
  VALID_PLACE_TYPES,
  validateProfileForm,
  saveUserProfile,
  getOrCreateSessionId,
  logSessionEvent
} from '../../utils/profileStorage'

const VALID_INITIAL_ROLES = new Set(['farmer', 'student', 'citizen', 'homemaker'])

function resolveInitialRole(propRole) {
  if (VALID_INITIAL_ROLES.has(propRole)) return propRole
  try {
    const pending = sessionStorage.getItem('wes_pending_role')
    if (VALID_INITIAL_ROLES.has(pending)) {
      sessionStorage.removeItem('wes_pending_role')
      return pending
    }
  } catch {
    // Ignore storage error
  }
  return null
}

export default function ProfileGate({ initialRole, onBack, onComplete, onOpenPrivacy }) {
  const { language, setLanguage, t } = useLanguage()
  const [resolvedInitial] = useState(() => resolveInitialRole(initialRole))
  const [step, setStep] = useState(() => (resolvedInitial ? 2 : 1))
  const [role, setRole] = useState(() => resolvedInitial)
  const [form, setForm] = useState({
    state: 'Andhra Pradesh',
    crop: 'Paddy (Rice)',
    acres: 5,
    ageBand: '13_17',
    classCode: '',
    placeType: 'City',
    nickname: 'Guest',
    consentAccepted: false
  })
  const [errors, setErrors] = useState({})
  const [submitting, setSubmitting] = useState(false)

  const isUnder13 = (role === 'student' || role === 'citizen' || role === 'homemaker') && form.ageBand === 'under_13'

  const handleSelectRole = (chosenRole) => {
    setRole(chosenRole)
    setErrors({})
    setStep(2)
    logSessionEvent('role_selected', { role: chosenRole })
  }

  const handleSubmit = async (e) => {
    e.preventDefault()
    const check = validateProfileForm(role, form)
    if (!check.valid) {
      setErrors(check.errors)
      return
    }
    setSubmitting(true)
    const saved = saveUserProfile({
      role,
      ...form,
      language
    })
    if (!saved) {
      setErrors({ submit: 'Could not save your profile. Please check your entries and try again.' })
      return
    }

    const sessionId = getOrCreateSessionId()
    // Sync profile to backend (Under-13 sends no nickname or optional fields)
    try {
      await fetch('/api/sessions/profile', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          session_id: sessionId,
          role: saved.role,
          age_band: saved.ageBand,
          state: isUnder13 ? null : saved.state,
          place_type: isUnder13 ? null : saved.placeType,
          crop: isUnder13 ? null : saved.crop,
          acres: isUnder13 ? null : saved.acres,
          language: saved.language,
          class_code: isUnder13 ? null : saved.classCode,
          nickname: isUnder13 ? null : saved.nickname
        })
      })
    } catch {
      // Offline / non-blocking
    }

    logSessionEvent('game_started', { role: saved.role, age_band: saved.ageBand })
    setSubmitting(false)
    onComplete(saved)
  }

  const inputStyle = {
    width: '100%',
    padding: '10px 12px',
    borderRadius: '8px',
    border: '1px solid rgba(255, 255, 255, 0.18)',
    backgroundColor: '#0E1216',
    color: '#F3F4F6',
    fontSize: '0.95rem',
    boxSizing: 'border-box'
  }

  const labelStyle = {
    display: 'block',
    fontSize: '0.85rem',
    fontWeight: 700,
    color: '#D1D5DB',
    marginBottom: '6px'
  }

  return (
    <div
      data-testid="profile-gate"
      style={{
        minHeight: '100dvh',
        backgroundColor: '#0E1216',
        color: '#F3F4F6',
        fontFamily: 'system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif',
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        padding: 'clamp(16px, 4vw, 40px)',
        boxSizing: 'border-box'
      }}
    >
      <div style={{ width: '100%', maxWidth: '820px' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '24px' }}>
          <button
            type="button"
            data-testid="profile-back-button"
            onClick={() => (step === 2 ? setStep(1) : onBack())}
            style={{
              backgroundColor: 'transparent',
              color: '#D1D5DB',
              border: '1px solid rgba(255,255,255,0.2)',
              borderRadius: '8px',
              padding: '8px 14px',
              fontSize: '0.88rem',
              fontWeight: 600,
              cursor: 'pointer'
            }}
          >
            ← {t('profile.back')}
          </button>
          <div style={{ fontSize: '0.82rem', color: '#9CA3AF', fontWeight: 600 }}>
            {step === 1 ? '1 / 2' : '2 / 2'}
          </div>
        </div>

        {step === 1 ? (
          <div>
            <h1
              style={{
                margin: '0 0 8px 0',
                fontSize: 'clamp(1.5rem, 3.5vw, 2.2rem)',
                fontWeight: 800,
                color: '#FFFFFF'
              }}
            >
              {t('profile.whoAreYouTitle')}
            </h1>
            <p style={{ margin: '0 0 24px 0', color: '#9CA3AF', fontSize: '0.98rem' }}>
              {t('profile.whoAreYouSub')}
            </p>

            <div
              style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))',
                gap: '16px'
              }}
            >
              {[
                { id: 'farmer', title: t('profile.roleFarmer'), desc: t('profile.roleFarmerDesc') },
                { id: 'student', title: t('profile.roleStudent'), desc: t('profile.roleStudentDesc') },
                { id: 'homemaker', title: t('landing.pathHomemakerTitle'), desc: t('landing.pathHomemakerDesc') },
                { id: 'citizen', title: t('profile.roleCitizen'), desc: t('profile.roleCitizenDesc') }
              ].map((item) => (
                <button
                  key={item.id}
                  type="button"
                  data-testid={`role-card-${item.id}`}
                  onClick={() => handleSelectRole(item.id)}
                  style={{
                    backgroundColor: '#161C22',
                    border: '1px solid rgba(255, 255, 255, 0.14)',
                    borderRadius: '12px',
                    padding: '24px 20px',
                    textAlign: 'left',
                    cursor: 'pointer',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: '10px',
                    color: '#F3F4F6'
                  }}
                >
                  <div style={{ fontSize: '1.2rem', fontWeight: 800, color: '#E09F3E' }}>
                    {item.title}
                  </div>
                  <div style={{ fontSize: '0.92rem', color: '#D1D5DB', lineHeight: 1.5 }}>
                    {item.desc}
                  </div>
                </button>
              ))}
            </div>
          </div>
        ) : (
          <form
            onSubmit={handleSubmit}
            data-testid="profile-details-form"
            style={{
              backgroundColor: '#161C22',
              border: '1px solid rgba(255, 255, 255, 0.1)',
              borderRadius: '12px',
              padding: 'clamp(20px, 4vw, 32px)',
              display: 'flex',
              flexDirection: 'column',
              gap: '18px'
            }}
          >
            <h2 style={{ margin: 0, fontSize: '1.4rem', fontWeight: 800, color: '#FFFFFF' }}>
              {role === 'farmer'
                ? t('profile.roleFarmer')
                : role === 'student'
                  ? t('profile.roleStudent')
                  : role === 'homemaker'
                    ? t('landing.pathHomemakerTitle')
                    : t('profile.roleCitizen')}
            </h2>

            {role === 'farmer' && (
              <>
                <div>
                  <label htmlFor="profile-state" style={labelStyle}>{t('profile.stateLabel')}</label>
                  <select
                    id="profile-state"
                    data-testid="profile-state-select"
                    value={form.state}
                    onChange={(e) => setForm((p) => ({ ...p, state: e.target.value }))}
                    style={inputStyle}
                  >
                    {VALID_FARMER_STATES.map((st) => (
                      <option key={st} value={st}>{st}</option>
                    ))}
                  </select>
                </div>

                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: '14px' }}>
                  <div>
                    <label htmlFor="profile-crop" style={labelStyle}>{t('profile.cropLabel')}</label>
                    <select
                      id="profile-crop"
                      data-testid="profile-crop-select"
                      value={form.crop}
                      onChange={(e) => setForm((p) => ({ ...p, crop: e.target.value }))}
                      style={inputStyle}
                    >
                      {VALID_FARMER_CROPS.map((c) => (
                        <option key={c} value={c}>{c}</option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label htmlFor="profile-acres" style={labelStyle}>{t('profile.acresLabel')}</label>
                    <input
                      id="profile-acres"
                      data-testid="profile-acres-input"
                      type="number"
                      min={1}
                      max={500}
                      value={form.acres}
                      onChange={(e) => setForm((p) => ({ ...p, acres: e.target.value }))}
                      style={inputStyle}
                    />
                    {errors.acres && <div style={{ color: '#F87171', fontSize: '0.8rem', marginTop: '4px' }}>{errors.acres}</div>}
                  </div>
                </div>
              </>
            )}

            {(role === 'student' || role === 'citizen' || role === 'homemaker') && (
              <div>
                <label htmlFor="profile-age-band" style={labelStyle}>{t('profile.ageBandLabel')}</label>
                <select
                  id="profile-age-band"
                  data-testid="profile-age-select"
                  value={form.ageBand}
                  onChange={(e) => setForm((p) => ({ ...p, ageBand: e.target.value }))}
                  style={inputStyle}
                >
                  {VALID_AGE_BANDS.map((band) => (
                    <option key={band} value={band}>
                      {band === 'under_13' ? 'Under 13' : band === '13_17' ? '13-17' : band === '18_24' ? '18-24' : '25+'}
                    </option>
                  ))}
                </select>
                {isUnder13 && (
                  <div
                    data-testid="profile-under13-notice"
                    style={{ marginTop: '8px', fontSize: '0.84rem', color: '#E09F3E' }}
                  >
                    {t('profile.under13Notice')}
                  </div>
                )}
              </div>
            )}

            {role === 'student' && !isUnder13 && (
              <div>
                <label htmlFor="profile-class-code" style={labelStyle}>{t('profile.classCodeLabel')}</label>
                <input
                  id="profile-class-code"
                  data-testid="profile-class-code-input"
                  type="text"
                  maxLength={8}
                  placeholder="Optional (e.g. ECO101)"
                  value={form.classCode}
                  onChange={(e) => setForm((p) => ({ ...p, classCode: e.target.value.toUpperCase() }))}
                  style={inputStyle}
                />
              </div>
            )}

            {(role === 'citizen' || role === 'homemaker') && !isUnder13 && (
              <div>
                <label htmlFor="profile-place-type" style={labelStyle}>{t('profile.placeTypeLabel')}</label>
                <select
                  id="profile-place-type"
                  data-testid="profile-place-select"
                  value={form.placeType}
                  onChange={(e) => setForm((p) => ({ ...p, placeType: e.target.value }))}
                  style={inputStyle}
                >
                  {VALID_PLACE_TYPES.map((pt) => (
                    <option key={pt} value={pt}>{pt}</option>
                  ))}
                </select>
              </div>
            )}

            {!isUnder13 && (
              <div>
                <label htmlFor="profile-nickname" style={labelStyle}>{t('profile.nicknameLabel')}</label>
                <input
                  id="profile-nickname"
                  data-testid="profile-nickname-input"
                  type="text"
                  minLength={2}
                  maxLength={20}
                  value={form.nickname}
                  onChange={(e) => setForm((p) => ({ ...p, nickname: e.target.value }))}
                  style={inputStyle}
                />
                {errors.nickname && <div style={{ color: '#F87171', fontSize: '0.8rem', marginTop: '4px' }}>{errors.nickname}</div>}
              </div>
            )}

            <div>
              <label htmlFor="profile-language" style={labelStyle}>{t('profile.languageLabel')}</label>
              <select
                id="profile-language"
                data-testid="profile-language-select"
                value={language}
                onChange={(e) => setLanguage(e.target.value)}
                style={inputStyle}
              >
                <option value="en">English</option>
                <option value="te">తెలుగు (Telugu)</option>
                <option value="hi">हिन्दी (Hindi)</option>
              </select>
            </div>

            <div>
              <label style={{ display: 'flex', alignItems: 'flex-start', gap: '10px', cursor: 'pointer', fontSize: '0.86rem', color: '#D1D5DB', lineHeight: 1.45 }}>
                <input
                  type="checkbox"
                  data-testid="profile-consent-checkbox"
                  checked={form.consentAccepted}
                  onChange={(e) => setForm((p) => ({ ...p, consentAccepted: e.target.checked }))}
                  style={{ marginTop: '3px', width: '18px', height: '18px', accentColor: '#E09F3E' }}
                />
                <span>
                  {t('profile.consentPrefix')}{' '}
                  <button
                    type="button"
                    onClick={onOpenPrivacy}
                    style={{
                      background: 'none',
                      border: 'none',
                      color: '#E09F3E',
                      textDecoration: 'underline',
                      cursor: 'pointer',
                      padding: 0,
                      fontSize: '0.86rem'
                    }}
                  >
                    {t('intro.privacyLink')}
                  </button>
                </span>
              </label>
              {errors.consent && <div style={{ color: '#F87171', fontSize: '0.8rem', marginTop: '4px' }}>{errors.consent}</div>}
            </div>

            {(errors.submit || errors.role) && (
              <div
                role="alert"
                data-testid="profile-submit-error"
                style={{ color: '#F87171', fontSize: '0.85rem', fontWeight: 700 }}
              >
                {errors.submit || errors.role}
              </div>
            )}

            <button
              type="submit"
              disabled={submitting}
              data-testid="profile-submit-button"
              style={{
                backgroundColor: '#E09F3E',
                color: '#0E1216',
                border: 'none',
                borderRadius: '8px',
                padding: '14px 24px',
                fontSize: '1rem',
                fontWeight: 800,
                cursor: submitting ? 'wait' : 'pointer',
                marginTop: '6px'
              }}
            >
              {submitting ? '...' : t('profile.startSimulation')}
            </button>
          </form>
        )}
      </div>
    </div>
  )
}
