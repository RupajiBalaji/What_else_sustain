import CommunityButton from './CommunityButton'
import { safeStorage } from '../utils/safeStorage'
import PassportButton from '../components/PassportButton'
import PageLinks from '../components/PageLinks'
import LanguagePicker from '../components/LanguagePicker'
import { entryText } from '../components/intro/entryText'
import React, { useEffect } from 'react'
import { useLanguage } from '../context/LanguageContext'
import { getMistakes } from '../content/index.js'
import { getRoleRewards, rankLabel } from './rewards.js'
import { SproutMarkIcon, PathRoleIcon } from '../components/intro/LandingIcons'
import '../components/intro/landing.css'
import '../components/intro/mode-choice.css'
import './hub.css'

function CompassIcon() {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <circle cx="12" cy="12" r="9" />
      <polygon points="16.24 7.76 14.12 14.12 7.76 16.24 9.88 9.88 16.24 7.76" />
    </svg>
  )
}

function FarmCubeIcon() {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M12 2 20 6.5v11L12 22l-8-4.5v-11L12 2Z" />
      <path d="M12 22V12" />
      <path d="m20 6.5-8 5.5-8-5.5" />
    </svg>
  )
}

function ListIcon() {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M8 6h13" />
      <path d="M8 12h13" />
      <path d="M8 18h13" />
      <path d="M3 6h.01" />
      <path d="M3 12h.01" />
      <path d="M3 18h.01" />
    </svg>
  )
}

export default function Hub({
  role = 'citizen',
  onChangeRole, onHome, onBack,
  onOpenFinder,
  onOpenFarmSim,
  onOpenMistake,
}) {
  const { language, t } = useLanguage()
  const copy = entryText[language]
  const classCode = role === 'student' && safeStorage.getItem('wes_student_class_code')
  const mistakes = getMistakes()
  const isFarmer = role === 'farmer'
  const rewards = getRoleRewards(role)

  useEffect(() => {
    if (typeof document !== 'undefined') {
      document.documentElement.lang = language
    }
  }, [language])

  const roleLabels = {
    farmer: t('profile.roleFarmer'),
    student: t('profile.roleStudent'),
    homemaker: t('landing.pathHomemakerTitle'),
    citizen: t('profile.roleCitizen'),
  }

  const finderCard = (
    <section
      key="finder"
      aria-labelledby="hub-finder-heading"
      data-testid="hub-card-finder"
      className={`hub-action-card ${!isFarmer ? 'hub-recommended' : ''}`}
    >
      <div>
        <div className="l2-card-header">
          <div className="l2-card-title-row">
            <span className="l1-icon-box">
              <CompassIcon />
            </span>
            <h2 id="hub-finder-heading" className="l1-h3">
              {t('hub.finderTitle')}
            </h2>
          </div>
          {!isFarmer && (
            <span className="l1-badge l1-badge-playable">{t('hub.recommended')}</span>
          )}
        </div>
        <p className="l1-card-text" style={{ marginTop: '10px' }}>
          {t('hub.finderDesc')}
        </p>
      </div>
      <div>
        <button
          type="button"
          data-testid="hub-open-finder-button"
          className="l1-btn l1-btn-primary"
          onClick={onOpenFinder}
        >
          {t('hub.finderCta')}
        </button>
      </div>
    </section>
  )

  const farmCard = (
    <section
      key="farm"
      aria-labelledby="hub-farm-heading"
      data-testid="hub-card-farm"
      className={`hub-action-card ${isFarmer ? 'hub-recommended' : ''}`}
    >
      <div>
        <div className="l2-card-header">
          <div className="l2-card-title-row">
            <span className="l1-icon-box">
              <FarmCubeIcon />
            </span>
            <h2 id="hub-farm-heading" className="l1-h3">
              {t('hub.farmTitle')}
            </h2>
          </div>
          {isFarmer && (
            <span className="l1-badge l1-badge-playable">{t('hub.recommended')}</span>
          )}
        </div>
        <p className="l1-card-text" style={{ marginTop: '10px' }}>
          {t('hub.farmDesc')}
        </p>
      </div>
      <div>
        <button
          type="button"
          data-testid="hub-open-farm-button"
          className="l1-btn l1-btn-primary"
          onClick={onOpenFarmSim}
        >
          {t('hub.farmCta')}
        </button>
      </div>
    </section>
  )

  const orderedCards = isFarmer ? [farmCard, finderCard] : [finderCard, farmCard]

  const getTierTag = (tier) => {
    if (tier === '3d') return t('hub.tag3d')
    if (tier === 'mini') return t('hub.tagMini')
    return t('hub.tagCard')
  }

  return (
    <div data-testid="hub-page" className="l1-root hub-page">
      <div className="l1-container">
        <header className="l2-header-bar">
          <div style={{ display: 'flex', alignItems: 'center', gap: '12px', flexWrap: 'wrap' }}>
            <span className="l1-wordmark">
              <SproutMarkIcon />
              <span>What Else Sustain</span>
            </span>

            <div className="l2-role-pill" data-testid="hub-role-pill">
              <PathRoleIcon roleId={role} />
              <span>
                {t('modechoice.roleLabel')}: <strong>{roleLabels[role] || role}</strong>
              </span>
              {onChangeRole && (
                <button
                  type="button"
                  data-testid="hub-change-role"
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
            <LanguagePicker id="hub-lang-select" testId="hub-lang-select" />
          </div>
        </header>

        <main>
          <div className="l2-title-block">
            {classCode && <p data-testid="student-class-badge" style={{color:'#ace1b9',fontWeight:700}}>
              {{ en:'Class', hi:'कक्षा', te:'తరగతి' }[language]} · {classCode}
            </p>}
            <h1 data-testid="hub-heading" className="l2-h1">
              {t('hub.heading')}
            </h1>
            <p className="l2-subline">{t('hub.subline')}</p>
            <p className="l1-card-text" data-testid="hub-rewards-summary" style={{ marginTop: '8px' }}>
              {rankLabel(rewards.rank, language)} · {rewards.xp} XP · {copy.pledges} {rewards.pledgedIds.length}
            </p>
            <div style={{display:'flex', flexWrap:'wrap', gap:8, justifyContent:'center', marginTop:12}}>
              <PassportButton role={role} onOpenMistake={onOpenMistake} onOpenFarmSim={onOpenFarmSim} />
              <CommunityButton role={role} onOpenMistake={onOpenMistake} />
            </div>
          </div>

          <div className="hub-top-grid">{orderedCards}</div>

          <section
            aria-labelledby="hub-all-heading"
            data-testid="hub-card-all-mistakes"
            className="hub-action-card"
          >
            <div className="l2-card-title-row">
              <span className="l1-icon-box">
                <ListIcon />
              </span>
              <h2 id="hub-all-heading" className="l1-h3">
                {t('hub.allTitle')}
              </h2>
            </div>

            <div className="hub-all-list">
              {mistakes.map((m) => {
                const tier = m.simulation?.tier || 'card'
                return (
                  <button
                    key={m.id}
                    type="button"
                    data-testid={`hub-mistake-${m.id}`}
                    className="hub-mistake-btn"
                    onClick={() => onOpenMistake?.(m.id)}
                  >
                    <div className="l1-card-top">
                      <span style={{ fontWeight: 700, fontSize: '0.96rem' }}>
                        {m.title?.[language] || m.title?.en}
                      </span>
                      <span className={`l1-badge ${tier !== 'card' ? 'l1-badge-playable' : 'l1-badge-soon'}`}>
                        {getTierTag(tier)}
                      </span>
                    </div>
                    <span className="l1-card-text" style={{ fontSize: '0.84rem' }}>
                      {m.summary?.[language] || m.summary?.en}
                    </span>
                  </button>
                )
              })}
            </div>
          </section>
        </main>
      </div>
    </div>
  )
}
