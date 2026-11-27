const fs = require('fs');
let html = fs.readFileSync('public/index.html', 'utf8');

// Safeguard remaining .length
html = html.replace("const[stack,setStack]=useState(['home']),scr=stack[stack.length-1];", "const[stack,setStack]=useState(['home']),scr=(Array.isArray(stack)&&stack.length)?stack[stack.length-1]:'home';");
html = html.replace('if(res.lenses&&res.lenses.length)setLensesList(res.lenses);', 'if(Array.isArray(res?.lenses)&&res.lenses.length)setLensesList(res.lenses);');
html = html.replace('const back=()=>setStack(x=>x.length>1?x.slice(0,-1):x);', 'const back=()=>setStack(x=>(Array.isArray(x)&&x.length>1)?x.slice(0,-1):x);');
html = html.replace("const fs=[...e.target.files];if(!fs.length)return;setErr('');", "const fs=[...(e?.target?.files||[])];if(!fs||!fs.length)return;setErr('');");
html = html.replace('if(im.length){', 'if(Array.isArray(im)&&im.length){');
html = html.replace("setFile({name:im.length+' screenshot(s) selected'});", "setFile({name:(im?.length||0)+' screenshot(s) selected'});");

// Fix DOM property 'for' -> 'htmlFor'
html = html.replaceAll('for="rel-select"', 'htmlFor="rel-select"');

// Fix DOM property 'class' -> 'className' inside htm template literals
const sIdx = html.lastIndexOf('<script>');
const eIdx = html.lastIndexOf('</script>');
let script = html.slice(sIdx + 8, eIdx);

script = script.split('class="').join('className="');
script = script.split('class=${').join('className=${');

html = html.slice(0, sIdx + 8) + script + html.slice(eIdx);

fs.writeFileSync('public/index.html', html, 'utf8');
console.log('Successfully updated safeguards, class -> className, and for -> htmlFor!');
