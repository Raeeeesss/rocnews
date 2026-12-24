/** Sky of each scene, top to bottom. The masthead shows it as a plain background until the drawing code has loaded. */
export const SKIES = {
  winter: [[0, '#16294a'], [0.55, '#3b5f91'], [1, '#a9c1e2']],
  christmas: [[0, '#07131f'], [0.5, '#12304a'], [1, '#48698c']],
  newyear: [[0, '#070716'], [0.6, '#191a45'], [1, '#5b3357']],
  republic: [[0, '#060d24'], [0.55, '#0b1c46'], [1, '#132a5c']],
  vishu: [[0, '#16351a'], [0.55, '#3d6a22'], [1, '#8a9a2c']],
  eid: [[0, '#04161f'], [0.6, '#0b3a45'], [1, '#1d6468']],
  monsoon: [[0, '#26383f'], [0.6, '#43626a'], [1, '#6f9198']],
  independence: [[0, '#060d24'], [0.55, '#0b1c46'], [1, '#132a5c']],
  onam: [[0, '#4a1526'], [0.42, '#a5391f'], [0.78, '#f08a2c'], [1, '#ffc766']],
  diwali: [[0, '#16061c'], [0.55, '#3a0e33'], [1, '#6d1c33']],
};

export const skyCss = (id) => `linear-gradient(to bottom, ${SKIES[id].map(([at, c]) => `${c} ${at * 100}%`).join(', ')})`;
