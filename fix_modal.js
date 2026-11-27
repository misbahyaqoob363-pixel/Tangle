const fs = require('fs');
const p = 'C:/Users/misba/Downloads/relationship-analysis-agent-nextjs/rel-next/public/index.html';
let content = fs.readFileSync(p, 'utf8');

const idx1 = content.indexOf('function ConfirmModal');
const idx2 = content.indexOf('function AdvisorModal');

if (idx1 === -1 || idx2 === -1) {
  console.error('Could not find functions');
  process.exit(1);
}

const targetStr = content.slice(idx1, idx2);

const replacement = `function ConfirmModal({open,title,message,confirmText='Confirm',cancelText='Cancel',danger=false,onConfirm,onCancel}){
  if(!open)return null;
  return h\`<div class="modal-overlay" onClick=\${onCancel}>
    <div class="modal-box" onClick=\${e=>e.stopPropagation()}>
      <div style=\${{display:'flex',alignItems:'center',gap:10,marginBottom:10}}>
        <div style=\${{width:36,height:36,borderRadius:10,background:danger?'var(--bad-soft)':'var(--accent-soft)',color:danger?'var(--bad)':'var(--accent)',display:'grid',placeItems:'center',flex:'none'}}>
          <\${Icon} name=\${danger?'alertCircle':'shield'} size=18/>
        </div>
        <h3 style=\${{margin:0,fontSize:16,fontWeight:700,letterSpacing:'-0.015em'}}>\${title}</h3>
      </div>
      <p style=\${{fontSize:13,lineHeight:1.45,color:'var(--tx-secondary)',margin:'0 0 20px'}}>
        \${message}
      </p>
      <div style=\${{display:'flex',gap:10,justifyContent:'flex-end'}}>
        <button class="btn sec" style=\${{width:'auto',padding:'9px 16px',fontSize:13}} onClick=\${onCancel}>
          \${cancelText}
        </button>
        <button class="btn" style=\${{width:'auto',padding:'9px 18px',fontSize:13,background:danger?'var(--bad)':'var(--accent)'}} onClick=\${onConfirm}>
          \${confirmText}
        </button>
      </div>
    </div>
  </div>\`;
}

`;

content = content.replace(targetStr, replacement);
fs.writeFileSync(p, content, 'utf8');
console.log('Successfully fixed ConfirmModal!');
