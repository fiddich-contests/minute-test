const $ = (id) => document.getElementById(id);
const STR = {
  ko: { brand: '1분 테스트', h1: '주제 한 줄이면<br>성향 테스트가 1분 만에', sub: 'AI가 질문 10개와 결과 6개를 만들어 링크로 줘요. 가입 없이 바로 돌려 보세요.', ph: '예: 우리 동아리에서 나는 어떤 캐릭터?', go: '테스트 만들기', other: 'English', featured: '지금 해 볼 테스트', fine: 'AI가 만든 테스트예요. 재미로 즐겨 주세요. 결과에 사람을 비하하는 내용은 만들지 않아요.',
    chips: ['이 마을에서 나는 어떤 이장님?', '연말 회식에서 나는 어떤 사람?', '크리스마스에 나는 어떤 산타?', '단톡방에서 나는 어떤 캐릭터?'],
    note: '주제를 쓴 언어로 테스트가 만들어져요. 영어로 쓰면 영어 테스트가 나와요.',
    stages: ['주제를 읽고 결과 6개를 정하는 중', '질문 10개를 쓰는 중', '결과 설명을 다듬는 중', '빠진 결과가 없는지 확인하는 중'],
    working: (stage, s) => `${stage}… ${s}초 (보통 30초 안팎, 처음 한 번만 기다리면 돼요)`, ready: '테스트가 준비됐어요! 여는 중…', busy: (s) => `지금 만드는 사람이 많아요. ${s}초 뒤 자동으로 다시 시도해요.`, blocked: '이 주제로는 만들 수 없어요. 다른 주제를 넣어 주세요.', fail: '만들지 못했어요. 한 번 더 눌러 주세요.', short: '주제를 두 글자 이상 적어 주세요.', missing: '찾는 테스트가 없어요. 새로 만들어 보세요.' },
  en: { brand: 'Minute Test', h1: 'One line in,<br>a personality test out', sub: 'AI writes 10 questions and 6 result types, then gives you a link. No sign-up.', ph: 'e.g. Which holiday party guest are you?', go: 'Make my test', other: '한국어', featured: 'Try one now', fine: 'Tests are written by AI, for fun. We do not make results that put people down.',
    chips: ['Which holiday party guest are you?', 'What kind of Santa are you?', 'Which group chat character are you?', 'What kind of coworker are you in December?'],
    note: 'The test comes out in the language you type the topic in.',
    stages: ['Reading your topic and picking 6 result types', 'Writing 10 questions', 'Polishing the result descriptions', 'Checking every result can come up'],
    working: (stage, s) => `${stage}… ${s}s (about 30s, only the first time)`, ready: 'Your test is ready! Opening it…', busy: (s) => `Lots of people are making tests. Retrying in ${s}s.`, blocked: 'That topic is not allowed. Try another one.', fail: 'Could not make the test. Please try again.', short: 'Type at least two characters.', missing: 'That test does not exist. Make a new one.' },
};
let lang = (() => { try { return localStorage.getItem('lang'); } catch { return null; } })() || (navigator.language.startsWith('ko') ? 'ko' : 'en');
let timer = null;

function render() {
  const s = STR[lang];
  document.documentElement.lang = lang;
  $('h1').innerHTML = s.h1; $('sub').textContent = s.sub; $('topic').placeholder = s.ph; $('go').textContent = s.go;
  $('brand').textContent = s.brand; $('lang').textContent = s.other; $('note').textContent = s.note; $('featuredTitle').textContent = s.featured; $('fine').textContent = s.fine;
  $('chips').innerHTML = '';
  for (const c of s.chips) {
    const b = document.createElement('button');
    b.type = 'button'; b.className = 'chip'; b.textContent = c;
    b.onclick = () => { $('topic').value = c; $('topic').focus(); };
    $('chips').append(b);
  }
}

function status(text) { $('status').textContent = text || ''; }

const EXPECTED_MS = 35000;

// Shows a stage line and a bar that fills toward 95% over the usual generation time.
function progress(started) {
  const s = STR[lang];
  const ms = Date.now() - started;
  const frac = Math.min(ms / EXPECTED_MS, 1);
  const stage = s.stages[Math.min(Math.floor(frac * s.stages.length), s.stages.length - 1)];
  $('bar').style.width = `${Math.round(5 + frac * 90)}%`;
  status(s.working(stage, Math.round(ms / 1000)));
}

function stopProgress() {
  clearInterval(timer);
  $('progress').hidden = true;
  $('bar').style.width = '0';
}

async function create(topic) {
  const s = STR[lang];
  const started = Date.now();
  $('go').disabled = true;
  clearInterval(timer);
  $('progress').hidden = false;
  progress(started);
  timer = setInterval(() => progress(started), 1000);
  try {
    const res = await fetch('/api/create', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ topic }) });
    const body = await res.json().catch(() => ({}));
    if (res.ok) {
      clearInterval(timer);
      $('bar').style.width = '100%';
      status(s.ready);
      location.href = `/t/${body.id}?new=1`;
      return;
    }
    stopProgress();
    if (res.status === 429) return countdown(topic, body.retryAfter || 20);
    status(body.error === 'blocked' ? s.blocked : s.fail);
  } catch {
    stopProgress();
    status(s.fail);
  }
  $('go').disabled = false;
}

function countdown(topic, secs) {
  let left = secs;
  status(STR[lang].busy(left));
  timer = setInterval(() => {
    left -= 1;
    if (left <= 0) { clearInterval(timer); create(topic); } else status(STR[lang].busy(left));
  }, 1000);
}

$('form').onsubmit = (e) => {
  e.preventDefault();
  const topic = $('topic').value.trim();
  if (topic.length < 2) return status(STR[lang].short);
  create(topic);
};
$('lang').onclick = () => { lang = lang === 'ko' ? 'en' : 'ko'; try { localStorage.setItem('lang', lang); } catch { /* private mode */ } render(); };

render();
if (new URLSearchParams(location.search).get('missing')) status(STR[lang].missing);
fetch('/featured.json').then((r) => r.json()).then((items) => {
  if (!items.length) return;
  $('featured').innerHTML = items.map((t) => `<a class="item" href="/t/${t.id}"><span>${t.emoji}</span><b>${t.title}</b></a>`).join('');
  $('featuredBox').hidden = false;
}).catch(() => {});
// Coming back with the browser Back button restores this page from cache; reset the form state.
window.addEventListener('pageshow', (e) => { if (e.persisted) { stopProgress(); status(''); $('go').disabled = false; } });
