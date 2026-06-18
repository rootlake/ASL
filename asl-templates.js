// ASL fingerspelling letter templates — rule-based pose descriptors.
// Finger keys: index, middle, ring, pinky. Thumb: tucked | side | extended | across.

export const LETTER_ORDER = ['A', 'B', 'C', 'I', 'L', 'O', 'V', 'Y'];

export const LETTER_TEMPLATES = {
  A: {
    label: 'A',
    hint: 'Make a fist with your thumb on the side of your index finger.',
    index: 'curled',
    middle: 'curled',
    ring: 'curled',
    pinky: 'curled',
    thumb: 'side',
  },
  B: {
    label: 'B',
    hint: 'Four fingers straight up together, thumb tucked across your palm.',
    index: 'extended',
    middle: 'extended',
    ring: 'extended',
    pinky: 'extended',
    thumb: 'across',
    fingersTogether: true,
  },
  C: {
    label: 'C',
    hint: 'Curve your hand like the letter C — fingers slightly bent, thumb out.',
    index: 'partial',
    middle: 'partial',
    ring: 'partial',
    pinky: 'partial',
    thumb: 'extended',
    shape: 'curve',
  },
  I: {
    label: 'I',
    hint: 'Pinky finger up, other fingers curled in, thumb across palm.',
    index: 'curled',
    middle: 'curled',
    ring: 'curled',
    pinky: 'extended',
    thumb: 'across',
  },
  L: {
    label: 'L',
    hint: 'Index finger up, thumb out to the side — make an L shape.',
    index: 'extended',
    middle: 'curled',
    ring: 'curled',
    pinky: 'curled',
    thumb: 'extended',
  },
  O: {
    label: 'O',
    hint: 'Touch all fingertips together in a circle, including your thumb.',
    index: 'curled',
    middle: 'curled',
    ring: 'curled',
    pinky: 'curled',
    thumb: 'tucked',
    shape: 'circle',
  },
  V: {
    label: 'V',
    hint: 'Index and middle fingers up in a V, other fingers down.',
    index: 'extended',
    middle: 'extended',
    ring: 'curled',
    pinky: 'curled',
    thumb: 'tucked',
    fingerSpread: 'v',
  },
  Y: {
    label: 'Y',
    hint: 'Thumb and pinky out, other three fingers curled in.',
    index: 'curled',
    middle: 'curled',
    ring: 'curled',
    pinky: 'extended',
    thumb: 'extended',
  },
};

export const PRACTICE_WORDS = ['BOY', 'CAB', 'LAY', 'COY'];

export const FINGER_NAMES = {
  index: 'index finger',
  middle: 'middle finger',
  ring: 'ring finger',
  pinky: 'pinky',
  thumb: 'thumb',
};

export const STATE_HINTS = {
  extended: 'Extend your {finger}',
  curled: 'Curl your {finger} in',
  partial: 'Bend your {finger} slightly',
  tucked: 'Tuck your thumb in',
  side: 'Place your thumb on the side of your fist',
  across: 'Fold your thumb across your palm',
};
