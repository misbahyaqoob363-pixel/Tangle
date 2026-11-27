const fs = require('fs');
let html = fs.readFileSync('public/index.html', 'utf8');

// Replace any unguarded .length with safe optional chaining or fallback
// 1. ev.length in VerbalFindingItem -> (ev?.length || 0)
html = html.replace('Verified Citation Evidence (${ev.length})', 'Verified Citation Evidence (${(ev||[]).length})');

// 2. steps.length in Loading -> ((steps||[]).length)
html = html.replace('const curIdx=Math.min(steps.length-1,Math.floor(p/16.5));', 'const curIdx=Math.min(((steps||[]).length)-1,Math.floor(p/16.5));');

// 3. sentences.length in Results
html = html.replace("const shortOverview=sentences.length<=4?fullOverview.trim():sentences.slice(0,4).join('').trim();", "const shortOverview=(sentences||[]).length<=4?fullOverview.trim():(sentences||[]).slice(0,4).join('').trim();");

// 4. diffs.length in Results
html = html.replace('if(diffs.length>=3){', 'if((diffs||[]).length>=3){');

// 5. topFindings.length in Results
html = html.replaceAll('if(topFindings.length>=3)break;', 'if((topFindings||[]).length>=3)break;');

// 6. supportive.length and unhealthy.length in Results
html = html.replace('if(supportive.length>=2){', 'if((supportive||[]).length>=2){');
html = html.replace('if(unhealthy.length>=2){', 'if((unhealthy||[]).length>=2){');

// 7. recommendations.length in Results
html = html.replaceAll('if(recommendations.length<3', 'if((recommendations||[]).length<3');
html = html.replace('if(recommendations.length>=3)break;', 'if((recommendations||[]).length>=3)break;');

// 8. positiveObs.length, concerns.length, recommendations.length in render
html = html.replace('${positiveObs.length>0', '${(positiveObs||[]).length>0');
html = html.replace('${concerns.length>0', '${(concerns||[]).length>0');
html = html.replace('${recommendations.length>0', '${(recommendations||[]).length>0');

// 9. flags.length, vbFindings.length, diffs.length in DetailedAnalysis
html = html.replace('${(flags.length>0||summary.total>0)', '${((flags||[]).length>0||(summary?.total||0)>0)');
html = html.replace('${flags.length} Coded Behavioral Flags', '${(flags||[]).length} Coded Behavioral Flags');
html = html.replace('${vbFindings.length>0', '${(vbFindings||[]).length>0');
html = html.replace('${vbFindings.length} Evaluated Language Findings', '${(vbFindings||[]).length} Evaluated Language Findings');
html = html.replace('${diffs.length>0', '${(diffs||[]).length>0');

// 10. flags.length, filteredFlags.length, vbFindings.length, filteredVb.length in FlagsScreen
html = html.replace("['ALL',`All (${flags.length})`],", "['ALL',`All (${(flags||[]).length})`],");
html = html.replace('${filteredFlags.length>0', '${(filteredFlags||[]).length>0');
html = html.replace("['ALL',`All (${vbFindings.length})`],", "['ALL',`All (${(vbFindings||[]).length})`],");
html = html.replace('${filteredVb.length>0', '${(filteredVb||[]).length>0');

// 11. Compare screen
html = html.replaceAll('flags.filter(f=>f.observed_person===tab).length', '(flags||[]).filter(f=>f.observed_person===tab).length');
html = html.replaceAll('vbFindings.filter(f=>f.participant_id===tab).length', '(vbFindings||[]).filter(f=>f.participant_id===tab).length');

// 12. Plan screen
html = html.replace('${(gaps.length>0||seqs.length>0)', '${((gaps||[]).length>0||(seqs||[]).length>0)');

// 13. AIAdvisorScreen
html = html.replace('if (savedAnalyses.length > 0)', 'if ((savedAnalyses||[]).length > 0)');
html = html.replace('},[messages.length, isTyping]);', '},[((messages||[]).length), isTyping]);');
html = html.replace('${messages.length > 0', '${((messages||[]).length) > 0');
html = html.replace('${savedAnalyses.length > 1', '${((savedAnalyses||[]).length) > 1');
html = html.replace('${messages.length === 0', '${((messages||[]).length) === 0');
html = html.replaceAll('d.evidence.length', '((d?.evidence||[]).length)');
html = html.replace('d.suggestedFollowUps && d.suggestedFollowUps.length > 0', '(d?.suggestedFollowUps||[]).length > 0');

// 14. SettingsScreen analyses and advisorChats
html = html.replaceAll('analyses.length', '((analyses||[]).length)');
html = html.replaceAll('advisorChats.length', '((advisorChats||[]).length)');

fs.writeFileSync('public/index.html', html, 'utf8');
console.log('Safeguards applied to all .length calls!');
