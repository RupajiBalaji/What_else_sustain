import FarmDialog from '../../components/FarmDialog'
import { displayName } from '../../components/intro/entryText'
import PageLinks from '../../components/PageLinks'
import { labelFor } from './labels'
import { useState } from 'react'
import { useLanguage } from '../../context/LanguageContext'
import { useGame3D } from '../context/Game3DContext'
import { audioManager } from '../audio/AudioManager'
import YourFarmModal from './YourFarmModal'
import PrivacyModal from '../../components/PrivacyModal'

export default function SettingsDrawer({ isOpen, onClose, onSwitchToLite }) {
  const [showFarmModal, setShowFarmModal] = useState(false)
  const [showPrivacyModal, setShowPrivacyModal] = useState(false)
  const { language, setLanguage, t } = useLanguage()
  const label = labelFor(language)
  const {
    quality,
    setQuality,
    isTierLocked,
    setIsTierLocked,
    setDprScale,
    showFps,
    toggleFps,
    reducedMotion,
    setReducedMotion,
    invertLook,
    setInvertLook,
    crmSubsidyMode,
    setCrmSubsidyMode,
    soundVolume,
    setSoundVolume,
    musicVolume,
    setMusicVolume,
    isMuted,
    toggleMute,
    showDevStats,
    toggleDevStats,
    resetNewGame,
    setShowAchievementsPanel,
    colorBlindSafe,
    setColorBlindSafe,
    subtitlesEnabled,
    setSubtitlesEnabled,
    largeTextEnabled,
    setLargeTextEnabled,
    farmConfig,
    setFarmConfig,
    isOfflineScenario,
    persistentState,
    windState,
    openQuiz
  } = useGame3D()

  if (!isOpen) return null

  const handleQualityChange = (newTier) => {
    if (newTier === 'auto') {
      setIsTierLocked(false)
    } else {
      setQuality(newTier)
      setDprScale(1)
      setIsTierLocked(true)
    }
  }

  const handleSoundVolume = (e) => {
    const val = parseFloat(e.target.value)
    setSoundVolume(val)
    audioManager.setSfxVolume(val)
  }

  const handleMusicVolume = (e) => {
    const val = parseFloat(e.target.value)
    setMusicVolume(val)
    audioManager.setMusicVolume(val)
  }

  return (
    <FarmDialog className="farm-settings" onClose={onClose}
      data-testid="settings-drawer" role="dialog" aria-modal="true" aria-label={label("Game Settings")}
      style={{
        position: 'fixed',
        inset: 0,
        backgroundColor: 'rgba(0, 0, 0, 0.55)',
        zIndex: 130,
        display: 'flex',
        justifyContent: 'flex-end',
        padding: 0, border: 0, margin: 0, width: '100%', height: '100%', maxWidth: 'none', maxHeight: 'none',
        fontFamily: 'system-ui, -apple-system, sans-serif',
        pointerEvents: 'auto'
      }}
    >
      <div
        style={{
          width: '100%',
          maxWidth: '410px',
          height: '100%',
          backgroundColor: '#10171e', color: '#f4f6fa', boxSizing: 'border-box',
          padding: 'calc(18px + env(safe-area-inset-top, 0px)) 20px calc(24px + env(safe-area-inset-bottom, 0px)) 20px',
          boxShadow: '-4px 0 24px rgba(0,0,0,0.3)',
          display: 'flex',
          flexDirection: 'column',
          gap: '18px',
          overflowY: 'auto'
        }}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="farm-settings-header" style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', borderBottom: '2px solid #516172', paddingBottom: '12px' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>

            <h3 style={{ margin: 0, fontSize: '1.2rem', fontWeight: 900, color: '#e6edf4' }}>
              {label('Game Settings')}
            </h3>
            {isOfflineScenario && (
              <span
                data-testid="offline-scenario-tag"
                style={{
                  fontSize: '0.9rem',
                  backgroundColor: 'rgba(230, 81, 0, 0.15)',
                  color: '#e6edf4',
                  border: '1px solid #516172',
                  padding: '2px 6px',
                  borderRadius: '4px',
                  fontWeight: 800,
                  textTransform: 'uppercase'
                }}
              >
                {language === 'te' ? 'ఆఫ్‌లైన్' : language === 'hi' ? 'ऑफ़लाइन' : 'offline scenario'}
              </span>
            )}
          </div>
          <button
            onClick={onClose}
            aria-label={language === "en" ? "Close settings" : label("Close")}
            style={{
              background: '#283442',
              border: 'none',
              borderRadius: '50%',
              width: '44px', flexShrink:0,
              height: '44px',
              fontSize: '1.1rem',
              fontWeight: 800,
              cursor: 'pointer',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              color: '#e6edf4'
            }}
          >
            ✕
          </button>
        </div>

        {/* Community Reputation & Wind Status Overview */}
        <div style={{ backgroundColor: '#202b36', borderRadius: '12px', padding: '10px 12px', display: 'grid', gridTemplateColumns:'1fr 1px 1fr', gap:8, alignItems:'center', textAlign:'center', border: '1px solid #516172' }}>
          <div>
            <div style={{ fontSize: '0.9rem', color: '#e6edf4', fontWeight: 800, textTransform: 'uppercase' }}>{label('Community Reputation')}</div>
            <div style={{ fontSize: '1.15rem', fontWeight: 900, color: '#e6edf4', marginTop: '2px' }}>
              {Math.round(persistentState?.reputation ?? 50)} / 100
            </div>
          </div>
          <div style={{ borderLeft: '1px solid #516172' }} />
          <div>
            <div style={{ fontSize: '0.9rem', color: '#e6edf4', fontWeight: 800, textTransform: 'uppercase' }}>{label('Local Wind')}</div>
            <div style={{ fontSize: '1.15rem', fontWeight: 900, color: '#e6edf4', marginTop: '2px' }}>
              {windState?.speedMs ?? 3.8} m/s
            </div>
          </div>
        </div>

        {/* Secondary Navigation (Lite Mode & Badges) */}
        <div style={{ borderTop: '1px solid #516172', paddingTop: '14px', display: 'flex', flexDirection: 'column', gap: '8px' }}>
          <label style={{ display: 'block', fontSize: '0.85rem', fontWeight: 800, color: '#e6edf4' }}>
            {label('Quick Actions')}
          </label>
          <PageLinks onBack={() => history.state?.wes?.from ? history.back() : location.assign('/farm')} onHome={() => location.assign('/')} />
          <button
            type="button"
            data-testid="switch-to-lite-button"
            onClick={() => {
              onClose()
              if (onSwitchToLite) onSwitchToLite()
            }}
            style={{
              width: '100%',
              padding: '10px 14px',
              borderRadius: '10px',
              border: '1.5px solid #e6edf4',
              backgroundColor: '#202b36',
              color: '#e6edf4',
              fontWeight: 800,
              fontSize: '0.86rem',
              cursor: 'pointer',
              display: 'flex',
              alignItems: 'center',
              gap: '8px'
            }}
          >

            <span>{label('Switch to 2D Lite Mode')}</span>
          </button>

          <button
            type="button"
            onClick={() => {
              if (setShowAchievementsPanel) setShowAchievementsPanel(true)
              onClose()
            }}
            style={{
              width: '100%',
              padding: '10px 14px',
              borderRadius: '10px',
              border: '1.5px solid #e6edf4',
              backgroundColor: '#202b36',
              color: '#e6edf4',
              fontWeight: 800,
              fontSize: '0.86rem',
              cursor: 'pointer',
              display: 'flex',
              alignItems: 'center',
              gap: '8px'
            }}
          >

            <span>{label('View Badges & Achievements')}</span>
          </button>
        </div>

        {/* 1. Quality Preset & Lock */}
        <div>
          <label style={{ display: 'block', fontSize: '0.85rem', fontWeight: 800, color: '#e6edf4', marginBottom: '8px' }}>
            {label('Graphics Quality')}
          </label>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: '6px' }}>
            {[
              { id: 'auto', label: 'Auto' },
              { id: 'low', label: 'Low' },
              { id: 'medium', label: 'Med' },
              { id: 'high', label: 'High' }
            ].map((opt) => {
              const isSelected = opt.id === 'auto' ? !isTierLocked : (isTierLocked && quality === opt.id)
              return (
                <button
                  key={opt.id} aria-pressed={isSelected}
                  onClick={() => handleQualityChange(opt.id)}
                  style={{
                    padding: '8px 0',
                    borderRadius: '8px',
                    border: isSelected ? '2px solid #e6edf4' : '1px solid #516172',
                    backgroundColor: isSelected ? '#473619' : '#202b36',
                    color: isSelected ? '#ffcd82' : '#f4f6fa',
                    fontWeight: isSelected ? 900 : 700,
                    fontSize: '0.85rem',
                    cursor: 'pointer',
                    transition: 'all 0.15s ease'
                  }}
                >
                  {label(opt.label)}
                </button>
              )
            })}
          </div>
          <div style={{ fontSize: '0.9rem', color: '#e6edf4', marginTop: '6px' }}>
            {label(!isTierLocked ? 'Automatic graphics' : 'Manual graphics')}
          </div>
        </div>

        {/* 2. Audio Controls */}
        <div style={{ borderTop: '1px solid #516172', paddingTop: '14px' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '10px' }}>
            <span style={{ fontSize: '0.85rem', fontWeight: 800, color: '#e6edf4' }}>{label('Sound & Music')}</span>
            <button
              onClick={toggleMute}
              style={{
                background: '#202b36',
                color: isMuted ? '#ffbfa7' : '#e6edf4',
                border: `1px solid ${isMuted ? '#EF9A9A' : '#e6edf4'}`,
                borderRadius: '6px',
                padding: '4px 10px',
                fontSize: '0.9rem',
                fontWeight: 800,
                cursor: 'pointer'
              }}
            >
              {label(isMuted ? 'Unmute' : 'Mute All')}
            </button>
          </div>

          <div style={{ marginBottom: '12px' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.9rem', color: '#e6edf4', marginBottom: '4px' }}>
              <span>{label('Sound Effects')}</span>
              <span>{Math.round(soundVolume * 100)}%</span>
            </div>
            <input
              type="range"
              min="0"
              max="1"
              step="0.05"
              value={soundVolume} aria-label={label("Sound Effects")}
              onChange={handleSoundVolume}
              disabled={isMuted}
              style={{ width: '100%', accentColor: '#efb459' }}
            />
          </div>

          <div>
            <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.9rem', color: '#e6edf4', marginBottom: '4px' }}>
              <span>{label('Music')}</span>
              <span>{Math.round(musicVolume * 100)}%</span>
            </div>
            <input
              type="range"
              min="0"
              max="1"
              step="0.05"
              value={musicVolume} aria-label={label("Music")}
              onChange={handleMusicVolume}
              disabled={isMuted}
              style={{ width: '100%', accentColor: '#efb459' }}
            />
          </div>
        </div>

        {/* 3. Toggles: FPS, Reduced Motion, Invert Look */}
        <div style={{ borderTop: '1px solid #516172', paddingTop: '14px', display: 'flex', flexDirection: 'column', gap: '14px' }}>
          {/* Reduced Motion */}
          <label style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', cursor: 'pointer' }}>
            <div>
              <div style={{ fontSize: '0.85rem', fontWeight: 800, color: '#e6edf4' }}>{label('Reduced Motion')}</div>
              <div style={{ fontSize: '0.9rem', color: '#e6edf4' }}>{label('Disables camera shake, slow-mo & flashes')}</div>
            </div>
            <input
              type="checkbox"
              checked={reducedMotion} aria-label={label("Reduced Motion")}
              onChange={(e) => setReducedMotion(e.target.checked)}
              style={{ width: '18px', height: '18px', accentColor: '#efb459' }}
            />
          </label>

          {/* Invert Look */}
          <label style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', cursor: 'pointer' }}>
            <div>
              <div style={{ fontSize: '0.85rem', fontWeight: 800, color: '#e6edf4' }}>{label('Invert Look')}</div>
              <div style={{ fontSize: '0.9rem', color: '#e6edf4' }}>{label('Inverts mouse & touch look (yaw and pitch)')}</div>
            </div>
            <input
              type="checkbox"
              data-testid="invert-look-checkbox"
              checked={invertLook} aria-label={label("Invert Look")}
              onChange={(e) => setInvertLook(e.target.checked)}
              style={{ width: '18px', height: '18px', accentColor: '#efb459' }}
            />
          </label>

          {/* Show FPS */}
          <label style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', cursor: 'pointer' }}>
            <div>
              <div style={{ fontSize: '0.85rem', fontWeight: 800, color: '#e6edf4' }}>{label('Show FPS (F)')}</div>
              <div style={{ fontSize: '0.9rem', color: '#e6edf4' }}>{label('Displays real-time frame rate')}</div>
            </div>
            <input
              type="checkbox"
              checked={showFps} aria-label={label("Show FPS (F)")}
              onChange={toggleFps}
              style={{ width: '18px', height: '18px', accentColor: '#efb459' }}
            />
          </label>

          {/* CRM Machinery Subsidy (Switchable Game Setting, Off by default) */}
          <label style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '8px' }}>
            <div>
              <div style={{ fontSize: '0.85rem', fontWeight: 800, color: '#e6edf4' }}>{label('CRM Subsidy (Game Setting)')}</div>
              <div style={{ fontSize: '0.9rem', color: '#e6edf4' }}>{label('Optional 50% individual / 80% CHC discount on Happy Seeder & Mulch')}</div>
            </div>
            <select
              data-testid="crm-subsidy-select" aria-label={label("CRM Subsidy (Game Setting)")}
              value={crmSubsidyMode || 'none'}
              onChange={(e) => setCrmSubsidyMode(e.target.value)}
              style={{ fontSize: '0.9rem', padding: '4px 6px', borderRadius: '6px', border: '1px solid #516172', backgroundColor: '#202b36' }}
            >
              <option value="none">{label('Off (Default)')}</option>
              <option value="individual_50">{label('50% Individual')}</option>
              <option value="chc_80">{label('80% CHC')}</option>
            </select>
          </label>

          {/* Memory / Draw Calls Overlay */}
          <label style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', cursor: 'pointer' }}>
            <div>
              <div style={{ fontSize: '0.85rem', fontWeight: 800, color: '#e6edf4' }}>{label('GPU Stats Overlay (G)')}</div>
              <div style={{ fontSize: '0.9rem', color: '#e6edf4' }}>{label('Draw calls, triangles & memory metrics')}</div>
            </div>
            <input
              type="checkbox"
              checked={showDevStats} aria-label={label("GPU Stats Overlay (G)")}
              onChange={toggleDevStats}
              style={{ width: '18px', height: '18px', accentColor: '#efb459' }}
            />
          </label>
        </div>

        {/* 4. Language Selection (S13) */}
        <div style={{ borderTop: '1px solid #516172', paddingTop: '14px' }}>
          <label style={{ display: 'block', fontSize: '0.85rem', fontWeight: 800, color: '#e6edf4', marginBottom: '8px' }}>
            Language / భాష / भाषा
          </label>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: '6px' }}>
            {[
              { code: 'en', label: 'English' },
              { code: 'te', label: 'తెలుగు' },
              { code: 'hi', label: 'हिन्दी' }
            ].map((lng) => {
              const isSelected = language === lng.code
              return (
                <button
                  key={lng.code} aria-pressed={isSelected}
                  type="button"
                  onClick={() => setLanguage(lng.code)}
                  style={{
                    padding: '8px 4px',
                    borderRadius: '8px',
                    border: isSelected ? '2px solid #e6edf4' : '1px solid #516172',
                    backgroundColor: isSelected ? '#473619' : '#202b36',
                    color: isSelected ? '#ffcd82' : '#f4f6fa',
                    fontWeight: isSelected ? 900 : 700,
                    fontSize: '0.9rem',
                    cursor: 'pointer'
                  }}
                >
                  {lng.label}
                </button>
              )
            })}
          </div>
        </div>

        {/* 5. Accessibility Controls (Task P4-02 & S13) */}
        <div style={{ borderTop: '1px solid #516172', paddingTop: '14px', display: 'flex', flexDirection: 'column', gap: '14px' }}>
          <label style={{ display: 'block', fontSize: '0.85rem', fontWeight: 800, color: '#e6edf4' }}>
            {label('Accessibility')}
          </label>

          {/* Colour-Blind Safe Palette */}
          <label style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', cursor: 'pointer' }}>
            <div>
              <div style={{ fontSize: '0.85rem', fontWeight: 800, color: '#e6edf4' }}>{label('Colour-Blind Safe Palette')}</div>
              <div style={{ fontSize: '0.9rem', color: '#e6edf4' }}>{label('High-contrast blue/amber meters and badges')}</div>
            </div>
            <input
              type="checkbox"
              data-testid="toggle-colorblind-safe"
              checked={Boolean(colorBlindSafe)} aria-label={label("Colour-Blind Safe Palette")}
              onChange={(e) => setColorBlindSafe(e.target.checked)}
              style={{ width: '18px', height: '18px', accentColor: '#efb459' }}
            />
          </label>

          {/* Subtitles */}
          <label style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', cursor: 'pointer' }}>
            <div>
              <div style={{ fontSize: '0.85rem', fontWeight: 800, color: '#e6edf4' }}>{label('Audio Subtitles')}</div>
              <div style={{ fontSize: '0.9rem', color: '#e6edf4' }}>{label('Text captions for coughs and audio events')}</div>
            </div>
            <input
              type="checkbox"
              checked={Boolean(subtitlesEnabled)} aria-label={label("Audio Subtitles")}
              onChange={(e) => setSubtitlesEnabled(e.target.checked)}
              style={{ width: '18px', height: '18px', accentColor: '#efb459' }}
            />
          </label>

          {/* Large Text */}
          <label style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', cursor: 'pointer' }}>
            <div>
              <div style={{ fontSize: '0.85rem', fontWeight: 800, color: '#e6edf4' }}>{label('Large Readable Text')}</div>
              <div style={{ fontSize: '0.9rem', color: '#e6edf4' }}>{label('Enlarged UI typography')}</div>
            </div>
            <input
              type="checkbox"
              checked={Boolean(largeTextEnabled)} aria-label={label("Large Readable Text")}
              onChange={(e) => setLargeTextEnabled(e.target.checked)}
              style={{ width: '18px', height: '18px', accentColor: '#efb459' }}
            />
          </label>
        </div>

        {/* 6. Your Farm Configuration (S13) */}
        <div style={{ borderTop: '1px solid #516172', paddingTop: '14px', display: 'flex', flexDirection: 'column', gap: '10px' }}>
          <label style={{ display: 'block', fontSize: '0.85rem', fontWeight: 800, color: '#e6edf4' }}>
            {label('Your Farm Setup')}
          </label>

          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <span style={{ fontSize: '0.9rem', color: '#e6edf4', fontWeight: 700 }}>{label('Region State:')}</span>
            <select aria-label={label("Region State:")} value={farmConfig?.state || 'Punjab'}
              onChange={(e) => setFarmConfig({ ...farmConfig, state: e.target.value })}
              style={{ padding: '4px 8px', borderRadius: '6px', border: '1px solid #516172', fontSize: '0.9rem', fontWeight: 700 }}
            >
              <option value="Punjab">{displayName('Punjab', language)}</option>
              <option value="Haryana">{displayName('Haryana', language)}</option>
              <option value="Uttar Pradesh">{displayName('Uttar Pradesh', language)}</option>
              <option value="Telangana">{displayName('Telangana', language)}</option>
              <option value="Andhra Pradesh">{displayName('Andhra Pradesh', language)}</option>
            </select>
          </div>

          <button
            type="button"
            data-testid="settings-change-farm-btn"
            onClick={() => setShowFarmModal(true)}
            style={{
              padding: '8px 12px',
              backgroundColor: '#202b36',
              color: '#e6edf4',
              border: '1px solid #e6edf4',
              borderRadius: '8px',
              fontSize: '0.9rem',
              fontWeight: 800,
              cursor: 'pointer',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              gap: '6px'
            }}
          >

            <span>{label('Open Full Farm Configurator')}</span>
          </button>

          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <span style={{ fontSize: '0.9rem', color: '#e6edf4', fontWeight: 700 }}>{label('Residue Crop:')}</span>
            <select aria-label={label("Residue Crop:")} value={farmConfig?.crop?.toLowerCase().startsWith('wheat') ? 'Wheat' : 'Paddy'}
              onChange={(e) => setFarmConfig({ ...farmConfig, crop: e.target.value })}
              style={{ padding: '4px 8px', borderRadius: '6px', border: '1px solid #516172', fontSize: '0.9rem', fontWeight: 700 }}
            >
              <option value="Paddy">{label('Paddy Straw')}</option>
              <option value="Wheat">{label('Wheat Stubble')}</option>
            </select>
          </div>

          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <span style={{ fontSize: '0.9rem', color: '#e6edf4', fontWeight: 700 }}>{label('Farm Scale:')}</span>
            <select aria-label={label("Farm Scale:")} value={farmConfig?.acres || 5}
              onChange={(e) => setFarmConfig({ ...farmConfig, acres: parseInt(e.target.value, 10) })}
              style={{ padding: '4px 8px', borderRadius: '6px', border: '1px solid #516172', fontSize: '0.9rem', fontWeight: 700 }}
            >
              {farmConfig?.acres && ![2,5,10].includes(Number(farmConfig.acres)) && <option value={farmConfig.acres}>{farmConfig.acres} {t('modechoice.acresLabel')}</option>}
              <option value={2}>2 {t('modechoice.acresLabel')}</option>
              <option value={5}>5 {t('modechoice.acresLabel')}</option>
              <option value={10}>10 {t('modechoice.acresLabel')}</option>
            </select>
          </div>
        </div>

        {/* Career Progression & Reset */}
        <div style={{ borderTop: '1px solid #516172', paddingTop: '14px' }}>
          {/* Knowledge Check / Review Quiz Button */}
          <button
            type="button"
            data-testid="settings-quiz-button"
            onClick={() => {
              onClose()
              let hasPrevious = false
              try {
                const raw = localStorage.getItem('wes_quiz_sessions_v1')
                const parsed = raw ? JSON.parse(raw) : null
                if (parsed?.postCompleted && parsed?.preCompleted) hasPrevious = true
              } catch {}
              if (hasPrevious) {
                openQuiz?.('results')
              } else {
                openQuiz?.(persistentState?.preCheckCompleted ? 'post' : 'pre')
              }
            }}
            style={{
              width: '100%',
              padding: '10px',
              backgroundColor: '#202b36',
              color: '#e6edf4',
              border: '1.5px solid #516172',
              borderRadius: '10px',
              fontWeight: 800,
              fontSize: '0.85rem',
              cursor: 'pointer',
              marginBottom: '10px',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              gap: '6px'
            }}
          >

            <span>{label(persistentState?.postCheckCompleted ? 'Review Quiz & Learning' : 'Knowledge Check Quiz')}</span>
          </button>

          {/* Teacher Dashboard Link */}
          <button
            type="button"
            data-testid="open-teacher-dashboard-btn"
            onClick={() => {
              window.location.href = '/teacher'
            }}
            style={{
              width: '100%',
              padding: '10px',
              backgroundColor: '#202b36',
              color: '#e6edf4',
              border: '1.5px solid #516172',
              borderRadius: '10px',
              fontWeight: 800,
              fontSize: '0.85rem',
              cursor: 'pointer',
              marginBottom: '8px',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              gap: '6px'
            }}
          >

            <span>{label('Teacher Class Dashboard')}</span>
          </button>

          <button
            type="button"
            data-testid="settings-privacy-notice-btn"
            onClick={() => setShowPrivacyModal(true)}
            style={{
              width: '100%',
              padding: '10px',
              backgroundColor: '#202b36',
              color: '#e6edf4',
              border: '1.5px solid #516172',
              borderRadius: '10px',
              fontWeight: 800,
              fontSize: '0.85rem',
              cursor: 'pointer',
              marginBottom: '12px',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              gap: '6px'
            }}
          >

            <span>{label('Privacy & Transparency Notice')}</span>
          </button>

          <div style={{ fontSize: '0.85rem', fontWeight: 800, color: '#ffbfa7', marginBottom: '4px' }}>
            {label('Season Career')}
          </div>
          <p style={{ fontSize: '0.9rem', color: '#e6edf4', margin: '0 0 10px 0' }}>
            {label('Reset all multi-season records and restart from Season 1 sowing.')}
          </p>
          <button
            type="button"
            onClick={() => {
              if (window.confirm(label('Reset all seasons, achievements and farm progress?'))) {
                resetNewGame()
                onClose()
              }
            }}
            style={{
              width: '100%',
              padding: '10px',
              backgroundColor: '#202b36',
              color: '#ffbfa7',
              border: '1.5px solid #516172',
              borderRadius: '10px',
              fontWeight: 800,
              fontSize: '0.85rem',
              cursor: 'pointer'
            }}
          >
            {label('Start New Game')}
          </button>
        </div>

        {/* Done Button */}
        <div style={{ marginTop: 'auto', paddingTop: '16px' }}>
          <button
            onClick={onClose}
            style={{
              width: '100%',
              padding: '12px',
              backgroundColor: '#efb459', color: '#111820',
              border: 'none',
              borderRadius: '12px',
              fontWeight: 800,
              fontSize: '0.95rem',
              cursor: 'pointer',
              boxShadow: '0 4px 12px rgba(46,125,50,0.3)'
            }}
          >
            {label('Apply & Close')}
          </button>
        </div>
      </div>

      {showFarmModal && (
        <YourFarmModal
          initialProfile={farmConfig}
          onSave={(newProfile) => {
            setFarmConfig?.(newProfile)
            setShowFarmModal(false)
          }}
          onClose={() => setShowFarmModal(false)}
          isSettings={true}
        />
      )}

      {showPrivacyModal && (
        <PrivacyModal onClose={() => setShowPrivacyModal(false)} />
      )}
    </FarmDialog>
  )
}
