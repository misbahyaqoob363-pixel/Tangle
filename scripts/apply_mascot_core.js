const fs = require('fs');
const filePath = 'c:/Users/misba/Downloads/relationship-analysis-agent-nextjs/rel-next/public/index.html';
let html = fs.readFileSync(filePath, 'utf8');

// 1. Upgrade Mascot CSS with smooth keyframe animations (scribble, wave, bob, question pop)
const oldMascotCss = `/* Mascot Styles */
.mascot-container{
  display:flex;
  flex-direction:column;
  align-items:center;
  justify-content:center;
  position:relative;
  transition:all .3s ease;
}
.mascot-svg{
  width:140px;
  height:140px;
  filter:drop-shadow(3px 4px 8px var(--shadow-dark));
  animation:biscuitBob 3s ease-in-out infinite;
}
@keyframes biscuitBob{
  0%,100%{transform:translateY(0)}
  50%{transform:translateY(-6px)}
}
@keyframes biscuitShake{
  0%,100%{transform:rotate(0)}
  25%{transform:rotate(-6deg)}
  75%{transform:rotate(6deg)}
}
@keyframes biscuitPop{
  0%{transform:scale(0.85)}
  60%{transform:scale(1.08)}
  100%{transform:scale(1)}
}
.mascot-shake{animation:biscuitShake .4s ease 3}
.mascot-pop{animation:biscuitPop .4s cubic-bezier(0.175, 0.885, 0.32, 1.275)}`;

const newMascotCss = `/* Mascot Styles */
.mascot-container{
  display:flex;
  flex-direction:column;
  align-items:center;
  justify-content:center;
  position:relative;
  transition:all .3s ease;
}
.mascot-svg{
  filter:drop-shadow(3px 4px 10px var(--shadow-dark));
  animation:charBob 3.2s ease-in-out infinite;
}
@keyframes charBob{
  0%,100%{transform:translateY(0)}
  50%{transform:translateY(-5px)}
}
@keyframes charShake{
  0%,100%{transform:rotate(0)}
  25%{transform:rotate(-5deg)}
  75%{transform:rotate(5deg)}
}
@keyframes charPop{
  0%{transform:scale(0.86)}
  60%{transform:scale(1.06)}
  100%{transform:scale(1)}
}
@keyframes charScribble{
  0%,100%{transform:rotate(-28deg) translate(0, 0)}
  50%{transform:rotate(-36deg) translate(-2px, 3px)}
}
@keyframes charWave{
  0%,100%{transform:rotate(0deg)}
  25%{transform:rotate(-18deg)}
  75%{transform:rotate(12deg)}
}
@keyframes charQuestionPop{
  0%{transform:scale(0) translateY(8px); opacity:0}
  60%{transform:scale(1.2) translateY(-2px); opacity:1}
  100%{transform:scale(1) translateY(0); opacity:1}
}
.char-shake{animation:charShake .35s ease 3}
.char-pop{animation:charPop .35s cubic-bezier(0.175, 0.885, 0.32, 1.275)}
.char-scribble{animation:charScribble .28s ease-in-out infinite; transform-origin: 104px 105px}
.char-wave{animation:charWave 1.4s ease-in-out infinite; transform-origin: 106px 102px}
.char-qmark{animation:charQuestionPop .4s cubic-bezier(0.175, 0.885, 0.32, 1.275) forwards}`;

if (html.includes(oldMascotCss)) {
  html = html.replace(oldMascotCss, newMascotCss);
  console.log('Mascot CSS replaced successfully');
} else {
  console.log('oldMascotCss exact match not found');
}

// 2. Replace the Mascot component with the new versatile character component
const pMascotStart = html.indexOf('const Mascot=');
const pMascotEnd = html.indexOf('/* ---------- PART 3.4 NEW CHARTS ---------- */', pMascotStart);

const newMascotComponent = `const Mascot=({
  state='idle',
  size=140,
  quote='',
  caption='',
  isWriting=false,
  showQuestion=false,
  interactive=false,
  onClick=null,
  className=''
})=>{
  const [animClass,setAnimClass]=useState('');
  const [blink,setBlink]=useState(false);
  const [tapped,setTapped]=useState(false);

  useEffect(()=>{
    if(state==='red') setAnimClass('char-shake');
    else if(state==='green'||state==='celebrating'||tapped) setAnimClass('char-pop');
    else setAnimClass('');
  },[state, tapped]);

  useEffect(()=>{
    const interval=setInterval(()=>{
      setBlink(true);
      setTimeout(()=>setBlink(false),140);
    },Math.random()*2600+3000);
    return()=>clearInterval(interval);
  },[]);

  // State flags
  const isShocked = state==='red';
  const isConcerned = state==='concerned';
  const isHappy = state==='green'||state==='celebrating'||state==='waving';
  const isWaving = state==='waving';
  const isThinking = state==='thinking';
  const isReading = state==='reading'||state==='analyzing'||isWriting;
  const isAdvising = state==='advising'||state==='speaking';

  const handleClick=()=>{
    setTapped(true);
    setTimeout(()=>setTapped(false), 450);
    if(onClick) onClick();
  };

  return h\`<div className=\${'mascot-container '+(className||'')} onClick=\${handleClick} style=\${{cursor:interactive?'pointer':'default'}}>
    <div className=\${animClass} style=\${{position:'relative',display:'inline-block'}}>
      
      <!-- Interactive Question Mark Bubble like Reference Video -->
      \${(showQuestion || isThinking || isReading) ? h\`<div className="char-qmark" style=\${{
        position:'absolute',
        top: 2,
        left: 2,
        background:'var(--accent)',
        color:'#ffffff',
        width: 24,
        height: 24,
        borderRadius:'50%',
        display:'flex',
        alignItems:'center',
        justifyContent:'center',
        fontSize: 14,
        fontWeight: 800,
        fontFamily:'Space Grotesk',
        boxShadow:'0 3px 8px var(--shadow-dark)',
        zIndex: 5
      }}>?</div>\` : null}

      <svg className="mascot-svg" width=\${size} height=\${size} viewBox="0 0 160 160" fill="none" xmlns="http://www.w3.org/2000/svg">
        <!-- Ground Shadow -->
        <ellipse cx="80" cy="148" rx="42" ry="7" fill="var(--shadow-dark)" opacity="0.32"/>

        <!-- Ears -->
        <g style=\${{transformOrigin:'80px 70px'}}>
          <!-- Left Ear -->
          <g style=\${{transform:isShocked?'rotate(-12deg) translate(-2px,-6px)':isConcerned?'rotate(-8deg)':isHappy?'rotate(-3deg)':isThinking?'rotate(4deg)':'rotate(-2deg)'}}>
            <ellipse cx="54" cy="36" rx="15" ry="30" fill="#FCE4EC"/>
            <ellipse cx="54" cy="36" rx="8" ry="22" fill="#F48FB1"/>
          </g>
          <!-- Right Ear -->
          <g style=\${{transform:isShocked?'rotate(14deg) translate(2px,-6px)':isConcerned?'rotate(12deg)':isHappy?'rotate(3deg)':isThinking?'rotate(12deg)':'rotate(4deg)'}}>
            <ellipse cx="106" cy="36" rx="15" ry="30" fill="#FCE4EC"/>
            <ellipse cx="106" cy="36" rx="8" ry="22" fill="#F48FB1"/>
          </g>
        </g>

        <!-- Body & Hoodie -->
        <ellipse cx="80" cy="116" rx="34" ry="28" fill="#5B4D8C"/>
        <!-- Hoodie Pouch -->
        <path d="M60 120 Q80 134 100 120 L96 132 Q80 138 64 132 Z" fill="#4A3D74"/>
        <!-- Hoodie Drawstring cords -->
        <path d="M74 104 Q72 114 70 122" stroke="#FFFFFF" strokeWidth="2" strokeLinecap="round"/>
        <path d="M86 104 Q88 114 90 122" stroke="#FFFFFF" strokeWidth="2" strokeLinecap="round"/>
        <circle cx="70" cy="123" r="1.8" fill="#F48FB1"/>
        <circle cx="90" cy="123" r="1.8" fill="#F48FB1"/>

        <!-- Shoes / Feet with white soles -->
        <ellipse cx="60" cy="143" rx="14" ry="7.5" fill="#5B4D8C"/>
        <ellipse cx="100" cy="143" rx="14" ry="7.5" fill="#5B4D8C"/>
        <ellipse cx="60" cy="144" rx="11" ry="3.5" fill="#FFFFFF"/>
        <ellipse cx="100" cy="144" rx="11" ry="3.5" fill="#FFFFFF"/>

        <!-- Head -->
        <circle cx="80" cy="76" r="33" fill="#FCE4EC"/>

        <!-- Rosy Blush Cheeks -->
        <ellipse cx="58" cy="84" rx="7.5" ry="4.5" fill="#F48FB1" opacity=\${isHappy?0.95:0.6}/>
        <ellipse cx="102" cy="84" rx="7.5" ry="4.5" fill="#F48FB1" opacity=\${isHappy?0.95:0.6}/>

        <!-- Eyes -->
        \${isShocked ? h\`
          <!-- Shocked wide eyes -->
          <circle cx="68" cy="72" r="6" fill="#2B2640"/>
          <circle cx="92" cy="72" r="6" fill="#2B2640"/>
          <circle cx="66" cy="70" r="2" fill="#FFFFFF"/>
          <circle cx="90" cy="70" r="2" fill="#FFFFFF"/>
          <path d="M110 52 C110 49 115 44 115 44 C115 44 120 49 120 52 C120 55 115 57 115 57 C115 57 110 55 110 52 Z" fill="#64B5F6"/>
        \` : isHappy ? h\`
          <!-- Cheerful curved eyes -->
          <path d="M63 73 Q68 66 73 73" stroke="#2B2640" strokeWidth="2.8" strokeLinecap="round" fill="none"/>
          <path d="M87 73 Q92 66 97 73" stroke="#2B2640" strokeWidth="2.8" strokeLinecap="round" fill="none"/>
        \` : isConcerned ? h\`
          <!-- Worried eyes and tilted brows -->
          <path d="M63 66 L73 69" stroke="#2B2640" strokeWidth="2" strokeLinecap="round"/>
          <path d="M97 66 L87 69" stroke="#2B2640" strokeWidth="2" strokeLinecap="round"/>
          <circle cx="68" cy="74" r="4.5" fill="#2B2640"/>
          <circle cx="92" cy="74" r="4.5" fill="#2B2640"/>
        \` : blink ? h\`
          <!-- Blink -->
          <line x1="63" y1="73" x2="73" y2="73" stroke="#2B2640" strokeWidth="2.5" strokeLinecap="round"/>
          <line x1="87" y1="73" x2="97" y2="73" stroke="#2B2640" strokeWidth="2.5" strokeLinecap="round"/>
        \` : h\`
          <!-- Sparkly big cartoon eyes -->
          <circle cx="68" cy="72" r="5" fill="#2B2640"/>
          <circle cx="92" cy="72" r="5" fill="#2B2640"/>
          <circle cx="66.5" cy="70" r="1.8" fill="#FFFFFF"/>
          <circle cx="90.5" cy="70" r="1.8" fill="#FFFFFF"/>
        \`}

        <!-- Cute Button Nose -->
        <ellipse cx="80" cy="78" rx="4" ry="2.8" fill="#C93C6C"/>

        <!-- Mouth -->
        \${isShocked ? h\`
          <ellipse cx="80" cy="85" rx="4" ry="6" fill="#2B2640"/>
        \` : isHappy ? h\`
          <path d="M74 82 Q80 89 86 82" stroke="#C93C6C" strokeWidth="2.5" strokeLinecap="round" fill="none"/>
        \` : isAdvising ? h\`
          <!-- Speaking mouth -->
          <ellipse cx="80" cy="83" rx="3.5" ry="4" fill="#C93C6C"/>
          <ellipse cx="80" cy="84" rx="2.5" ry="2" fill="#FFFFFF"/>
        \` : isConcerned ? h\`
          <path d="M75 86 Q80 83 85 86" stroke="#2B2640" strokeWidth="2" strokeLinecap="round" fill="none"/>
        \` : h\`
          <path d="M75 82 Q80 86 85 82" stroke="#C93C6C" strokeWidth="2.2" strokeLinecap="round" fill="none"/>
        \`}

        <!-- Arms & Props -->
        \${isReading ? h\`
          <!-- Left Arm holding Checklist Clipboard -->
          <ellipse cx="58" cy="112" rx="9" ry="6" fill="#FCE4EC" transform="rotate(20 58 112)"/>
          <!-- Clipboard -->
          <rect x="66" y="98" width="28" height="36" rx="3.5" fill="#FFF9C4" stroke="#D7CCC8" strokeWidth="1.5"/>
          <rect x="74" y="94" width="12" height="6" rx="2" fill="#8D6E63"/>
          <!-- Checklist items (animated check marks) -->
          <rect x="70" y="104" width="4" height="4" rx="1" fill="none" stroke="#2B2640" strokeWidth="1"/>
          <line x1="77" y1="106" x2="89" y2="106" stroke="#5B4D8C" strokeWidth="1.5" strokeLinecap="round"/>
          
          <rect x="70" y="112" width="4" height="4" rx="1" fill="none" stroke="#2B2640" strokeWidth="1"/>
          <line x1="77" y1="114" x2="89" y2="114" stroke="#5B4D8C" strokeWidth="1.5" strokeLinecap="round"/>

          <rect x="70" y="120" width="4" height="4" rx="1" fill="none" stroke="#2B2640" strokeWidth="1"/>
          <line x1="77" y1="122" x2="86" y2="122" stroke="#5B4D8C" strokeWidth="1.5" strokeLinecap="round"/>

          <!-- Right Arm holding pen with active scribbling animation -->
          <g className="char-scribble">
            <ellipse cx="102" cy="106" rx="8" ry="6" fill="#FCE4EC" transform="rotate(-30 102 106)"/>
            <line x1="98" y1="110" x2="88" y2="118" stroke="#1E88E5" strokeWidth="2.5" strokeLinecap="round"/>
          </g>
        \` : isAdvising ? h\`
          <!-- Advising pose: Left hand resting, right hand raised index finger -->
          <ellipse cx="54" cy="114" rx="8" ry="6" fill="#FCE4EC" transform="rotate(15 54 114)"/>
          <g style=\${{transformOrigin:'106px 108px'}}>
            <ellipse cx="104" cy="108" rx="8" ry="6" fill="#FCE4EC"/>
            <!-- Raised index finger -->
            <path d="M104 106 L104 96" stroke="#FCE4EC" strokeWidth="4" strokeLinecap="round"/>
            <path d="M109 95 Q114 97 109 101" stroke="var(--accent)" strokeWidth="1.5" strokeLinecap="round" fill="none"/>
          </g>
        \` : isWaving ? h\`
          <!-- Left Arm relaxed, Right Arm waving enthusiastically -->
          <ellipse cx="54" cy="114" rx="8" ry="6" fill="#FCE4EC" transform="rotate(15 54 114)"/>
          <g className="char-wave">
            <ellipse cx="108" cy="100" rx="9" ry="6" fill="#FCE4EC" transform="rotate(-40 108 100)"/>
            <circle cx="114" cy="94" r="5" fill="#FCE4EC"/>
          </g>
        \` : isThinking ? h\`
          <ellipse cx="56" cy="114" rx="8" ry="6" fill="#FCE4EC"/>
          <!-- Paw to chin -->
          <ellipse cx="88" cy="92" rx="7" ry="7" fill="#FCE4EC"/>
        \` : h\`
          <!-- Idle Arms -->
          <ellipse cx="54" cy="114" rx="8" ry="6" fill="#FCE4EC" transform="rotate(15 54 114)"/>
          <ellipse cx="106" cy="114" rx="8" ry="6" fill="#FCE4EC" transform="rotate(-15 106 114)"/>
        \`}
      </svg>
    </div>
    \${caption ? h\`<div style=\${{fontSize:13,fontWeight:700,fontFamily:'Space Grotesk',color:'var(--accent)',marginTop:6,textAlign:'center'}}>\${caption}</div>\` : null}
    \${quote ? h\`<div style=\${{maxWidth:280,fontSize:11.5,fontStyle:'italic',color:'var(--text-muted)',marginTop:3,textAlign:'center'}}>" \${quote} "</div>\` : null}
  </div>\`;
};

`;

html = html.substring(0, pMascotStart) + newMascotComponent + html.substring(pMascotEnd);
fs.writeFileSync(filePath, html, 'utf8');
console.log('Mascot component upgraded!');
