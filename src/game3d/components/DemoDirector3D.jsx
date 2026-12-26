import { useEffect, useRef, useState } from 'react'
import { useFrame } from '@react-three/fiber'
import { Game3DContext, useGame3D } from '../context/Game3DContext'
import { useLanguage } from '../../context/LanguageContext'
import { demoFrame, demoShot, duration, starts } from '../world/demo'
import './demo.css'

const copy = {
  en: ['Pause','Resume','Replay','Play yourself','Home','Demo progress',
    'Rice harvest · The combine cuts the last row.',
    'Straw remains · What should the farmer do?',
    'Burning · The straw catches fire and releases smoke.',
    'Downwind · Smoke reaches homes in the village.',
    'Rewind · Same field, same straw. Try a different choice.',
    'Happy Seeder · The tractor sows wheat through the straw.',
    'No fire · Straw covers the soil and helps it retain moisture.'],
  hi: ['रोकें','जारी रखें','फिर देखें','खुद खेलें','होम','डेमो की प्रगति',
    'धान की कटाई · मशीन आखिरी कतार काटती है।',
    'पराली बची है · किसान अब क्या करे?',
    'आग · पराली जलने से धुआँ निकलता है।',
    'हवा के साथ धुआँ गाँव के घरों तक पहुँचता है।',
    'वापस चलें · वही खेत, वही पराली। दूसरा तरीका आज़माएँ।',
    'हैप्पी सीडर · ट्रैक्टर पराली के बीच गेहूँ बोता है।',
    'बिना आग · पराली मिट्टी ढकती है और नमी बनाए रखती है।'],
  te: ['ఆపు','కొనసాగించు','మళ్లీ చూడు','మీరే ఆడండి','హోమ్','డెమో పురోగతి',
    'వరి కోత · యంత్రం చివరి వరుసను కోస్తోంది.',
    'గడ్డి మిగిలింది · రైతు ఏం చేయాలి?',
    'మంటలు · గడ్డి కాలితే పొగ వస్తుంది.',
    'గాలితో పొగ ఊరిలోని ఇళ్లకు చేరుతుంది.',
    'వెనక్కి వెళ్దాం · అదే పొలం, అదే గడ్డి. మరో మార్గం చూద్దాం.',
    'హ్యాపీ సీడర్ · ట్రాక్టర్ గడ్డి మధ్యే గోధుమ విత్తుతుంది.',
    'మంటలు లేవు · గడ్డి నేలను కప్పి తేమను నిలుపుతుంది.'],
}

export function DemoCamera() {
  const frame = useGame3D()
  const first = useRef(true)
  useFrame(({ camera }) => {
    const [position, target] = demoShot(frame)
    camera.position.set(...position)
    camera.lookAt(...target)
    if (first.current) {
      first.current = false
      frame.onDemoReady(true)
    }
  })
  return null
}

export default function DemoDirector3D({ children, onPlay, onExit }) {
  const game = useGame3D()
  const { language } = useLanguage()
  const words = copy[language]
  const [ready, setReady] = useState(false)
  const [paused, setPaused] = useState(false)
  const [hidden, setHidden] = useState(document.hidden)
  const [elapsed, setElapsed] = useState(0)
  const offset = useRef(0)
  const finished = elapsed >= duration
  const running = ready && !paused && !hidden && !finished

  useEffect(() => {
    const visibility = () => setHidden(document.hidden)
    document.addEventListener('visibilitychange', visibility)
    return () => document.removeEventListener('visibilitychange', visibility)
  }, [])

  // Only playback boundaries own the clock. Context updates cannot restart it.
  useEffect(() => {
    if (!running) return
    const origin = performance.now() - offset.current
    const tick = () => {
      offset.current = Math.min(duration, performance.now() - origin)
      setElapsed(offset.current)
    }
    const timer = setInterval(tick, 50)
    return () => clearInterval(timer)
  }, [running])

  function seek(ms) {
    setPaused(true)
    offset.current = ms
    setElapsed(ms)
  }

  const frame = demoFrame(elapsed)
  return <Game3DContext.Provider value={{ ...game, ...frame, onDemoReady: setReady }}>
    {children}
    <div className="farm-demo" data-testid="demo-mode-pill" data-chapter={frame.chapter}>
      <div className="demo-story" aria-live="polite">
        <b>{frame.chapter + 1}/{starts.length}</b> {words[6 + frame.chapter]}
      </div>
      <div className="demo-clock">
        <input aria-label={words[5]} type="range" min="0" max={duration} step="100"
          value={elapsed} onChange={event => seek(Number(event.target.value))} />
        <span data-testid="demo-time">{Math.floor(elapsed / 1000)}s / 60s</span>
      </div>
      <div className="demo-actions">
        <button type="button" data-testid="demo-pause" disabled={!ready} onClick={() => {
          if (finished) { seek(0); setPaused(false) }
          else setPaused(!paused)
        }}>{words[finished ? 2 : paused ? 1 : 0]}</button>
        <button type="button" onClick={onExit}>{words[4]}</button>
        <button type="button" data-testid="demo-play" onClick={onPlay}>{words[3]} →</button>
      </div>
    </div>
  </Game3DContext.Provider>
}
