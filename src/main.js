import './style.css';
import { audioClock, crowdCheer, mute, playBacking, sound, transportOutput } from './audio.js';
import { drums, lessons, patternAt, targetsFor, totalBars } from './lessons.js';
import { accuracyFor, createScore, expireNotes, multiplierFor, scoreStrike } from './scoring.js';
import { createStudio } from './scene.js';

const $ = id => document.getElementById(id);
const icons = {
  help:'<circle cx="12" cy="12" r="9"/><path d="M9.5 9a2.5 2.5 0 0 1 5 .1c0 1.9-2.5 2-2.5 4M12 16h.01"/>',
  sound:'<path d="M4 9v6h4l5 4V5L8 9H4m12 1a3 3 0 0 1 0 4m2-7a7 7 0 0 1 0 10"/>',
  mute:'<path d="M4 9v6h4l5 4V5L8 9H4m12 1 5 5m0-5-5 5"/>',
  reset:'<path d="M5 11a7 7 0 1 1 2 6M5 5v6h6"/>',
  metro:'<path d="M9 4h5l5 16H5L9 4Zm2 12 5-9m-.8 1.5 2.3 1.3"/>',
  play:'<path d="m8 5 12 7-12 7z" fill="currentColor" stroke="none"/>',
  stop:'<rect x="6" y="6" width="12" height="12" rx="2" fill="currentColor" stroke="none"/>',
  tip:'<path d="M9 18h6m-5 3h4M8 14a6 6 0 1 1 8 0l-1 2H9z"/>',
};
const icon = name => `<svg viewBox="0 0 24 24" aria-hidden="true">${icons[name]}</svg>`;
function button(id, glyph, label = '') {
  $(id).innerHTML = icon(glyph) + (label ? `<span>${label}</span>` : '');
}
button('help','help');
button('sound','sound');
button('reset-view','reset');
button('metronome','metro');

const storageKey = 'beatroom.completed.v1';
const recordKey = 'beatroom.scores.v1';
let completed = new Set();
try {
  const saved = JSON.parse(localStorage.getItem(storageKey) || '[]');
  if (Array.isArray(saved)) completed = new Set(saved.filter(id => Number.isInteger(id) && id >= 0 && id < lessons.length));
} catch {
  // The site remains playable when local browser storage is unavailable.
}
const bestScores = Array(lessons.length).fill(0);
try {
  const saved = JSON.parse(localStorage.getItem(recordKey) || '[]');
  if (Array.isArray(saved)) {
    for (const [index, value] of saved.slice(0, lessons.length).entries()) {
      if (Number.isSafeInteger(value) && value > 0) bestScores[index] = value;
    }
  }
} catch {
  // Invalid or unavailable storage starts with no personal records.
}
const selection = { index:0, mode:'lesson', bpm:lessons[0].bpm, metro:true, muted:false };
const stage = { buffer:null, name:'', offset:0, loading:false, error:'', bpm:null, fromPractice:false };
const onStage = () => selection.mode === 'stage';
const stageDuration = () => stage.buffer ? stage.buffer.duration - stage.offset : 8 * 4 * 60 / selection.bpm;
const stageBars = () => Math.ceil(stageDuration() / (4 * 60 / selection.bpm) - 1e-8);
let reactionTimeout;
const currentLesson = () => lessons[selection.index];
const drumByKey = new Map(drums.map(drum => ['Key' + drum.key,drum.id]));
let run = null;
let renderedBar = -1;
let messageTimer;
const hitTimers = new Map();
const studio = createStudio($('scene'),$('markers'),$('scene-loading'),strike);
const orderedDrums = [drums[2],drums[1],drums[0],...drums.slice(3)];
const scoreFormat = new Intl.NumberFormat('zh-CN');
const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
const gridLabels = [1,'和',2,'和',3,'和',4,'和'];

function message(text, lingering = false) {
  clearTimeout(messageTimer);
  $('feedback').textContent = text;
  if (!lingering) messageTimer = setTimeout(() => { $('feedback').textContent = ''; }, 850);
}
function drumButton(drum, cssClass) {
  return `<button class="${cssClass}" data-hit="${drum.id}" style="--drum:${drum.color}"><kbd>${drum.key}</kbd><span>${drum.label}</span></button>`;
}
$('key-list').innerHTML = orderedDrums.map(drum => drumButton(drum,'key-item')).join('');

function renderScore(score = run?.score, finished = false) {
  const combo = (finished ? score?.maxCombo : score?.combo) ?? 0;
  const multiplier = multiplierFor(combo);
  $('scoreboard').hidden = selection.mode === 'free';
  $('scoreboard').classList.toggle('stage-score',onStage());
  $('lesson-record').hidden = onStage();
  $('score-points').textContent = scoreFormat.format(score?.points ?? 0);
  $('combo-label').textContent = finished ? '最高连击' : '连击';
  $('score-combo').textContent = combo;
  $('score-multiplier').textContent = '×' + multiplier;
  $('scoreboard').classList.toggle('boosted', multiplier > 1);
  const record = bestScores[selection.index];
  $('score-best').textContent = record ? scoreFormat.format(record) : '—';
}

function cheer(multiplier = 1) {
  if (onStage()) {
    studio?.celebrate();
    if (run) crowdCheer(run.bus,(multiplier-1)/3);
    $('crowd-reaction').textContent = `×${multiplier} · 观众欢呼`;
    $('crowd-reaction').hidden = false;
    clearTimeout(reactionTimeout);
    reactionTimeout = setTimeout(() => { $('crowd-reaction').hidden = true; },2700);
  }
  if (reducedMotion.matches) return;
  $('fairy').animate([
    { transform:'scale(1)' },
    { transform:'scale(1.23) rotate(-12deg)', filter:'drop-shadow(0 0 17px #e3fa87)' },
    { transform:'scale(1)' },
  ], { duration:510, easing:'ease-out' });
}

function renderSidebar() {
  $('progress-count').textContent = `${completed.size} / ${lessons.length} 完成`;
  $('progress-fill').style.width = 100 * completed.size / lessons.length + '%';
  $('progress-fill').parentElement.setAttribute('aria-valuenow',completed.size);
  $('lesson-list').innerHTML = lessons.map((lesson,index) => {
    const number = String(index+1).padStart(2,'0');
    const active = selection.mode === 'lesson' && index === selection.index;
    return `<button type="button" data-lesson="${index}" class="lesson${active?' active':''}${completed.has(index)?' done':''}" aria-pressed="${active}"><span class="lesson-number">${number}</span><span><strong>${lesson.title}</strong><small>${lesson.summary}</small></span><span class="tag">${completed.has(index)?'已完成':lesson.tag}</span></button>`;
  }).join('');
  const lesson = currentLesson();
  const free = selection.mode === 'free';
  $('lesson-panel').hidden = onStage();
  $('band-panel').hidden = !onStage();
  $('detail-eyebrow').textContent = onStage() ? '现场' : free ? '自由演奏' : `第 ${String(selection.index+1).padStart(2,'0')} 课`;
  $('detail-title').textContent = onStage() ? '跟乐队上台' : free ? '按自己的节奏练' : lesson.title;
  $('detail-description').textContent = onStage()
    ? '四拍预备后开始演奏，鼓点沿用当前课程。拖动画面可以看乐队和观众。'
    : free ? '八件鼓和镲都可以单独演奏。打开节拍器，试着用不同组合创造自己的节奏。' : lesson.description;
  $('lesson-tip').textContent = onStage()
    ? '连击达到 5、10、15 时，台下会挥动荧光棒、吹口哨。'
    : free ? '点击鼓组、下方鼓垫或使用键盘开始演奏。' : lesson.tip;
  $('demo').hidden = selection.mode !== 'lesson';
  $('after-practice').hidden = selection.mode !== 'lesson' || !stage.fromPractice || !!run;
}

function renderBacking() {
  const loaded = Boolean(stage.buffer);
  const name = stage.name || '本地伴奏';
  $('backing-status').textContent = stage.error || (stage.loading ? `正在读取 ${name}…` : loaded
    ? `${name} · ${Math.ceil(stage.buffer.duration)} 秒`
    : '还未选伴奏，可先用节拍器彩排八小节。');
  $('offset-row').hidden = !loaded;
  $('offset-note').hidden = !loaded;
  $('remove-backing').hidden = !loaded && !stage.loading;
  $('backing-file').disabled = !!run;
  $('stage-bpm').disabled = !!run;
  if (onStage()) $('stage-bpm').value = String(selection.bpm);
  $('backing-offset').disabled = !!run;
  $('remove-backing').disabled = !!run;
  if (loaded) $('backing-offset').max = Math.max(0,stage.buffer.duration - .5).toFixed(2);
}

function renderControls() {
  const free = selection.mode === 'free';
  for (const mode of ['lesson','free','stage']) {
    const active = selection.mode === mode;
    $(mode + '-mode').classList.toggle('active',active);
    $(mode + '-mode').setAttribute('aria-pressed',active);
  }
  $('scene-name').textContent = onStage() ? '现场 · 鼓手视角' : '第一人称视角';
  $('after-practice').hidden = selection.mode !== 'lesson' || !stage.fromPractice || !!run;
  $('play').disabled = onStage() && stage.loading;
  renderBacking();
  $('bpm').textContent = selection.bpm;
  $('slower').disabled = !!run || selection.bpm <= 40;
  $('faster').disabled = !!run || selection.bpm >= (onStage() ? 240 : 160);
  $('grid-title').textContent = onStage() ? '现场鼓谱' : free ? '自由演奏' : '节拍练习';
  $('grid-subtitle').textContent = onStage() ? '跟着提示敲鼓，连击会带动台下观众。' : free ? '选择鼓垫或使用键盘演奏。' : '光标经过亮起的音符时，敲击对应的鼓。';
  const playLabel = onStage() ? (stage.buffer ? '开始演奏' : '开始彩排') : free ? '开始计拍' : '开始练习';
  button('play',run && run.mode !== 'demo' ? 'stop' : 'play',run && run.mode !== 'demo' ? '停止' : playLabel);
  button('demo',run?.mode === 'demo' ? 'stop' : 'play',run?.mode === 'demo' ? '停止示范' : '听节奏示范');
  $('metronome').classList.toggle('selected',selection.metro);
  $('metronome').setAttribute('aria-pressed',selection.metro);
  const metroLabel = selection.metro ? '关闭节拍器声音' : '打开节拍器声音';
  $('metronome').title = metroLabel;
  $('metronome').setAttribute('aria-label',metroLabel);
}
function grid(bar, active = -1) {
  if (renderedBar !== bar) {
    renderedBar = bar;
    const lesson = currentLesson();
    const pattern = patternAt(lesson, bar);
    if (selection.mode === 'free') {
      $('sequencer').innerHTML = `<div class="free-grid">${orderedDrums.map(drum => drumButton(drum,'pad')).join('')}</div>`;
    } else {
      const rows = orderedDrums.filter(drum => lesson.pattern.some(phrase => drum.id in phrase));
      $('sequencer').innerHTML = '<div class="beat-grid"><span></span>'
        + gridLabels.map((label,index) => `<span class="grid-count" data-step="${index}">${label}</span>`).join('')
        + rows.map(drum => `<div class="grid-label"><kbd>${drum.key}</kbd>${drum.label}</div>`
          + gridLabels.map((_,index) => {
            const withinTrack = !onStage() || (bar*8 + index) * 30 / selection.bpm < stageDuration();
            const note = withinTrack && pattern[drum.id]?.includes(index);
            return `<span class="slot${note?' note':''}" data-step="${index}" style="--drum:${drum.color}"${note?` role="img" aria-label="${drum.label}，第 ${Math.floor(index/2)+1} 拍${index%2?'后半拍':''}"`:''}></span>`;
          }).join('')).join('') + '</div>';
    }
  }
  $('sequencer').querySelectorAll('[data-step]').forEach(cell => {
    cell.classList.toggle('on',Number(cell.dataset.step) === active);
  });
  $('bar-status').textContent = selection.mode === 'free'
    ? (run ? `第 ${bar+1} 小节 · 第 ${Math.floor(Math.max(0,active)/2)+1} 拍` : '4/4 拍')
    : `第 ${bar+1} / ${onStage() ? stageBars() : totalBars} 小节`;
}
function configure(mode,index = selection.index) {
  stop();
  selection.mode = mode;
  selection.index = index;
  selection.bpm = onStage() && stage.bpm ? stage.bpm : currentLesson().bpm;
  studio?.setStage(onStage());
  renderedBar = -1;
  renderSidebar();
  renderControls();
  renderScore();
  grid(0);
}

function animateHit(id) {
  studio?.hit(id);
  clearTimeout(hitTimers.get(id));
  document.querySelectorAll(`[data-hit="${id}"]`).forEach(node => node.classList.add('hit'));
  hitTimers.set(id,setTimeout(() => {
    document.querySelectorAll(`[data-hit="${id}"]`).forEach(node => node.classList.remove('hit'));
    hitTimers.delete(id);
  },190));
}
function strike(id) {
  const clock = audioClock();
  if (clock.state !== 'running') clock.resume().catch(console.error);
  sound(id);
  animateHit(id);
  if (!run?.score) return;
  const now = clock.currentTime;
  if (now < run.start - run.score.window || now >= run.end) return;
  const hit = scoreStrike(run.score, id, now);
  renderScore();
  if (hit.milestone) cheer(multiplierFor(run.score.combo));
  message(hit.timing ? `${hit.timing} · +${hit.points}` : '敲错 · 连击中断');
}
function schedule() {
  if (!run) return;
  const now = run.clock.currentTime;
  const horizon = now + .12;
  while (run.next < run.limit && run.start + run.next * run.step <= horizon) {
    const slot = run.next++;
    const when = run.start + slot * run.step;
    if (when < now - .05) continue;
    if (slot % 2 === 0 && (selection.metro || slot < 0)) {
      sound(slot % 8 === 0 ? 'accent' : 'click', when, run.bus);
    }
    if (run.mode === 'demo' && slot >= 0) {
      const pattern = patternAt(currentLesson(),Math.floor(slot/8));
      for (const [id,hits] of Object.entries(pattern)) {
        if (hits.includes(slot%8)) sound(id,when,run.bus);
      }
    }
  }
}

function track() {
  if (!run) return;
  const now = run.clock.currentTime;
  const slot = Math.floor((now-run.start+.001)/run.step);
  if (run.score && expireNotes(run.score, now)) {
    renderScore();
    message('漏击 · 连击中断');
  }
  if (now >= run.end) {
    const { score, mode } = run;
    stop(false);
    if (score) {
      const accuracy = accuracyFor(score);
      if (mode === 'stage') {
        renderScore(score,true);
        message(`演奏结束 · 准确率 ${accuracy}%`,true);
        return;
      }
      stage.fromPractice = true;
      $('after-practice').hidden = false;
      const newRecord = score.points > bestScores[selection.index];
      if (newRecord) {
        bestScores[selection.index] = score.points;
        try { localStorage.setItem(recordKey,JSON.stringify(bestScores)); } catch {}
      }
      if (accuracy >= 75 && !completed.has(selection.index)) {
        completed.add(selection.index);
        try { localStorage.setItem(storageKey,JSON.stringify([...completed])); } catch {}
        renderSidebar();
      }
      renderScore(score, true);
      if (newRecord) cheer();
      const outcome = accuracy >= 75 ? '本课已完成' : '再练一轮';
      message(`准确率 ${accuracy}% · ${outcome}${newRecord ? ' · 新纪录' : ''}`,true);
    } else {
      message('示范结束');
    }
    return;
  }
  if (slot !== run.slot) {
    run.slot = slot;
    if (slot < 0) {
      message(`预备 ${Math.min(4,Math.ceil(-slot/2))}`,true);
    } else if (slot < run.limit) {
      if (slot === 0 && $('feedback').textContent.startsWith('预备')) message('');
      const bar = Math.floor(slot/8);
      grid(bar,slot%8);
      const ids = run.mode === 'free' ? [] : Object.entries(patternAt(currentLesson(),bar))
        .filter(([,hits]) => hits.includes(slot%8)).map(([id]) => id);
      studio?.cue(ids);
      if (run.mode === 'demo') ids.forEach(animateHit);
    }
  }
  run.frame = requestAnimationFrame(track);
}
function stop(resetGrid = true) {
  if (run) {
    run.backing?.stop();
    run.bus.disconnect();
    clearInterval(run.timer);
    cancelAnimationFrame(run.frame);
    run = null;
  }
  studio?.setPlaying(false);
  studio?.cue([]);
  clearTimeout(reactionTimeout);
  $('crowd-reaction').hidden = true;
  message('');
  if (resetGrid) grid(0);
  else grid(Math.max(0,renderedBar));
  renderScore();
  renderControls();
}
function toggle(mode) {
  if (run?.mode === mode) {
    stop();
    return;
  }
  if (mode === 'stage' && stage.loading) return;
  stop();
  const clock = audioClock();
  if (clock.state !== 'running') clock.resume().catch(console.error);
  const step = 30/selection.bpm;
  const scoring = mode === 'practice' || mode === 'stage';
  const next = scoring ? -8 : 0;
  const start = clock.currentTime + .07 - next*step;
  const window = Math.min(.20,step*.48);
  const duration = mode === 'stage' ? stageDuration() : mode === 'free' ? Infinity : totalBars*8*step;
  const limit = mode === 'stage' ? Math.ceil(duration/step - 1e-8) : mode === 'free' ? Infinity : totalBars*8;
  const notes = scoring ? targetsFor(currentLesson(),selection.bpm,start,mode === 'stage' ? stageBars() : totalBars)
    .filter(note => note.time - start < duration) : [];
  run = {
    clock, mode, step, next, start, slot:NaN, limit,
    end:start + duration + (mode === 'stage' && stage.buffer ? window : 0),
    bus:transportOutput(), score:scoring ? createScore(notes,window) : null,
  };
  if (mode === 'stage' && stage.buffer) run.backing = playBacking(stage.buffer,start,stage.offset,run.bus);
  studio?.setPlaying(mode === 'stage');
  run.timer = setInterval(schedule,25);
  renderControls();
  schedule();
  track();
}

$('lesson-list').addEventListener('click',event => {
  const selected = event.target.closest('[data-lesson]');
  if (selected) configure('lesson',Number(selected.dataset.lesson));
});
for (const id of ['key-list','sequencer']) $(id).addEventListener('click',event => {
  const pad = event.target.closest('[data-hit]');
  if (pad) strike(pad.dataset.hit);
});
$('lesson-mode').addEventListener('click',() => { if (selection.mode !== 'lesson') configure('lesson'); });
$('free-mode').addEventListener('click',() => { if (selection.mode !== 'free') configure('free'); });
$('stage-mode').addEventListener('click',() => { if (!onStage()) configure('stage'); });
$('after-practice').addEventListener('click',() => configure('stage'));
let fileRequest = 0;
$('backing-file').addEventListener('change',async () => {
  const file = $('backing-file').files[0];
  if (!file) return;
  const request = ++fileRequest;
  stage.loading = true;
  stage.error = '';
  stage.name = file.name;
  stage.offset = 0;
  stage.buffer = null;
  $('backing-offset').value = '0';
  renderControls();
  try {
    const clock = audioClock();
    if (clock.state !== 'running') clock.resume().catch(console.error);
    const decoded = await clock.decodeAudioData(await file.arrayBuffer());
    if (request !== fileRequest) return;
    if (decoded.duration < .5) throw new Error('Audio is too short');
    stage.buffer = decoded;
  } catch {
    if (request !== fileRequest) return;
    stage.error = '无法读取这段音频，请选择至少半秒长的 MP3、WAV 或其他浏览器支持的文件。';
  } finally {
    if (request === fileRequest) {
      stage.loading = false;
      renderControls();
      if (onStage()) { renderedBar = -1; grid(0); }
    }
  }
});
$('remove-backing').addEventListener('click',() => {
  fileRequest++;
  Object.assign(stage,{buffer:null, name:'', offset:0, loading:false, error:''});
  $('backing-file').value = '';
  $('backing-offset').value = '0';
  renderedBar = -1;
  renderControls();
  grid(0);
});
$('backing-offset').addEventListener('change',() => {
  if (!stage.buffer) return;
  stage.offset = Math.min(Math.max(0,stage.buffer.duration-.5),Math.max(0,Number($('backing-offset').value)||0));
  $('backing-offset').value = String(stage.offset);
  renderedBar = -1;
  grid(0);
});
function setTempo(value) {
  selection.bpm = Math.min(onStage() ? 240 : 160,Math.max(40,value));
  if (onStage()) {
    stage.bpm = selection.bpm;
    renderedBar = -1;
    grid(0);
  }
  renderControls();
}
$('stage-bpm').addEventListener('change',() => {
  const value = Number.parseFloat($('stage-bpm').value);
  setTempo(Number.isFinite(value) ? value : selection.bpm);
});
$('slower').addEventListener('click',() => setTempo(selection.bpm-5));
$('faster').addEventListener('click',() => setTempo(selection.bpm+5));
const playMode = () => selection.mode === 'lesson' ? 'practice' : selection.mode;
$('play').addEventListener('click',() => toggle(playMode()));
$('demo').addEventListener('click',() => toggle('demo'));
$('sound').addEventListener('click',() => {
  selection.muted = !selection.muted;
  mute(selection.muted);
  button('sound',selection.muted?'mute':'sound');
  const label = selection.muted ? '打开声音' : '关闭声音';
  $('sound').title = label;
  $('sound').setAttribute('aria-label',label);
  $('sound').setAttribute('aria-pressed',!selection.muted);
});
$('metronome').addEventListener('click',() => { selection.metro = !selection.metro; renderControls(); });
$('reset-view').addEventListener('click',() => studio?.reset());
$('help').addEventListener('click',() => $('help-dialog').showModal());
window.addEventListener('keydown',event => {
  if (event.repeat || event.metaKey || event.ctrlKey || event.altKey || $('help-dialog').open) return;
  if (event.target instanceof HTMLInputElement) return;
  if (event.code === 'Space') {
    event.preventDefault();
    toggle(run?.mode || playMode());
  } else if (drumByKey.has(event.code)) {
    event.preventDefault();
    strike(drumByKey.get(event.code));
  }
});
document.addEventListener('visibilitychange',() => { if (document.hidden && run) stop(); });
renderSidebar();
renderControls();
renderScore();
grid(0);
