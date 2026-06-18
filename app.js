import { initHands, getPrimaryHand, handsActive, handsAvailable, getInitError, getTrackingState } from './hands.js';
import { LETTER_ORDER, LETTER_TEMPLATES, PRACTICE_WORDS } from './asl-templates.js';
import { scoreAgainstTarget, guessBestLetter, getMatchColor } from './letter-scorer.js';

const HAND_CONNECTIONS = [
  [0, 1], [1, 2], [2, 3], [3, 4],
  [0, 5], [5, 6], [6, 7], [7, 8],
  [5, 9], [9, 10], [10, 11], [11, 12],
  [9, 13], [13, 14], [14, 15], [15, 16],
  [13, 17], [17, 18], [18, 19], [19, 20], [0, 17],
];

const SMOOTH_ALPHA = 0.32;
const HOLD_MS = 900;
const MATCH_THRESHOLD = 0.68;

const $ = (id) => document.getElementById(id);

const state = {
  mode: 'learn',
  learnIndex: 0,
  streak: 0,
  wordIndex: 0,
  wordLetterIndex: 0,
  wordProgress: '',
  quizLetter: null,
  holdStart: null,
  celebrationUntil: 0,
  started: false,
};

let smoothedHand = null;
let smoothedScore = 0;
let lastFrame = performance.now();

const video = $('webcam');
const canvas = $('hands-canvas');
const ctx = canvas.getContext('2d');

function resizeCanvas() {
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  canvas.width = window.innerWidth * dpr;
  canvas.height = window.innerHeight * dpr;
  canvas.style.width = `${window.innerWidth}px`;
  canvas.style.height = `${window.innerHeight}px`;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
}
window.addEventListener('resize', resizeCanvas);
resizeCanvas();

function updateSmoothedHand(raw) {
  if (!raw) {
    smoothedHand = null;
    return;
  }
  if (!smoothedHand) {
    smoothedHand = raw.map((p) => ({ x: p.x, y: p.y }));
    return;
  }
  for (let i = 0; i < raw.length; i++) {
    smoothedHand[i].x += (raw[i].x - smoothedHand[i].x) * SMOOTH_ALPHA;
    smoothedHand[i].y += (raw[i].y - smoothedHand[i].y) * SMOOTH_ALPHA;
  }
}

function mx(x, w) {
  return (1 - x) * w;
}
function my(y, h) {
  return y * h;
}

function drawHandOverlay(score) {
  const w = window.innerWidth;
  const h = window.innerHeight;
  ctx.clearRect(0, 0, w, h);
  if (!smoothedHand) return;

  const [r, g, b] = getMatchColor(score);
  const glow = 0.35 + score * 0.45;
  const core = 0.55 + score * 0.35;

  ctx.strokeStyle = `rgba(${r},${g},${b},${glow * 0.5})`;
  ctx.lineWidth = 10;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.beginPath();
  for (const [a, b] of HAND_CONNECTIONS) {
    ctx.moveTo(mx(smoothedHand[a].x, w), my(smoothedHand[a].y, h));
    ctx.lineTo(mx(smoothedHand[b].x, w), my(smoothedHand[b].y, h));
  }
  ctx.stroke();

  ctx.strokeStyle = `rgba(${r},${g},${b},${core})`;
  ctx.lineWidth = 4;
  ctx.beginPath();
  for (const [a, b] of HAND_CONNECTIONS) {
    ctx.moveTo(mx(smoothedHand[a].x, w), my(smoothedHand[a].y, h));
    ctx.lineTo(mx(smoothedHand[b].x, w), my(smoothedHand[b].y, h));
  }
  ctx.stroke();

  ctx.fillStyle = `rgba(${r},${g},${b},${core})`;
  for (let i = 0; i < smoothedHand.length; i++) {
    const radius = i === 0 ? 5 : 3;
    ctx.beginPath();
    ctx.arc(mx(smoothedHand[i].x, w), my(smoothedHand[i].y, h), radius, 0, Math.PI * 2);
    ctx.fill();
  }
}

function setMode(mode) {
  state.mode = mode;
  state.holdStart = null;
  state.celebrationUntil = 0;
  document.querySelectorAll('.mode-tab').forEach((tab) => {
    tab.classList.toggle('active', tab.dataset.mode === mode);
  });
  if (mode === 'quiz') pickQuizLetter();
  if (mode === 'words') resetWord();
  updateUI();
}

function pickQuizLetter() {
  state.quizLetter = LETTER_ORDER[Math.floor(Math.random() * LETTER_ORDER.length)];
}

function resetWord() {
  state.wordIndex = 0;
  state.wordLetterIndex = 0;
  state.wordProgress = '';
}

function currentTargetLetter() {
  if (state.mode === 'learn') return LETTER_ORDER[state.learnIndex];
  if (state.mode === 'quiz') return state.quizLetter;
  if (state.mode === 'words') {
    const word = PRACTICE_WORDS[state.wordIndex];
    return word[state.wordLetterIndex];
  }
  return LETTER_ORDER[0];
}

function advanceLearn() {
  if (state.learnIndex < LETTER_ORDER.length - 1) {
    state.learnIndex += 1;
  } else {
    state.learnIndex = 0;
  }
  state.holdStart = null;
}

function advanceQuiz(correct) {
  if (correct) {
    state.streak += 1;
    flashCelebration('Nice!');
  } else {
    state.streak = 0;
  }
  pickQuizLetter();
  state.holdStart = null;
}

function advanceWord() {
  const word = PRACTICE_WORDS[state.wordIndex];
  state.wordProgress += word[state.wordLetterIndex];
  state.wordLetterIndex += 1;
  state.holdStart = null;

  if (state.wordLetterIndex >= word.length) {
    flashCelebration(`${word}!`);
    state.wordIndex = (state.wordIndex + 1) % PRACTICE_WORDS.length;
    state.wordLetterIndex = 0;
    state.wordProgress = '';
  }
}

function flashCelebration(text) {
  state.celebrationUntil = performance.now() + 1400;
  $('celebration').textContent = text;
  $('celebration').classList.add('show');
  setTimeout(() => $('celebration').classList.remove('show'), 1400);
}

function updateUI(score = smoothedScore, guess = null) {
  const target = currentTargetLetter();
  const template = LETTER_TEMPLATES[target];

  $('target-letter').textContent = target ?? '—';
  $('prompt-text').textContent = getPromptText(target);
  $('hint-text').textContent = getHintText(score, template, guess);
  $('ref-img').src = `assets/letters/${target}.svg`;
  $('ref-img').alt = `ASL letter ${target}`;

  const pct = Math.round(score * 100);
  $('match-fill').style.width = `${pct}%`;
  $('match-label').textContent = `${pct}%`;

  const [r, g, b] = getMatchColor(score);
  $('match-fill').style.background = `rgb(${r},${g},${b})`;

  $('streak-value').textContent = String(state.streak);
  $('mode-label').textContent = state.mode.toUpperCase();

  const tracking = getTrackingState();
  const dot = $('status-dot');
  dot.className = 'status-dot';
  if (tracking === 'live') dot.classList.add('live');
  else if (tracking === 'stale') dot.classList.add('stale');
  else dot.classList.add('none');

  $('word-builder').textContent = state.mode === 'words' ? buildWordDisplay() : '';
  $('learn-progress').textContent =
    state.mode === 'learn' ? `${state.learnIndex + 1} / ${LETTER_ORDER.length}` : '';

  $('guess-label').textContent =
    state.mode === 'quiz' && guess?.letter ? `Looks like: ${guess.letter}` : '';
}

function buildWordDisplay() {
  const word = PRACTICE_WORDS[state.wordIndex];
  let out = state.wordProgress;
  for (let i = state.wordLetterIndex; i < word.length; i++) {
    out += i === state.wordLetterIndex ? `[${word[i]}]` : '_';
  }
  return out;
}

function getPromptText(target) {
  if (state.mode === 'learn') return `Match the letter ${target}`;
  if (state.mode === 'quiz') return `Show me ${target}`;
  if (state.mode === 'words') return `Spell: ${PRACTICE_WORDS[state.wordIndex]}`;
  return '';
}

function getHintText(score, template, guess) {
  if (performance.now() < state.celebrationUntil) return 'Great job!';
  if (!handsActive()) return 'Hold your hand up — palm facing the camera';
  if (state.mode === 'quiz' && guess && guess.letter !== state.quizLetter && guess.score > 0.5) {
    return guess.hints[0] || template.hint;
  }
  if (score >= MATCH_THRESHOLD) return 'Hold steady…';
  if (score > 0.35) return template.hint;
  return template.hint;
}

function processScore(rawScore, hand) {
  smoothedScore += (rawScore - smoothedScore) * 0.22;
  const guess = state.mode === 'quiz' ? guessBestLetter(hand, LETTER_ORDER) : null;
  updateUI(smoothedScore, guess);

  if (smoothedScore >= MATCH_THRESHOLD && handsActive()) {
    if (!state.holdStart) state.holdStart = performance.now();
    const held = performance.now() - state.holdStart;
    if (held >= HOLD_MS) {
      if (state.mode === 'learn') {
        flashCelebration('Got it!');
        advanceLearn();
      } else if (state.mode === 'quiz') {
        const correct = guess?.letter === state.quizLetter && guess.score >= MATCH_THRESHOLD;
        advanceQuiz(correct || smoothedScore >= MATCH_THRESHOLD);
      } else if (state.mode === 'words') {
        advanceWord();
      }
      smoothedScore = 0;
    }
  } else {
    state.holdStart = null;
  }
}

function loop() {
  const now = performance.now();
  lastFrame = now;

  const hand = getPrimaryHand();
  updateSmoothedHand(hand);

  let score = 0;
  if (hand) {
    const target = currentTargetLetter();
    score = scoreAgainstTarget(hand, target).score;
  }

  drawHandOverlay(smoothedScore);
  if (state.started) processScore(score, hand);

  requestAnimationFrame(loop);
}

async function startApp() {
  $('start-screen').classList.add('hidden');
  $('app').classList.remove('hidden');

  const ok = await initHands(video);
  if (!ok) {
    $('hint-text').textContent = `Camera error: ${getInitError()?.message || 'Could not start camera'}`;
    return;
  }

  state.started = true;
  video.play().catch(() => {});
  updateUI(0);
}

function bindUI() {
  $('start-btn').addEventListener('click', startApp);
  document.querySelectorAll('.mode-tab').forEach((tab) => {
    tab.addEventListener('click', () => setMode(tab.dataset.mode));
  });
  $('skip-btn').addEventListener('click', () => {
    if (state.mode === 'learn') advanceLearn();
    else if (state.mode === 'quiz') advanceQuiz(false);
    else advanceWord();
    smoothedScore = 0;
    updateUI(0);
  });
}

bindUI();
setMode('learn');
requestAnimationFrame(loop);
