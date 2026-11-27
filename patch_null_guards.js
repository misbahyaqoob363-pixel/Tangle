const fs = require('fs');
let html = fs.readFileSync('public/index.html', 'utf8');

const sIdx = html.lastIndexOf('<script>');
const eIdx = html.lastIndexOf('</script>');
let script = html.slice(sIdx + 8, eIdx);

const resGuard = `function Results({data,exportPDF,onShowDetails,navTo}){
  if(!data)return h\`<div className="glass pad" style=\${{textAlign:'center',padding:'36px 18px'}}><div style=\${{fontSize:14,fontWeight:600}}>No Active Analysis Loaded</div><div style=\${{fontSize:12.5,color:'var(--tx-secondary)',marginTop:4}}>Please analyze a conversation from Upload or select one from Saved Records.</div><button className="btn" style=\${{marginTop:14}} onClick=\${()=>navTo('home')}>Upload Conversation</button></div>\`;`;

script = script.replace('function Results({data,exportPDF,onShowDetails,navTo}){', resGuard);

const detGuard = `function DetailedAnalysis({data,exportPDF,onBack,navTo}){
  if(!data)return h\`<div className="glass pad" style=\${{textAlign:'center',padding:'36px 18px'}}><div style=\${{fontSize:14,fontWeight:600}}>No Active Analysis Loaded</div><button className="btn" style=\${{marginTop:14}} onClick=\${()=>navTo('home')}>Return Home</button></div>\`;`;

script = script.replace('function DetailedAnalysis({data,exportPDF,onBack,navTo}){', detGuard);

const flagsGuard = `function FlagsScreen({data,navTo}){
  if(!data)return h\`<div className="glass pad" style=\${{textAlign:'center',padding:'36px 18px'}}><div style=\${{fontSize:14,fontWeight:600}}>No Active Analysis Loaded</div><button className="btn" style=\${{marginTop:14}} onClick=\${()=>navTo('home')}>Return Home</button></div>\`;`;

script = script.replace('function FlagsScreen({data,navTo}){', flagsGuard);

const compGuard = `function Compare({data}){
  if(!data)return h\`<div className="glass pad" style=\${{textAlign:'center',padding:'36px 18px'}}><div style=\${{fontSize:14,fontWeight:600}}>No Active Analysis Loaded</div></div>\`;`;

script = script.replace('function Compare({data}){', compGuard);

const planGuard = `function Plan({data,chk,tog,save}){
  if(!data)return h\`<div className="glass pad" style=\${{textAlign:'center',padding:'36px 18px'}}><div style=\${{fontSize:14,fontWeight:600}}>No Active Analysis Loaded</div></div>\`;`;

script = script.replace('function Plan({data,chk,tog,save}){', planGuard);

html = html.slice(0, sIdx + 8) + script + html.slice(eIdx);
fs.writeFileSync('public/index.html', html, 'utf8');
console.log('Successfully injected null guards into all 5 Analysis tab screens!');
