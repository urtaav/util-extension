// ─── Canvas ──────────────────────────────────────────────
const canvas = document.getElementById('topo');
const ctx = canvas.getContext('2d');
let W, H, cellSize, timeVal = 0;

function hash2D(ix, iy) {
  let h = (ix * 374761393 + iy * 668265263) & 0x7fffffff;
  h = ((h ^ (h >>> 13)) * 1274126177) & 0x7fffffff;
  return ((h ^ (h >>> 16)) & 0x7fffffff) / 2147483647;
}

function snoise(x, y) {
  const ix = Math.floor(x), iy = Math.floor(y);
  const fx = x - ix, fy = y - iy;
  const sx = fx * fx * (3 - 2 * fx), sy = fy * fy * (3 - 2 * fy);
  const n00 = hash2D(ix, iy), n10 = hash2D(ix + 1, iy);
  const n01 = hash2D(ix, iy + 1), n11 = hash2D(ix + 1, iy + 1);
  return n00 * (1 - sx) * (1 - sy) + n10 * sx * (1 - sy) + n01 * (1 - sx) * sy + n11 * sx * sy;
}

function fbm(x, y, o) {
  let v = 0, a = 0.5, f = 1;
  for (let i = 0; i < o; i++) { v += a * snoise(x * f, y * f); f *= 2; a *= 0.5; }
  return v;
}

const SEG = { 0:[],15:[], 1:[[3,0]],14:[[0,3]], 2:[[0,1]],13:[[0,1]], 3:[[3,1]],12:[[3,1]], 4:[[1,2]],11:[[1,2]], 5:[[3,0],[1,2]], 6:[[0,2]],9:[[0,2]], 7:[[3,2]],8:[[2,3]], 10:[[0,1],[2,3]] };

function march(grid, gc, gr, level) {
  const segs = [];
  for (let r = 0; r < gr - 1; r++) for (let c = 0; c < gc - 1; c++) {
    const v0 = grid[r][c], v1 = grid[r][c + 1], v2 = grid[r + 1][c + 1], v3 = grid[r + 1][c];
    const ci = (v0 >= level ? 1 : 0) | ((v1 >= level ? 1 : 0) << 1) | ((v2 >= level ? 1 : 0) << 2) | ((v3 >= level ? 1 : 0) << 3);
    const pairs = SEG[ci];
    if (!pairs || !pairs.length) continue;
    const ip = (e) => {
      let p;
      switch (e) {
        case 0: p = (level - v0) / (v1 - v0); return { x: (c + p) * cellSize, y: r * cellSize };
        case 1: p = (level - v1) / (v2 - v1); return { x: (c + 1) * cellSize, y: (r + p) * cellSize };
        case 2: p = (level - v3) / (v2 - v3); return { x: (c + p) * cellSize, y: (r + 1) * cellSize };
        case 3: p = (level - v0) / (v3 - v0); return { x: c * cellSize, y: (r + p) * cellSize };
      }
    };
    for (const [e1, e2] of pairs) { const p1 = ip(e1), p2 = ip(e2); if (p1 && p2) segs.push([p1, p2]); }
  }
  return segs;
}

function genGrid() {
  const gc = Math.floor(W / cellSize) + 1, gr = Math.floor(H / cellSize) + 1, g = [];
  const sc = 0.0045, t = timeVal * 0.00006;
  for (let r = 0; r < gr; r++) { g[r] = []; for (let c = 0; c < gc; c++) g[r][c] = fbm((c + t * 0.3) * sc, r * sc + t * 0.15, 4); }
  return g;
}

function drawTopo() {
  ctx.clearRect(0, 0, W, H);
  const grid = genGrid(), gc = grid[0].length, gr = grid.length;
  const levels = [];
  for (let i = 0.08; i <= 0.92; i += 0.05) levels.push(i);

  for (const level of levels) {
    const t = level;
    let sc, lw;
    if (t < 0.2) { sc = `rgba(139,123,92,${0.06 + t * 0.25})`; lw = 0.3; }
    else if (t < 0.4) { sc = `rgba(168,148,112,${0.12 + (t - 0.2) * 0.6})`; lw = 0.5; }
    else if (t < 0.6) { sc = `rgba(196,168,130,${0.20 + (t - 0.4) * 0.5})`; lw = 0.6; }
    else if (t < 0.8) { sc = `rgba(210,188,150,${0.24 + (t - 0.6) * 0.4})`; lw = 0.7; }
    else { sc = `rgba(224,205,166,${0.24 + (t - 0.8) * 0.6})`; lw = 0.8; }

    const segs = march(grid, gc, gr, level);
    if (!segs.length) continue;
    ctx.beginPath();
    for (const [p1, p2] of segs) { ctx.moveTo(p1.x, p1.y); ctx.lineTo(p2.x, p2.y); }
    ctx.strokeStyle = sc; ctx.lineWidth = lw; ctx.stroke();
  }

  const sp = cellSize * 4;
  ctx.strokeStyle = 'rgba(196,168,130,0.03)'; ctx.lineWidth = 0.3;
  ctx.beginPath();
  for (let x = 0; x <= W; x += sp) { ctx.moveTo(x, 0); ctx.lineTo(x, H); }
  for (let y = 0; y <= H; y += sp) { ctx.moveTo(0, y); ctx.lineTo(W, y); }
  ctx.stroke();
}

function resizeCanvas() {
  const dpr = window.devicePixelRatio || 1;
  W = window.innerWidth; H = window.innerHeight;
  canvas.width = W * dpr; canvas.height = H * dpr;
  canvas.style.width = W + 'px'; canvas.style.height = H + 'px';
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  cellSize = Math.max(14, Math.min(28, Math.floor(Math.min(W, H) / 55)));
  drawTopo();
}

// ─── Clock ──────────────────────────────────────────────
const hmEl = document.getElementById('hm');
const secEl = document.getElementById('sec');
const dateEl = document.getElementById('date');

function updateClock() {
  const n = new Date();
  hmEl.textContent = String(n.getHours()).padStart(2, '0') + ':' + String(n.getMinutes()).padStart(2, '0');
  secEl.textContent = String(n.getSeconds()).padStart(2, '0');
  const d = n.getDay(), m = n.getMonth(), dd = n.getDate();
  dateEl.textContent = ['Sunday','Monday','Tuesday','Wednesday','Thursday','Friday','Saturday'][d] + ', '
    + ['January','February','March','April','May','June','July','August','September','October','November','December'][m]
    + ' ' + dd + ', ' + n.getFullYear();
}

// ─── Weather ────────────────────────────────────────────
const weatherBody = document.getElementById('weather-body');
let weatherLat = 40.7128, weatherLon = -74.0060;
let weatherCity = 'New York';

function weatherCodeToEmoji(code) {
  if (code === 0) return '☀';
  if (code <= 3) return '⛅';
  if (code <= 48) return '🌫';
  if (code <= 57) return '🌦';
  if (code <= 67) return '🌧';
  if (code <= 77) return '❄';
  if (code <= 82) return '🌦';
  if (code <= 99) return '⛈';
  return '🌤';
}

function weatherCodeToDesc(code) {
  if (code === 0) return 'Clear Sky';
  if (code <= 2) return 'Partly Cloudy';
  if (code === 3) return 'Overcast';
  if (code <= 48) return 'Foggy';
  if (code <= 57) return 'Drizzle';
  if (code <= 67) return 'Rain';
  if (code <= 77) return 'Snow';
  if (code <= 82) return 'Rain Showers';
  if (code <= 99) return 'Thunderstorm';
  return 'Unknown';
}

async function fetchWeather() {
  try {
    const res = await fetch(`https://api.open-meteo.com/v1/forecast?latitude=${weatherLat}&longitude=${weatherLon}&current_weather=true&temperature_unit=fahrenheit&timezone=auto`);
    const data = await res.json();
    const cw = data.current_weather;
    const code = cw.weathercode;
    const tz = data.timezone || '';
    const city = tz.split('/').pop()?.replace(/_/g, ' ') || weatherCity;
    weatherBody.innerHTML = `
      <div class="weather-main">
        <div class="weather-icon">${weatherCodeToEmoji(code)}</div>
        <div>
          <div class="weather-temp">${Math.round(cw.temperature)}°F</div>
          <div class="weather-desc">${weatherCodeToDesc(code)}</div>
          <div class="weather-loc">${city}</div>
        </div>
      </div>`;
  } catch {
    weatherBody.innerHTML = `<div class="weather-loading">Weather unavailable</div>`;
  }
}

function getLocationAndWeather() {
  if ('geolocation' in navigator) {
    navigator.geolocation.getCurrentPosition(
      pos => { weatherLat = pos.coords.latitude; weatherLon = pos.coords.longitude; fetchWeather(); },
      () => fetchWeather(),
      { timeout: 5000, enableHighAccuracy: false }
    );
  } else { fetchWeather(); }
}

// ─── Quotes ─────────────────────────────────────────────
const quoteText = document.getElementById('quote-text');
const quoteAuthor = document.getElementById('quote-author');

const fallbackQuotes = [
  { q: 'The best way to predict the future is to invent it.', a: 'Alan Kay' },
  { q: 'Simplicity is prerequisite for reliability.', a: 'Edsger Dijkstra' },
  { q: 'Any fool can write code that a computer can understand. Good programmers write code that humans can understand.', a: 'Martin Fowler' },
  { q: 'First solve the problem, then write the code.', a: 'John Johnson' },
  { q: 'Talk is cheap. Show me the code.', a: 'Linus Torvalds' },
  { q: 'Premature optimization is the root of all evil.', a: 'Donald Knuth' },
  { q: 'Code is like humor. When you have to explain it, it\'s bad.', a: 'Cory House' },
  { q: 'Make it work, make it right, make it fast.', a: 'Kent Beck' },
  { q: 'Programs must be written for people to read, and only incidentally for machines to execute.', a: 'Harold Abelson' },
  { q: 'The only way to learn a new programming language is by writing programs in it.', a: 'Dennis Ritchie' },
  { q: 'Software engineering is what happens to programming when you add time and other programmers.', a: 'Russ Cox' },
  { q: 'It always seems impossible until it\'s done.', a: 'Nelson Mandela' },
  { q: 'The most dangerous phrase in the language is: we\'ve always done it this way.', a: 'Grace Hopper' },
  { q: 'If you don\'t fail at least 90 percent of the time, you\'re not aiming high enough.', a: 'Alan Kay' },
  { q: 'The purpose of abstraction is not to be vague, but to create a new semantic level.', a: 'Edsger Dijkstra' },
  { q: 'Debugging is twice as hard as writing the code in the first place.', a: 'Brian Kernighan' },
  { q: 'The best programs are written so that computing machines can perform them quickly.', a: 'Alan Perlis' },
  { q: 'Measuring programming progress by lines of code is like measuring aircraft building progress by weight.', a: 'Bill Gates' },
  { q: 'There are only two hard things in Computer Science: cache invalidation and naming things.', a: 'Phil Karlton' },
  { q: 'Programming isn\'t about what you know; it\'s about what you can figure out.', a: 'Chris Pine' },
];

let quoteIdx = 0;

async function fetchQuote() {
  try {
    const res = await fetch('https://api.quotable.io/random?tags=technology');
    if (!res.ok) throw new Error('fetch failed');
    const data = await res.json();
    return { q: data.content, a: data.author };
  } catch {
    try {
      const res = await fetch('https://api.quotable.io/random');
      if (!res.ok) throw new Error('fetch failed');
      const data = await res.json();
      return { q: data.content, a: data.author };
    } catch {
      const f = fallbackQuotes[quoteIdx % fallbackQuotes.length];
      quoteIdx++;
      return f;
    }
  }
}

async function rotateQuote() {
  quoteText.classList.add('fade');
  setTimeout(async () => {
    const quote = await fetchQuote();
    quoteText.textContent = quote.q;
    quoteAuthor.textContent = quote.a ? '\u2014 ' + quote.a : '';
    quoteText.classList.remove('fade');
  }, 300);
}

// ─── System Info ────────────────────────────────────────
const sysBody = document.getElementById('sys-body');

function getSysInfo() {
  const ua = navigator.userAgent;
  let browser = 'Unknown', os = 'Unknown';

  if (ua.includes('Edg/') || ua.includes('Edge/')) browser = 'Edge';
  else if (ua.includes('Chrome/')) browser = 'Chrome';
  else if (ua.includes('Firefox/')) browser = 'Firefox';
  else if (ua.includes('Safari/')) browser = 'Safari';

  if (ua.includes('Windows NT 10')) os = 'Windows 11';
  else if (ua.includes('Windows NT 6')) os = 'Windows 10';
  else if (ua.includes('Mac OS X')) os = 'macOS';
  else if (ua.includes('Linux')) os = 'Linux';
  else if (ua.includes('Android')) os = 'Android';
  else if (ua.includes('iPhone') || ua.includes('iPad')) os = 'iOS';

  const cores = navigator.hardwareConcurrency || '?';
  const mem = navigator.deviceMemory ? navigator.deviceMemory + ' GB' : '?';
  const lang = navigator.language || '?';
  const res = screen.width + '\u00D7' + screen.height;
  const conn = navigator.connection?.effectiveType || '';

  return [
    { icon: '🖥', label: 'OS', val: os },
    { icon: '🌐', label: 'Browser', val: browser },
    { icon: '⚡', label: 'CPU Cores', val: cores },
    { icon: '💾', label: 'RAM', val: mem },
    { icon: '📐', label: 'Resolution', val: res },
    { icon: '🔤', label: 'Language', val: lang },
    ...(conn ? [{ icon: '📶', label: 'Connection', val: conn }] : []),
  ];
}

function renderSysInfo() {
  const info = getSysInfo();
  sysBody.innerHTML = info.map(item =>
    `<div class="sys-item"><span class="sys-label">${item.icon} ${item.label}</span><span class="sys-value">${item.val}</span></div>`
  ).join('');
}

// ─── Browser Info Bar ───────────────────────────────────
const browserInfo = document.getElementById('browser-info');

function renderBrowserInfo() {
  const ua = navigator.userAgent;
  let browser = 'Unknown', ver = '';
  if (ua.includes('Edg/')) { browser = 'Edge'; ver = ua.split('Edg/')[1]?.split('.')[0] || ''; }
  else if (ua.includes('Chrome/') && !ua.includes('Edg/')) { browser = 'Chrome'; ver = ua.split('Chrome/')[1]?.split('.')[0] || ''; }
  else if (ua.includes('Firefox/')) { browser = 'Firefox'; ver = ua.split('Firefox/')[1]?.split('.')[0] || ''; }
  else if (ua.includes('Safari/') && !ua.includes('Chrome/')) { browser = 'Safari'; ver = ua.split('Version/')[1]?.split(' ')[0] || ''; }
  browserInfo.textContent = browser + ' ' + ver + ' \u00B7 ' + screen.width + '\u00D7' + screen.height;
}

// ─── News (HN) ──────────────────────────────────────────
const newsBody = document.getElementById('news-body');

async function fetchHN() {
  try {
    const res = await fetch('https://hacker-news.firebaseio.com/v0/topstories.json');
    const ids = await res.json();
    const top = ids.slice(0, 10);
    const items = await Promise.all(top.map(id =>
      fetch(`https://hacker-news.firebaseio.com/v0/item/${id}.json`).then(r => r.json())
    ));
    const valid = items.filter(i => i && i.title);
    newsBody.innerHTML = '<div class="news-list">' + valid.map(item =>
      `<div class="news-item"><a href="${item.url || 'https://news.ycombinator.com/item?id=' + item.id}" target="_blank" rel="noopener">${item.title}</a></div>`
    ).join('') + '</div>';
  } catch {
    newsBody.innerHTML = '<div class="news-loading">News unavailable</div>';
  }
}

// ─── Anim Loop ──────────────────────────────────────────
function animLoop() {
  timeVal += 0.2;
  drawTopo();
  requestAnimationFrame(animLoop);
}

// ─── Init ──────────────────────────────────────────────
setInterval(updateClock, 200);
updateClock();

getLocationAndWeather();
setInterval(fetchWeather, 300000);

rotateQuote();
setInterval(rotateQuote, 20000);

renderSysInfo();
renderBrowserInfo();

fetchHN();
setInterval(fetchHN, 180000);

window.addEventListener('resize', () => { clearTimeout(window._rt); window._rt = setTimeout(resizeCanvas, 150); });

resizeCanvas();
animLoop();
