// Survey sketches for the Wildlife and Ships files: dark silhouettes with a few light marks,
// drawn in a 120 x 80 box. Crystal growths are the pale shapes.

const D = '#0b0812';   // silhouette
const C = '#8fb8d8';   // crystal
const L = '#5a5068';   // detail line

const crystal = (x: number, y: number, h: number, w = 4) => `<path d="M${x - w} ${y} L${x} ${y - h} L${x + w} ${y}z" fill="${C}" opacity="0.85"/>`;

export const FIELD_ICONS: Record<string, string> = {
  generic: `<circle cx="60" cy="40" r="22" fill="${D}"/>`,

  // ---------- Wildlife ----------
  crab: `<g fill="${D}"><ellipse cx="60" cy="46" rx="24" ry="13"/>
    <path d="M38 44 q-14-6 -18-18 q8 2 10 8 q4-4 2-12 q8 6 6 18z"/><path d="M82 44 q14-6 18-18 q-8 2 -10 8 q-4-4 -2-12 q-8 6 -6 18z"/>
    <path d="M42 52 l-14 10 M46 56 l-10 12 M78 52 l14 10 M74 56 l10 12" stroke="${D}" stroke-width="3.5" stroke-linecap="round"/>
    <circle cx="54" cy="33" r="2.5"/><circle cx="66" cy="33" r="2.5"/><path d="M54 33 v6 M66 33 v6" stroke="${D}" stroke-width="2"/></g>
    ${crystal(52, 36, 12)}${crystal(60, 34, 16, 5)}${crystal(68, 36, 11)}`,

  croc: `<g fill="${D}"><path d="M6 46 q20-12 46-10 q30 0 46 6 q12 4 16 10 q-14 2 -30 0 q-20 6 -50 2 q-18-2 -28-8z"/>
    <path d="M30 52 l-4 12 h6 l2-10 M50 54 l-2 12 h6 l1-11 M78 54 l2 12 h6 l-2-12" /></g>
    <path d="M100 48 l14 2" stroke="${L}" stroke-width="1.2"/><circle cx="96" cy="44" r="1.6" fill="${L}"/>
    ${crystal(40, 37, 9)}${crystal(52, 36, 12)}${crystal(64, 36, 10)}${crystal(76, 38, 8)}`,

  shrimp: `<g fill="${D}"><path d="M30 40 q10-20 36-18 q22 2 28 18 q-4 12 -16 14 q-6 8 -16 6 q-14 -2 -22 4 q-4 -12 4 -16 q-12 -2 -14 -8z"/>
    <path d="M92 36 q12 -10 22 -22 M92 40 q14 -4 24 -14" stroke="${D}" stroke-width="1.6" fill="none"/>
    <path d="M50 52 l-4 10 M58 54 l-2 10 M66 54 l0 10 M74 52 l2 10" stroke="${D}" stroke-width="2" stroke-linecap="round"/></g>
    <path d="M48 26 q2 14 0 26 M60 23 q2 15 0 30 M72 24 q2 14 0 28" stroke="${L}" stroke-width="1.2" fill="none"/>${crystal(64, 24, 8)}`,

  bird: `<g fill="${D}"><path d="M30 46 q8 -16 30 -16 q14 0 22 8 l14 -4 l-10 8 q-2 14 -20 16 q-16 2 -26 -4 l-18 6 l8 -8z"/>
    <path d="M50 38 q10 -24 34 -26 q-10 14 -18 28z"/><path d="M60 58 l-2 10 M70 58 l2 10" stroke="${D}" stroke-width="2.5" stroke-linecap="round"/></g>
    <circle cx="82" cy="38" r="1.8" fill="${L}"/>${crystal(64, 22, 8)}${crystal(72, 18, 7, 3)}`,

  moth: `<g fill="${D}"><path d="M60 40 q-20 -26 -44 -24 q-4 18 14 26 q-14 6 -10 22 q20 2 40 -24z"/><path d="M60 40 q20 -26 44 -24 q4 18 -14 26 q14 6 10 22 q-20 2 -40 -24z"/>
    <ellipse cx="60" cy="42" rx="4" ry="16"/><path d="M58 28 q-6 -12 -14 -14 M62 28 q6 -12 14 -14" stroke="${D}" stroke-width="1.6" fill="none"/></g>
    <path d="M28 26 l20 14 M92 26 l-20 14 M32 58 l20 -14 M88 58 l-20 -14" stroke="${C}" stroke-width="1" opacity="0.7"/>
    <circle cx="36" cy="30" r="4" fill="${C}" opacity="0.6"/><circle cx="84" cy="30" r="4" fill="${C}" opacity="0.6"/>`,

  stag: `<g fill="${D}"><path d="M34 44 q4 -10 24 -10 q16 0 22 4 l10 -10 q8 0 8 6 l-8 8 q-2 10 -12 12 l-4 22 h-5 l0 -18 q-14 2 -22 0 l-2 18 h-5 l0 -18 q-4 2 -6 18 h-5 l2 -22 q-6 -4 -5 -10z"/></g>
    <path d="M92 28 l-4 -12 l-6 -6 M88 16 l6 -6 M92 28 l8 -10 l4 -8 M100 18 l8 -2" stroke="${C}" stroke-width="2.5" stroke-linecap="round" fill="none"/>
    <circle cx="94" cy="32" r="1.4" fill="${L}"/>${crystal(50, 34, 6, 3)}${crystal(58, 34, 8, 3)}${crystal(66, 34, 6, 3)}`,

  tortoise: `<g fill="${D}"><path d="M22 52 q4 -30 38 -32 q34 2 38 32z"/><path d="M98 50 q12 -4 16 2 q-2 6 -14 6z"/>
    <path d="M30 52 l-2 12 h10 l2 -12 M80 52 l2 12 h10 l-2 -12" /></g>
    ${crystal(42, 34, 14, 6)}${crystal(56, 26, 20, 7)}${crystal(70, 28, 16, 6)}${crystal(84, 38, 10, 5)}
    <path d="M24 52 h74" stroke="${L}" stroke-width="1.2"/>`,

  eel: `<path d="M8 44 q16 -20 32 0 t32 0 t26 -4 q10 -6 16 0 q-4 8 -14 8 q-12 0 -28 4 q-18 10 -32 -4 q-14 -14 -32 -4z" fill="${D}"/>
    <circle cx="106" cy="42" r="1.6" fill="${L}"/><path d="M30 34 l4 -6 l4 6 M54 50 l4 -6 l4 6 M78 40 l4 -6 l4 6" fill="${C}" opacity="0.8"/>`,

  ray: `<g fill="${D}"><path d="M60 26 q24 0 54 18 q-30 2 -42 14 q-6 4 -12 4 q-6 0 -12 -4 q-12 -12 -42 -14 q30 -18 54 -18z"/>
    <path d="M60 62 q4 8 2 16" stroke="${D}" stroke-width="2.5" fill="none"/></g>
    <path d="M30 42 q30 -10 60 0" stroke="${C}" stroke-width="1.2" fill="none" opacity="0.7"/>
    <circle cx="20" cy="22" r="6" fill="${L}" opacity="0.4"/><circle cx="96" cy="18" r="8" fill="${L}" opacity="0.4"/>`,

  worm: `<path d="M0 80 L0 66 Q30 58 60 66 T120 64 L120 80z" fill="${L}" opacity="0.6"/>
    <path d="M34 72 q-6 -40 20 -50 q22 -8 34 10 l-8 6 q-8 -10 -20 -6 q-18 6 -14 40z" fill="${D}"/>
    <circle cx="86" cy="34" r="9" fill="${D}"/><path d="M80 30 l12 0 M80 34 l12 0 M80 38 l12 0" stroke="${C}" stroke-width="1.4"/>
    <path d="M40 60 q4 -2 8 0 M40 50 q4 -2 8 0 M44 40 q4 -2 8 0" stroke="${L}" stroke-width="1.2" fill="none"/>`,

  whale: `<g fill="${D}"><path d="M110 40 q-2 -22 -50 -22 q-30 0 -42 16 l-12 -10 q-2 8 2 16 q-4 8 -2 16 l12 -10 q14 14 42 14 q48 0 50 -20z"/>
    <path d="M70 56 q-6 14 -18 18 q4 -10 4 -16z"/></g>
    ${crystal(46, 22, 8)}${crystal(58, 19, 10)}${crystal(70, 19, 10)}${crystal(82, 21, 8)}
    <g fill="${C}">${[40, 52, 64, 76, 88].map((x) => `<circle cx="${x}" cy="44" r="1.5"/>`).join('')}</g><circle cx="100" cy="36" r="2" fill="${L}"/>`,

  // ---------- Ships ----------
  eye: `<g fill="${D}"><ellipse cx="60" cy="40" rx="40" ry="16"/><path d="M20 40 l-12 -8 v16z M100 40 l12 -6 v12z"/></g>
    <circle cx="60" cy="40" r="9" fill="${C}" opacity="0.8"/><circle cx="60" cy="40" r="4" fill="${D}"/><path d="M28 48 h64" stroke="${L}" stroke-width="1.2"/>`,

  warden: `<g fill="${D}"><path d="M12 40 l20 -14 h50 l26 14 l-26 14 h-50z"/><path d="M40 26 l6 -12 h20 l4 12 M40 54 l6 12 h20 l4 -12"/></g>
    <path d="M86 40 h24" stroke="${D}" stroke-width="3"/><path d="M36 40 h40" stroke="${L}" stroke-width="1.2"/>${crystal(62, 30, 8, 5)}`,

  skiff: `<g fill="${D}"><path d="M6 40 q30 -16 86 -6 l22 6 l-22 6 q-56 10 -86 -6z"/><path d="M40 34 l10 -14 l6 12 M40 46 l10 14 l6 -12"/></g>
    <path d="M70 37 q8 -2 14 3 q-6 5 -14 3z" fill="${C}" opacity="0.85"/>`,

  infiltrator: `<g fill="${D}"><path d="M10 44 l30 -18 h44 l26 18 l-26 10 h-44z"/></g>
    <path d="M40 26 h44 l26 18 h-100z" fill="#e8e4ee" opacity="0.85"/><path d="M48 34 h26" stroke="${D}" stroke-width="3" stroke-linecap="round"/>`,

  seed: `<g fill="${D}"><path d="M60 8 q26 10 26 34 q0 18 -26 30 q-26 -12 -26 -30 q0 -24 26 -34z"/></g>
    <g fill="${C}" opacity="0.8">${[[50, 34], [60, 30], [70, 34], [54, 46], [66, 46], [60, 58]].map(([x, y]) => `<rect x="${x - 2}" y="${y - 5}" width="4" height="10" rx="2"/>`).join('')}</g>`,

  hauler: `<g fill="${D}"><rect x="8" y="22" width="80" height="36" rx="3"/><path d="M88 28 h14 l12 12 l-12 12 h-14z"/></g>
    <path d="M28 22 v36 M48 22 v36 M68 22 v36" stroke="${L}" stroke-width="1.4"/><rect x="98" y="34" width="6" height="6" fill="${C}" opacity="0.8"/>`,

  needle: `<path d="M4 40 L96 34 L118 40 L96 46z" fill="${D}"/><path d="M30 38 l-10 -8 h8 l10 8 M30 42 l-10 8 h8 l10 -8" fill="${D}"/>
    <path d="M86 38 q8 0 12 2 q-4 2 -12 2z" fill="${C}" opacity="0.85"/>`,

  skimmer: `<path d="M0 66 q20 -6 40 0 t40 0 t40 0 v14 h-120z" fill="${L}" opacity="0.5"/>
    <g fill="${D}"><path d="M14 40 q40 -14 92 0 q-40 10 -92 0z"/><ellipse cx="40" cy="48" rx="14" ry="6"/><ellipse cx="78" cy="48" rx="14" ry="6"/></g>
    <path d="M26 48 h28 M64 48 h28" stroke="${C}" stroke-width="1.6" opacity="0.8"/>`,

  barge: `<g fill="${D}"><path d="M8 44 h104 l-10 14 h-84z"/><path d="M30 44 v-20 M60 44 v-26 M90 44 v-20" stroke="${D}" stroke-width="2.5"/></g>
    <path d="M30 24 q15 8 30 -6 q15 14 30 6" stroke="${L}" stroke-width="1.2" fill="none"/>
    <g fill="#ffe7a3">${[22, 30, 38, 46, 54, 60, 66, 74, 82, 90, 98].map((x, i) => `<circle cx="${x}" cy="${i % 2 ? 26 : 30}" r="1.8"/>`).join('')}</g>`,

  carrier: `<g fill="${D}"><path d="M4 44 l16 -16 h70 l26 12 v8 l-26 12 h-70z"/><rect x="40" y="16" width="26" height="12"/></g>
    <g fill="${L}">${[28, 40, 52, 64, 76].map((x) => `<rect x="${x}" y="46" width="8" height="6"/>`).join('')}</g><rect x="44" y="19" width="18" height="4" fill="${C}" opacity="0.8"/>`,
};
