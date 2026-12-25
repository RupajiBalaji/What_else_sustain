import FarmDialog from './FarmDialog'
import { getRoleRewards, PLEDGE_XP, rankLabel } from '../app/rewards'
import { passportProgress, readFarm } from '../app/passport'
import { getMistakes } from '../content'
import { loadUserProfile } from '../utils/profileStorage'
import { useLanguage } from '../context/LanguageContext'
import './passport.css'

const copy = {
  en: {
    close: 'Close', next: 'Next', max: 'Top level', level: 'Level',
    role: 'Pledges', farm: 'Shared farm on this device', season: 'season', seasons: 'seasons', clean: 'without burning',
    stamps: 'Stamps', mission: 'Next activity', done: 'All activities pledged!',
    earn: 'XP per new activity pledge', earned: 'Earned', start: 'Start a farm season',
    goals: ['First pledge', '3 pledges', '5 pledges', '1 season without burning',
      '3 seasons without burning', '3 pledges + 1 season without burning'],
  },
  hi: {
    close: 'बंद करें', next: 'अगला', max: 'सर्वोच्च स्तर', level: 'स्तर',
    role: 'संकल्प', farm: 'इस डिवाइस पर साझा खेत', season: 'मौसम', seasons: 'मौसम', clean: 'बिना जलाए',
    stamps: 'मुहरें', mission: 'अगली गतिविधि', done: 'सभी गतिविधियों के संकल्प पूरे!',
    earn: 'XP हर नई गतिविधि के संकल्प पर', earned: 'मिला', start: 'खेती का मौसम शुरू करें',
    goals: ['पहला संकल्प', '3 संकल्प', '5 संकल्प', 'बिना जलाए 1 मौसम',
      'बिना जलाए 3 मौसम', '3 संकल्प और बिना जलाए 1 मौसम'],
  },
  te: {
    close: 'మూసివేయి', next: 'తదుపరి', max: 'అత్యున్నత స్థాయి', level: 'స్థాయి',
    role: 'ప్రతిజ్ఞలు', farm: 'ఈ పరికరంలో అందరి పొలం', season: 'సీజన్', seasons: 'సీజన్లు', clean: 'కాల్చకుండా',
    stamps: 'ముద్రలు', mission: 'తదుపరి ఆట', done: 'అన్ని ఆటల ప్రతిజ్ఞలు పూర్తయ్యాయి!',
    earn: 'XP ప్రతి కొత్త ఆటలో ప్రతిజ్ఞ చేస్తే', earned: 'సాధించారు', start: 'వ్యవసాయ సీజన్ ప్రారంభించండి',
    goals: ['మొదటి ప్రతిజ్ఞ', '3 ప్రతిజ్ఞలు', '5 ప్రతిజ్ఞలు', 'కాల్చకుండా 1 సీజన్',
      'కాల్చకుండా 3 సీజన్లు', '3 ప్రతిజ్ఞలు మరియు కాల్చకుండా 1 సీజన్'],
  },
}

function Track({ label, name, xp, nextXp, text, children }) {
  return <section>
    <div>{label}</div>
    <strong>{name} · {xp} XP</strong>
    <progress aria-label={label} value={xp} max={nextXp || xp || 1} />
    <div>{nextXp ? text.next + ' · ' + nextXp + ' XP' : text.max}</div>
    <div>{children}</div>
  </section>
}

export default function Passport({ title, onClose, role = loadUserProfile()?.role || 'citizen',
  farm = readFarm(), onOpenMistake, onOpenFarmSim }) {
  const { language, t } = useLanguage()
  const text = copy[language]
  const roles = { farmer: 'profile.roleFarmer', student: 'profile.roleStudent',
    homemaker: 'landing.pathHomemakerTitle', citizen: 'profile.roleCitizen' }
  const rewards = getRoleRewards(role)
  const activities = getMistakes().filter(m => m.simulation?.tier === 'mini')
  const p = passportProgress(rewards, activities, farm)
  const rank = rankLabel(rewards.rank, language)
  const total = p.stamps.filter(([value, goal]) => value >= goal).length
  return <FarmDialog className="wes-passport" aria-labelledby="passport-title" onClose={onClose}>
    <article>
      <header>
        <h2 id="passport-title">{title}</h2>
        <button type="button" aria-label={text.close} onClick={onClose}>×</button>
      </header>
      <div className="passport-tracks">
        <Track label={t(roles[role]) + ' · ' + text.role + ' ' + p.count + '/' + activities.length}
          name={rank} xp={rewards.xp} nextXp={rewards.nextXp} text={text}>
          +{PLEDGE_XP} {text.earn}
        </Track>
        <Track label={text.farm} name={text.level + ' ' + p.level} xp={p.xp} nextXp={p.nextXp} text={text}>
          {p.seasons} {p.seasons === 1 ? text.season : text.seasons} · {p.clean} {text.clean}
        </Track>
      </div>
      <h3 data-testid="passport-total">{text.stamps} · {total}/{p.stamps.length}</h3>
      <ul>
        {p.stamps.map(([value, goal], i) => <li key={i} data-earned={value >= goal}>
          <b>{value >= goal ? '✓ ' + text.earned : value + '/' + goal}</b>
          {text.goals[i]}
        </li>)}
      </ul>
      {p.next ? onOpenMistake && <button type="button" data-testid="passport-next"
        onClick={() => onOpenMistake(p.next.id)}>{text.mission} · {p.next.title[language]} →</button>
        : <p>{text.done}</p>}
      {!p.next && onOpenFarmSim && <button type="button" onClick={onOpenFarmSim}>{text.start} →</button>}
    </article>
  </FarmDialog>
}
