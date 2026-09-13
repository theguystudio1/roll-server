const express = require('express');
const cors = require('cors');

const app = express();
app.use(express.json());
app.use(cors({ origin: ['https://4colordice.neocities.org', 'http://localhost:8000'] }));

const OWNER_KEY = 'g7Xk92mQp4Lw8Vb3Nf6Yd1Hs5Tr0Uc7E';
const VALID_COLORS = ['red', 'orange', 'gold', 'green', 'blue', 'purple'];
const WHEEL_NAMES  = ['light', 'dark', 'light', 'dark', 'light', 'dark', 'gray'];
const EXPIRY = 7 * 24 * 60 * 60 * 1000;

const rolls = new Map();

function randomId() {
  return String(Math.floor(1000000000 + Math.random() * 9000000000));
}

app.post('/api/roll', (req, res) => {
  const { mode = 'dice', count = 1, blocked = [], force, key } = req.body || {};
  const isOwner = key === OWNER_KEY;
  let results;

  if (isOwner && force && VALID_COLORS.includes(force)) {
    results = Array.from({ length: Math.min(Math.max(count, 1), 4) }, () => force);
  } else if (isOwner && force && ['light', 'dark', 'gray'].includes(force)) {
    const idxs = WHEEL_NAMES.map((n, i) => i).filter(i => WHEEL_NAMES[i] === force);
    results = [WHEEL_NAMES[idxs[Math.floor(Math.random() * idxs.length)]]];
  } else if (mode === 'wheel') {
    let segs = WHEEL_NAMES.map((n, i) => i).filter(i => !blocked.includes(WHEEL_NAMES[i]));
    if (!segs.length) segs = WHEEL_NAMES.map((_, i) => i);
    results = [WHEEL_NAMES[segs[Math.floor(Math.random() * segs.length)]]];
  } else {
    const pool = VALID_COLORS.filter(c => !blocked.includes(c));
    const finalPool = pool.length ? pool : VALID_COLORS;
    results = Array.from({ length: Math.min(Math.max(count, 1), 4) }, () =>
      finalPool[Math.floor(Math.random() * finalPool.length)]);
  }

  const id = randomId();
  rolls.set(id, { results, t: Date.now() });
  res.json({ id, results });
});

app.get('/api/verify', (req, res) => {
  const rec = rolls.get(String(req.query.id || ''));
  if (!rec || Date.now() - rec.t > EXPIRY) {
    if (rec) rolls.delete(String(req.query.id));
    return res.status(404).json({ error: 'expired' });
  }
  res.json({ results: rec.results });
});

setInterval(() => {
  const cutoff = Date.now() - EXPIRY;
  for (const [id, rec] of rolls) if (rec.t < cutoff) rolls.delete(id);
}, 60 * 60 * 1000);

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => console.log('Roll server running on port', PORT));
