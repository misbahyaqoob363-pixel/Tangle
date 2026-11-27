const fs = require('fs');
const filePath = 'c:/Users/misba/Downloads/relationship-analysis-agent-nextjs/rel-next/public/index.html';
let html = fs.readFileSync(filePath, 'utf8');

const target = '  // Mascot Biscuit Avatar for AI Advisor';
const p = html.indexOf(target);
if (p !== -1) {
  const code = `  // User Person Avatar SVG component
  const UserAvatar = () => h\`<div style=\${{
    width: 36,
    height: 36,
    borderRadius: '50%',
    background: 'var(--base)',
    boxShadow: 'var(--raised-sm)',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0
  }}>
    <svg width="18" height="18" viewBox="0 0 24 24" fill="var(--accent)">
      <path d="M12 12c2.21 0 4-1.79 4-4s-1.79-4-4-4-4 1.79-4 4 1.79 4 4 4zm0 2c-2.67 0-8 1.34-8 4v2h16v-2c0-2.66-5.33-4-8-4z"/>
    </svg>
  </div>\`;\n\n`;

  html = html.substring(0, p) + code + html.substring(p);
  fs.writeFileSync(filePath, html, 'utf8');
  console.log('Inserted UserAvatar successfully!');
} else {
  console.log('Target not found!');
}
