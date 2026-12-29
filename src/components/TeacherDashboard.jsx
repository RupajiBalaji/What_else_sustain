import React, { useState, useEffect, useCallback } from 'react'
import { safeStorage } from '../utils/safeStorage'

const TEACHER_CLASSES_KEY = 'wes_teacher_classes_v1'

export default function TeacherDashboard({ onExitToGame }) {
  // Saved classes in teacher's browser: [{ code, token, name }]
  const [classes, setClasses] = useState(() => {
    try {
      const raw = safeStorage.getItem(TEACHER_CLASSES_KEY)
      return raw ? JSON.parse(raw) : []
    } catch {
      return []
    }
  })

  // Check URL params for ?code=...&token=...
  const [activeCode, setActiveCode] = useState(() => {
    if (typeof window !== 'undefined') {
      const params = new URLSearchParams(window.location.search)
      const code = params.get('code')
      if (/^[a-z0-9]{6}$/i.test(code || '') && params.get('token')) return code.toUpperCase()
    }
    const raw = safeStorage.getItem(TEACHER_CLASSES_KEY)
    if (raw) {
      try {
        const list = JSON.parse(raw)
        if (list.length > 0) return list[0].code
      } catch {}
    }
    return ''
  })

  const [activeToken, setActiveToken] = useState(() => {
    if (typeof window !== 'undefined') {
      const params = new URLSearchParams(window.location.search)
      const token = params.get('token')
      if (token && /^[a-z0-9]{6}$/i.test(params.get('code') || '')) return token
    }
    const raw = safeStorage.getItem(TEACHER_CLASSES_KEY)
    if (raw) {
      try {
        const list = JSON.parse(raw)
        if (list.length > 0) return list[0].token
      } catch {}
    }
    return ''
  })

  const [dashboardData, setDashboardData] = useState(null)
  const [isLoading, setIsLoading] = useState(false)
  const [error, setError] = useState(null)
  const [newClassName, setNewClassName] = useState('')
  const [isCreating, setIsCreating] = useState(false)
  const [copied, setCopied] = useState('')
  const [updated, setUpdated] = useState('')
  const [refreshId, setRefreshId] = useState(0)
  const invite = activeCode ? new URL('/profile/student?class=' + encodeURIComponent(activeCode), window.location.origin).href : ''
  const current = dashboardData?.class_code === activeCode ? dashboardData : null
  useEffect(() => {
    if (!copied) return
    const timer = setTimeout(() => setCopied(''), 3500)
    return () => clearTimeout(timer)
  }, [copied])
  useEffect(() => { setCopied(''); setUpdated(''); setDashboardData(null) }, [activeCode, activeToken])

  // Fetch Dashboard Metrics
  const fetchDashboard = useCallback(async (code, token, signal) => {
    if (!code || !token) return
    setIsLoading(true)
    setError(null)
    try {
      const res = await fetch(`/api/classes/${code}/dashboard?token=${encodeURIComponent(token)}`, { signal })
      if (!res.ok) {
        if (res.status === 503) throw new Error('Class results are temporarily unavailable. Retrying automatically.')
        throw new Error(`Failed to load dashboard (HTTP ${res.status})`)
      }
      const data = await res.json()
      if (!signal.aborted && data.class_code === code) {
        setDashboardData(data)
        setUpdated(new Date().toLocaleTimeString())
      }
    } catch (err) {
      if (!signal.aborted) setError(err.message)
    } finally {
      if (!signal.aborted) setIsLoading(false)
    }
  }, [])

  useEffect(() => {
    if (activeCode && activeToken) {
      let request
      const refresh = () => {
        request?.abort()
        request = new AbortController()
        fetchDashboard(activeCode, activeToken, request.signal)
      }
      refresh()
      const interval = setInterval(() => {
        if (typeof document !== 'undefined' && document.hidden) return
        refresh()
      }, 10000)

      const handleVisibilityChange = () => {
        if (typeof document !== 'undefined' && !document.hidden) {
          refresh()
        }
      }
      document.addEventListener('visibilitychange', handleVisibilityChange)

      return () => {
        request?.abort()
        clearInterval(interval)
        document.removeEventListener('visibilitychange', handleVisibilityChange)
      }
    }
  }, [activeCode, activeToken, fetchDashboard, refreshId])

  // Create New Class
  const handleCreateClass = async (e) => {
    e.preventDefault()
    if (!newClassName.trim()) return

    setIsCreating(true)
    setError(null)
    try {
      const res = await fetch('/api/classes', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name: newClassName.trim() })
      })
      if (!res.ok) {
        throw new Error(res.status === 503 ? 'Class creation is temporarily unavailable. You can still play independently.' : 'Could not create the class. Please try again.')
      }
      const created = await res.json()
      const newEntry = {
        code: created.class_code,
        token: created.teacher_token,
        name: created.name
      }
      const updatedList = [newEntry, ...classes.filter((c) => c.code !== created.class_code)]
      setClasses(updatedList)
      safeStorage.setItem(TEACHER_CLASSES_KEY, JSON.stringify(updatedList))
      setActiveCode(created.class_code)
      setActiveToken(created.teacher_token)
      setNewClassName('')
    } catch (err) {
      setError(err.message)
    } finally {
      setIsCreating(false)
    }
  }

  const handleSelectClass = (cls) => {
    setActiveCode(cls.code)
    setActiveToken(cls.token)
  }

  const copyInvite = async (kind) => {
    try {
      await navigator.clipboard.writeText(kind === 'link' ? invite : activeCode)
      setCopied(kind)
    } catch {
      setCopied('manual')
    }
  }

  const handleDownloadCsv = () => {
    if (!activeCode || !activeToken) return
    window.location.href = `/api/classes/${activeCode}/export.csv?token=${encodeURIComponent(activeToken)}`
  }

  return (
    <div
      data-testid="teacher-dashboard-page"
      style={{
        minHeight: '100vh',
        backgroundColor: '#0F151B',
        color: '#FFFFFF',
        fontFamily: 'system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif',
        padding: '24px 16px',
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center'
      }}
    >
      <div style={{ width: '100%', maxWidth: '860px', display: 'flex', flexDirection: 'column', gap: '20px' }}>
        {/* Header */}
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', borderBottom: '1px solid rgba(255, 255, 255, 0.12)', paddingBottom: '16px' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
            <span style={{ fontSize: '2rem' }}>🎓</span>
            <div>
              <h1 style={{ margin: 0, fontSize: '1.4rem', fontWeight: 900, color: '#A5D6A7' }}>
                Teacher Class Dashboard
              </h1>
              <div style={{ fontSize: '0.78rem', color: '#90A4AE', marginTop: '2px' }}>
                Track student choices, air quality impacts, and quiz learning gains
              </div>
            </div>
          </div>

          <button
            onClick={onExitToGame}
            style={{
              padding: '8px 16px',
              backgroundColor: 'rgba(255, 255, 255, 0.08)',
              border: '1px solid rgba(255, 255, 255, 0.2)',
              borderRadius: '10px',
              color: '#CFD8DC',
              fontWeight: 700,
              fontSize: '0.84rem',
              cursor: 'pointer'
            }}
          >
            ➔ Return to Game
          </button>
        </div>

        {/* Privacy Note Banner (Mandatory per S12) */}
        <div
          style={{
            backgroundColor: 'rgba(46, 125, 50, 0.12)',
            border: '1px solid rgba(129, 199, 132, 0.3)',
            borderRadius: '12px',
            padding: '12px 16px',
            fontSize: '0.78rem',
            color: '#C8E6C9',
            display: 'flex',
            alignItems: 'center',
            gap: '8px'
          }}
        >
          <span>🛡️</span>
          <span>
            Share only the student link or code. The dashboard groups results by session. CSV files include session IDs, choices and quiz scores. Keep exports and teacher access private.
          </span>
        </div>

        {error && <div role="alert" style={{color:'#ffcc92'}}>{error}</div>}
        {isLoading && !dashboardData && <div role="status">Loading class results…</div>}
        {/* Create Class Section */}
        <div
          style={{
            backgroundColor: 'rgba(20, 26, 32, 0.96)',
            borderRadius: '16px',
            border: '1px solid rgba(255, 255, 255, 0.12)',
            padding: '18px 20px'
          }}
        >
          <h3 style={{ margin: '0 0 12px 0', fontSize: '0.98rem', fontWeight: 800, color: '#FFFFFF' }}>
            Create a New Class
          </h3>
          <form onSubmit={handleCreateClass} style={{ display: 'flex', gap: '10px', flexWrap: 'wrap' }}>
            <input
              type="text"
              data-testid="create-class-name-input"
              aria-label="Class name"
              placeholder="Class Name (e.g. Grade 9 Science - Period 3)"
              value={newClassName}
              onChange={(e) => setNewClassName(e.target.value)}
              style={{
                flex: 1,
                minWidth: 'min(240px, 100%)',
                boxSizing: 'border-box',
                padding: '10px 14px',
                borderRadius: '10px',
                border: '1px solid rgba(255, 255, 255, 0.2)',
                backgroundColor: 'rgba(255, 255, 255, 0.06)',
                color: '#FFFFFF',
                fontSize: '0.88rem'
              }}
            />
            <button
              type="submit"
              data-testid="create-class-submit-btn"
              disabled={isCreating || !newClassName.trim()}
              style={{
                padding: '10px 22px',
                borderRadius: '10px',
                backgroundColor: '#2E7D32',
                color: '#FFFFFF',
                fontWeight: 800,
                fontSize: '0.88rem',
                border: 'none',
                cursor: isCreating || !newClassName.trim() ? 'not-allowed' : 'pointer'
              }}
            >
              {isCreating ? 'Creating...' : '+ Create Class'}
            </button>
          </form>
        </div>

        {/* Saved Classes Tabs */}
        {classes.length > 0 && (
          <div style={{ display: 'flex', gap: '8px', overflowX: 'auto', paddingBottom: '4px' }}>
            {classes.map((cls) => {
              const isActive = cls.code === activeCode
              return (
                <button
                  key={cls.code}
                  type="button"
                  onClick={() => handleSelectClass(cls)}
                  style={{
                    padding: '8px 14px',
                    borderRadius: '10px',
                    backgroundColor: isActive ? '#2E7D32' : 'rgba(255, 255, 255, 0.06)',
                    border: `1.5px solid ${isActive ? '#81C784' : 'rgba(255, 255, 255, 0.12)'}`,
                    color: isActive ? '#FFFFFF' : '#B0BEC5',
                    fontWeight: 700,
                    fontSize: '0.82rem',
                    cursor: 'pointer',
                    display: 'flex',
                    alignItems: 'center',
                    gap: '6px',
                    whiteSpace: 'nowrap'
                  }}
                >
                  <span>{cls.name}</span>
                  <span style={{ fontSize: '0.72rem', backgroundColor: 'rgba(0,0,0,0.3)', padding: '2px 6px', borderRadius: '4px' }}>
                    {cls.code}
                  </span>
                </button>
              )
            })}
          </div>
        )}

        {/* Active Class Hero Banner */}
        {activeCode && (
          <div
            style={{
              backgroundColor: 'rgba(20, 26, 32, 0.96)',
              borderRadius: '16px',
              border: '1.5px solid rgba(129, 199, 132, 0.3)',
              padding: '20px',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              flexWrap: 'wrap',
              gap: '16px'
            }}
          >
            <div style={{width:'100%', minWidth:0}}>
              <div style={{ fontSize: '0.74rem', textTransform: 'uppercase', color: '#81C784', fontWeight: 800 }}>
                Active Student Invite Code
              </div>
              <div style={{ display: 'flex', flexWrap:'wrap', alignItems: 'center', gap: '10px', marginTop: '4px' }}>
                <span data-testid="active-class-code" style={{ fontSize: '2rem', fontWeight: 900, letterSpacing: '0.08em', color: '#FFD700' }}>
                  {activeCode}
                </span>
                <button
                  type="button"
                  data-testid="copy-class-code-btn"
                  onClick={() => copyInvite('code')}
                  style={{
                    padding: '6px 12px',
                    backgroundColor: 'rgba(255, 255, 255, 0.1)',
                    border: '1px solid rgba(255, 255, 255, 0.2)',
                    borderRadius: '8px',
                    color: '#FFFFFF',
                    fontSize: '0.76rem',
                    fontWeight: 700,
                    cursor: 'pointer'
                  }}
                >
                  {copied === 'code' ? 'Copied!' : 'Copy Code'}
                </button>
              </div>
              <div style={{fontSize:'.94rem', color:'#d2dce2', margin:'10px 0'}}>
                Students aged 13+ can open this link, review their profile and join. They can also enter the code on the student profile.
              </div>
              <div style={{display:'flex', gap:8, flexWrap:'wrap'}}>
                <textarea rows={2} aria-label="Student invite link" data-testid="student-invite-link" readOnly value={invite} onFocus={e => e.target.select()}
                  style={{flex:'1 1 220px',minWidth:0,background:'#0f151b',border:'1px solid #53636d',borderRadius:9,padding:10,color:'#eff5fa',overflowWrap:'anywhere',font:'14px/1.4 system-ui'}} />
                <button type="button" data-testid="copy-student-link" onClick={() => copyInvite('link')}
                  style={{background:'#ffca79',color:'#10151b',minHeight:44,fontWeight:700,borderRadius:9,padding:'8px 14px'}}>
                  {copied === 'link' ? 'Link copied' : 'Copy student link'}
                </button>
              </div>
              {copied === 'manual' && <p role="status">Select the link or code above and copy it manually.</p>}
            </div>
            <div style={{width:'100%',borderTop:'1px solid #41515b',paddingTop:14}}>
              {current && <div data-testid="class-participation">
                <strong>{current.total_players} joined · {current.quiz_pairs || 0} finished both quizzes</strong>
                <progress aria-label="Both quizzes completed" value={current.quiz_pairs || 0} max={current.total_players || 1}
                  style={{width:'100%',accentColor:'#95dcb1',display:'block',margin:'8px 0'}} />
                <span>Before play {current.quiz_pre_count || 0} · After play {current.quiz_post_count || 0}</span>
              </div>}
              <div style={{color:'#bdccd5',fontSize:'.86rem',marginTop:8}}>
                {updated && 'Last updated ' + updated + ' · '}Refreshes every 10 seconds while open.
              </div>
            </div>
            <button type="button" disabled={isLoading || !activeToken} onClick={() => setRefreshId(id => id + 1)}
              style={{borderRadius:10,padding:'10px 16px',background:'#26473b',color:'#d8f5e6',fontWeight:700,minHeight:44}}>
              {isLoading ? 'Refreshing…' : 'Refresh now'}
            </button>

            <button
              type="button"
              data-testid="export-csv-btn"
              onClick={handleDownloadCsv}
              disabled={dashboardData?.class_code !== activeCode || !dashboardData?.total_players}
              style={{
                padding: '10px 18px',
                backgroundColor: 'rgba(255, 241, 118, 0.12)',
                border: '1.5px solid #FFF176',
                color: '#FFF176',
                borderRadius: '10px',
                fontWeight: 800,
                fontSize: '0.86rem',
                cursor: dashboardData?.total_players ? 'pointer' : 'not-allowed',
                display: 'flex',
                alignItems: 'center',
                gap: '8px'
              }}
            >
              <span>📥</span>
              <span>Export Class CSV</span>
            </button>
          </div>
        )}

        {/* Dashboard Content */}
        {dashboardData?.class_code === activeCode && dashboardData && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
            {/* Empty State */}
            {dashboardData.total_players === 0 ? (
              <div
                data-testid="empty-class-state"
                style={{
                  backgroundColor: 'rgba(20, 26, 32, 0.96)',
                  borderRadius: '16px',
                  border: '1px solid rgba(255, 255, 255, 0.12)',
                  padding: '36px 20px',
                  textAlign: 'center',
                  color: '#90A4AE'
                }}
              >
                <div style={{ fontSize: '2.4rem', marginBottom: '8px' }}>🌾</div>
                <h4 style={{ margin: '0 0 6px 0', fontSize: '1.1rem', color: '#FFFFFF', fontWeight: 800 }}>
                  No students have joined this class yet
                </h4>
                <p style={{ margin: 0, fontSize: '0.82rem', maxWidth: '420px', marginInline: 'auto', lineHeight: 1.4 }}>
                  Share the student link or give your class the code <strong style={{ color: '#FFD700' }}>{activeCode}</strong>. Results appear after students join.
                </p>
              </div>
            ) : (
              <>
                {/* 4 Metric Cards Grid */}
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(190px, 1fr))', gap: '12px' }}>
                  {/* Total Players */}
                  <div style={{ backgroundColor: 'rgba(20, 26, 32, 0.96)', borderRadius: '12px', border: '1px solid rgba(255,255,255,0.12)', padding: '16px' }}>
                    <div style={{ fontSize: '0.72rem', color: '#90A4AE', textTransform: 'uppercase', fontWeight: 800 }}>Joined sessions</div>
                    <div data-testid="metric-total-players" style={{ fontSize: '1.8rem', fontWeight: 900, color: '#FFFFFF', marginTop: '4px' }}>
                      {dashboardData.total_players}
                    </div>
                  </div>

                  {/* Burn First Choice % */}
                  <div style={{ backgroundColor: 'rgba(20, 26, 32, 0.96)', borderRadius: '12px', border: '1px solid rgba(255,255,255,0.12)', padding: '16px' }}>
                    <div style={{ fontSize: '0.72rem', color: '#90A4AE', textTransform: 'uppercase', fontWeight: 800 }}>First Chose Burn</div>
                    <div data-testid="metric-burn-pct" style={{ fontSize: '1.8rem', fontWeight: 900, color: '#FF8A65', marginTop: '4px' }}>
                      {dashboardData.first_choice_burn_percentage}%
                    </div>
                    <div style={{ fontSize: '0.70rem', color: '#78909C' }}>
                      {dashboardData.first_choice_burn_count} of {dashboardData.total_players} students
                    </div>
                  </div>

                  {/* Quiz Delta */}
                  <div style={{ backgroundColor: 'rgba(20, 26, 32, 0.96)', borderRadius: '12px', border: '1px solid rgba(255,255,255,0.12)', padding: '16px' }}>
                    <div style={{ fontSize: '0.72rem', color: '#90A4AE', textTransform: 'uppercase', fontWeight: 800 }}>Avg Quiz Score Delta</div>
                    <div data-testid="metric-quiz-delta" style={{ fontSize: '1.8rem', fontWeight: 900, color: '#81C784', marginTop: '4px' }}>
                      {dashboardData.quiz_pairs ? (dashboardData.avg_quiz_delta > 0 ? '+' : '') + dashboardData.avg_quiz_delta : '—'}
                    </div>
                    <div style={{ fontSize: '0.70rem', color: '#78909C' }}>
                      Pre: {dashboardData.quiz_pre_count ? dashboardData.avg_quiz_pre + '/5' : '—'} · Post: {dashboardData.quiz_post_count ? dashboardData.avg_quiz_post + '/5' : '—'}
                      <div>{dashboardData.quiz_pairs} completed both checks</div>
                    </div>
                  </div>

                  {/* Avg Session Duration */}
                  <div style={{ backgroundColor: 'rgba(20, 26, 32, 0.96)', borderRadius: '12px', border: '1px solid rgba(255,255,255,0.12)', padding: '16px' }}>
                    <div style={{ fontSize: '0.72rem', color: '#90A4AE', textTransform: 'uppercase', fontWeight: 800 }}>Avg Session Time</div>
                    <div style={{ fontSize: '1.8rem', fontWeight: 900, color: '#64B5F6', marginTop: '4px' }}>
                      {Math.round(dashboardData.avg_session_time_sec)}s
                    </div>
                  </div>
                </div>

                {/* Alternatives Tried Breakdown */}
                <div style={{ backgroundColor: 'rgba(20, 26, 32, 0.96)', borderRadius: '14px', border: '1px solid rgba(255,255,255,0.12)', padding: '18px' }}>
                  <h4 style={{ margin: '0 0 12px 0', fontSize: '0.94rem', fontWeight: 800, color: '#A5D6A7' }}>
                    Sustainable Alternatives Tried After Rewind
                  </h4>
                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: '10px' }}>
                    {[
                      { key: 'happy_seeder', label: 'Happy Seeder', icon: '🚜' },
                      { key: 'bale_sell', label: 'Bale & Sell', icon: '💰' },
                      { key: 'mulch', label: 'Mulch into Soil', icon: '🌾' },
                      { key: 'compost', label: 'Bio-Decomposer', icon: '🧪' }
                    ].map((alt) => {
                      const count = dashboardData.alternatives_tried_counts[alt.key] || 0
                      return (
                        <div
                          key={alt.key}
                          style={{
                            padding: '10px 12px',
                            backgroundColor: 'rgba(255, 255, 255, 0.04)',
                            borderRadius: '10px',
                            border: '1px solid rgba(255, 255, 255, 0.08)',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'space-between'
                          }}
                        >
                          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                            <span>{alt.icon}</span>
                            <span style={{ fontSize: '0.82rem', fontWeight: 600 }}>{alt.label}</span>
                          </div>
                          <span style={{ fontWeight: 800, color: '#81C784' }}>{count}</span>
                        </div>
                      )
                    })}
                  </div>
                </div>

                {/* Ranks Distribution */}
                <div style={{ backgroundColor: 'rgba(20, 26, 32, 0.96)', borderRadius: '14px', border: '1px solid rgba(255,255,255,0.12)', padding: '18px' }}>
                  <h4 style={{ margin: '0 0 12px 0', fontSize: '0.94rem', fontWeight: 800, color: '#A5D6A7' }}>
                    Class Season Ranks Distribution
                  </h4>
                  <div style={{ display: 'flex', gap: '12px' }}>
                    {['S', 'A', 'B', 'C'].map((r) => {
                      const count = dashboardData.rank_distribution[r] || 0
                      return (
                        <div
                          key={r}
                          style={{
                            flex: 1,
                            padding: '12px 8px',
                            textAlign: 'center',
                            backgroundColor: 'rgba(255, 255, 255, 0.04)',
                            borderRadius: '10px',
                            border: '1px solid rgba(255, 255, 255, 0.08)'
                          }}
                        >
                          <div style={{ fontSize: '1.2rem', fontWeight: 900, color: r === 'S' ? '#FFD700' : r === 'A' ? '#81C784' : r === 'B' ? '#64B5F6' : '#FF8A65' }}>
                            {r}
                          </div>
                          <div style={{ fontSize: '0.74rem', color: '#90A4AE', marginTop: '2px' }}>
                            {count} students
                          </div>
                        </div>
                      )
                    })}
                  </div>
                </div>

                {/* By-Role & Age Band Summary */}
                <div style={{ backgroundColor: 'rgba(20, 26, 32, 0.96)', borderRadius: '14px', border: '1px solid rgba(255,255,255,0.12)', padding: '18px' }}>
                  <h4 style={{ margin: '0 0 12px 0', fontSize: '0.94rem', fontWeight: 800, color: '#A5D6A7' }}>
                    Participants by Role & Age Band
                  </h4>
                  {dashboardData.total_players === 0 ? (
                    <div style={{ fontSize: '0.85rem', color: '#90A4AE' }}>No data yet</div>
                  ) : (
                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: '12px', fontSize: '0.84rem', color: '#E0E0E0' }}>
                      <div>
                        <strong>Roles:</strong>{' '}
                        {Object.entries(dashboardData.role_counts || {}).map(([k, v]) => `${k}: ${v}`).join(' · ') || 'No data yet'}
                      </div>
                      <div>
                        <strong>Age bands:</strong>{' '}
                        {Object.entries(dashboardData.age_band_counts || {}).map(([k, v]) => `${k}: ${v}`).join(' · ') || 'No data yet'}
                      </div>
                    </div>
                  )}
                  </div>
                </>
              )}
          </div>
        )}
      </div>
    </div>
  )
}
