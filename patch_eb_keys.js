const fs = require('fs');
let code = fs.readFileSync('public/index.html', 'utf8');

const sIdx = code.lastIndexOf('<script>');
const eIdx = code.lastIndexOf('</script>');
let script = code.slice(sIdx + 8, eIdx);

// Add unique keys to ErrorBoundary elements in App router:
script = script.replace("<${ErrorBoundary} onReset=${()=>navTo('home')}>", "<${ErrorBoundary} key='eb-advisor' onReset=${()=>navTo('home')}>");
script = script.replace("${scr==='results'&&h`<${ErrorBoundary} onReset", "${scr==='results'&&h`<${ErrorBoundary} key='eb-results' onReset");
script = script.replace("${scr==='detailed'&&h`<${ErrorBoundary} onReset", "${scr==='detailed'&&h`<${ErrorBoundary} key='eb-detailed' onReset");
script = script.replace("${scr==='flags'&&h`<${ErrorBoundary} onReset", "${scr==='flags'&&h`<${ErrorBoundary} key='eb-flags' onReset");
script = script.replace("${scr==='compare'&&h`<${ErrorBoundary} onReset", "${scr==='compare'&&h`<${ErrorBoundary} key='eb-compare' onReset");
script = script.replace("${scr==='plan'&&h`<${ErrorBoundary} onReset", "${scr==='plan'&&h`<${ErrorBoundary} key='eb-plan' onReset");

code = code.slice(0, sIdx + 8) + script + code.slice(eIdx);
fs.writeFileSync('public/index.html', code, 'utf8');
console.log('Added unique keys to ErrorBoundary instances!');
