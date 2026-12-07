// The Agency, drawn for the wiki's Agency page (a copy of the scene on the
// Astrid website's home page, with Hades 9 moved aside to make room for the
// division markers). It follows the Agency logo:
// a glass sphere holding a small world, a city and its biome, built around
// an obsidian spire that holds up the top of the dome and flares down into
// the land. Hades-9 hangs behind it. The wing shapes from the logo sit
// behind the sphere as faint light.
//
// Everything inside <g class="agency"> is drawn in the logo's own
// coordinates (sphere centre 1005,690, radius 560), then scaled into the
// 1600 x 900 scene, so the shapes stay true to the logo.

function rng(seed: number): () => number {
    let s = seed >>> 0;
    return () => {
        s = (s * 1664525 + 1013904223) >>> 0;
        return s / 4294967296;
    };
}

const r1 = (n: number) => Math.round(n * 10) / 10;

function stars(): string {
    const rand = rng(9);
    const out: string[] = [];
    for (let i = 0; i < 190; i++) {
        const x = r1(rand() * 1600);
        const y = r1(rand() * 900);
        const big = rand() > 0.93;
        const r = big ? r1(1.1 + rand() * 0.9) : r1(0.4 + rand() * 0.7);
        const o = r1(0.25 + rand() * 0.65);
        const tw = big || rand() > 0.85 ? ` class="tw" style="animation-delay:${r1(rand() * 6)}s"` : '';
        out.push(`<circle cx="${x}" cy="${y}" r="${r}" opacity="${o}"${tw}/>`);
    }
    // a few four-point glints, like the wiki starmap
    const glints = [[190, 150, 7], [1460, 610, 6], [120, 720, 5], [1350, 110, 4], [640, 90, 4], [1530, 330, 5]];
    for (const [x, y, s] of glints) {
        out.push(`<path class="glint" d="M${x} ${y - s * 2}L${x + s * 0.35} ${y - s * 0.35}L${x + s * 2} ${y}L${x + s * 0.35} ${y + s * 0.35}L${x} ${y + s * 2}L${x - s * 0.35} ${y + s * 0.35}L${x - s * 2} ${y}L${x - s * 0.35} ${y - s * 0.35}Z"/>`);
    }
    return out.join('');
}

// Inside the dome the land is mostly mountains and forest. The city is a
// small one, in two clusters near the foot of the spire. Logo coordinates.

function snowCap(px: number, py: number, rand: () => number): string {
    const d = 34 + rand() * 18;
    const l = px - d * 0.8, r = px + d * 0.8, y = py + d;
    return `M${px} ${py}L${r1(r)} ${r1(y)}L${r1(px + d * 0.35)} ${r1(y - 9)}L${r1(px + 4)} ${r1(y + 4)}L${r1(px - d * 0.3)} ${r1(y - 8)}L${r1(l)} ${r1(y)}Z`;
}

function mountains(): string {
    const rand = rng(23);
    // far range: tall, blue, snow on the peaks
    const far: Array<[number, number]> = [[440, 840], [505, 700], [565, 780], [650, 610], [735, 730], [800, 660], [870, 800],
        [1000, 760], [1130, 790], [1205, 640], [1270, 730], [1345, 590], [1425, 720], [1490, 660], [1580, 800]];
    const farD = `M440 1000L${far.map(([x, y]) => `${x} ${y}`).join('L')}L1580 1000Z`;
    const caps = far.filter(([, y]) => y < 720).map(([x, y]) => snowCap(x, y, rand)).join('');
    // near range: lower, green, forested
    const near: Array<[number, number]> = [[440, 880], [530, 805], [610, 865], [700, 790], [790, 870], [880, 830],
        [1130, 835], [1220, 790], [1300, 865], [1390, 780], [1480, 850], [1580, 805]];
    let nearD = `M440 1010L440 ${near[0][1]}`;
    for (let i = 1; i < near.length; i++) {
        const [x0, y0] = near[i - 1], [x1, y1] = near[i];
        nearD += `Q${(x0 + x1) / 2} ${Math.min(y0, y1) - 12} ${x1} ${y1}`;
    }
    nearD += 'L1580 1010Z';
    return `<path d="${farD}" fill="#34477c"/>`
        + `<path d="${farD}" fill="none" stroke="#8ea4e0" stroke-opacity="0.3" stroke-width="3"/>`
        + `<path d="${caps}" fill="#dfe7ff" opacity="0.8"/>`
        + `<ellipse cx="1005" cy="850" rx="620" ry="40" fill="#b9cdf5" opacity="0.18" filter="url(#ag-blur)"/>`
        + `<path d="${nearD}" fill="#21453f"/>`;
}

interface ForestRow { y0: number; y1: number; hMin: number; hMax: number; step: number; cls: string; seed: number; skip?: [number, number]; }

// Rows of pines, with a few round trees mixed in.
function forest(row: ForestRow): string {
    const rand = rng(row.seed);
    const out: string[] = [];
    for (let x = 440; x < 1590; x += row.step * (0.6 + rand() * 0.8)) {
        if (row.skip && x > row.skip[0] && x < row.skip[1]) continue;
        const base = row.y0 + (row.y1 - row.y0) * rand() + Math.sin(x / 55) * 6;
        const h = row.hMin + rand() * (row.hMax - row.hMin);
        if (rand() > 0.82) {
            out.push(`<circle cx="${r1(x)}" cy="${r1(base - h * 0.4)}" r="${r1(h * 0.42)}"/>`);
        } else {
            const w = h * 0.3;
            out.push(`<path d="M${r1(x)} ${r1(base - h)}L${r1(x + w)} ${r1(base)}L${r1(x - w)} ${r1(base)}Z"/>`);
        }
    }
    return `<g class="forest ${row.cls}">${out.join('')}</g>`;
}

function city(): string {
    const rand = rng(41);
    const blocks: string[] = [];
    const windows: string[] = [];
    const clusters: Array<[number, number]> = [[655, 790], [1220, 1355]];
    for (const [from, to] of clusters) {
        let x = from;
        while (x < to) {
            const w = 18 + Math.floor(rand() * 18);
            const mid = 1 - Math.abs((x - from) / (to - from) - 0.5) * 2;
            const h = 30 + Math.floor(rand() * 30 + mid * 70);
            const base = 985;
            const top = base - h;
            blocks.push(`<rect x="${x}" y="${top}" width="${w - 3}" height="${h + 10}"/>`);
            if (rand() > 0.75) blocks.push(`<rect x="${x + (w - 3) / 2 - 1}" y="${top - 20}" width="2" height="22"/>`);
            for (let wy = top + 7; wy < base - 6; wy += 11) {
                for (let wx = x + 4; wx < x + w - 7; wx += 7) {
                    if (rand() > 0.6) windows.push(`<rect x="${wx}" y="${wy}" width="3" height="4"/>`);
                }
            }
            x += w;
        }
    }
    return `<g class="city">${blocks.join('')}</g><g class="windows">${windows.join('')}</g>`;
}

// Crystals in the rock under the land.
function crystals(): string {
    const rand = rng(5);
    const out: string[] = [];
    for (let i = 0; i < 10; i++) {
        const x = 560 + rand() * 900;
        const y = 1150 + rand() * 80;
        const h = 14 + rand() * 26;
        const w = h * 0.38;
        const tilt = r1((rand() - 0.5) * 50);
        const c = rand() > 0.5 ? 'a' : 'b';
        out.push(`<path class="cr ${c}" transform="rotate(${tilt} ${r1(x)} ${r1(y)})" d="M${r1(x)} ${r1(y - h)}L${r1(x + w)} ${r1(y - h * 0.35)}L${r1(x)} ${r1(y)}L${r1(x - w)} ${r1(y - h * 0.35)}Z"/>`);
    }
    return out.join('');
}

// The two lines of the logo's spire, from the tip at the top of the dome
// down to the hooks where it meets the land.
const SPIRE_LEFT = 'M995 132C975 330 950 640 860 820C800 935 690 1010 565 1022';
const SPIRE_RIGHT = 'M1008 132C1032 330 1060 640 1150 820C1210 935 1320 1010 1442 1022';
const SPIRE_SHAPE = 'M995 132C975 330 950 640 860 820C800 935 690 1010 565 1022'
    + 'C760 1048 1250 1048 1442 1022'
    + 'C1320 1010 1210 935 1150 820C1060 640 1032 330 1008 132Z';

// The logo's left wing; the right wing is its mirror image.
const WING = 'M545 330C500 352 430 358 382 332C262 272 160 160 92 55C80 210 104 430 318 678'
    + 'C220 666 122 622 55 560C132 782 252 982 434 1028C372 1120 282 1180 172 1203'
    + 'C350 1262 600 1292 792 1232L1005 1100L1005 300Z';

export function agencySceneSvg(viewBox = '0 0 1600 900'): string {
    return `<svg class="agency-scene" viewBox="${viewBox}" preserveAspectRatio="xMidYMid meet" aria-hidden="true" focusable="false">
<defs>
<radialGradient id="ag-neb1" cx="0.5" cy="0.55" r="0.5"><stop offset="0" stop-color="#b0337f" stop-opacity="0.38"/><stop offset="0.5" stop-color="#5b2a8f" stop-opacity="0.18"/><stop offset="1" stop-color="#120a26" stop-opacity="0"/></radialGradient>
<radialGradient id="ag-neb2" cx="0.5" cy="0.5" r="0.5"><stop offset="0" stop-color="#3b5bd9" stop-opacity="0.22"/><stop offset="1" stop-color="#0a0718" stop-opacity="0"/></radialGradient>
<radialGradient id="ag-hades" cx="0.32" cy="0.3" r="0.85"><stop offset="0" stop-color="#4b4677"/><stop offset="0.45" stop-color="#211d3d"/><stop offset="0.8" stop-color="#0e0b1c"/><stop offset="1" stop-color="#0a0815"/></radialGradient>
<radialGradient id="ag-hades-air" cx="0.5" cy="0.5" r="0.5"><stop offset="0.82" stop-color="#9f8cff" stop-opacity="0"/><stop offset="0.9" stop-color="#9f8cff" stop-opacity="0.25"/><stop offset="1" stop-color="#9f8cff" stop-opacity="0"/></radialGradient>
<linearGradient id="ag-wing" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#ffffff" stop-opacity="0.02"/><stop offset="0.55" stop-color="#d9ccff" stop-opacity="0.13"/><stop offset="1" stop-color="#ffffff" stop-opacity="0.22"/></linearGradient>
<linearGradient id="ag-sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#140f33" stop-opacity="0.25"/><stop offset="0.4" stop-color="#1d2357" stop-opacity="0.55"/><stop offset="0.72" stop-color="#2f4f86" stop-opacity="0.92"/><stop offset="0.8" stop-color="#6c8fc4" stop-opacity="1"/></linearGradient>
<linearGradient id="ag-hills" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#3f8f72"/><stop offset="1" stop-color="#173f37"/></linearGradient>
<linearGradient id="ag-rock" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#1a1430"/><stop offset="1" stop-color="#07050e"/></linearGradient>
<linearGradient id="ag-obsidian" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#2a2140"/><stop offset="0.3" stop-color="#0b0913"/><stop offset="0.52" stop-color="#16112a"/><stop offset="0.56" stop-color="#4a3d78"/><stop offset="0.6" stop-color="#120e20"/><stop offset="1" stop-color="#05040a"/></linearGradient>
<radialGradient id="ag-glass" cx="0.5" cy="0.5" r="0.5"><stop offset="0.7" stop-color="#cfe2ff" stop-opacity="0"/><stop offset="0.93" stop-color="#cfe2ff" stop-opacity="0.1"/><stop offset="1" stop-color="#eef4ff" stop-opacity="0.32"/></radialGradient>
<linearGradient id="ag-shine" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#ffffff" stop-opacity="0.5"/><stop offset="1" stop-color="#ffffff" stop-opacity="0"/></linearGradient>
<radialGradient id="ag-halo" cx="0.5" cy="0.5" r="0.5"><stop offset="0.55" stop-color="#8f7bff" stop-opacity="0.22"/><stop offset="0.75" stop-color="#5a3fd1" stop-opacity="0.08"/><stop offset="1" stop-color="#2a1a66" stop-opacity="0"/></radialGradient>
<clipPath id="ag-h9"><circle cx="1290" cy="200" r="90"/></clipPath>
<clipPath id="ag-in"><circle cx="1005" cy="690" r="548"/></clipPath>
<filter id="ag-blur" x="-20%" y="-20%" width="140%" height="140%"><feGaussianBlur stdDeviation="6"/></filter>
<filter id="ag-glow" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="3" result="b"/><feMerge><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge></filter>
</defs>
<rect width="1600" height="900" fill="#07050d"/>
<ellipse cx="800" cy="560" rx="760" ry="470" fill="url(#ag-neb1)"/>
<ellipse cx="300" cy="260" rx="420" ry="300" fill="url(#ag-neb2)"/>
<ellipse cx="1350" cy="700" rx="380" ry="260" fill="url(#ag-neb2)"/>
<g class="sky-stars" fill="#fff">${stars()}</g>
<g class="hades-9">
<circle cx="1290" cy="200" r="110" fill="url(#ag-hades-air)"/>
<circle cx="1290" cy="200" r="90" fill="url(#ag-hades)"/>
<path clip-path="url(#ag-h9)" d="M1210 168C1250 174 1310 171 1370 160M1196 202C1250 210 1320 206 1384 196M1210 238C1260 243 1320 239 1372 230" fill="none" stroke="#a99be0" stroke-opacity="0.14" stroke-width="6"/>
<circle cx="1290" cy="200" r="90" fill="none" stroke="#e9e3ff" stroke-opacity="0.55" stroke-width="1.6"/>
</g>
<g class="agency" transform="translate(432.2 302.5) scale(0.366)">
<circle cx="1005" cy="690" r="760" fill="url(#ag-halo)"/>
<g class="wings">
<path d="${WING}" fill="url(#ag-wing)" stroke="#efe9ff" stroke-opacity="0.28" stroke-width="3"/>
<path d="${WING}" transform="translate(2010 0) scale(-1 1)" fill="url(#ag-wing)" stroke="#efe9ff" stroke-opacity="0.28" stroke-width="3"/>
</g>
<circle cx="1005" cy="690" r="556" fill="#07050d" fill-opacity="0.35"/>
<g clip-path="url(#ag-in)">
<rect x="440" y="120" width="1140" height="1150" fill="url(#ag-sky)"/>
${mountains()}
${forest({ y0: 915, y1: 955, hMin: 24, hMax: 38, step: 24, cls: 'f1', seed: 3 })}
${city()}
<path d="M440 980C560 958 700 978 820 968C920 962 1090 962 1190 968C1310 978 1450 958 1580 978L1580 1130L440 1130Z" fill="url(#ag-hills)"/>
${forest({ y0: 975, y1: 1000, hMin: 30, hMax: 48, step: 26, cls: 'f2', seed: 8 })}
<path d="M440 1122C600 1114 800 1128 1005 1126C1210 1128 1410 1114 1580 1122L1580 1270L440 1270Z" fill="url(#ag-rock)"/>
<path d="M520 1170C760 1160 1260 1162 1500 1174M600 1220C820 1213 1200 1213 1420 1224" fill="none" stroke="#2d2350" stroke-width="3"/>
<g class="crystals" filter="url(#ag-glow)">${crystals()}</g>
<path d="${SPIRE_SHAPE}" fill="url(#ag-obsidian)"/>
<path d="M1001 160C996 400 990 700 1004 1030" fill="none" stroke="#b7a6ff" stroke-opacity="0.35" stroke-width="3"/>
<path class="seam" d="M960 620C930 760 880 880 790 960M1050 620C1080 760 1130 880 1220 960M1001 420L1001 520" fill="none" stroke="#a88bff" stroke-width="2.5" filter="url(#ag-glow)"/>
${forest({ y0: 1040, y1: 1070, hMin: 40, hMax: 62, step: 34, cls: 'f3', seed: 14, skip: [870, 1140] })}
${forest({ y0: 1095, y1: 1125, hMin: 52, hMax: 80, step: 48, cls: 'f4', seed: 19, skip: [930, 1080] })}
<path d="${SPIRE_LEFT}" fill="none" stroke="#ffffff" stroke-opacity="0.75" stroke-width="5"/>
<path d="${SPIRE_RIGHT}" fill="none" stroke="#ffffff" stroke-opacity="0.75" stroke-width="5"/>
</g>
<circle cx="1005" cy="690" r="548" fill="url(#ag-glass)"/>
<path d="M600 360C700 230 860 170 1000 166C860 200 720 270 640 390C600 450 575 520 565 590C555 500 565 420 600 360Z" fill="url(#ag-shine)"/>
<path d="M1390 980C1440 900 1470 820 1478 740" fill="none" stroke="#fff" stroke-opacity="0.25" stroke-width="8" stroke-linecap="round"/>
<circle cx="1005" cy="690" r="556" fill="none" stroke="#ffffff" stroke-opacity="0.85" stroke-width="16"/>
<circle class="tip" cx="1001" cy="136" r="12" fill="#fff" filter="url(#ag-glow)"/>
</g>
</svg>`;
}
