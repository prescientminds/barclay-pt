// One entry per landscape. Order is the rehab arc: flat → rolling → climb → summit.
// Poster paint: five inks per stage from low to high ground, a water ink, sky bands, a sun.
export const STAGES = [
  {
    key: 'spin', name: 'Spin', place: 'Cap de Formentor',
    cadence: 14, chainring: 50, cog: 15,
    inks: ['#d9b878', '#b9a35e', '#7f8f4a', '#5d6e3c', '#3b4a35'], water: '#1f5f6b', waterLevel: 1.0,
    step: 45, rise: 60, apron: 2.5, sunSize: 0.9955,
    horizon: '#f3e4c2', zenith: '#6fa3b8', sun: '#f6c35a', sunDir: [0.35, 0.32, -0.88],
    accent: '#1f5f6b', paper: '#f3ecdc',
  },
  {
    key: 'roll', name: 'Roll', place: 'Sedona',
    cadence: 28, chainring: 50, cog: 19,
    inks: ['#8f9a6a', '#d98a3a', '#b4472e', '#7d3322', '#e9c89a'], water: '#8f9a6a', waterLevel: -1,
    step: 90, rise: 160, apron: 2.5, sunSize: 0.9955,
    horizon: '#f6d7a8', zenith: '#7f93a8', sun: '#f2a23a', sunDir: [-0.4, 0.28, -0.85],
    accent: '#b4472e', paper: '#f5e9d2',
  },
  {
    key: 'climb', name: 'Climb', place: 'Ghisallo · Lake Como',
    cadence: 46, chainring: 34, cog: 25,
    inks: ['#6a7a3a', '#c98a2e', '#8c4a2a', '#4f5a3a', '#2a3a2a'], water: '#2f5f7f', waterLevel: 4.0,
    step: 150, rise: 260, apron: 2.5, sunSize: 0.9955,
    horizon: '#efe0c8', zenith: '#8c8fa6', sun: '#e8a84a', sunDir: [0.6, 0.22, -0.75],
    accent: '#8c4a2a', paper: '#f2e8d4',
  },
  {
    key: 'summit', name: 'Summit', place: 'Alpe d’Huez · July',
    cadence: 68, chainring: 34, cog: 32,
    inks: ['#4f7f3f', '#6fa852', '#95c26a', '#dcc062', '#f7f0dc'], water: '#4e8fb3', waterLevel: -1,
    step: 200, rise: 650, apron: 9, sunSize: 0.982,
    horizon: '#fbe7b8', zenith: '#7fb8d9', sun: '#ffd166', sunDir: [0.8, 0.42, -0.42],
    accent: '#c7742a', paper: '#f7f0dc',
  },
];
