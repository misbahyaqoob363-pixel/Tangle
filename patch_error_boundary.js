const fs = require('fs');
let html = fs.readFileSync('public/index.html', 'utf8');

const sIdx = html.lastIndexOf('<script>');
const eIdx = html.lastIndexOf('</script>');
let script = html.slice(sIdx + 8, eIdx);

// 1. Add React ErrorBoundary
const errorBoundaryCode = `
class ErrorBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false, error: null };
  }
  static getDerivedStateFromError(error) {
    return { hasError: true, error };
  }
  componentDidCatch(error, errorInfo) {
    console.error('ErrorBoundary caught an error:', error, errorInfo);
  }
  render() {
    if (this.state.hasError) {
      return h\`<div className="glass pad" style=\${{margin:'20px 14px',border:'1px solid var(--bad)',background:'var(--bad-soft)',color:'var(--bad)',borderRadius:14}}>
        <div style=\${{display:'flex',alignItems:'center',gap:8,marginBottom:8}}>
          <\${Icon} name="alertCircle" size=20/>
          <b style=\${{fontSize:15}}>Rendering Error Detected</b>
        </div>
        <p style=\${{fontSize:12.5,lineHeight:1.45,color:'var(--tx)',margin:'0 0 12px'}}>
          \${this.state.error?.message || 'An unexpected rendering error occurred in this module.'}
        </p>
        <button className="btn sec" style=\${{width:'auto',padding:'6px 14px',fontSize:12}} onClick=\${()=>{this.setState({hasError:false,error:null});if(this.props.onReset)this.props.onReset();}}>
          Retry Component
        </button>
      </div>\`;
    }
    return this.props.children;
  }
}
`;

// Insert ErrorBoundary after Card, Bar, Ring & Pill
const cardIdx = script.indexOf('const Pill=');
const insertPos = script.indexOf('\n', cardIdx) + 1;
script = script.slice(0, insertPos) + errorBoundaryCode + script.slice(insertPos);

// 2. Wrap screen views inside ErrorBoundary
script = script.replace(
  '${scr===\'results\'&&data&&h`<${Results}',
  '${scr===\'results\'&&h`<${ErrorBoundary} onReset=${()=>navTo(\'home\')}><${Results} data=${data} exportPDF=${exportPDF} onShowDetails=${()=>go(\'detailed\')} navTo=${navTo}/><//>}'
);

script = script.replace(
  '${scr===\'detailed\'&&data&&h`<${DetailedAnalysis}',
  '${scr===\'detailed\'&&h`<${ErrorBoundary} onReset=${()=>navTo(\'home\')}><${DetailedAnalysis} data=${data} exportPDF=${exportPDF} onBack=${back} navTo=${navTo}/><//>}'
);

script = script.replace(
  '${scr===\'flags\'&&data&&h`<${FlagsScreen}',
  '${scr===\'flags\'&&h`<${ErrorBoundary} onReset=${()=>navTo(\'home\')}><${FlagsScreen} data=${data} navTo=${navTo}/><//>}'
);

script = script.replace(
  '${scr===\'compare\'&&data&&h`<${Compare}',
  '${scr===\'compare\'&&h`<${ErrorBoundary} onReset=${()=>navTo(\'home\')}><${Compare} data=${data}/><//>}'
);

script = script.replace(
  '${scr===\'plan\'&&data&&h`<${Plan}',
  '${scr===\'plan\'&&h`<${ErrorBoundary} onReset=${()=>navTo(\'home\')}><${Plan} data=${data} chk=${chk} tog=${tog} save=${save}/><//>}'
);

script = script.replace(
  '${scr===\'advisor\'&&h`<${AIAdvisorScreen}',
  '${scr===\'advisor\'&&h`<${ErrorBoundary} onReset=${()=>navTo(\'home\')}><${AIAdvisorScreen} currentAnalysis=${data} rawText=${rawText} navTo=${navTo} setToast=${setToast} onSelectAnalysis=${selectedPayload=>setData(selectedPayload)}/><//>}'
);

// 3. Make data state persistent in localStorage so reloading page or navigating back doesn't lose active analysis!
script = script.replace(
  'const[data,setData]=useState(null);',
  `const[data,setData]=useState(()=>{
    try {
      const active = store.get('rel-active-analysis');
      if (active && active !== 'null') return JSON.parse(active);
      const saved = store.get('rel-saved-analyses');
      if (saved && saved !== 'null') {
        const list = JSON.parse(saved);
        if (Array.isArray(list) && list.length > 0 && list[0].payload) return list[0].payload;
      }
    } catch(e) {}
    return null;
  });`
);

// Update data persistence when setData is called
script = script.replace(
  'setData(j);',
  `setData(j); try { store.set('rel-active-analysis', JSON.stringify(j)); } catch(e){}`
);

// 4. Update session auth persistence so page reload remembers signed-in user
script = script.replace(
  'const[isAuthenticated,setIsAuthenticated]=useState(false);',
  `const[isAuthenticated,setIsAuthenticated]=useState(()=>{
    try {
      const auth = store.get('rel-is-authenticated');
      return auth === 'true';
    } catch(e) { return false; }
  });`
);

script = script.replace(
  'setIsAuthenticated(true);',
  `setIsAuthenticated(true); try { store.set('rel-is-authenticated', 'true'); } catch(e){}`
);

script = script.replace(
  'setIsAuthenticated(false);',
  `setIsAuthenticated(false); try { store.set('rel-is-authenticated', 'false'); } catch(e){}`
);

// 5. Update handleNavClick for 'analysis' tab:
// If data is null, see if there's any saved analysis in localStorage to automatically restore!
const oldNavClick = `} else if (tabKey === 'analysis') {
      if (data) {
        navTo('results');
      } else {
        // If no active analysis in memory, open My Analyses in Settings
        setSettingsTab('analyses');
        navTo('settings');
      }
    }`;

const newNavClick = `} else if (tabKey === 'analysis') {
      if (data) {
        navTo('results');
      } else {
        try {
          const saved = store.get('rel-saved-analyses');
          if (saved && saved !== 'null') {
            const list = JSON.parse(saved);
            if (Array.isArray(list) && list.length > 0 && list[0].payload) {
              setData(list[0].payload);
              navTo('results');
              return;
            }
          }
        } catch(e) {}
        setSettingsTab('analyses');
        navTo('settings');
      }
    }`;

script = script.replace(oldNavClick, newNavClick);

html = html.slice(0, sIdx + 8) + script + html.slice(eIdx);
fs.writeFileSync('public/index.html', html, 'utf8');
console.log('Successfully injected ErrorBoundary, session persistence, and analysis restoration!');
