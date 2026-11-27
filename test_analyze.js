const http = require('http');

const dummyChat = `12/10/2026, 10:15 AM - Alex: Good morning! How was your evening?
12/10/2026, 10:16 AM - Jordan: Hey Alex! It was pretty quiet, just finished reading that book. How about yours?
12/10/2026, 10:18 AM - Alex: Great, wanted to confirm if we are still meeting at 6 PM.
12/10/2026, 10:20 AM - Jordan: Yes absolutely, looking forward to it.`;

const payload = JSON.stringify({
  chatText: dummyChat,
  lens: 'dating',
  personAName: 'Alex',
  context: { duration: '6 months', concern: 'Communication consistency' }
});

const req = http.request('http://localhost:3000/api/analyze', {
  method: 'POST',
  headers: {
    'Content-Type': 'application/json',
    'Content-Length': Buffer.byteLength(payload)
  }
}, (res) => {
  let d = '';
  res.on('data', c => d += c);
  res.on('end', () => {
    console.log('/api/analyze Status:', res.statusCode);
    if (res.statusCode === 200) {
      const parsed = JSON.parse(d);
      console.log('Analysis SUCCESS!');
      console.log('Health Score:', parsed.analysis?.relationship_health_score);
      console.log('Participants:', parsed.people);
      console.log('Verbal findings count:', parsed.verbal_behavior?.findings?.length);
    } else {
      console.log('Error Response:', d);
    }
  });
});

req.on('error', e => console.error('Req error:', e));
req.write(payload);
req.end();
