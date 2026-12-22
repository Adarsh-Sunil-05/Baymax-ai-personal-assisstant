const $ = id => document.getElementById(id);
const [log, list, q, mic, send, speak, status] = ['log','list','q','mic','send','speak','status'].map($);
let busy = false, listening = false;

function say(role, text) {
  const p = document.createElement('p');
  p.className = role; p.textContent = text;
  log.append(p); log.scrollTop = log.scrollHeight;
}

async function api(url, options) {
  const res = await fetch(url, options);
  if (!res.ok) throw new Error(res.status);
  const body = await res.text();
  return body ? JSON.parse(body) : null;
}

async function loadReminders() {
  const rows = await api('/reminders');
  const today = new Date().toLocaleDateString('en-CA'); // YYYY-MM-DD, local
  list.replaceChildren(...rows.map(r => {
    const li = document.createElement('li'), text = document.createElement('span'),
          date = document.createElement('small'), done = document.createElement('button');
    const late = r.due && r.due < today;
    li.className = late ? 'late' : '';
    date.textContent = !r.due ? 'No date' : (late ? 'Overdue: ' : 'Due ') + r.due;
    text.append(r.title, date);
    done.textContent = 'Done';
    done.onclick = async () => {
      try { await api(`/reminders/${r.id}/done`, {method: 'POST'}); await loadReminders(); }
      catch { status.textContent = 'Could not update that reminder.'; }
    };
    li.append(text, done);
    return li;
  }));
  if (!rows.length) list.textContent = 'Nothing pending. Tell Baymax about an application or assessment.';
}

async function ask(text) {
  if (busy || !text) return;
  busy = send.disabled = mic.disabled = true;
  q.value = ''; say('user', text); status.textContent = 'Thinking…';
  try {
    const {reply} = await api('/chat', {method: 'POST', headers: {'Content-Type': 'application/json'}, body: JSON.stringify({text})});
    say('assistant', reply);
    status.textContent = '';
    if (speak.checked && window.speechSynthesis) speechSynthesis.speak(new SpeechSynthesisUtterance(reply));
    await loadReminders();
  } catch {
    status.textContent = 'That failed. Check the terminal for the error.';
    q.value = text;
  }
  busy = send.disabled = mic.disabled = false;
}

$('f').onsubmit = e => { e.preventDefault(); ask(q.value.trim()); };
speak.onchange = () => { if (!speak.checked) window.speechSynthesis?.cancel(); };

const Recognition = window.SpeechRecognition || window.webkitSpeechRecognition;
if (!Recognition) {
  mic.disabled = true; mic.hidden = true;
  status.textContent = 'Voice input needs Chrome or Edge. You can still type.';
} else {
  const rec = new Recognition();
  rec.lang = 'en-IN';
  rec.interimResults = true;
  const show = on => {
    listening = on;
    mic.classList.toggle('on', on);
    mic.setAttribute('aria-pressed', on);
    mic.setAttribute('aria-label', on ? 'Stop listening' : 'Start voice input');
  };
  mic.onclick = () => {
    if (listening) return rec.stop();
    window.speechSynthesis?.cancel(); // don't record Baymax's own voice
    try { rec.start(); show(true); status.textContent = 'Listening…'; } catch {}
  };
  rec.onresult = e => {
    const results = [...e.results];
    q.value = results.map(r => r[0].transcript).join('');
    if (results.at(-1).isFinal) ask(q.value.trim());
  };
  rec.onerror = e => {
    status.textContent = e.error === 'not-allowed' ? 'Allow microphone access in your browser, then try again.'
      : e.error === 'no-speech' ? 'I heard nothing. Press the mic and try again.'
      : 'Voice input failed (' + e.error + '). You can still type.';
  };
  rec.onend = () => { show(false); if (status.textContent === 'Listening…') status.textContent = ''; };
}

(async () => {
  try {
    const past = await api('/messages');
    past.forEach(m => say(m.role, m.content));
    if (!past.length) say('assistant', 'Hi, I\'m Baymax. Type or press the mic to tell me what\'s coming up.');
    await loadReminders();
  } catch { status.textContent = 'Cannot load your data. Is the server running?'; }
})();
