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

// slot: upper or lower half of the free column; tilt in degrees
export const PHOTOS = [
  { src: 'will-cap', win: [0.03, 0.16], slot: 'upper', tilt: -1.6, alt: 'Will Barclay' },
  { src: 'crit-start', win: [0.1, 0.24], slot: 'lower', tilt: 1.2, alt: '' },
  { src: 'will-treating', win: [0.2, 0.34], slot: 'upper', tilt: 1.8, alt: 'Will Barclay treating a rider' },
  { src: 'treatment-hands', win: [0.29, 0.43], slot: 'lower', tilt: -1.3, alt: 'Hands-on treatment' },
  { src: 'corner-pack', win: [0.39, 0.53], slot: 'upper', tilt: -2.1, alt: '' },
  { src: 'crit-dusk', win: [0.49, 0.63], slot: 'lower', tilt: 1.5, alt: '' },
  { src: 'bottle-handup', win: [0.58, 0.72], slot: 'upper', tilt: 1.1, alt: '' },
  { src: 'desert-climb', win: [0.67, 0.81], slot: 'lower', tilt: -1.8, alt: '' },
  { src: 'alps-road', win: [0.77, 0.9], slot: 'upper', tilt: 1.4, alt: '' },
  { src: 'team-nationals', win: [0.86, 0.99], slot: 'lower', tilt: -1.2, alt: 'Project Echelon Racing' },
];
