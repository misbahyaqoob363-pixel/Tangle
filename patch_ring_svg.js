const fs = require('fs');
let html = fs.readFileSync('public/index.html', 'utf8');

// SVG property corrections for React/HTML
html = html.replace('stroke-opacity=".12"', 'strokeOpacity=".12"');
html = html.replaceAll('stroke-width=${sw}', 'strokeWidth=${sw}');
html = html.replace('stroke-linecap="round"', 'strokeLinecap="round"');
html = html.replace('stroke-dasharray=${C}', 'strokeDasharray=${C}');
html = html.replace('stroke-dashoffset=${C*(1-Math.min(100,Math.max(0,v))/100)}', 'strokeDashoffset=${C*(1-Math.min(100,Math.max(0,v))/100)}');

fs.writeFileSync('public/index.html', html, 'utf8');
console.log('Successfully updated Ring SVG properties to camelCase!');
