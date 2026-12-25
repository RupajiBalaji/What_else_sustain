import { useId } from 'react'

// The village layout stays fixed across both views. Only the model state and
// residue treatment change. Keep it lightweight enough for devices without WebGL.
export default function FutureLandscape({ point, method, focus }) {
  const id = useId().replace(/:/g, '')
  const burn = point.year > 0 && method === 'burn'
  const treatment = point.year > 0 ? method : null
  const foliage = point.soil / 100
  const haze = (100 - point.health) / 100
  const green = 'hsl(' + (28 + foliage * 62) + ' 44% 39%)'
  const camera = { health: 'translate(-89px, -40px) scale(1.55)', soil: 'translate(-82px, -132px) scale(1.7)' }
  return <svg className="future-art" viewBox="0 0 360 208" aria-hidden="true" focusable="false">
    <defs>
      <linearGradient id={id} x2="0" y2="1">
        <stop stopColor="#72bedb"/><stop offset=".6" stopColor="#ffedc2"/>
      </linearGradient>
      <g id={id + 'home'}>
        <path fill="#ffe1a4" d="M0 0h43v26H0z"/>
        <path fill="#c28c61" d="M43 0l10-9 12 9v26H43z"/>
        <path fill="#b35535" d="M-5 1L6-13h49L44 1z"/>
        <path fill="#78392f" d="M44 1l11-14L68 1h-5L54-8 48 1z"/>
        <path fill="#324e4b" d="M8 26V8h10v18zm18-10V7h10v9zm24-1V8h7v7z"/>
      </g>
    </defs>
    <g className="future-camera" style={{transform: camera[focus] || 'none'}}>
      <rect width="360" height="208" fill={'url(#' + id + ')'}/>
      <circle cx="76" cy="46" r="23" fill="#fff2ba"/>
      <path fill="#90b5ab" d="M0 94Q42 45 88 78T186 70T280 74Q325 46 360 67V118H0Z"/>
      <path fill="#547975" d="M0 107Q60 68 105 91T216 85T360 84V128H0Z"/>
      <path fill="#98814d" d="M0 109H360V208H0z"/>
      {[12, 43, 104, 142, 236, 298, 349].map((x,i) =>
        <g key={x} transform={'translate('+x+' '+(111+i%3*5)+')'}>
          <path stroke="#65452b" strokeWidth="4" d="M0 0v-40m0 26l-10-13M0-19l10-12"/>
          <g fill={green} opacity={.15 + foliage * .85}>
            <circle cy="-39" r={6+foliage*15}/><circle cx="-12" cy="-27" r={5+foliage*12}/>
            <circle cx="11" cy="-28" r={6+foliage*13} fill="#698d38"/>
          </g>
        </g>)}
      <use href={'#'+id+'home'} transform="translate(44 91) scale(.84)"/>
      <use href={'#'+id+'home'} transform="translate(159 76) scale(1.35)"/>
      <use href={'#'+id+'home'} transform="translate(264 91) scale(.95)"/>
      <path d="M123 108V62h16v46m-16-31h16" fill="none" stroke="#495c56" strokeWidth="3"/>
      <rect x="116" y="54" width="30" height="17" rx="4" fill="#d2e2d9"/>
      <path fill="#726053" opacity={haze*.67} d="M0 0h360v131H0z"/>
      <path fill="#83c8c8" stroke="#fff1bb" strokeWidth="3" d="M-10 121Q103 109 198 118T371 115v9Q295 135 193 125T-10 131Z"/>
      <path fill={burn ? '#493731' : '#906137'} d="M0 132H360V208H0z"/>
      {Array.from({length:16},(_,i) => <path key={i}
        d={'M'+(i*24)+' 131l'+((i-7)*24)+' 77'}
        stroke={burn ? '#302a27' : treatment === 'mulch' ? '#dab461' : green}
        strokeWidth={burn ? 6 : 5 + foliage * 9}/>)}
      <path fill="#dfb47c" d="M175 126L111 208H63l104-82z"/>
      {treatment === 'bale_sell' && [0,1,2].map(i => <g key={i} transform={'translate('+(202+i*33)+' 153)'}>
        <rect width="29" height="23" rx="4" fill="#f6c767"/><path stroke="#906137" strokeWidth="2" d="M7 0v23M22 0v23"/></g>)}
      {treatment === 'compost' && <path fill="#583720" d="M173 176q23-47 63 0zm51 0q32-61 73 0z"/>}
      {treatment === 'happy_seeder' && [0,1,2,3,4].map(i => <path key={i} fill="#b4e57a"
        transform={'translate('+(174+i*33)+' 176)'} d="M0 0Q0-17-12-19Q-12-5 0 0Q0-20 12-22Q12-7 0 0"/>)}
      {burn && <g>
        {[33,133,224,295].map(x=><g key={x} transform={'translate('+x+' 163)'}>
          <path fill="#fb8b3e" d="M-10 0Q-20-13 0-30Q-2-15 7-18Q18-6 10 0Z"/>
          <path fill="#ffe294" d="M-5 0L1-13 6 0Z"/>
          <path d="M0-27C-10-52 51-54 30-83S12-117 66-148" fill="none" stroke="#514c49" strokeWidth="22" strokeLinecap="round" opacity=".56"/>
        </g>)}
      </g>}
    </g>
  </svg>
}
