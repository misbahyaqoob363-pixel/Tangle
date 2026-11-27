const fs = require('fs');
let html = fs.readFileSync('public/index.html', 'utf8');

const sIdx = html.lastIndexOf('<script>');
const eIdx = html.lastIndexOf('</script>');
let script = html.slice(sIdx + 8, eIdx);

// Clean up lines around advisor and analysis screens:
const badBlockStart = script.indexOf("${scr==='advisor'&&");
const badBlockEnd = script.indexOf("<nav className=\"android-bottom-nav\">");

const cleanBlock = `\${scr==='advisor'&&h\`<\${ErrorBoundary} onReset=\${()=>navTo('home')}>
                  <\${AIAdvisorScreen}
                    currentAnalysis=\${data}
                    rawText=\${rawText}
                    navTo=\${navTo}
                    setToast=\${setToast}
                    onSelectAnalysis=\${selectedPayload=>{
                      setData(selectedPayload);
                    }}
                  />
                <//>\`}

                \${scr==='settings'&&h\`<\${SettingsScreen}
                  user=\${user}
                  setUser=\${u=>{setUser(u);store.set('rel-user',u?JSON.stringify(u):'null')}}
                  theme=\${theme}
                  flip=\${flip}
                  onSignOut=\${handleSignOut}
                  onViewAnalysis=\${analysisPayload=>{setData(analysisPayload);go('results')}}
                  currentAnalysis=\${data}
                  exportPDF=\${exportPDF}
                  navTo=\${navTo}
                  setToast=\${msg=>{setToast(msg);setTimeout(()=>setToast(''),1600)}}
                  initialTab=\${settingsTab}
                />\`}

                \${scr==='review'&&h\`<\${TranscriptReview}
                  transcript=\${rawText}
                  setTranscript=\${setRawText}
                  onConfirm=\${()=>back()}
                  onBack=\${back}
                />\`}

                \${scr==='context'&&h\`<\${ContextForm}
                  participants=\${participants}
                  personA=\${personA}
                  setPersonA=\${setPersonA}
                  duration=\${duration}
                  setDuration=\${setDuration}
                  concern=\${concern}
                  setConcern=\${setConcern}
                  onProceed=\${runPipeline}
                  onBack=\${back}
                  loading=\${ctxLoading}
                />\`}

                \${scr==='loading'&&h\`<\${Loading} p=\${p}/>\`}
                \${scr==='results'&&h\`<\${ErrorBoundary} onReset=\${()=>navTo('home')}><\${Results} data=\${data} exportPDF=\${exportPDF} onShowDetails=\${()=>go('detailed')} navTo=\${navTo}/><//>\`}
                \${scr==='detailed'&&h\`<\${ErrorBoundary} onReset=\${()=>navTo('home')}><\${DetailedAnalysis} data=\${data} exportPDF=\${exportPDF} onBack=\${back} navTo=\${navTo}/><//>\`}
                \${scr==='flags'&&h\`<\${ErrorBoundary} onReset=\${()=>navTo('home')}><\${FlagsScreen} data=\${data} navTo=\${navTo}/><//>\`}
                \${scr==='compare'&&h\`<\${ErrorBoundary} onReset=\${()=>navTo('home')}><\${Compare} data=\${data}/><//>\`}
                \${scr==='plan'&&h\`<\${ErrorBoundary} onReset=\${()=>navTo('home')}><\${Plan} data=\${data} chk=\${chk} tog=\${tog} save=\${save}/><//>\`}
              <//>
            <//>
          </div>

          `;

script = script.slice(0, badBlockStart) + cleanBlock + script.slice(badBlockEnd);

html = html.slice(0, sIdx + 8) + script + html.slice(eIdx);
fs.writeFileSync('public/index.html', html, 'utf8');
console.log('Successfully cleaned screen router in App!');
