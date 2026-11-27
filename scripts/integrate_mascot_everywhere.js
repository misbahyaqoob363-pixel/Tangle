const fs = require('fs');
const filePath = 'c:/Users/misba/Downloads/relationship-analysis-agent-nextjs/rel-next/public/index.html';
let html = fs.readFileSync(filePath, 'utf8');

// ==========================================
// 1. UPDATE HOME SCREEN WITH LIVELY MASCOT
// ==========================================
const oldHomeHeader = `    <div style=\${{textAlign:'center',padding:'12px 0 6px'}}>
      <div style=\${{width:48,height:48,borderRadius:14,background:'var(--accent-soft)',color:'var(--accent)',display:'inline-flex',alignItems:'center',justifyContent:'center',marginBottom:12}}>
        <\${Icon} name="pulse" size=24/>
      </div>
      <h1>Relationship Intelligence</h1>
      <p className="sub">Evidence-grounded behavioral analysis across interpersonal communication frameworks.</p>
    </div>`;

const newHomeHeader = `    <div style=\${{textAlign:'center',padding:'8px 0 4px',display:'flex',flexDirection:'column',alignItems:'center'}}>
      <!-- Living Mascot Welcoming the User -->
      <div style=\${{marginBottom:4}}>
        <\${Mascot}
          state="waving"
          size=115
          interactive=\${true}
          caption=""
        />
      </div>
      <h1 style=\${{margin:'4px 0 4px'}}>Relationship Intelligence</h1>
      <p className="sub" style=\${{marginBottom:16}}>Evidence-grounded behavioral analysis across interpersonal communication frameworks.</p>
    </div>`;

if (html.includes(oldHomeHeader)) {
  html = html.replace(oldHomeHeader, newHomeHeader);
  console.log('Home screen header upgraded with animated Mascot!');
} else {
  console.log('oldHomeHeader not found');
}

// ==========================================
// 2. UPDATE AI ADVISOR SCREEN (REFERENCE VIDEO STYLE)
// ==========================================
// 2a. Update RobotAvatar to support states: reading (clipboard + scribbling), advising (speaking with finger up), idle
const oldRobotAvatar = `  // Mascot Biscuit Avatar for AI Advisor
  const RobotAvatar = () => h\`<div style=\${{
    width: 38,
    height: 38,
    borderRadius: '50%',
    background: 'var(--base)',
    boxShadow: 'var(--raised-sm)',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
    overflow: 'hidden'
  }}>
    <svg width="34" height="34" viewBox="0 0 160 160" fill="none">
      <ellipse cx="56" cy="34" rx="14" ry="32" fill="#FCE4EC"/>
      <ellipse cx="56" cy="34" rx="8" ry="24" fill="#F48FB1"/>
      <ellipse cx="104" cy="34" rx="14" ry="32" fill="#FCE4EC"/>
      <ellipse cx="104" cy="34" rx="8" ry="24" fill="#F48FB1"/>
      <circle cx="80" cy="84" r="38" fill="#FCE4EC"/>
      <ellipse cx="56" cy="92" rx="8" ry="5" fill="#F48FB1" opacity="0.6"/>
      <ellipse cx="104" cy="92" rx="8" ry="5" fill="#F48FB1" opacity="0.6"/>
      <circle cx="66" cy="80" r="5" fill="#2B2640"/>
      <circle cx="94" cy="80" r="5" fill="#2B2640"/>
      <circle cx="65" cy="78" r="1.5" fill="#FFFFFF"/>
      <circle cx="93" cy="78" r="1.5" fill="#FFFFFF"/>
      <ellipse cx="80" cy="87" rx="4" ry="3" fill="#C93C6C"/>
      <path d="M74 91 Q80 96 86 91" stroke="#C93C6C" strokeWidth="2.5" strokeLinecap="round" fill="none"/>
    </svg>
  </div>\`;`;

const newRobotAvatar = `  // Mascot Avatar for AI Advisor with active state support
  const RobotAvatar = ({state='advising', size=42}) => h\`<div style=\${{
    width: size,
    height: size,
    borderRadius: '50%',
    background: 'var(--base)',
    boxShadow: 'var(--raised-sm)',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
    position: 'relative'
  }}>
    <\${Mascot} state=\${state} size=\${size - 2} showQuestion=\${state==='reading'} />
  </div>\`;`;

if (html.includes(oldRobotAvatar)) {
  html = html.replace(oldRobotAvatar, newRobotAvatar);
  console.log('RobotAvatar component upgraded to dynamic Mascot with states!');
} else {
  console.log('oldRobotAvatar not found');
}

// 2b. Update isTyping indicator to match the video reference:
// Question mark popping up, holding clipboard and scribbling notes with status text
const oldTypingBlock = `      \${isTyping && h\`<div style=\${{display:'flex',gap:10,alignItems:'center'}}>
        <\${RobotAvatar}/>
        <div style=\${{
          padding: '8px 14px',
          borderRadius: 14,
          background: 'var(--surface-elevated)',
          border: '1px solid var(--bd)',
          fontSize: 12,
          fontWeight: 600,
          color: 'var(--accent)',
          display: 'flex',
          alignItems: 'center',
          gap: 6
        }}>
          <span style=\${{display:'inline-block',animation:'pulse 1.2s infinite'}}>●</span>
          Advisor is analyzing conversation patterns…
        </div>
      </div>\`}`;

const newTypingBlock = `      \${isTyping && h\`<div style=\${{display:'flex',gap:12,alignItems:'flex-start',margin:'4px 0'}}>
        <!-- Active Character Reading/Scribbling on Clipboard (Matching Reference Video) -->
        <div style=\${{flexShrink:0}}>
          <\${Mascot}
            state="reading"
            size=64
            showQuestion=\${true}
          />
        </div>
        <div style=\${{
          padding: '12px 16px',
          borderRadius: '16px 16px 16px 4px',
          background: 'var(--surface-elevated)',
          border: '1px solid var(--bd)',
          boxShadow: 'var(--sh)',
          display: 'flex',
          flexDirection: 'column',
          gap: 4,
          maxWidth: '75%'
        }}>
          <div style=\${{fontSize:12.5,fontWeight:700,color:'var(--accent)',display:'flex',alignItems:'center',gap:6}}>
            <span style=\${{display:'inline-block',animation:'pulse 1.2s infinite'}}>●</span>
            Reading messages…
          </div>
          <div style=\${{fontSize:11,color:'var(--text-muted)'}}>
            Analyzing behavioral sequences & say-versus-do patterns
          </div>
        </div>
      </div>\`}`;

if (html.includes(oldTypingBlock)) {
  html = html.replace(oldTypingBlock, newTypingBlock);
  console.log('AI Advisor isTyping block upgraded to reference video clipboard animation!');
} else {
  console.log('oldTypingBlock not found');
}

// ==========================================
// 3. UPDATE RESULTS SCREEN WITH MASCOT CELEBRATION / INSIGHT
// ==========================================
const oldResultsCardHeader = `    <\${Card} i=\${0} className="pad" style=\${{marginBottom:16}}>
      <div style=\${{display:'flex',justifyContent:'space-between',alignItems:'center',marginBottom:10}}>
        <div style=\${{fontSize:12,fontWeight:700,fontFamily:'Space Grotesk',color:'var(--text-muted)',textTransform:'uppercase',letterSpacing:'0.04em'}}>
          \${data.lens} Calibration
        </div>
        <button className="ib" title="Export PDF" onClick=\${exportPDF} style=\${{width:36,height:36}}>
          <\${Icon} name="doc" size=16/>
        </button>
      </div>`;

const newResultsCardHeader = `    <!-- Animated Mascot Celebrating or Guiding the Results -->
    <div style=\${{display:'flex',alignItems:'center',justifyContent:'center',gap:12,marginBottom:14,background:'var(--surface)',padding:'12px 16px',borderRadius:'var(--radius-card)',boxShadow:'var(--raised-sm)'}}>
      <\${Mascot}
        state=\${score >= 65 ? 'celebrating' : score >= 50 ? 'advising' : 'concerned'}
        size=76
      />
      <div style=\${{flex:1}}>
        <div style=\${{fontSize:13.5,fontWeight:700,fontFamily:'Space Grotesk',color:'var(--accent)'}}>
          \${score >= 70 ? 'Strong Connection Dynamics! ✨' : score >= 50 ? 'Healthy Core, Minor Friction' : 'Careful Navigation Advised ⚠️'}
        </div>
        <div style=\${{fontSize:11.5,color:'var(--text-muted)',lineHeight:1.4,marginTop:2}}>
          \${score >= 70 ? 'Reciprocal communication observed with balanced responsiveness.' : 'Noticeable latency or say-do divergence detected in recent messages.'}
        </div>
      </div>
    </div>

    <\${Card} i=\${0} className="pad" style=\${{marginBottom:16}}>
      <div style=\${{display:'flex',justifyContent:'space-between',alignItems:'center',marginBottom:10}}>
        <div style=\${{fontSize:12,fontWeight:700,fontFamily:'Space Grotesk',color:'var(--text-muted)',textTransform:'uppercase',letterSpacing:'0.04em'}}>
          \${data.lens} Calibration
        </div>
        <button className="ib" title="Export PDF" onClick=\${exportPDF} style=\${{width:36,height:36}}>
          <\${Icon} name="doc" size=16/>
        </button>
      </div>`;

if (html.includes(oldResultsCardHeader)) {
  html = html.replace(oldResultsCardHeader, newResultsCardHeader);
  console.log('Results screen upgraded with Mascot analysis banner!');
} else {
  console.log('oldResultsCardHeader not found');
}

// ==========================================
// 4. UPDATE SETTINGS SCREEN PROFILE WITH MASCOT BADGE
// ==========================================
const oldSettingsProfile = `        <div style=\${{display:'flex',gap:16,alignItems:'center',marginBottom:16}}>
          <div className="avatar" style=\${{background:user?.avatarGradient||avatarGrad}}>
            \${initials}
          </div>
          <div style=\${{flex:1}}>
            <div style=\${{fontSize:18,fontWeight:700,letterSpacing:'-0.02em',lineHeight:1.2}}>
              \${user?.name||'Guest User'}
            </div>`;

const newSettingsProfile = `        <div style=\${{display:'flex',gap:14,alignItems:'center',marginBottom:16}}>
          <!-- Friendly Mascot Companion Avatar Badge -->
          <div style=\${{width:54,height:54,borderRadius:'50%',background:'var(--base)',boxShadow:'var(--raised-sm)',display:'flex',alignItems:'center',justifyContent:'center',overflow:'hidden',flexShrink:0}}>
            <\${Mascot} state="idle" size=52 />
          </div>
          <div style=\${{flex:1}}>
            <div style=\${{fontSize:18,fontWeight:700,letterSpacing:'-0.02em',lineHeight:1.2}}>
              \${user?.name||'Guest User'}
            </div>`;

if (html.includes(oldSettingsProfile)) {
  html = html.replace(oldSettingsProfile, newSettingsProfile);
  console.log('Settings screen upgraded with Mascot companion avatar!');
} else {
  console.log('oldSettingsProfile not found');
}

fs.writeFileSync(filePath, html, 'utf8');
console.log('All character integration updates successfully written!');
