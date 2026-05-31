// AI Rap Battle — Cloudflare Worker + Workers AI
// Multi-round mode with escalating absurdity

const ACCESS_CODE = 'apex2026';
const COOKIE_NAME = 'apex-auth';
const COOKIE_MAX_AGE = 86400; // 24h

const MAX_ROUNDS = 5;

const ARENA_MODELS = [
  { id: '@cf/meta/llama-3.2-1b-instruct', name: 'Llama 3.2', size: '1B', label: 'Tiny' },
  { id: '@cf/mistral/mistral-7b-instruct-v0.1', name: 'Mistral', size: '7B', label: 'Small' },
  { id: '@cf/meta/llama-3-8b-instruct', name: 'Llama 3', size: '8B', label: 'Medium' },
  { id: '@cf/meta/llama-3.3-70b-instruct-fp8-fast', name: 'Llama 3.3', size: '70B', label: 'Big' },
];

const LANG_MAP = {
  zh: 'Chinese', en: 'English', ja: 'Japanese', fr: 'French', es: 'Spanish', ko: 'Korean',
};

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (url.pathname === '/api/auth') return handleAuth(request);
    if (url.pathname === '/api/battle') return handleBattle(request, env, false);
    if (url.pathname === '/api/arena') return handleBattle(request, env, true);
    if (url.pathname === '/api/image') return handleImage(request, env);
    const cookies = parseCookies(request.headers.get('Cookie') || '');
    if (cookies[COOKIE_NAME] !== ACCESS_CODE) {
      return new Response(LOGIN_HTML, { headers: { 'Content-Type': 'text/html; charset=utf-8' } });
    }
    return new Response(APP_HTML, { headers: { 'Content-Type': 'text/html; charset=utf-8' } });
  },
};

function parseCookies(str) {
  const obj = {};
  str.split(';').forEach(c => { const [k, v] = c.trim().split('='); if (k) obj[k] = v; });
  return obj;
}

function handleAuth(request) {
  return new Response('Method not allowed', { status: 405 });
}

const LOGIN_HTML = `<!DOCTYPE html>
<html lang="en"><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Apex AI · Access Required</title>
<style>
*{margin:0;padding:0;box-sizing:border-box}
body{font-family:'Segoe UI',system-ui,sans-serif;min-height:100vh;background:#0a0a1a;display:flex;align-items:center;justify-content:center;color:#fff}
.card{background:rgba(255,255,255,.05);border:1px solid rgba(255,255,255,.1);border-radius:20px;padding:40px;text-align:center;max-width:380px;width:90%}
h1{font-size:1.5rem;margin-bottom:4px;background:linear-gradient(135deg,#f59e0b,#ef4444,#7c3aed);-webkit-background-clip:text;-webkit-text-fill-color:transparent;background-clip:text}
.sub{color:#64748b;font-size:.85rem;margin-bottom:24px}
input{width:100%;padding:14px;background:rgba(255,255,255,.08);border:1px solid rgba(255,255,255,.15);border-radius:12px;color:#fff;font-size:1.1rem;text-align:center;letter-spacing:4px;outline:none}
input:focus{border-color:#7c3aed}
button{width:100%;margin-top:16px;padding:14px;border:none;border-radius:12px;font-size:1rem;font-weight:700;cursor:pointer;background:linear-gradient(135deg,#7c3aed,#ef4444);color:#fff;transition:transform .2s}
button:hover{transform:translateY(-2px)}
.err{color:#ef4444;font-size:.8rem;margin-top:12px;display:none}
</style></head><body>
<div class="card">
<h1>Apex AI Lab</h1>
<p class="sub">Enter access code to continue</p>
<input type="text" id="code" placeholder="ACCESS CODE" autocomplete="off" autofocus>
<button onclick="submit()">Enter</button>
<div class="err" id="err">Wrong code. Try again.</div>
</div>
<script>
function submit(){
  const c=document.getElementById('code').value.trim();
  document.cookie='apex-auth='+c+';path=/;max-age=86400';
  fetch('/').then(r=>{if(r.ok)location.reload();else document.getElementById('err').style.display='block'});
}
document.getElementById('code').addEventListener('keydown',e=>{if(e.key==='Enter')submit()});
</script></body></html>`;

function buildPrompt(sideA, sideB, round, history, languages, userInput) {
  const escalation = [
    'Make it funny, creative, and energetic. Use rhymes, wordplay, and light trash talk.',
    'Now ESCALATE! More savage, more absurd. Reference what was said before. Bring the HEAT. Use wild metaphors and unexpected comparisons.',
    'FINAL BOSS ROUND! Go absolutely INSANE. Maximum chaos, unhinged energy, ridiculous comparisons. Use absurd metaphors about food, space, animals, or anything crazy. Make the trash talk legendary.',
    'This is the PENULTIMATE round! Pull out ALL the stops. Reference EVERYTHING from previous rounds. Use the most creative wordplay imaginable. Make it unforgettable.',
    'ULTIMATE FINALE! This is the LAST round ever. Go out with a BANG. Every line should be iconic. Use callbacks to ALL previous rounds. End the battle with legendary status.',
  ];
  const level = Math.min((round || 1) - 1, escalation.length - 1);
  const style = escalation[level];

  let langInstruction = '';
  if (languages && languages.length > 0) {
    const langNames = languages.map(l => LANG_MAP[l] || l).join(' and ');
    langInstruction = `\nLanguage: Write the rap using ${langNames}. Mix the languages naturally - switch languages for punchlines, wordplay, and emphasis. Make it feel like a multilingual battle. IMPORTANT: If Chinese is used, MUST use Simplified Chinese (简体中文), NOT Traditional Chinese.`;
  }

  let historyCtx = '';
  if (history && history.length > 0) {
    const prev = history.slice(-2).map((h, i) => {
      const rn = (round || 1) - history.length + i;
      return `Round ${rn}:\n${h.a.name}: ${h.a.lines.join(' / ')}\n${h.b.name}: ${h.b.lines.join(' / ')}`;
    }).join('\n\n');
    historyCtx = `\n\nPrevious rounds:\n${prev}\n\nNow write Round ${round}. React to what was said before. ${level > 0 ? 'ESCALATE the beef!' : ''}`;
  }

  let userInputCtx = '';
  if (userInput) {
    const safe = userInput.replace(/"/g, "'").substring(0, 200);
    userInputCtx = `\n\nAudience reaction: ${safe}\nThe rappers should react to this audience feedback! Incorporate what the audience said.`;
  }

  return `Write Round ${round || 1} of a rap battle between "${sideA}" and "${sideB}".
Each side gets exactly 4 lines. ${style}${langInstruction}
${historyCtx}${userInputCtx}
Return ONLY a JSON object on one line:
{"a":{"name":"${sideA}","lines":["line1","line2","line3","line4"]},"b":{"name":"${sideB}","lines":["line1","line2","line3","line4"]}}`;
}

function parseBattle(raw) {
  const text = (raw || '').trim();
  const start = text.indexOf('{');
  const end = text.lastIndexOf('}');
  if (start !== -1 && end > start) {
    const parsed = JSON.parse(text.substring(start, end + 1));
    if (parsed.a?.lines?.length >= 2 && parsed.b?.lines?.length >= 2) return parsed;
  }
  return null;
}

async function callAI(env, model, prompt) {
  const r = await env.AI.run(model, {
    messages: [
      { role: 'system', content: 'Output ONLY valid JSON. No text before or after.' },
      { role: 'user', content: prompt },
    ],
    max_tokens: 500,
  });
  return (r.response || '').trim();
}

async function handleBattle(request, env, isArena) {
  try {
    const { sideA, sideB, round, history, languages, userInput } = await request.json();
    if (!sideA || !sideB) return Response.json({ error: 'Need two sides!' }, { status: 400 });

    const prompt = buildPrompt(sideA, sideB, round || 1, history || [], languages, userInput);

    if (!isArena) {
      let battle = null, raw = '';
      const t0 = Date.now();
      for (let i = 0; i < 2; i++) {
        try { raw = await callAI(env, '@cf/meta/llama-3-8b-instruct', prompt); battle = parseBattle(raw); if (battle) break; } catch {}
      }
      return Response.json({
        sideA, sideB, battle: battle || fallbackBattle(sideA, sideB),
        _meta: { model: '@cf/meta/llama-3-8b-instruct', ms: Date.now() - t0, prompt, rawResponse: raw, round: round || 1 },
      });
    }

    const t0 = Date.now();
    const results = await Promise.allSettled(
      ARENA_MODELS.map(async m => {
        const s = Date.now(); let battle = null, raw = '';
        try { raw = await callAI(env, m.id, prompt); battle = parseBattle(raw); } catch {}
        return { model: m.id, name: m.name, size: m.size, label: m.label, battle: battle || fallbackBattle(sideA, sideB), ms: Date.now() - s, raw };
      })
    );
    const arenas = results.map((r, i) => r.status === 'fulfilled' ? r.value : { model: ARENA_MODELS[i].id, name: ARENA_MODELS[i].name, size: ARENA_MODELS[i].size, label: ARENA_MODELS[i].label, battle: fallbackBattle(sideA, sideB), ms: 0, raw: '' });
    return Response.json({ sideA, sideB, prompt, arenas, totalMs: Date.now() - t0 });
  } catch (err) {
    return Response.json({ error: err.message }, { status: 500 });
  }
}

async function handleImage(request, env) {
  try {
    const { sideA, sideB, round, userInput, lyrics } = await request.json();
    if (!sideA || !sideB) return Response.json({ error: 'Need two sides!' }, { status: 400 });
    const escalation = [
      'dramatic hip-hop showdown, two opponents facing off on stage, spotlights, crowd in background',
      'intense rap battle, fire effects, sparks flying, aggressive stances, neon lights',
      'chaotic ultimate rap battle, explosions, lightning, legendary final boss showdown, epic energy beams',
      'epic penultimate clash, cosmic energy, universe-shattering power, dramatic climax lighting',
      'ULTIMATE finale, reality-breaking confrontation, supreme showdown, legendary final moment',
    ];
    const level = Math.min((round || 1) - 1, escalation.length - 1);
    let extraContext = '';
    if (userInput) extraContext = ', inspired by audience reaction: ' + userInput.replace(/"/g, "'").substring(0, 80);
    let lyricsContext = '';
    if (lyrics && lyrics.length > 0) {
      const allText = lyrics.join(' ').replace(/["'`,.!?;:(){}\[\]]/g, '').substring(0, 300);
      lyricsContext = ', background scene includes thematic elements inspired by: ' + allText + ', NO text in image';
    }
    const prompt = `${escalation[level]}, ${sideA} (red side, left) VS ${sideB} (blue side, right), stylized comic art, vibrant colors, dynamic composition, no text no words no letters${extraContext}${lyricsContext}`;
    const img = await env.AI.run('@cf/black-forest-labs/flux-1-schnell', { prompt, num_steps: 4 });
    const data = img.image || img;
    if (typeof data === 'string') {
      const bin = Uint8Array.from(atob(data), c => c.charCodeAt(0));
      return new Response(bin, { headers: { 'Content-Type': 'image/png', 'Cache-Control': 'public, max-age=86400' } });
    }
    return new Response(data, { headers: { 'Content-Type': 'image/png', 'Cache-Control': 'public, max-age=86400' } });
  } catch (err) {
    return Response.json({ error: err.message }, { status: 500 });
  }
}

function fallbackBattle(a, b) {
  return {
    a: { name: a, lines: [`I'm ${a}, I run this game!`, `You can't touch me, I'm too ${a}!`, `Step aside ${b}, you're in my way`, `${a} for the win, what more can I say?`] },
    b: { name: b, lines: [`Hold up, ${b} is here to fight!`, `${a}? More like ${a}-lite!`, `I'm ${b} and I bring the fire`, `Game over, ${a}, you can retire!`] },
  };
}

const APP_HTML = `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>AI Rap Battle</title>
<style>
*{margin:0;padding:0;box-sizing:border-box}
body{font-family:'Segoe UI',system-ui,-apple-system,sans-serif;min-height:100vh;background:#0a0a1a;color:#fff;overflow-x:hidden}
.bg{position:fixed;inset:0;z-index:0;pointer-events:none}
.bg::before,.bg::after{content:'';position:absolute;border-radius:50%;filter:blur(100px);opacity:.25;animation:fl 6s ease-in-out infinite}
.bg::before{width:500px;height:500px;background:#ef4444;top:-150px;left:-150px}
.bg::after{width:400px;height:400px;background:#3b82f6;bottom:-100px;right:-100px;animation-delay:-3s}
@keyframes fl{0%,100%{transform:translateY(0) scale(1)}50%{transform:translateY(-20px) scale(1.05)}}
.wrap{position:relative;z-index:1;max-width:960px;margin:0 auto;padding:32px 16px}
h1{text-align:center;font-size:2rem;margin-bottom:6px;letter-spacing:2px}
h1 .vs{background:linear-gradient(135deg,#ef4444,#f59e0b,#3b82f6);-webkit-background-clip:text;-webkit-text-fill-color:transparent;background-clip:text}
.sub{text-align:center;color:#64748b;font-size:.9rem;margin-bottom:28px}
.tabs{display:flex;gap:0;margin-bottom:20px;border-radius:10px;overflow:hidden;border:1px solid rgba(255,255,255,.1)}
.tab{flex:1;padding:10px;text-align:center;cursor:pointer;font-weight:700;font-size:.9rem;background:rgba(255,255,255,.03);color:#64748b;border:none;transition:.2s}
.tab.active{background:rgba(239,68,68,.15);color:#fca5a5}
.form{background:rgba(255,255,255,.04);border:1px solid rgba(255,255,255,.08);border-radius:16px;padding:24px;margin-bottom:20px}
.vs-row{display:flex;gap:12px;align-items:center}
.vs-input{flex:1}
.vs-input label{display:block;font-size:.7rem;color:#ef4444;text-transform:uppercase;letter-spacing:1px;margin-bottom:4px;font-weight:700}
.vs-input input{width:100%;padding:12px;background:rgba(255,255,255,.06);border:1px solid rgba(255,255,255,.12);border-radius:10px;color:#fff;font-size:1rem;outline:none;text-align:center}
.vs-input input:focus{border-color:#ef4444}
.vs-input:last-child label{color:#3b82f6}
.vs-input:last-child input:focus{border-color:#3b82f6}
.vs-badge{font-size:1.2rem;font-weight:900;color:#f59e0b;flex-shrink:0;padding-top:18px}
.lang-row{display:flex;flex-wrap:wrap;gap:6px;margin-top:12px;align-items:center}
.lang-label{font-size:.7rem;color:#64748b;text-transform:uppercase;letter-spacing:.5px;margin-right:4px}
.lang-check{display:flex;align-items:center;gap:3px;font-size:.75rem;color:#94a3b8;cursor:pointer;padding:3px 8px;background:rgba(255,255,255,.04);border:1px solid rgba(255,255,255,.08);border-radius:6px;transition:.2s}
.lang-check:hover{background:rgba(255,255,255,.08)}
.lang-check input{margin:0;accent-color:#f59e0b}
.lang-check:has(input:checked){background:rgba(245,158,11,.12);border-color:rgba(245,158,11,.3);color:#fbbf24}
.lang-other-input{padding:4px 8px;background:rgba(255,255,255,.06);border:1px solid rgba(255,255,255,.12);border-radius:6px;color:#e2e8f0;font-size:.75rem;outline:none;width:90px;font-family:inherit}
.lang-other-input:focus{border-color:#f59e0b}
.lang-other-input::placeholder{color:#475569}
button{width:100%;padding:14px;border:none;border-radius:10px;font-size:1rem;font-weight:700;cursor:pointer;transition:transform .2s;margin-top:16px}
button:hover{transform:translateY(-2px)}
button:disabled{opacity:.5;cursor:not-allowed;transform:none}
.battle-btn{background:linear-gradient(135deg,#ef4444,#f59e0b);color:#fff}
.arena-btn{background:linear-gradient(135deg,#ef4444,#7c3aed,#3b82f6);color:#fff}
.loading{text-align:center;padding:30px;display:none}
.loading.show{display:block}
.spinner{display:inline-block;width:36px;height:36px;border:3px solid rgba(255,255,255,.15);border-top-color:#ef4444;border-radius:50%;animation:sp .7s linear infinite;margin-bottom:8px}
@keyframes sp{to{transform:rotate(360deg)}}
.load-text{color:#94a3b8;font-size:.9rem}
.err{display:none;background:rgba(239,68,68,.12);border:1px solid rgba(239,68,68,.25);border-radius:10px;padding:12px;color:#fca5a5;text-align:center;margin-bottom:16px}
.err.show{display:block}
@keyframes fadeIn{from{opacity:0;transform:translateY(16px)}to{opacity:1;transform:translateY(0)}}
.score-board-wrap{margin-bottom:16px;padding:16px;background:rgba(255,255,255,.04);border:1px solid rgba(255,255,255,.08);border-radius:14px;text-align:center}
.score-board{display:flex;justify-content:center;gap:24px;margin:0 auto;max-width:360px}
.score-item{text-align:center}
.score-val{font-size:1.8rem;font-weight:900}
.score-a{color:#f87171}.score-b{color:#60a5fa}
.score-name{font-size:.65rem;color:#64748b;text-transform:uppercase;letter-spacing:.5px}
.score-dash{color:#475569;font-size:1.4rem;font-weight:300;align-self:center}
.score-vs{color:#f59e0b;font-size:.8rem;font-weight:700;margin-top:6px}
#roundsContainer{display:flex;flex-direction:column;gap:20px;margin-bottom:20px}
.round-card{animation:fadeIn .4s ease;border-radius:14px;padding:20px;background:rgba(255,255,255,.02);border:1px solid rgba(255,255,255,.06)}
.round-img-wrap{text-align:center;margin-bottom:14px;min-height:60px}
.round-img-wrap img{max-width:100%;border-radius:10px;border:1px solid rgba(255,255,255,.1)}
.img-loader{display:inline-block;padding:8px 16px;background:rgba(255,255,255,.06);border-radius:8px;font-size:.75rem;color:#94a3b8;animation:pulse 1.5s ease infinite}
@keyframes pulse{0%,100%{opacity:.5}50%{opacity:1}}
.round-card .round-badge{display:block;text-align:center;margin-bottom:12px}
.round-num{display:inline-block;background:linear-gradient(135deg,#f59e0b,#ef4444);padding:4px 18px;border-radius:20px;font-weight:800;font-size:.85rem;letter-spacing:1px}
.round-progress{font-size:.7rem;color:#64748b;margin-left:8px}
.sides{display:grid;grid-template-columns:1fr 1fr;gap:16px}
@media(max-width:600px){.sides{grid-template-columns:1fr}}
.side{border-radius:14px;padding:20px;position:relative}
.side-a{background:rgba(239,68,68,.08);border:1px solid rgba(239,68,68,.2)}
.side-b{background:rgba(59,130,246,.08);border:1px solid rgba(59,130,246,.2)}
.side-name{text-align:center;font-size:1.2rem;font-weight:800;margin-bottom:14px;letter-spacing:1px}
.side-a .side-name{color:#f87171}
.side-b .side-name{color:#60a5fa}
.line{padding:10px 14px;background:rgba(0,0,0,.25);border-radius:8px;margin-bottom:8px;font-size:.9rem;color:#e2e8f0;line-height:1.4;font-style:italic}
.line::before{content:'\\1F3A4 ';font-style:normal}
.line-hidden{opacity:0;transform:translateY(8px);transition:opacity .4s ease,transform .4s ease}
.line-reveal{opacity:1!important;transform:translateY(0)!important}
.vote-row{display:flex;gap:8px;margin-top:12px}
.vote-btn{flex:1;padding:8px;border-radius:8px;font-size:.8rem;font-weight:700;border:none;cursor:pointer;transition:.2s}
.side-a .vote-btn{background:rgba(239,68,68,.15);border:1px solid rgba(239,68,68,.3);color:#f87171}
.side-b .vote-btn{background:rgba(59,130,246,.15);border:1px solid rgba(59,130,246,.3);color:#60a5fa}
.vote-btn:hover{transform:translateY(-1px)}
.vote-btn.voted{box-shadow:0 0 20px rgba(245,158,11,.3);border-color:#f59e0b}
.user-input-wrap{margin-top:14px}
.user-input-label{font-size:.7rem;color:#94a3b8;margin-bottom:4px;display:block}
.user-input{width:100%;min-height:56px;padding:10px;background:rgba(255,255,255,.04);border:1px solid rgba(255,255,255,.1);border-radius:8px;color:#e2e8f0;font-size:.85rem;resize:vertical;outline:none;font-family:inherit}
.user-input:focus{border-color:#f59e0b}
.user-input::placeholder{color:#475569}
.next-row{display:flex;gap:8px;margin-top:14px}
.next-btn{flex:1;padding:12px;border:none;border-radius:10px;font-size:.95rem;font-weight:700;cursor:pointer;transition:.2s;background:linear-gradient(135deg,#7c3aed,#ef4444);color:#fff}
.next-btn:hover{transform:translateY(-2px)}
.share-btn{flex:1;padding:12px;border:none;border-radius:10px;font-size:.95rem;font-weight:700;cursor:pointer;transition:.2s;background:linear-gradient(135deg,#10b981,#06b6d4);color:#fff}
.share-btn:hover{transform:translateY(-2px)}
.new-btn{flex:1;padding:12px;border:none;border-radius:10px;font-size:.95rem;font-weight:700;cursor:pointer;transition:.2s;background:rgba(255,255,255,.06);border:1px solid rgba(255,255,255,.12);color:#94a3b8}
.new-btn:hover{transform:translateY(-2px);color:#e2e8f0}
.round-final{text-align:center;margin-top:12px;padding:14px;background:linear-gradient(135deg,rgba(245,158,11,.1),rgba(239,68,68,.1));border:1px solid rgba(245,158,11,.2);border-radius:10px;color:#f59e0b;font-weight:700;font-size:1rem}
.behind{margin-top:16px}
.behind-btn{width:100%;padding:10px;background:rgba(16,185,129,.08);border:1px solid rgba(16,185,129,.2);color:#10b981;font-size:.8rem;border-radius:8px;cursor:pointer;text-align:left}
.behind-btn:hover{background:rgba(16,185,129,.12)}
.behind-body{display:none;margin-top:8px}
.behind-body.open{display:block;animation:fadeIn .3s ease}
.b-stats{display:flex;gap:8px;margin-bottom:10px}
.b-stat{flex:1;background:rgba(255,255,255,.04);border:1px solid rgba(255,255,255,.08);border-radius:8px;padding:8px;text-align:center}
.b-val{font-size:1rem;font-weight:700;color:#10b981}
.b-lbl{font-size:.6rem;color:#64748b;text-transform:uppercase}
.b-section{margin-bottom:8px}
.b-label{font-size:.65rem;text-transform:uppercase;color:#7c3aed;margin-bottom:3px;font-weight:600;letter-spacing:.5px}
.b-code{background:rgba(0,0,0,.35);border:1px solid rgba(255,255,255,.08);border-radius:8px;padding:10px;font-family:'SF Mono',Monaco,monospace;font-size:.7rem;color:#94a3b8;white-space:pre-wrap;word-break:break-word;max-height:140px;overflow-y:auto}
.arena-grid{display:none;gap:12px;margin-bottom:16px}
.arena-grid.show{display:grid;grid-template-columns:1fr 1fr;animation:fadeIn .5s ease}
@media(max-width:600px){.arena-grid.show{grid-template-columns:1fr}}
.arena-card{background:rgba(255,255,255,.03);border:1px solid rgba(255,255,255,.08);border-radius:12px;padding:16px}
.arena-header{display:flex;justify-content:space-between;align-items:center;margin-bottom:10px}
.arena-model{font-weight:700;font-size:.85rem;color:#e2e8f0}
.arena-size{font-size:.65rem;color:#7c3aed;text-transform:uppercase}
.arena-speed{font-size:.65rem;color:#10b981}
.arena-lines{font-size:.78rem;color:#cbd5e1;line-height:1.5}
.arena-lines .al{padding:4px 8px;background:rgba(0,0,0,.2);border-radius:4px;margin-bottom:4px;font-style:italic}
.arena-vs{display:flex;gap:6px;margin-top:8px}
.arena-vbtn{flex:1;padding:6px;border-radius:6px;font-size:.75rem;font-weight:700;border:none;cursor:pointer}
.arena-vbtn-0{background:rgba(239,68,68,.1);color:#f87171;border:1px solid rgba(239,68,68,.2)}
.arena-vbtn-1{background:rgba(59,130,246,.1);color:#60a5fa;border:1px solid rgba(59,130,246,.2)}
.suggest{margin-top:16px;display:flex;flex-wrap:wrap;gap:4px 10px;justify-content:center;font-size:.8rem;color:#475569}
.suggest span{color:#94a3b8;cursor:pointer;text-decoration:underline}
.suggest span:hover{color:#e2e8f0}
.beat-row{display:flex;align-items:center;gap:8px;margin-top:10px;justify-content:center}
.beat-toggle{padding:5px 14px;border-radius:8px;font-size:.75rem;font-weight:700;cursor:pointer;border:1px solid rgba(255,255,255,.12);background:rgba(255,255,255,.04);color:#94a3b8;transition:.2s}
.beat-toggle.on{background:rgba(124,58,237,.15);border-color:rgba(124,58,237,.3);color:#c4b5fd}
.beat-vol{width:80px;accent-color:#7c3aed;height:4px}
.beat-label{font-size:.65rem;color:#64748b}
</style>
</head>
<body>
<div class="bg"></div>
<div class="wrap">
<h1>AI RAP <span class="vs">BATTLE</span></h1>
<p class="sub">Type two opponents. AI writes the verses. Keep the beef going!</p>

<div class="tabs">
<button class="tab active" onclick="switchTab('battle')">Battle</button>
<button class="tab" onclick="switchTab('arena')">Model Arena</button>
</div>

<div class="form">
<div class="vs-row">
<div class="vs-input"><label>Side A</label><input id="sideA" placeholder="e.g. Homework" maxlength="30"></div>
<div class="vs-badge">VS</div>
<div class="vs-input"><label>Side B</label><input id="sideB" placeholder="e.g. Gaming" maxlength="30"></div>
</div>
<div class="lang-row">
<span class="lang-label">Lyrics:</span>
<label class="lang-check"><input type="radio" name="lang" value="zh" checked> 中文</label>
<label class="lang-check"><input type="radio" name="lang" value="en"> English</label>
<label class="lang-check"><input type="radio" name="lang" value="ja"> 日本語</label>
<label class="lang-check"><input type="radio" name="lang" value="fr"> Français</label>
<label class="lang-check"><input type="radio" name="lang" value="es"> Español</label>
<label class="lang-check"><input type="radio" name="lang" value="ko"> 한국어</label>
<label class="lang-check"><input type="radio" name="lang" value="other" id="langOtherRadio"> Other</label>
<input type="text" id="langOther" class="lang-other-input" placeholder="e.g. German" style="display:none">
</div>
<button class="battle-btn" id="battleBtn" onclick="startBattle()">Start Battle</button>
<button class="arena-btn" id="arenaBtn" onclick="startArena()" style="display:none">All Models Battle</button>
<div class="beat-row">
  <button class="beat-toggle" id="beatToggle" onclick="toggleBeat()">Beat: OFF</button>
  <input type="range" class="beat-vol" min="0" max="100" value="60" id="beatVol" oninput="setBeatVol(this.value)">
  <span class="beat-label" id="beatLabel">--</span>
</div>
</div>

<div class="suggest">
<span onclick="fill('Minecraft','Roblox')">Minecraft vs Roblox</span>
<span onclick="fill('Goku','Sung Jinwoo')">Goku vs Solo Leveling</span>
<span onclick="fill('MrBeast','IShowSpeed')">MrBeast vs Speed</span>
<span onclick="fill('Tanjiro','Yuji Itadori')">Tanjiro vs Yuji</span>
<span onclick="fill('Mario','Sonic')">Mario vs Sonic</span>
<span onclick="fill('Hatsune Miku','Taylor Swift')">Miku vs Taylor Swift</span>
<span onclick="fill('Luffy','Naruto')">Luffy vs Naruto</span>
<span onclick="fill('Homework','Video Games')">Homework vs Gaming</span>
<span onclick="fill('Cafeteria Pizza','Cafeteria Sushi')">Pizza vs Sushi</span>
<span onclick="fill('Recess','PE Class')">Recess vs PE</span>
<span onclick="fill('Summer Break','Winter Break')">Summer vs Winter Break</span>
</div>

<div class="err" id="err"></div>
<div class="loading" id="loading"><div class="spinner"></div><div class="load-text" id="loadText">AI is writing verses...</div></div>

<div class="score-board-wrap" id="scoreBoardWrap" style="display:none">
<div class="score-board">
<div class="score-item"><div class="score-val score-a" id="topScoreA">0</div><div class="score-name" id="topNameA">Side A</div></div>
<div class="score-dash">\\u2014</div>
<div class="score-item"><div class="score-val score-b" id="topScoreB">0</div><div class="score-name" id="topNameB">Side B</div></div>
</div>
</div>
<div id="roundsContainer"></div>
<div class="arena-grid" id="arenaGrid"></div>
</div>

<script>
var mode='battle',roundNum=0,scoreA=0,scoreB=0,battleHistory=[],currentA='',currentB='',userInputs=[];
var MAX_ROUNDS=5;
var votedRounds={};

// === Web Audio Beat Engine ===
var beatCtx=null,beatGain=null,beatPlaying=false,beatTimer=null,beatStep=0;
var beatEnabled=false,beatBpm=85;

var beatPatterns={
  1:{kick:'1000100010001000',snare:'0000100000001000',hihat:'1010101010101010',bass:'1000000000010000',bassNotes:[55,0,0,0,0,0,0,0,0,0,0,0,55,0,0,0],bpm:85},
  2:{kick:'1000100010001000',snare:'0000100000001000',hihat:'1010101010101010',bass:'1000001000010000',bassNotes:[55,0,0,0,0,0,55,0,0,0,0,0,55,0,0,0],bpm:90},
  3:{kick:'1000100010101000',snare:'0000100100001010',hihat:'1111111111111111',bass:'1001001001001000',bassNotes:[65,0,0,65,0,0,65,0,65,0,0,65,0,0,65,0],bpm:95},
  4:{kick:'1001101010101100',snare:'0000100101001010',hihat:'1111111111111111',bass:'1101001011001010',bassNotes:[65,55,0,65,55,0,65,55,65,55,0,65,55,0,65,55],bpm:100},
  5:{kick:'1011101011101110',snare:'0000111101001111',hihat:'1111111111111111',bass:'1110101110101110',bassNotes:[65,55,65,0,55,65,0,65,55,65,0,65,55,65,0,65],bpm:110}
};

function initBeatAudio(){
  if(beatCtx)return;
  beatCtx=new(window.AudioContext||window.webkitAudioContext)();
  beatGain=beatCtx.createGain();
  beatGain.gain.value=0.6;
  beatGain.connect(beatCtx.destination);
}

function playKick(t){
  var o=beatCtx.createOscillator(),g=beatCtx.createGain();
  o.type='sine';o.frequency.setValueAtTime(150,t);o.frequency.exponentialRampToValueAtTime(30,t+0.12);
  g.gain.setValueAtTime(0.9,t);g.gain.exponentialRampToValueAtTime(0.001,t+0.25);
  o.connect(g);g.connect(beatGain);o.start(t);o.stop(t+0.25);
  var o2=beatCtx.createOscillator(),g2=beatCtx.createGain();
  o2.type='square';o2.frequency.setValueAtTime(600,t);
  g2.gain.setValueAtTime(0.15,t);g2.gain.exponentialRampToValueAtTime(0.001,t+0.015);
  o2.connect(g2);g2.connect(beatGain);o2.start(t);o2.stop(t+0.03);
}

function playSnare(t){
  var buf=beatCtx.createBuffer(1,beatCtx.sampleRate*0.12,beatCtx.sampleRate);
  var d=buf.getChannelData(0);for(var i=0;i<d.length;i++)d[i]=Math.random()*2-1;
  var n=beatCtx.createBufferSource();n.buffer=buf;
  var ng=beatCtx.createGain();ng.gain.setValueAtTime(0.45,t);ng.gain.exponentialRampToValueAtTime(0.001,t+0.12);
  var f=beatCtx.createBiquadFilter();f.type='highpass';f.frequency.value=2000;
  n.connect(f);f.connect(ng);ng.connect(beatGain);n.start(t);n.stop(t+0.12);
  var o=beatCtx.createOscillator(),g=beatCtx.createGain();
  o.type='triangle';o.frequency.setValueAtTime(180,t);
  g.gain.setValueAtTime(0.35,t);g.gain.exponentialRampToValueAtTime(0.001,t+0.06);
  o.connect(g);g.connect(beatGain);o.start(t);o.stop(t+0.08);
}

function playHihat(t){
  var buf=beatCtx.createBuffer(1,beatCtx.sampleRate*0.04,beatCtx.sampleRate);
  var d=buf.getChannelData(0);for(var i=0;i<d.length;i++)d[i]=Math.random()*2-1;
  var n=beatCtx.createBufferSource();n.buffer=buf;
  var g=beatCtx.createGain();g.gain.setValueAtTime(0.15,t);g.gain.exponentialRampToValueAtTime(0.001,t+0.04);
  var f=beatCtx.createBiquadFilter();f.type='highpass';f.frequency.value=7000;
  n.connect(f);f.connect(g);g.connect(beatGain);n.start(t);n.stop(t+0.05);
}

function playBass(t,note){
  if(!note)return;
  var o=beatCtx.createOscillator(),g=beatCtx.createGain();
  o.type='sawtooth';o.frequency.value=note;
  var f=beatCtx.createBiquadFilter();f.type='lowpass';f.frequency.setValueAtTime(280,t);f.frequency.exponentialRampToValueAtTime(100,t+0.18);
  g.gain.setValueAtTime(0.25,t);g.gain.exponentialRampToValueAtTime(0.001,t+0.2);
  o.connect(f);f.connect(g);g.connect(beatGain);o.start(t);o.stop(t+0.25);
}

function beatTick(){
  var p=beatPatterns[Math.min(roundNum||1,5)];
  var t=beatCtx.currentTime;
  if(p.kick[beatStep]==='1')playKick(t);
  if(p.snare[beatStep]==='1')playSnare(t);
  if(p.hihat[beatStep]==='1')playHihat(t);
  if(p.bassNotes)playBass(t,p.bassNotes[beatStep]);
  beatStep=(beatStep+1)%16;
}

function startBeat(){
  if(!beatEnabled||beatPlaying)return;
  initBeatAudio();
  if(beatCtx.state==='suspended')beatCtx.resume();
  beatPlaying=true;beatStep=0;
  var p=beatPatterns[Math.min(roundNum||1,5)];
  beatBpm=p.bpm;
  beatTick();
  beatTimer=setInterval(beatTick,60/beatBpm/4*1000);
  document.getElementById('beatLabel').textContent='R'+(roundNum||1)+' '+beatBpm+'bpm';
}

function stopBeat(){
  beatPlaying=false;beatStep=0;
  clearInterval(beatTimer);beatTimer=null;
  document.getElementById('beatLabel').textContent='--';
}

function toggleBeat(){
  beatEnabled=!beatEnabled;
  var btn=document.getElementById('beatToggle');
  btn.textContent='Beat: '+(beatEnabled?'ON':'OFF');
  btn.classList.toggle('on',beatEnabled);
  if(!beatEnabled)stopBeat();
  else if(roundNum>0)startBeat();
}

function setBeatVol(v){if(beatGain)beatGain.gain.value=v/100}
// === End Beat Engine ===

function selectedLanguages(){
  var radio=document.querySelector('input[name="lang"]:checked');
  if(!radio)return['zh'];
  if(radio.value==='other'){
    var custom=document.getElementById('langOther').value.trim();
    return custom.length>0?[custom]:['zh'];
  }
  return[radio.value];
}

function switchTab(t){
  mode=t;
  document.querySelectorAll('.tab').forEach(function(x,i){x.classList.toggle('active',(i===0&&t==='battle')||(i===1&&t==='arena'))});
  document.getElementById('battleBtn').style.display=t==='battle'?'':'none';
  document.getElementById('arenaBtn').style.display=t==='arena'?'':'none';
}
function fill(a,b){document.getElementById('sideA').value=a;document.getElementById('sideB').value=b}

function resetBattle(){
  roundNum=0;scoreA=0;scoreB=0;battleHistory=[];currentA='';currentB='';userInputs=[];votedRounds={};
  document.getElementById('roundsContainer').innerHTML='';
  document.getElementById('scoreBoardWrap').style.display='none';
  stopBeat();
}

async function startBattle(){
  var a=document.getElementById('sideA').value.trim(),b=document.getElementById('sideB').value.trim();
  if(!a||!b){showErr('Both sides need a name!');return}
  resetBattle();
  currentA=a;currentB=b;
  await doRound();
}

async function doRound(){
  if(roundNum>=MAX_ROUNDS){showErr('Max '+MAX_ROUNDS+' rounds reached! Start a new battle.');return}
  roundNum++;
  hideErr();
  var lastInput=userInputs[roundNum-1]||'';
  var langs=selectedLanguages();
  var roundMsg=roundNum===1?'AI is writing verses, then generating scene...':'Round '+roundNum+' \\u2014 AI escalates the beef!';
  showLoad(true,roundMsg);
  try{
    var body={sideA:currentA,sideB:currentB,round:roundNum,history:battleHistory,languages:langs,userInput:lastInput};
    var r=await fetch('/api/battle',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)});
    var d=await r.json();if(d.error)throw new Error(d.error);
    battleHistory.push(d.battle);
    showBattle(d);
    // Generate image based on actual lyrics
    var allLyrics=(d.battle.a.lines||[]).concat(d.battle.b.lines||[]);
    fetch('/api/image',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({sideA:currentA,sideB:currentB,round:roundNum,userInput:lastInput,lyrics:allLyrics})}).then(function(r){return r.ok?r.blob():null}).catch(function(){return null}).then(function(blob){
      if(blob){
        var url=URL.createObjectURL(blob);
        var imgEl=document.getElementById('roundImg-'+roundNum);
        if(imgEl){imgEl.onload=function(){imgEl.style.display='block';imgEl.parentElement.querySelector('.img-loader').style.display='none'};imgEl.src=url;}
      }else{
        var loader=document.querySelector('#round-'+roundNum+' .img-loader');
        if(loader)loader.textContent='Image unavailable';
      }
    });
    revealLyrics(roundNum);
    startBeat();
  }catch(e){showErr(e.message)}finally{showLoad(false)}
}

function revealLyrics(rnd){
  var card=document.getElementById('round-'+rnd);
  if(!card)return;
  var aLines=card.querySelectorAll('.side-a .line');
  var bLines=card.querySelectorAll('.side-b .line');
  // Rap battle rhythm: A couplet 1, B couplet 1, A couplet 2, B couplet 2
  var groups=[
    [aLines[0],aLines[1]].filter(Boolean),
    [bLines[0],bLines[1]].filter(Boolean),
    [aLines[2],aLines[3]].filter(Boolean),
    [bLines[2],bLines[3]].filter(Boolean)
  ].filter(function(g){return g.length>0});
  groups.forEach(function(group,i){
    setTimeout(function(){
      group.forEach(function(el){el.classList.remove('line-hidden');el.classList.add('line-reveal')});
    },(i+1)*1000);
  });
}

async function startNextRound(){
  var textarea=document.getElementById('userInput-'+roundNum);
  if(textarea)userInputs[roundNum]=textarea.value.trim();
  var btns=document.querySelectorAll('.next-btn');
  btns.forEach(function(btn){btn.disabled=true;btn.innerHTML='\\u23F3 AI is writing...'});
  var txts=document.querySelectorAll('.user-input');
  txts.forEach(function(t){t.disabled=true});
  stopBeat();
  await doRound();
}

async function startArena(){
  var a=document.getElementById('sideA').value.trim(),b=document.getElementById('sideB').value.trim();
  if(!a||!b){showErr('Both sides need a name!');return}
  resetBattle();
  showLoad(true,'Sending to 4 AI models at once...');
  try{
    var r=await fetch('/api/arena',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({sideA:a,sideB:b,languages:selectedLanguages()})});
    var d=await r.json();if(d.error)throw new Error(d.error);
    showArena(d);
  }catch(e){showErr(e.message)}finally{showLoad(false)}
}

function showBattle(d){
  var b=d.battle;
  var m=d._meta||{};
  var isFinal=roundNum>=MAX_ROUNDS;

  var sw=document.getElementById('scoreBoardWrap');
  sw.style.display='';
  document.getElementById('topNameA').textContent=b.a.name;
  document.getElementById('topNameB').textContent=b.b.name;
  document.getElementById('topScoreA').textContent=scoreA;
  document.getElementById('topScoreB').textContent=scoreB;

  // Strip interactive elements from previous round
  if(roundNum>1){
    var prev=document.getElementById('round-'+(roundNum-1));
    if(prev){
      var nr=prev.querySelector('.next-row');if(nr)nr.remove();
      var bd=prev.querySelector('.behind');if(bd)bd.remove();
      var ui=prev.querySelector('.user-input-wrap');if(ui)ui.remove();
    }
  }

  var fire=roundNum>=3?'\\uD83D\\uDD25\\uD83D\\uDD25\\uD83D\\uDD25':roundNum===2?'\\uD83D\\uDD25\\uD83D\\uDD25':'\\uD83D\\uDD25';
  var roundLabel=isFinal?'\\uD83D\\uDC51 FINAL ROUND \\u2014 Round '+roundNum+'/'+MAX_ROUNDS:fire+' Round '+roundNum+'/'+MAX_ROUNDS;
  var nextLabel='\\uD83D\\uDD25 Round '+(roundNum+1);

  // Build action row (Next Round + Share + New Battle)
  var actionHtml='<div class="next-row">';
  if(!isFinal){
    actionHtml+='<button class="next-btn" onclick="startNextRound()">'+nextLabel+'</button>';
  }
  actionHtml+='<button class="share-btn" onclick="shareBattle()">\\uD83D\\uDCE4 Share</button>';
  actionHtml+='<button class="new-btn" onclick="newBattle()">New Battle</button>';
  actionHtml+='</div>';

  // Final round summary
  if(isFinal){
    actionHtml='<div class="round-final">\\uD83C\\uDFC6 Battle Complete! Final Score: '+b.a.name+' '+scoreA+' \\u2014 '+scoreB+' '+b.b.name+'</div>'+actionHtml;
  }

  // User input textarea (hidden on final round since there's no next round)
  var userInputHtml='';
  if(!isFinal){
    userInputHtml='<div class="user-input-wrap">'+
      '<label class="user-input-label">\\uD83C\\uDFA4 Your verdict?</label>'+
      '<textarea class="user-input" id="userInput-'+roundNum+'" placeholder="Who\\'s winning? What do you think?"></textarea>'+
    '</div>';
  }

  var card=document.createElement('div');
  card.className='round-card';
  card.id='round-'+roundNum;
  card.innerHTML=
    '<div class="round-badge"><div class="round-num">'+roundLabel+'</div></div>'+
    '<div class="round-img-wrap"><div class="img-loader">\\uD83C\\uDFA8 Generating battle scene...</div><img id="roundImg-'+roundNum+'" class="round-img" style="display:none"></div>'+
    '<div class="sides">'+
      '<div class="side side-a"><div class="side-name">'+esc(b.a.name)+'</div>'+b.a.lines.map(function(l){return '<div class="line line-hidden">'+esc(l)+'</div>'}).join('')+
        '<div class="vote-row"><button class="vote-btn" onclick="vote(&#39;a&#39;)">Vote A</button></div></div>'+
      '<div class="side side-b"><div class="side-name">'+esc(b.b.name)+'</div>'+b.b.lines.map(function(l){return '<div class="line line-hidden">'+esc(l)+'</div>'}).join('')+
        '<div class="vote-row"><button class="vote-btn" onclick="vote(&#39;b&#39;)">Vote B</button></div></div>'+
    '</div>'+
    userInputHtml+
    actionHtml+
    '<div class="behind">'+
      '<button class="behind-btn" onclick="toggleBehind('+roundNum+')">\\u25B6 Behind the Mic \\u2014 See How AI Wrote This</button>'+
      '<div class="behind-body" id="behindBody-'+roundNum+'">'+
        '<div class="b-stats">'+
          '<div class="b-stat"><div class="b-val">'+((m.ms||0)/1000).toFixed(1)+'s</div><div class="b-lbl">AI Time</div></div>'+
          '<div class="b-stat"><div class="b-val">'+(m.model||'').split('/').pop().replace(/-.*/,'')+'</div><div class="b-lbl">Model</div></div>'+
          '<div class="b-stat"><div class="b-val">Round '+roundNum+'/'+MAX_ROUNDS+'</div><div class="b-lbl">Round</div></div>'+
          '<div class="b-stat"><div class="b-val">Workers AI</div><div class="b-lbl">Platform</div></div>'+
        '</div>'+
        '<div class="b-section"><div class="b-label">Prompt Sent to AI</div><div class="b-code">'+esc(m.prompt||'')+'</div></div>'+
        '<div class="b-section"><div class="b-label">AI Raw Response</div><div class="b-code" style="max-height:200px">'+esc(m.rawResponse||'')+'</div></div>'+
        '<div class="b-section"><div class="b-label">How It Works</div>'+
          '<div style="background:rgba(16,185,129,.04);border:1px solid rgba(16,185,129,.12);border-radius:8px;padding:12px;font-size:.78rem;color:#94a3b8;line-height:1.5">'+
            '<p style="margin-bottom:4px"><strong style="color:#e2e8f0">1.</strong> Browser sends <code style="background:rgba(255,255,255,.08);padding:1px 4px;border-radius:3px;color:#f59e0b">POST /api/battle</code> with names + round + history</p>'+
            '<p style="margin-bottom:4px"><strong style="color:#e2e8f0">2.</strong> Worker builds an <strong style="color:#e2e8f0">escalating prompt</strong> \\u2014 gets crazier each round</p>'+
            '<p style="margin-bottom:4px"><strong style="color:#e2e8f0">3.</strong> <code style="background:rgba(255,255,255,.08);padding:1px 4px;border-radius:3px;color:#f59e0b">env.AI.run()</code> calls Workers AI (Llama 3 8B)</p>'+
            '<p style="margin-bottom:4px"><strong style="color:#e2e8f0">4.</strong> AI returns <strong style="color:#e2e8f0">JSON</strong> with verses \\u2014 reacts to previous rounds!</p>'+
            '<p><strong style="color:#e2e8f0">5.</strong> Vote + tap Next Round to keep the beef going!</p>'+
          '</div>'+
        '</div>'+
      '</div>'+
    '</div>';

  document.getElementById('roundsContainer').appendChild(card);
  card.scrollIntoView({behavior:'smooth',block:'center'});
}

function showArena(d){
  var grid=document.getElementById('arenaGrid');
  grid.innerHTML=d.arenas.map(function(a,i){
    var b=a.battle;
    return '<div class="arena-card">'+
      '<div class="arena-header"><div><div class="arena-model">'+a.name+' ('+a.size+')</div><div class="arena-size">'+a.label+'</div></div><div class="arena-speed">'+((a.ms||0)/1000).toFixed(1)+'s</div></div>'+
      '<div class="arena-lines">'+
        '<div style="color:#f87171;font-weight:700;font-size:.7rem;margin-bottom:4px">'+esc(b.a.name)+'</div>'+
        b.a.lines.map(function(l){return '<div class="al">'+esc(l)+'</div>'}).join('')+
        '<div style="color:#60a5fa;font-weight:700;font-size:.7rem;margin:8px 0 4px">'+esc(b.b.name)+'</div>'+
        b.b.lines.map(function(l){return '<div class="al">'+esc(l)+'</div>'}).join('')+
      '</div>'+
      '<div class="arena-vs">'+
        '<button class="arena-vbtn arena-vbtn-0" onclick="arenaVote(this,'+i+',0)">'+esc(b.a.name)+'</button>'+
        '<button class="arena-vbtn arena-vbtn-1" onclick="arenaVote(this,'+i+',1)">'+esc(b.b.name)+'</button>'+
      '</div>'+
    '</div>';
  }).join('');
  grid.classList.add('show');
}

function vote(side){
  if(votedRounds[roundNum])return;
  votedRounds[roundNum]=true;
  if(side==='a')scoreA++;else scoreB++;
  document.getElementById('topScoreA').textContent=scoreA;
  document.getElementById('topScoreB').textContent=scoreB;
  var card=document.getElementById('round-'+roundNum);
  if(card){card.querySelectorAll('.vote-btn').forEach(function(b){b.style.opacity='0.4';b.style.cursor='default'})}
}

function newBattle(){
  resetBattle();
  document.getElementById('sideA').value='';document.getElementById('sideB').value='';
}

function arenaVote(btn,modelIdx,sideIdx){btn.style.background=sideIdx===0?'rgba(239,68,68,.3)':'rgba(59,130,246,.3)'}

function toggleBehind(rnd){
  var b=document.getElementById('behindBody-'+rnd);
  b.classList.toggle('open');
  var btn=b.previousElementSibling;
  btn.textContent=(b.classList.contains('open')?'\\u25BC':'\\u25B6')+' Behind the Mic \\u2014 See How AI Wrote This';
}

function blobToDataUrl(url){
  return fetch(url).then(function(r){return r.blob()}).then(function(blob){
    return new Promise(function(resolve){
      var reader=new FileReader();
      reader.onload=function(){resolve(reader.result)};
      reader.readAsDataURL(blob);
    });
  });
}

async function shareBattle(){
  var shareBtn=document.querySelector('.share-btn');
  if(shareBtn){shareBtn.disabled=true;shareBtn.textContent='\\u23F3 Exporting...'}

  var imgDataMap={};
  var imgs=document.querySelectorAll('.round-img');
  for(var i=0;i<imgs.length;i++){
    if(imgs[i].src&&imgs[i].style.display!=='none'){
      try{imgDataMap[imgs[i].id]=await blobToDataUrl(imgs[i].src)}catch(e){}
    }
  }

  var html='<!DOCTYPE html><html lang="en"><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width,initial-scale=1">'+
    '<title>AI Rap Battle: '+esc(currentA)+' vs '+esc(currentB)+'</title>'+
    '<style>'+
    '*{margin:0;padding:0;box-sizing:border-box}'+
    'body{font-family:\\'Segoe UI\\',system-ui,sans-serif;min-height:100vh;background:#0a0a1a;color:#fff;padding:32px 16px}'+
    '.wrap{max-width:960px;margin:0 auto}'+
    'h1{text-align:center;font-size:2rem;margin-bottom:6px;letter-spacing:2px}'+
    'h1 .vs{background:linear-gradient(135deg,#ef4444,#f59e0b,#3b82f6);-webkit-background-clip:text;-webkit-text-fill-color:transparent;background-clip:text}'+
    '.score-board-wrap{padding:16px;background:rgba(255,255,255,.04);border:1px solid rgba(255,255,255,.08);border-radius:14px;text-align:center;margin-bottom:20px}'+
    '.score-board{display:flex;justify-content:center;gap:24px;max-width:360px;margin:0 auto}'+
    '.score-item{text-align:center}.score-val{font-size:1.8rem;font-weight:900}'+
    '.score-a{color:#f87171}.score-b{color:#60a5fa}'+
    '.score-name{font-size:.65rem;color:#64748b;text-transform:uppercase;letter-spacing:.5px}'+
    '.score-dash{color:#475569;font-size:1.4rem;font-weight:300;align-self:center}'+
    '.round-card{border-radius:14px;padding:20px;background:rgba(255,255,255,.02);border:1px solid rgba(255,255,255,.06);margin-bottom:20px}'+
    '.round-badge{text-align:center;margin-bottom:12px}'+
    '.round-num{display:inline-block;background:linear-gradient(135deg,#f59e0b,#ef4444);padding:4px 18px;border-radius:20px;font-weight:800;font-size:.85rem;letter-spacing:1px}'+
    '.round-img-wrap{text-align:center;margin-bottom:14px}'+
    '.round-img-wrap img{max-width:100%;border-radius:10px;border:1px solid rgba(255,255,255,.1)}'+
    '.sides{display:grid;grid-template-columns:1fr 1fr;gap:16px}'+
    '@media(max-width:600px){.sides{grid-template-columns:1fr}}'+
    '.side{border-radius:14px;padding:20px}'+
    '.side-a{background:rgba(239,68,68,.08);border:1px solid rgba(239,68,68,.2)}'+
    '.side-b{background:rgba(59,130,246,.08);border:1px solid rgba(59,130,246,.2)}'+
    '.side-name{text-align:center;font-size:1.2rem;font-weight:800;margin-bottom:14px;letter-spacing:1px}'+
    '.side-a .side-name{color:#f87171}.side-b .side-name{color:#60a5fa}'+
    '.line{padding:10px 14px;background:rgba(0,0,0,.25);border-radius:8px;margin-bottom:8px;font-size:.9rem;color:#e2e8f0;line-height:1.4;font-style:italic}'+
    '.line::before{content:"\\1F3A4 ";font-style:normal}'+
    '.final{text-align:center;padding:14px;background:linear-gradient(135deg,rgba(245,158,11,.1),rgba(239,68,68,.1));border:1px solid rgba(245,158,11,.2);border-radius:10px;color:#f59e0b;font-weight:700}'+
    'footer{text-align:center;color:#475569;padding:24px;font-size:.8rem}'+
    '</style></head><body><div class="wrap">';

  html+='<h1>AI RAP <span class="vs">BATTLE</span></h1>';
  html+='<div class="score-board-wrap"><div class="score-board">'+
    '<div class="score-item"><div class="score-val score-a">'+scoreA+'</div><div class="score-name">'+esc(currentA)+'</div></div>'+
    '<div class="score-dash">\\u2014</div>'+
    '<div class="score-item"><div class="score-val score-b">'+scoreB+'</div><div class="score-name">'+esc(currentB)+'</div></div>'+
    '</div></div>';

  for(var i=0;i<battleHistory.length;i++){
    var b=battleHistory[i];
    var fire=(i+1)>=3?'\\uD83D\\uDD25\\uD83D\\uDD25\\uD83D\\uDD25':(i+1)===2?'\\uD83D\\uDD25\\uD83D\\uDD25':'\\uD83D\\uDD25';
    html+='<div class="round-card">';
    html+='<div class="round-badge"><div class="round-num">'+fire+' Round '+(i+1)+'</div></div>';
    var imgId='roundImg-'+(i+1);
    if(imgDataMap[imgId]){
      html+='<div class="round-img-wrap"><img src="'+imgDataMap[imgId]+'"></div>';
    }
    html+='<div class="sides">';
    html+='<div class="side side-a"><div class="side-name">'+esc(b.a.name)+'</div>';
    b.a.lines.forEach(function(l){html+='<div class="line">'+esc(l)+'</div>'});
    html+='</div>';
    html+='<div class="side side-b"><div class="side-name">'+esc(b.b.name)+'</div>';
    b.b.lines.forEach(function(l){html+='<div class="line">'+esc(l)+'</div>'});
    html+='</div></div>';
    if(i===battleHistory.length-1){
      html+='<div class="final" style="margin-top:12px">\\uD83C\\uDFC6 Final Score: '+esc(currentA)+' '+scoreA+' \\u2014 '+scoreB+' '+esc(currentB)+'</div>';
    }
    html+='</div>';
  }

  html+='<footer>Shared from Apex AI Rap Battle \\u2014 Powered by Cloudflare Workers AI</footer>';
  html+='</div></body></html>';

  var blob=new Blob([html],{type:'text/html'});
  var url=URL.createObjectURL(blob);
  var a=document.createElement('a');
  a.href=url;
  a.download='rap-battle-'+currentA+'-vs-'+currentB+'.html';
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
  if(shareBtn){shareBtn.disabled=false;shareBtn.textContent='\\uD83D\\uDCE4 Share'}
}

function esc(s){return (s||'').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;')}
function showErr(m){var e=document.getElementById('err');e.textContent=m;e.classList.add('show')}
function hideErr(){document.getElementById('err').classList.remove('show')}
function showLoad(on,txt){var l=document.getElementById('loading');document.getElementById('loadText').textContent=txt||'Loading...';if(on){l.classList.add('show');document.getElementById('battleBtn').disabled=true;document.getElementById('arenaBtn').disabled=true}else{l.classList.remove('show');document.getElementById('battleBtn').disabled=false;document.getElementById('arenaBtn').disabled=false}}
document.getElementById('sideB').addEventListener('keydown',function(e){if(e.key==='Enter'){mode==='battle'?startBattle():startArena()}});
document.querySelectorAll('input[name="lang"]').forEach(function(r){r.addEventListener('change',function(){document.getElementById('langOther').style.display=this.value==='other'?'':'none'})});
</script>
</body></html>`;
