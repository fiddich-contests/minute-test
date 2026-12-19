import { pickResult } from './score.js';

const { id, test } = JSON.parse(document.getElementById('data').textContent);
const app = document.getElementById('app');
const params = new URLSearchParams(location.search);
const ko = test.lang === 'ko';
const T = ko
  ? { start: '테스트 시작', friend: (n) => `친구는 「${n}」이(가) 나왔어요. 나는?`, of: (a, b) => `${a} / ${b}`, back: '이전', you: '나의 결과', match: '찰떡 궁합', traits: '이런 편이에요', copy: '결과 링크 복사', copied: '복사했어요', save: '결과 이미지 저장', share: 'X에 공유', shareText: '공유 문구', copyText: '문구 복사', retry: '다시 하기', make: '나도 테스트 만들기', made: '테스트가 만들어졌어요. 이 링크를 친구나 단톡방에 보내 보세요.', copyTest: '테스트 링크 복사', remake: '다른 버전으로 다시 만들기', remaking: '다시 만드는 중…', qcount: (n) => `한국어 · 질문 ${n}개 · 1분`, tweet: (r) => `나는 「${r.name}」 ${r.tagline}\n#${test.title.replace(/\s+/g, '')}` }
  : { start: 'Start the test', friend: (n) => `Your friend got "${n}". What about you?`, of: (a, b) => `${a} / ${b}`, back: 'Back', you: 'Your result', match: 'Best match', traits: 'You tend to be', copy: 'Copy result link', copied: 'Copied', save: 'Save result image', share: 'Share on X', shareText: 'Share text', copyText: 'Copy text', retry: 'Try again', make: 'Make your own test', made: 'Your test is ready. Send this link to your friends or group chat.', copyTest: 'Copy test link', remake: 'Make a different version', remaking: 'Remaking…', qcount: (n) => `English · ${n} questions · 1 min`, tweet: (r) => `I got "${r.name}": ${r.tagline}` };

document.getElementById('makeOwn').textContent = ko ? '1분 테스트 · 나도 만들기' : 'Minute Test · make your own';

const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const testUrl = `${location.origin}/t/${id}`;
// One bold color per result so each result card looks different.
const COLORS = ['#C8102E', '#1F7A4D', '#23395B', '#7A2E6B', '#C8571B', '#16706F'];
const colorOf = (r) => COLORS[Math.max(0, test.results.indexOf(r)) % COLORS.length];
let answers = [];

function intro() {
  const friend = test.results.find((r) => r.id === params.get('r'));
  const creator = params.get('new') === '1';
  app.innerHTML = `
    ${creator ? `<section class="notice"><p>${T.made}</p><div class="row"><button class="btn" id="copyTest">${T.copyTest}</button><button class="btn ghost" id="remake">${T.remake}</button></div></section>` : ''}
    <section class="card intro">
      <div class="emoji">${esc(test.emoji)}</div>
      <h1>${esc(test.title)}</h1>
      <p class="sub">${esc(test.intro)}</p>
      ${friend ? `<p class="friend">${esc(T.friend(friend.name))}</p>` : ''}
      <p class="meta">${T.qcount(test.questions.length)}</p>
      <button class="btn big" id="start">${T.start}</button>
    </section>`;
  document.getElementById('start').onclick = () => { answers = []; question(0); };
  if (creator) {
    document.getElementById('copyTest').onclick = (e) => copy(testUrl, e.target);
    document.getElementById('remake').onclick = remake;
  }
}

function question(i) {
  if (i >= test.questions.length) return result(pickResult(test, answers));
  const q = test.questions[i];
  app.innerHTML = `
    <section class="card">
      <div class="progress"><span style="width:${(i / test.questions.length) * 100}%"></span></div>
      <p class="meta">${T.of(i + 1, test.questions.length)}</p>
      <h2>${esc(q.text)}</h2>
      <div class="options">${q.options.map((o, k) => `<button class="opt" data-k="${k}">${esc(o.text)}</button>`).join('')}</div>
      ${i > 0 ? `<button class="link" id="back">${T.back}</button>` : ''}
    </section>`;
  app.querySelectorAll('.opt').forEach((b) => (b.onclick = () => { answers[i] = Number(b.dataset.k); question(i + 1); }));
  const back = document.getElementById('back');
  if (back) back.onclick = () => question(i - 1);
  window.scrollTo(0, 0);
}

function result(r) {
  const match = test.results.find((x) => x.id === r.best_match);
  const link = `${testUrl}?r=${r.id}`;
  const shareLine = `${T.tweet(r)}\n${link}`;
  history.replaceState(null, '', `/t/${id}?r=${r.id}`);
  app.innerHTML = `
    <section class="card result">
      <div class="hero" style="background:${colorOf(r)}">
        <p class="hero-meta">${esc(test.emoji)} ${esc(test.title)} · ${T.you}</p>
        <h1>${esc(r.name)}</h1>
        <p class="hero-tag">${esc(r.tagline)}</p>
      </div>
      <p>${esc(r.description)}</p>
      <h3>${T.traits}</h3>
      <ul class="traits">${r.traits.map((t) => `<li>${esc(t)}</li>`).join('')}</ul>
      ${match ? `<p class="match">${T.match}: <b>${esc(match.name)}</b></p>` : ''}
      <div class="row wrap-row">
        <button class="btn" id="copy">${T.copy}</button>
        <button class="btn ghost" id="save">${T.save}</button>
        <a class="btn ghost" id="tweet" target="_blank" rel="noopener" href="https://twitter.com/intent/tweet?text=${encodeURIComponent(T.tweet(r))}&url=${encodeURIComponent(link)}">${T.share}</a>
      </div>
      <div class="share-box">
        <p class="meta">${T.shareText}</p>
        <p class="share-line">${esc(shareLine)}</p>
        <button class="link" id="copyText">${T.copyText}</button>
      </div>
      <div class="row wrap-row">
        <button class="link" id="retry">${T.retry}</button>
        <a class="link" href="/">${T.make}</a>
      </div>
    </section>`;
  document.getElementById('copy').onclick = (e) => copy(link, e.target);
  document.getElementById('copyText').onclick = (e) => copy(shareLine, e.target);
  document.getElementById('save').onclick = () => saveCard(r);
  document.getElementById('retry').onclick = () => { answers = []; question(0); };
  window.scrollTo(0, 0);
}

async function copy(text, btn) {
  try { await navigator.clipboard.writeText(text); } catch { prompt('', text); return; }
  const old = btn.textContent;
  btn.textContent = T.copied;
  setTimeout(() => (btn.textContent = old), 1500);
}

async function remake(e) {
  e.target.disabled = true;
  e.target.textContent = T.remaking;
  const res = await fetch('/api/create', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ topic: test.topic, variant: Math.floor(Math.random() * 1e6) + 1 }) });
  const body = await res.json().catch(() => ({}));
  if (res.ok) location.href = `/t/${body.id}?new=1`;
  else { e.target.disabled = false; e.target.textContent = T.remake; alert(body.error === 'busy' ? (ko ? '지금 AI가 바빠요. 잠시 뒤 다시 눌러 주세요.' : 'The AI is busy. Try again in a moment.') : (ko ? '다시 만들지 못했어요.' : 'Could not remake the test.')); }
}

// Breaks text into lines by words (Korean card text keeps words whole); splits a word only when it alone is too wide.
function wrapLines(ctx, text, maxWidth) {
  const out = [];
  let line = '';
  for (const word of String(text).split(/\s+/)) {
    const next = line ? `${line} ${word}` : word;
    if (ctx.measureText(next).width <= maxWidth) { line = next; continue; }
    if (line) out.push(line);
    line = '';
    for (const ch of word) {
      if (ctx.measureText(line + ch).width > maxWidth && line) { out.push(line); line = ch; } else line += ch;
    }
  }
  if (line) out.push(line);
  return out;
}

async function saveCard(r) {
  await document.fonts.ready;
  const c = document.createElement('canvas');
  c.width = 1080; c.height = 1350;
  const ctx = c.getContext('2d');
  const font = (w, s) => `${w} ${s}px Pretendard, -apple-system, sans-serif`;
  const color = colorOf(r);
  ctx.fillStyle = color; ctx.fillRect(0, 0, 1080, 1350);
  ctx.fillStyle = 'rgba(255,255,255,0.85)'; ctx.font = font(600, 38);
  ctx.fillText(test.title, 90, 130);
  ctx.font = font(400, 170);
  ctx.fillText(test.emoji, 80, 330);
  ctx.fillStyle = '#FFFFFF'; ctx.font = font(800, 104);
  let y = 480;
  for (const l of wrapLines(ctx, r.name, 900).slice(0, 2)) { ctx.fillText(l, 90, y); y += 118; }
  // Light panel for the details under the colored header.
  const top = y - 40;
  ctx.fillStyle = '#FFF8F0';
  ctx.beginPath(); ctx.roundRect(50, top, 980, 1190 - top, 36); ctx.fill();
  y = top + 90;
  ctx.fillStyle = color; ctx.font = font(700, 50);
  for (const l of wrapLines(ctx, r.tagline, 880).slice(0, 2)) { ctx.fillText(l, 100, y); y += 66; }
  y += 24;
  ctx.fillStyle = '#3D3631'; ctx.font = font(500, 38);
  const room = Math.max(1, Math.min(5, Math.floor((1190 - 30 - y - 3 * 58 - 24) / 56)));
  let desc = wrapLines(ctx, r.description, 880);
  if (desc.length > room) {
    desc = desc.slice(0, room);
    desc[room - 1] = `${desc[room - 1].replace(/\s*\S*$/, '')} …`;
  }
  for (const l of desc) { ctx.fillText(l, 100, y); y += 56; }
  y += 24;
  ctx.font = font(600, 38);
  for (const t of r.traits.slice(0, 3)) { ctx.fillStyle = color; ctx.fillText(`· ${t}`, 100, y); y += 58; }
  ctx.fillStyle = 'rgba(255,255,255,0.9)'; ctx.font = font(600, 34);
  ctx.fillText(`${location.host}/t/${id}`, 90, 1275);
  const blob = await new Promise((ok) => c.toBlob(ok, 'image/png'));
  const file = new File([blob], `${test.title}-${r.name}.png`, { type: 'image/png' });
  if (navigator.canShare?.({ files: [file] })) {
    try { await navigator.share({ files: [file] }); return; } catch { /* user closed the sheet: fall through to download */ }
  }
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = file.name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 5000);
}

intro();
