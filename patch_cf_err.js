const fs = require('fs');
let code = fs.readFileSync('public/index.html', 'utf8');

const sIdx = code.lastIndexOf('<script>');
const eIdx = code.lastIndexOf('</script>');
let script = code.slice(sIdx + 8, eIdx);

// In ContextForm, accept and render err if present
const oldCF = `function ContextForm({participants,personA,setPersonA,duration,setDuration,concern,setConcern,onProceed,onBack,loading}){`;
const newCF = `function ContextForm({participants,personA,setPersonA,duration,setDuration,concern,setConcern,onProceed,onBack,loading,err}){`;
script = script.replace(oldCF, newCF);

const oldBtn = `<button className="btn" disabled=\${loading} onClick=\${onProceed}>
        \${loading?'Initializing Engine…':'Run Diagnostic Pipeline'}
      </button>`;
const newBtn = `\${err&&h\`<p className="err" style=\${{margin:'0 0 10px'}}>\${err}</p>\`}
      <button className="btn" disabled=\${loading} onClick=\${onProceed}>
        \${loading?'Initializing Engine…':'Run Diagnostic Pipeline'}
      </button>`;
script = script.replace(oldBtn, newBtn);

// Also pass err to ContextForm in App render
script = script.replace(
  'loading=${ctxLoading}\n                />',
  'loading=${ctxLoading}\n                  err=${err}\n                />'
);

// In runPipeline catch block, instead of sending user back to 'home', keep them on 'context' screen and clear err on proceed:
script = script.replace(
  "setErr(err.message||'Analysis execution failed');\n      setStack(['home']);",
  "setErr(err.message||'Analysis execution failed');\n      setStack(['home', 'context']);"
);

code = code.slice(0, sIdx + 8) + script + code.slice(eIdx);
fs.writeFileSync('public/index.html', code, 'utf8');
console.log('Successfully updated ContextForm error handling!');
