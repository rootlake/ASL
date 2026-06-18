// MediaPipe Hand Landmarker — single-hand front camera tracking.

let landmarker = null;
let video = null;
let lastResult = null;
let lastDetectionTime = 0;
let everTracked = false;
let initError = null;

export async function initHands(videoEl) {
  video = videoEl;
  try {
    let stream;
    try {
      stream = await navigator.mediaDevices.getUserMedia({
        video: { width: 640, height: 480, facingMode: 'user' },
        audio: false,
      });
    } catch {
      stream = await navigator.mediaDevices.getUserMedia({ video: true, audio: false });
    }

    video.srcObject = stream;
    await new Promise((resolve, reject) => {
      video.onloadeddata = resolve;
      video.onerror = reject;
      setTimeout(() => reject(new Error('video timeout')), 8000);
    });

    const { HandLandmarker, FilesetResolver } = await import(
      'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.14/vision_bundle.mjs'
    );

    const vision = await FilesetResolver.forVisionTasks(
      'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.14/wasm'
    );

    const createLandmarker = (delegate) =>
      HandLandmarker.createFromOptions(vision, {
        baseOptions: {
          modelAssetPath:
            'https://storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task',
          delegate,
        },
        runningMode: 'VIDEO',
        numHands: 1,
        minHandDetectionConfidence: 0.5,
        minHandPresenceConfidence: 0.5,
        minTrackingConfidence: 0.5,
      });

    try {
      landmarker = await createLandmarker('GPU');
    } catch {
      landmarker = await createLandmarker('CPU');
    }

    startDetection();
    return true;
  } catch (err) {
    initError = err;
    console.error('hands init failed:', err);
    return false;
  }
}

function startDetection() {
  let lastTime = -1;
  function detect() {
    if (video && video.readyState >= 2 && video.currentTime !== lastTime) {
      lastTime = video.currentTime;
      try {
        const result = landmarker.detectForVideo(video, performance.now());
        lastResult = result;
        if (result.landmarks?.length > 0) {
          lastDetectionTime = performance.now();
          everTracked = true;
        }
      } catch {
        // per-frame hiccups are ok
      }
    }
    requestAnimationFrame(detect);
  }
  detect();
}

export function getLandmarks() {
  if (!lastResult?.landmarks) return [];
  return lastResult.landmarks;
}

export function getPrimaryHand() {
  const hands = getLandmarks();
  return hands.length > 0 ? hands[0] : null;
}

export function handsActive() {
  return getLandmarks().length > 0;
}

export function handsAvailable() {
  return landmarker !== null && initError === null;
}

export function getInitError() {
  return initError;
}

export function getTrackingState() {
  if (!lastResult) return 'none';
  if (lastResult.landmarks?.length > 0) return 'live';
  if (everTracked && performance.now() - lastDetectionTime < 800) return 'stale';
  return 'none';
}
