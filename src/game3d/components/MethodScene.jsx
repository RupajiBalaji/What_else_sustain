import React from 'react'

// A side view makes the tool, residue and soil visible together at phone sizes.
export default function MethodScene({ method, label }) {
  const seed = method === 'happy_seeder'
  return <svg viewBox="0 0 320 94" role="img" aria-label={label} className="method-scene" data-testid={'diagram-' + method}>
    <rect width="320" height="94" fill="#303d49"/>
    <path fill="#526354" d="M0 38L50 18 110 41 195 23 246 32 320 17V70H0Z"/>
    <path fill="#795139" d="M0 61H320V94H0Z"/>
    <path stroke="#ad7750" strokeWidth="4" d="M0 63H320"/>
    {Array.from({length:20},(_,i)=><path key={i} transform={'translate('+ (16*i) +' 61)'}
      d={method === 'mulch' || seed ? 'M0 -2l14 -4M2 -6l16 5' : 'M4 0l-2 -10M7 0v-8M10 0l3 -12'}
      stroke="#e6bb69" strokeWidth="2.5"/>)}
    {seed && <>
      {[26,55,84,113,142].map(x=><g key={x}>
        <ellipse cx={x} cy="74" rx="4" ry="2.5" fill="#ffe8b2"/>
        <path className="shoot" d={'M'+x+' 72v-22q-10 -1 -10 -10q11 2 10 10q2 -14 12 -15q-1 12 -12 15'} stroke="#b4d488" strokeWidth="2" fill="#b4d488"/>
      </g>)}
      <g className="rig">
        <path d="M157 29h45l-8 19h-29Z" fill="#efb459"/>
        <path d="M169 47v21m18 -21v21m-24 -18h55" stroke="#d7d9d9" strokeWidth="4"/>
        <path d="M213 47V16h25l6 15h28v16Z" fill="#bd623d"/>
        <path d="M218 20h16l4 11h-20Z" fill="#b9d9db"/>
        <path d="M207 15h36" stroke="#f4cf91" strokeWidth="4"/>
        {[222,264].map(x=><g key={x}><circle cx={x} cy={x===222?46:50} r={x===222?15:11} fill="#192127"/><circle cx={x} cy={x===222?46:50} r="6" fill="#bdad94"/></g>)}
      </g>
    </>}
    {method === 'burn' && <>
      <path d="M237 61V39h51v22Z" fill="#e3bc88"/><path d="M229 39l31 -17 35 17Z" fill="#ac5333"/><path d="M253 61v-15h11v15" stroke="#433735" fill="#433735"/>
      {[51,78,105].map(x=><path key={x} d={'M'+x+' 60q-16 -8 1 -28q3 12 9 15l4 -8q10 22 -14 21'} fill="#ef9344"/>)}
      {[0,1,2,3,4,5].map(i=><ellipse key={i} className="drift" cx={97+i*25} cy={28-i*2} rx={14+i*2} ry="10" fill="#b5ada6" opacity=".6"/>)}
    </>}
    {method==='bale_sell' && <g className="rig">
      <path d="M67 48h175V26h24l16 18v13H67Z" fill="#b65b38"/>
      <path d="M249 31h14l9 11h-23Z" fill="#b9d9db"/>
      {[89,138,258].map(x=><circle key={x} cx={x} cy="56" r="9" fill="#171f25"/>)}
      {[97,147,197].map(x=><g key={x}><circle cx={x} cy="31" r="17" fill="#efc47a"/><circle cx={x} cy="31" r="11" fill="none" stroke="#ad7138" strokeWidth="3"/></g>)}
    </g>}
    {method==='mulch' && <>
      <path d="M0 57H320" stroke="#e1ac56" strokeWidth="7" strokeDasharray="12 2"/>
      {[40,80,120,160,200,240,280].map(x=><path key={x} d={'M'+x+' 69q-10 13 0 13q10 0 0 -13'} fill="#8dc2db"/>)}
    </>}
    {method==='compost' && <>
      <path d="M62 59q37 -61 77 0" fill="#d7a34d"/><path d="M185 59q37 -61 77 0" fill="#523324"/>
      <path d="M48 12h48v6h-9v5" fill="none" stroke="#d7d9d9" strokeWidth="5"/>
      <path d="M86 26l-22 15m23 -15v9m2 -9l20 10" stroke="#b0d4e1" strokeWidth="3" strokeDasharray="3 3"/>
      <path d="M136 32h42l-8 -8m8 8l-8 8" stroke="#fff1ce" strokeWidth="3" fill="none"/>
    </>}
  </svg>
}
