// The ride's three stops, in scroll order, and the photos that float through alongside it.
// Windows are fractions of the whole ride (main's scroll range, 0..1).

export const STOPS = [
  {
    key: 'about', win: [0.1, 0.36], title: 'Barclay Physical Therapy',
    lines: [
      'Cycling-specific physical therapy',
      'Will Barclay, physical therapist',
      'Physical therapist to Project Echelon Racing, a UCI Continental team',
    ],
    links: [['More about Will', '#about'], ['@willbarclay', 'https://www.instagram.com/willbarclay/']],
  },
  {
    key: 'issues', win: [0.42, 0.66], title: 'Common issues',
    pages: [
      ['Anterior knee pain', 'anterior-knee-pain'],
      ['Low back pain', 'low-back-pain'],
      ['Neck pain', 'neck-pain'],
      ['Hand numbness', 'hand-numbness'],
      ['IT band pain', 'it-band-pain'],
      ['Saddle sores and numbness', 'saddle-region'],
      ['Foot numbness and hot foot', 'foot-numbness'],
      ['Hip pain', 'hip-pain'],
    ],
    links: [['All eight, with exercises', '#issues']],
  },
  {
    key: 'book', win: [0.79, 1.0], title: 'Optimize performance',
    lines: [
      'An assessment of how you ride and where it breaks down',
      'A plan that gets you back on the bike and keeps you there',
      'Strength, range and position work for the next block of training',
    ],
    cta: ['Book a cycling assessment', '#'],
  },
];

// Photos arrive in sets of two or three, square to the screen, in the column across from the box.
// A set slides in from its side, holds still through its window, then slides out.
export const PHOTO_SETS = [
  { win: [0.03, 0.2], photos: [['will-cap', 'Will Barclay'], ['crit-start', '']] },
  { win: [0.22, 0.4], photos: [['will-treating', 'Will Barclay treating a rider'], ['treatment-hands', 'Hands-on treatment'], ['will-headshot', 'Will Barclay']] },
  { win: [0.44, 0.62], photos: [['corner-pack', ''], ['crit-dusk', ''], ['crit-corner', '']] },
  { win: [0.63, 0.77], photos: [['bottle-handup', ''], ['sprint-blur', '']] },
  { win: [0.82, 0.99], photos: [['desert-climb', ''], ['alps-road', ''], ['team-nationals', 'Project Echelon Racing']] },
];
