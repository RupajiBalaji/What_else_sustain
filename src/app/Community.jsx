import { useEffect, useState } from 'react'
import FarmDialog from '../components/FarmDialog'
import { useLanguage } from '../context/LanguageContext'
import { getOrCreateSessionId, loadUserProfile } from '../utils/profileStorage'
import { getMistakes } from '../content'
import { challengeDay, getChallenge, getRoleRewards, rankLabel } from './rewards'
import { communityText } from './communityText'
import '../components/passport.css'
import './community.css'

function saveCertificate(text, rank, count, xp) {
  const canvas = document.createElement('canvas')
  canvas.width = 1500
  canvas.height = 1000
  const ctx = canvas.getContext('2d')
  ctx.fillStyle = '#102721'
  ctx.fillRect(0, 0, 1500, 1000)
  ctx.strokeStyle = '#edc680'
  ctx.lineWidth = 3
  for (const inset of [40, 54]) ctx.strokeRect(inset, inset, 1500 - inset * 2, 1000 - inset * 2)
  ctx.textAlign = 'center'
  const line = (label, y, size, color = '#ffe0a4') => {
    ctx.font = '600 ' + size + 'px system-ui'
    ctx.fillStyle = color
    ctx.fillText(label, 750, y, 1300)
  }
  line('WHAT ELSE SUSTAIN', 165, 36)
  line(text.certificate, 330, 78, '#fffff5')
  ctx.beginPath()
  ctx.arc(750, 495, 87, 0, 2 * Math.PI)
  ctx.stroke()
  line('✓', 530, 98)
  line(rank + '  ·  ' + xp + ' XP', 710, 62, '#fffff5')
  line(text.points + '  ·  ' + count, 810, 44)
  const link = document.createElement('a')
  link.download = 'What-Else-Sustain.png'
  link.href = canvas.toDataURL()
  link.click()
}

function Scores({ text, student }) {
  const [board, setBoard] = useState(null)
  const [refresh, setRefresh] = useState(0)
  useEffect(() => {
    const request = new AbortController()
    const timer = setTimeout(() => request.abort(), 8000)
    let active = true
    async function load() {
      try {
        const res = await fetch('/api/community/week', {
          method:'POST', headers:{'Content-Type':'application/json'},
          body:JSON.stringify({session_id:getOrCreateSessionId()}), signal:request.signal,
        })
        const data = res.ok && await res.json()
        if (!Number.isInteger(data.pledges) || !Number.isInteger(data.participants)) throw Error()
        if (active) setBoard(data)
      } catch {
        if (active) setBoard(false)
      } finally {
        clearTimeout(timer)
      }
    }
    load()
    return () => { active = false; clearTimeout(timer); request.abort() }
  }, [refresh])
  const teams = student && Array.isArray(board?.teams) && board.teams.length === 2
  return <section data-testid="community-board">
    <h3>{text.board}</h3>
    <div aria-live="polite">
      {board ? <>
        <div>{text.players} · {board.participants}</div>
        <div>{text.points} · {board.pledges}</div>
        {teams ? <>
          <h3>{text.teams}</h3>
          {[0,1].sort((a,b) => board.teams[b] - board.teams[a]).map(i =>
            <div key={i} className="team-score">
              <span>#{board.teams[i] < board.teams[1-i] ? 2 : 1} {text.names[i]} {board.team === i && ' · ' + text.yours}</span>
              <b>{board.teams[i]}</b>
            </div>)}
          <p>{text.rules}</p>
        </> : <p>{text.join}</p>}
      </> : board === null ? text.loading : text.offline}
    </div>
    <button type="button" disabled={board === null} onClick={() => { setBoard(null); setRefresh(refresh + 1) }}>{text.refresh}</button>
  </section>
}

export default function Community({ title, role, onClose, onOpenMistake }) {
  const {language} = useLanguage()
  const text = communityText[language]
  const [failed, setFailed] = useState(false)
  const [day, setDay] = useState(challengeDay)
  useEffect(() => {
    const timer = setInterval(() => setDay(challengeDay()), 15000)
    return () => clearInterval(timer)
  }, [])
  const c = getChallenge(role, day)
  const rewards = getRoleRewards(role)
  const rank = rankLabel(rewards.rank, language)
  const activities = getMistakes().filter(m => m.simulation?.tier === 'mini')
  const count = activities.filter(m => rewards.pledgedIds.includes(m.simulation.ref)).length
  const next = activities.find(m => !c.weekly.includes(m.simulation.ref)) || activities[day % activities.length]
  const profile = loadUserProfile()
  const student = role === 'student' && profile?.classCode && profile.ageBand !== 'under_13'
  const message = text.earned + ' ' + rank + ' · ' + rewards.xp + ' XP'
  return <FarmDialog className="wes-passport wes-community" aria-labelledby="community-title" onClose={onClose}>
    <article>
      <header>
        <h2 id="community-title">{title}</h2>
        <button type="button" aria-label={text.close} onClick={onClose}>×</button>
      </header>
      <div className="passport-tracks">
        <section>
          <strong>{text.daily}</strong>
          <p data-testid="daily-mission">{c.last === day ? '✓ ' + text.complete : text.mission}</p>
          <div>{text.streak} · {c.streak} / {text.best} · {c.best}</div>
          <b>{c.best >= 3 ? '✓ ' : c.best + '/3 · '}{text.badge}</b>
        </section>
        <section>
          <strong>{text.week} · {c.weekly.length >= 3 ? '✓' : Math.min(3,c.weekly.length) + '/3'}</strong>
          <p>{text.goal}</p>
          <progress aria-label={text.week} value={Math.min(3,c.weekly.length)} max={3} />
        </section>
      </div>
      <button type="button" data-testid="challenge-play" onClick={() => onOpenMistake(next.id)}>
        {text.play} · {next.title[language]} →
      </button>
      <Scores key={day} text={text} student={student} />
      <section>
        <h3>{text.certificate}</h3>
        {count < 3 ? <p>{text.unlock} · {count}/3</p> : <>
          <p>{rank} · {rewards.xp} XP</p>
          <button type="button" data-testid="save-certificate" onClick={() => {
            try { saveCertificate(text, rank, count, rewards.xp); setFailed(false) }
            catch { setFailed(true) }
          }}>{text.download}</button>
          {failed && <p role="alert">{text.failed}</p>}
          {profile?.ageBand !== 'under_13' && <a target="_blank" rel="noopener noreferrer"
            href={'https://wa.me/?text=' + encodeURIComponent(message)}>{text.share} ↗</a>}
        </>}
      </section>
    </article>
  </FarmDialog>
}
