import SeederStatus from './SeederStatus'
import { seederCoverage } from '../world/residue'
import { useEffect, useRef, useState } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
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
    'गाँव में धुआँ · हवा के साथ धुआँ गाँव के घरों तक पहुँचता है।',
    'वापस चलें · वही खेत, वही पराली। दूसरा तरीका आज़माएँ।',
    'हैप्पी सीडर · ट्रैक्टर पराली के बीच गेहूँ बोता है।',
    'बिना आग · पराली मिट्टी ढकती है और नमी बनाए रखती है।'],
  te: ['ఆపు','కొనసాగించు','మళ్లీ చూడు','మీరే ఆడండి','హోమ్','డెమో పురోగతి',
    'వరి కోత · యంత్రం చివరి వరుసను కోస్తోంది.',
    'గడ్డి మిగిలింది · రైతు ఏం చేయాలి?',
    'మంటలు · గడ్డి కాలితే పొగ వస్తుంది.',
    'గ్రామంలో పొగ · గాలితో పొగ ఊరిలోని ఇళ్లకు చేరుతుంది.',
    'వెనక్కి వెళ్దాం · అదే పొలం, అదే గడ్డి. మరో మార్గం చూద్దాం.',
    'హ్యాపీ సీడర్ · ట్రాక్టర్ గడ్డి మధ్యే గోధుమ విత్తుతుంది.',
    'మంటలు లేవు · గడ్డి నేలను కప్పి తేమను నిలుపుతుంది.'],
}

export function DemoCamera() {
  const frame = useGame3D()
  const first = useRef(true)
  const invalidate = useThree(state => state.invalidate)
  useEffect(() => {
    if (frame.demoStopped) invalidate()
  }, [frame.demoStopped, frame.demoTime, invalidate])
  useFrame(({ camera, size }) => {
    const [position, target] = demoShot(frame, camera.aspect, size.height)
    // Pull back on narrow phones to keep the implement and the crop in view.
    const zoomOut = frame.demoTime >= 40150 ? 1 : Math.min(1.48, Math.max(1, 1 / camera.aspect))
    camera.position.set(...position)
    if (zoomOut > 1) {
      camera.position.x += (position[0] - target[0]) * (zoomOut - 1)
      camera.position.y += (position[1] - target[1]) * (zoomOut - 1)
      camera.position.z += (position[2] - target[2]) * (zoomOut - 1)
      target[1] -= .8
    }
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
  const chapters = words.slice(6)
  const sceneName = { en: 'Jump to scene', hi: 'दृश्य चुनें', te: 'సన్నివేశాన్ని ఎంచుకోండి' }[language]
  const sceneTitle = title => title.split(' · ')[0]
  const current = chapters[frame.chapter]
  return <Game3DContext.Provider value={{ ...game, ...frame, demoStopped: ready && !running, onDemoReady: setReady }}>
    {children}
    <div className="farm-demo" data-testid="demo-mode-pill" data-chapter={frame.chapter}>
      <div className="demo-story">
        <div className="demo-picker">
          <b aria-hidden="true">{frame.chapter + 1}/{starts.length} ▾</b>
          <select aria-label={sceneName} data-testid="demo-scenes" value={frame.chapter}
          onChange={event => seek(starts[Number(event.target.value)])}>
          {chapters.map((title, i) => <option key={i} value={i}>
            {i + 1}/{starts.length} · {sceneTitle(title)}
          </option>)}
          </select>
        </div>
        <div style={{ flex: 1 }}>
          <span aria-live="polite"><strong>{sceneTitle(current)}</strong> · {current.split(' · ')[1]}</span>
          {frame.chapter === 5 && <SeederStatus coverage={seederCoverage(frame.alternativeProgress)} language={language} />}
        </div>
      </div>
      <div className="demo-clock">
        <input aria-label={words[5]} type="range" min="0" max={duration} step="100"
          aria-valuetext={Math.floor(elapsed / 1000) + 's / 60s · ' + sceneTitle(current)} value={elapsed} onChange={event => seek(Number(event.target.value))} />
        <span data-testid="demo-time">{Math.floor(elapsed / 1000)}s / 60s</span>
      </div>
      <div className="demo-actions">
        <button type="button" data-testid="demo-pause" disabled={!ready} onClick={() => {
          if (finished) { seek(0); setPaused(false) }
          else setPaused(!paused)
        }}>{words[finished ? 2 : paused ? 1 : 0]}</button>
        <button type="button" onClick={onExit}>{words[4]}</button>
        <button type="button" data-testid="demo-play" onClick={onPlay}>{words[3]}<span aria-hidden="true"> →</span></button>
      </div>
    </div>
  </Game3DContext.Provider>
}
