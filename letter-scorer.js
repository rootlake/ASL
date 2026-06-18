import { LETTER_TEMPLATES, FINGER_NAMES, STATE_HINTS } from './asl-templates.js';

const FINGERS = {
  index: { tip: 8, pip: 6, mcp: 5 },
  middle: { tip: 12, pip: 10, mcp: 9 },
  ring: { tip: 16, pip: 14, mcp: 13 },
  pinky: { tip: 20, pip: 18, mcp: 17 },
};

const THUMB = { tip: 4, ip: 3, mcp: 2, cmc: 1 };
const WRIST = 0;

function dist(a, b) {
  return Math.hypot(a.x - b.x, a.y - b.y, (a.z ?? 0) - (b.z ?? 0));
}

function fingerExtension(hand, finger) {
  const { tip, pip, mcp } = FINGERS[finger];
  const tipDist = dist(hand[tip], hand[WRIST]);
  const pipDist = dist(hand[pip], hand[WRIST]);
  const mcpDist = dist(hand[mcp], hand[WRIST]);
  if (pipDist < 0.001) return 0;
  const ratio = tipDist / pipDist;
  const bend = dist(hand[tip], hand[mcp]) / Math.max(dist(hand[pip], hand[mcp]), 0.001);
  return { ratio, bend, extended: ratio > 1.12, curled: ratio < 1.05, partial: ratio >= 1.05 && ratio <= 1.25 };
}

function analyzeHand(hand) {
  const fingers = {};
  for (const name of Object.keys(FINGERS)) {
    fingers[name] = fingerExtension(hand, name);
  }

  const thumbTip = hand[THUMB.tip];
  const indexMcp = hand[FINGERS.index.mcp];
  const pinkyMcp = hand[FINGERS.pinky.mcp];
  const wrist = hand[WRIST];
  const thumbToIndex = dist(thumbTip, indexMcp);
  const thumbToWrist = dist(thumbTip, wrist);
  const indexTip = hand[FINGERS.index.tip];
  const thumbExtended = dist(thumbTip, wrist) > dist(hand[THUMB.ip], wrist) * 1.1;

  const thumbAcross =
    thumbTip.x > Math.min(indexMcp.x, pinkyMcp.x) &&
    thumbTip.x < Math.max(indexMcp.x, pinkyMcp.x) &&
    thumbTip.y > indexMcp.y - 0.05;

  const thumbSide =
    !thumbExtended &&
    thumbToIndex > 0.04 &&
    thumbToIndex < 0.14 &&
    fingers.index.curled;

  const thumbTucked = thumbToIndex < 0.06 && !thumbExtended;

  const indexTipPos = hand[FINGERS.index.tip];
  const middleTipPos = hand[FINGERS.middle.tip];
  const fingerSpread = dist(indexTipPos, middleTipPos);

  const tips = [
    hand[FINGERS.index.tip],
    hand[FINGERS.middle.tip],
    hand[FINGERS.ring.tip],
    hand[FINGERS.pinky.tip],
    hand[THUMB.tip],
  ];
  let circleScore = 0;
  for (let i = 0; i < tips.length; i++) {
    for (let j = i + 1; j < tips.length; j++) {
      const d = dist(tips[i], tips[j]);
      if (d < 0.08) circleScore += 1;
    }
  }
  const maxPairs = 10;
  const circleTightness = circleScore / maxPairs;

  const avgTipY =
    (hand[FINGERS.index.tip].y +
      hand[FINGERS.middle.tip].y +
      hand[FINGERS.ring.tip].y +
      hand[FINGERS.pinky.tip].y) /
    4;
  const avgMcpY =
    (hand[FINGERS.index.mcp].y +
      hand[FINGERS.middle.mcp].y +
      hand[FINGERS.ring.mcp].y +
      hand[FINGERS.pinky.mcp].y) /
    4;
  const handCurved = avgTipY < avgMcpY + 0.02 && !fingers.index.extended;

  return {
    fingers,
    thumb: {
      extended: thumbExtended,
      across: thumbAcross,
      side: thumbSide,
      tucked: thumbTucked,
    },
    fingerSpread,
    circleTightness,
    handCurved,
    thumbToIndex,
  };
}

function matchFingerState(analysis, finger, expected) {
  const f = analysis.fingers[finger];
  if (expected === 'extended') return f.extended ? 1 : f.partial ? 0.5 : 0;
  if (expected === 'curled') return f.curled ? 1 : f.partial ? 0.4 : 0;
  if (expected === 'partial') return f.partial || (f.extended && f.ratio < 1.3) ? 1 : f.curled ? 0.3 : 0.6;
  return 0.5;
}

function matchThumbState(analysis, expected) {
  const t = analysis.thumb;
  if (expected === 'extended') return t.extended ? 1 : 0;
  if (expected === 'across') return t.across || t.tucked ? 1 : t.extended ? 0 : 0.5;
  if (expected === 'side') return t.side ? 1 : t.tucked && !t.extended ? 0.6 : 0;
  if (expected === 'tucked') return t.tucked || t.across ? 1 : 0;
  return 0.5;
}

function buildHints(template, analysis, fingerScores, thumbScore) {
  const hints = [];
  for (const finger of ['index', 'middle', 'ring', 'pinky']) {
    const expected = template[finger];
    if (!expected || fingerScores[finger] >= 0.7) continue;
    const stateHint = STATE_HINTS[expected];
    if (stateHint) {
      hints.push(stateHint.replace('{finger}', FINGER_NAMES[finger]));
    }
  }
  if (template.thumb && thumbScore < 0.7) {
    const stateHint = STATE_HINTS[template.thumb];
    if (stateHint) hints.push(stateHint.replace('{finger}', FINGER_NAMES.thumb));
  }
  if (template.fingersTogether && analysis.fingerSpread > 0.06) {
    hints.push('Keep your four fingers together');
  }
  if (template.fingerSpread === 'v' && analysis.fingerSpread < 0.04) {
    hints.push('Spread index and middle into a V');
  }
  if (template.shape === 'circle' && analysis.circleTightness < 0.5) {
    hints.push('Bring all fingertips together in a circle');
  }
  if (template.shape === 'curve' && !analysis.handCurved) {
    hints.push('Curve your fingers like a C shape');
  }
  return hints.slice(0, 2);
}

export function scoreLetter(hand, letter) {
  const template = LETTER_TEMPLATES[letter];
  if (!hand || !template) return { score: 0, hints: ['Show your hand to the camera'] };

  const analysis = analyzeHand(hand);
  const fingerScores = {};
  let total = 0;
  let weight = 0;

  for (const finger of ['index', 'middle', 'ring', 'pinky']) {
    if (!template[finger]) continue;
    const s = matchFingerState(analysis, finger, template[finger]);
    fingerScores[finger] = s;
    total += s * 15;
    weight += 15;
  }

  const thumbScore = template.thumb ? matchThumbState(analysis, template.thumb) : 1;
  total += thumbScore * 25;
  weight += 25;

  if (template.fingersTogether) {
    const together = analysis.fingerSpread < 0.05 ? 1 : analysis.fingerSpread < 0.08 ? 0.5 : 0;
    total += together * 10;
    weight += 10;
  }

  if (template.fingerSpread === 'v') {
    const spread = analysis.fingerSpread > 0.05 && analysis.fingerSpread < 0.18 ? 1 : analysis.fingerSpread > 0.04 ? 0.5 : 0;
    total += spread * 10;
    weight += 10;
  }

  if (template.shape === 'circle') {
    total += analysis.circleTightness * 15;
    weight += 15;
  }

  if (template.shape === 'curve') {
    total += (analysis.handCurved ? 0.8 : 0.3) * 15;
    weight += 15;
  }

  const score = weight > 0 ? total / weight : 0;
  const hints = buildHints(template, analysis, fingerScores, thumbScore);

  return {
    score,
    hints: score >= 0.7 ? [] : hints.length ? hints : [template.hint],
  };
}

export function scoreAgainstTarget(hand, targetLetter) {
  return scoreLetter(hand, targetLetter);
}

export function guessBestLetter(hand, letters) {
  if (!hand) return { letter: null, score: 0, hints: ['Show your hand to the camera'] };

  let best = { letter: null, score: 0, hints: [] };
  for (const letter of letters) {
    const result = scoreLetter(hand, letter);
    if (result.score > best.score) {
      best = { letter, score: result.score, hints: result.hints };
    }
  }
  return best;
}

export function getMatchColor(score) {
  if (score < 0.4) return [0, 180, 220];
  if (score < 0.7) return [45, 140, 70];
  return [63, 219, 92];
}
