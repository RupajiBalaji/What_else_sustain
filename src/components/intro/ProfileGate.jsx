import LanguagePicker from '../LanguagePicker'
import { safeStorage } from '../../utils/safeStorage'
import { entryText, displayName, formMessage } from './entryText'
import React, { useState } from 'react'
import { useLanguage } from '../../context/LanguageContext'
import {
  VALID_AGE_BANDS,
  VALID_FARMER_STATES,
  VALID_FARMER_CROPS,
  VALID_PLACE_TYPES,
  validateProfileForm,
  normalizeProfile,
  saveUserProfile,
  getOrCreateSessionId,
  logSessionEvent
} from '../../utils/profileStorage'

const VALID_INITIAL_ROLES = new Set(['farmer', 'student', 'citizen', 'homemaker'])

const joinText = {
  en: ['Check the six-character code with your teacher.', 'Could not confirm your class. Retry or clear the code to play independently.', 'Checking class…', 'Clear code'],
  hi: ['शिक्षक से छह अक्षरों या अंकों वाला कोड जाँचें।', 'कक्षा की पुष्टि नहीं हुई। फिर कोशिश करें या अकेले खेलने के लिए कोड हटाएँ।', 'कक्षा की जाँच हो रही है…', 'कोड हटाएँ'],
  te: ['ఆరు అక్షరాలు లేదా అంకెల కోడ్‌ను మీ ఉపాధ్యాయుడితో సరిచూసుకోండి.', 'తరగతిని నిర్ధారించలేకపోయాం. మళ్లీ ప్రయత్నించండి లేదా ఒంటరిగా ఆడటానికి కోడ్ తీసివేయండి.', 'తరగతిని తనిఖీ చేస్తున్నాం…', 'కోడ్ తీసివేయండి']
}

export default function ProfileGate({ initialRole, draft, onSelectRole, onBack, onComplete, onOpenPrivacy }) {
  const { language, t } = useLanguage()
  const copy = entryText[language]
  const [resolvedInitial] = useState(() => VALID_INITIAL_ROLES.has(initialRole) ? initialRole : null)
  const [step, setStep] = useState(() => (resolvedInitial ? 2 : 1))
  const [role, setRole] = useState(() => resolvedInitial)
  const [form, setForm] = useState(() => draft?.form ?? {
    state: 'Andhra Pradesh',
    crop: 'Paddy (Rice)',
    acres: 5,
    ageBand: '13_17',
    classCode: resolvedInitial === 'student' ? (new URLSearchParams(location.search).get('class') || '').trim().toUpperCase() : '',
    placeType: 'City',
    nickname: 'Guest',
    consentAccepted: false
  })
  React.useEffect(() => { if (draft) draft.form = form }, [draft, form])
  const [errors, setErrors] = useState({})
  const [submitting, setSubmitting] = useState(false)
  const pending = React.useRef(null)
  const joinAttempt = React.useRef(null)
  React.useEffect(() => () => { pending.current?.abort(); pending.current = null }, [])
  const messages = joinText[language] || joinText.en
  const joinCode = role === 'student' && form.ageBand !== 'under_13' ? form.classCode.trim().toUpperCase() : ''

  const isUnder13 = (role === 'student' || role === 'citizen' || role === 'homemaker') && form.ageBand === 'under_13'

  const handleSelectRole = (chosenRole) => {
    setRole(chosenRole)
    setErrors({})
    if (onSelectRole) onSelectRole(chosenRole)
    else setStep(2)
    logSessionEvent('role_selected', { role: chosenRole })
  }

  const handleSubmit = async (e) => {
    e.preventDefault()
    const check = validateProfileForm(role, form)
    if (!check.valid) {
      setErrors(check.errors)
      return
    }
    if (submitting) return
    if (joinCode && !/^[A-Z0-9]{6}$/.test(joinCode)) {
      setErrors({ join: 0 })
      return
    }
    setErrors({})
    setSubmitting(true)
    const profile = { role, ...form, language }
    const saved = joinCode ? normalizeProfile(profile) : saveUserProfile(profile)
    if (!saved) {
      setSubmitting(false)
      setErrors({ submit: 'Could not save your profile. Please check your entries and try again.' })
      return
    }

    const changingClass = joinCode && safeStorage.getItem('wes_student_class_code') !== joinCode
    // A retry after a lost response must not add a second participant.
    if (changingClass && joinAttempt.current?.code !== joinCode) {
      const bytes = crypto.getRandomValues(new Uint8Array(16))
      joinAttempt.current = { code: joinCode, id: 'wes_' + Array.from(bytes, b => b.toString(16).padStart(2, '0')).join('') }
    }
    const sessionId = changingClass ? joinAttempt.current.id : getOrCreateSessionId()
    const controller = new AbortController()
    pending.current = controller
    const timeout = setTimeout(() => controller.abort(), 12000)
    // Sync profile to backend (Under-13 sends no nickname or optional fields)
    try {
      if (joinCode) {
        const res = await fetch('/api/classes/' + joinCode, { signal: controller.signal, cache: 'no-store' })
        if (!res.ok) throw new Error('Class unavailable')
        const result = await res.json()
        if (result.valid === false) {
          setErrors({ join: 0 })
          return
        }
        if (!result.valid || result.class_code !== joinCode) throw new Error('Unconfirmed class')
      }
      const response = await fetch('/api/sessions/profile', {
        signal: controller.signal,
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
      if (joinCode) {
        if (!response.ok) throw new Error('Profile unavailable')
        const result = await response.json()
        if (result.status !== 'saved' || result.session_id !== sessionId || controller.signal.aborted) throw new Error('Unconfirmed session')
        saveUserProfile(profile)
        if (changingClass) safeStorage.removeItem('wes_quiz_sessions_v1')
        safeStorage.setItem('wes_session_id', sessionId)
      }
    } catch {
      if (pending.current !== controller) return
      if (joinCode) {
        setErrors({ join: 1 })
        return
      }
    } finally {
      clearTimeout(timeout)
      pending.current = null
      setSubmitting(false)
    }

    logSessionEvent('game_started', { role: saved.role, age_band: saved.ageBand })
    onComplete(saved)
  }

  const inputStyle = {
    width: '100%',
    padding: '10px 12px', minHeight: '44px',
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
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '8px', marginBottom: '18px' }}>
          <button
            type="button"
            data-testid="profile-back-button"
            onClick={() => (step === 2 && !onSelectRole ? setStep(1) : onBack())}
            style={{
              backgroundColor: 'transparent',
              color: '#D1D5DB',
              border: '1px solid rgba(255,255,255,0.2)',
              borderRadius: '8px',
              padding: '8px 14px',
              fontSize: '1rem', minHeight: '44px',
              fontWeight: 600,
              cursor: 'pointer'
            }}
          >
            ← {t('profile.back')}
          </button>
          <div style={{ fontSize: '0.82rem', color: '#9CA3AF', fontWeight: 600 }}>
            {step === 1 ? '1 / 2' : '2 / 2'}
          </div>
          <LanguagePicker id="profile-language" testId="profile-language-select" />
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
              {copy.role}
            </p>

            <div
              style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 300px), 1fr))',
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
                    padding: '16px 18px',
                    textAlign: 'left',
                    cursor: 'pointer',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: '5px',
                    color: '#F3F4F6'
                  }}
                >
                  <div style={{ fontSize: '1.2rem', fontWeight: 800, color: '#E09F3E' }}>
                    {item.title}
                  </div>
                  <div style={{ fontSize: '1rem', color: '#D1D5DB', lineHeight: 1.5 }}>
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
                      <option key={st} value={st}>{displayName(st, language)}</option>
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
                        <option key={c} value={c}>{displayName(c, language)}</option>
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
                    {errors.acres && <div role="alert" style={{ color: '#F87171', fontSize: '0.8rem', marginTop: '4px' }}>{formMessage(errors, 'acres', language)}</div>}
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
                  disabled={submitting}
                  onChange={(e) => { setErrors({}); setForm((p) => ({ ...p, ageBand: e.target.value })) }}
                  style={inputStyle}
                >
                  {VALID_AGE_BANDS.map((band) => (
                    <option key={band} value={band}>
                      {band === 'under_13' ? displayName('Under 13', language) : band === '13_17' ? '13-17' : band === '18_24' ? '18-24' : '25+'}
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
                    disabled={submitting}
                    aria-invalid={errors.join != null}
                  placeholder="ECO101"
                  value={form.classCode}
                    onChange={(e) => { setErrors({}); setForm((p) => ({ ...p, classCode: e.target.value.toUpperCase() })) }}
                  style={inputStyle}
                />
                  {submitting && joinCode && <p role="status">{messages[2]}</p>}
                  {errors.join != null && <div role="alert" style={{color:'#ffd08b', marginTop:8}}>
                    {messages[errors.join]}
                    <button type="button" style={{display:'block', minHeight:44, color:'inherit', textDecoration:'underline'}}
                      onClick={() => { setForm(p => ({...p, classCode:''})); setErrors({}) }}>{messages[3]}</button>
                  </div>}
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
                    <option key={pt} value={pt}>{displayName(pt, language)}</option>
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
                {errors.nickname && <div role="alert" style={{ color: '#F87171', fontSize: '0.8rem', marginTop: '4px' }}>{formMessage(errors, 'nickname', language)}</div>}
              </div>
            )}



            <div>
              <label style={{ display: 'flex', alignItems: 'flex-start', gap: '10px', cursor: 'pointer', fontSize: '1rem', color: '#D1D5DB', lineHeight: 1.45 }}>
                <input
                  type="checkbox"
                  data-testid="profile-consent-checkbox"
                    disabled={submitting}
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
                      fontSize: '1rem'
                    }}
                  >
                    {t('intro.privacyLink')}
                  </button>
                </span>
              </label>
              {errors.consent && <div role="alert" style={{ color: '#F87171', fontSize: '0.8rem', marginTop: '4px' }}>{formMessage(errors, 'consent', language)}</div>}
            </div>

            {(errors.submit || errors.role) && (
              <div
                role="alert"
                data-testid="profile-submit-error"
                style={{ color: '#F87171', fontSize: '0.85rem', fontWeight: 700 }}
              >
                {formMessage(errors, errors.submit ? 'submit' : 'role', language)}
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
              {submitting ? '...' : copy.start}
            </button>
          </form>
        )}
      </div>
    </div>
  )
}
