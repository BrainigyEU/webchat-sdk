export const AVATAR_CHARACTERS = ['sprout', 'drop', 'sunny'] as const;
export type AvatarCharacter = (typeof AVATAR_CHARACTERS)[number];

export const isAvatarCharacter = (value: unknown): value is AvatarCharacter =>
  typeof value === 'string' && (AVATAR_CHARACTERS as readonly string[]).includes(value);

const FALLBACK = '#6b5ce0';

function channels(color: string): [number, number, number] {
  const match = /^#?([0-9a-f]{3}|[0-9a-f]{6})$/i.exec(color.trim());
  const raw = match ? match[1]! : FALLBACK.slice(1);
  const hex = raw.length === 3 ? [...raw].map((digit) => digit + digit).join('') : raw;
  const value = Number.parseInt(hex, 16);
  return [(value >> 16) & 255, (value >> 8) & 255, value & 255];
}

function mix(color: string, toward: string, amount: number): string {
  const from = channels(color);
  const to = channels(toward);
  return '#' + from.map((value, index) => Math.round(value + (to[index]! - value) * amount).toString(16).padStart(2, '0')).join('');
}

let counter = 0;

type Paint = { main: string; light: (amount: number) => string; dark: (amount: number) => string; id: (name: string) => string; url: (name: string) => string };

const stops = (list: [number, string, number?][]) =>
  list.map(([offset, color, opacity]) => `<stop offset="${offset}" stop-color="${color}"${opacity === undefined ? '' : ` stop-opacity="${opacity}"`}/>`).join('');

const linear = (id: string, list: [number, string, number?][], x2 = 0, y2 = 1) =>
  `<linearGradient id="${id}" x1="0" y1="0" x2="${x2}" y2="${y2}">${stops(list)}</linearGradient>`;

const radial = (id: string, cx: number, cy: number, r: number, list: [number, string, number?][]) =>
  `<radialGradient id="${id}" cx="${cx}" cy="${cy}" r="${r}">${stops(list)}</radialGradient>`;

const body = (path: string, url: Paint['url']) =>
  `<path d="${path}" fill="${url('body')}"/><path d="${path}" fill="${url('sheen')}"/><path d="${path}" fill="${url('rim')}"/>`;

function sprout({ main, light, dark, id, url }: Paint): string {
  const shape = 'M258 94 C360 94 432 168 432 268 C432 380 360 456 258 456 C156 456 84 380 84 268 C84 168 156 94 258 94 Z';
  return `<defs>
${linear(id('body'), [[0, light(0.4)], [0.5, main], [0.8, dark(0.12)], [1, dark(0.28)]])}
${radial(id('sheen'), 0.4, 0.25, 0.55, [[0, light(0.8), 0.8], [1, light(0.8), 0]])}
${radial(id('rim'), 0.5, 0.45, 0.5, [[0.8, dark(0.3), 0], [1, dark(0.3), 0.35]])}
${radial(id('limb'), 0.4, 0.3, 0.8, [[0, light(0.2)], [0.6, dark(0.08)], [1, dark(0.3)]])}
${linear(id('leaf'), [[0, light(0.3)], [1, dark(0.1)]])}
${radial(id('white'), 0.45, 0.4, 0.6, [[0, '#ffffff'], [0.75, '#f1f3ea'], [1, light(0.65)]])}
${radial(id('pupil'), 0.55, 0.35, 0.75, [[0, '#5a5a5e'], [0.5, '#2b2b2e'], [1, '#151517']])}
${radial(id('nose'), 0.4, 0.35, 0.7, [[0, '#ffd6e0'], [1, '#f28aa6']])}
</defs>
<path d="M252 98 C230 84 214 54 226 26 C250 34 262 62 258 96 Z" fill="${url('leaf')}"/>
<path d="M260 96 C258 62 272 32 296 24 C306 56 290 84 266 98 Z" fill="${url('leaf')}"/>
<path d="M247 100 C246 76 252 62 259 54 C266 62 270 78 268 100 Z" fill="${dark(0.05)}"/>
<ellipse cx="58" cy="307" rx="40" ry="22" fill="${url('limb')}" transform="rotate(-6 58 307)"/>
<ellipse cx="456" cy="307" rx="40" ry="22" fill="${url('limb')}" transform="rotate(6 456 307)"/>
<ellipse cx="196" cy="466" rx="28" ry="18" fill="${url('limb')}"/>
<ellipse cx="320" cy="466" rx="28" ry="18" fill="${url('limb')}"/>
${body(shape, url)}
<path d="M140 150 Q258 112 376 150" fill="none" stroke="${dark(0.08)}" stroke-opacity="0.45" stroke-width="3" stroke-linecap="round"/>
<path d="M118 388 Q258 414 398 388" fill="none" stroke="${dark(0.28)}" stroke-opacity="0.35" stroke-width="3" stroke-linecap="round"/>
<circle cx="172" cy="258" r="74" fill="${dark(0.05)}"/>
<circle cx="172" cy="258" r="67" fill="${url('white')}"/>
<circle cx="181" cy="262" r="56" fill="${url('pupil')}"/>
<path d="M137 250 A46 46 0 0 1 170 216" fill="none" stroke="#b8414a" stroke-opacity="0.55" stroke-width="3" stroke-linecap="round"/>
<path d="M196 220 A44 44 0 0 1 222 252 L200 252 Z" fill="#8a8a90" opacity="0.6"/>
<circle cx="345" cy="255" r="74" fill="${dark(0.05)}"/>
<circle cx="345" cy="255" r="67" fill="${url('white')}"/>
<circle cx="336" cy="259" r="56" fill="${url('pupil')}"/>
<path d="M292 262 A46 46 0 0 1 300 230" fill="none" stroke="#b8414a" stroke-opacity="0.55" stroke-width="3" stroke-linecap="round"/>
<path d="M340 212 A47 47 0 0 1 380 248 L356 252 Z" fill="#9a9aa0" opacity="0.6"/>
<circle cx="260" cy="296" r="17" fill="${url('nose')}"/>
<ellipse cx="255" cy="290" rx="6" ry="4" fill="#ffffff" opacity="0.6"/>`;
}

function drop({ main, light, dark, id, url }: Paint): string {
  const shape = 'M258 88 C378 88 440 176 440 286 C440 402 364 470 258 470 C152 470 76 402 76 286 C76 176 138 88 258 88 Z';
  return `<defs>
${linear(id('body'), [[0, light(0.4)], [0.45, main], [0.8, dark(0.1)], [1, dark(0.22)]])}
${radial(id('sheen'), 0.4, 0.25, 0.55, [[0, light(0.8), 0.7], [1, light(0.8), 0]])}
${radial(id('rim'), 0.5, 0.45, 0.5, [[0.8, dark(0.35), 0], [1, dark(0.35), 0.35]])}
${radial(id('limb'), 0.4, 0.3, 0.8, [[0, light(0.35)], [0.6, dark(0.05)], [1, dark(0.25)]])}
${linear(id('cap'), [[0, '#b8231d'], [0.35, '#e2402f'], [0.7, '#d63227'], [1, '#9c1c18']], 1, 0)}
${radial(id('white'), 0.45, 0.4, 0.6, [[0, '#ffffff'], [0.75, '#eef4f3'], [1, light(0.7)]])}
${radial(id('pupil'), 0.5, 0.3, 0.8, [[0, '#4a4a4f'], [0.55, '#26262a'], [1, '#121214']])}
${linear(id('lower'), [[0, '#5a4a48', 0.9], [1, '#2a2223', 0.9]])}
${radial(id('nose'), 0.4, 0.35, 0.7, [[0, '#ffd0dc'], [1, '#ee7fa0']])}
${linear(id('brow'), [[0, '#4a4a50'], [1, '#1c1c20']])}
<clipPath id="${id('pl')}"><circle cx="172" cy="265" r="60"/></clipPath>
<clipPath id="${id('pr')}"><circle cx="336" cy="262" r="60"/></clipPath>
</defs>
<path d="M90 298 C66 296 36 302 26 316 C24 330 52 340 92 332 Z" fill="${url('limb')}"/>
<path d="M424 298 C448 296 478 302 488 316 C490 330 462 340 422 332 Z" fill="${url('limb')}"/>
<ellipse cx="190" cy="464" rx="28" ry="19" fill="${url('limb')}"/>
<ellipse cx="324" cy="464" rx="28" ry="19" fill="${url('limb')}"/>
<path d="M208 46 Q208 40 214 40 L298 40 Q304 40 304 46 L304 92 Q256 106 208 92 Z" fill="${url('cap')}"/>
<ellipse cx="256" cy="44" rx="48" ry="15" fill="#e2402f"/>
<ellipse cx="256" cy="45" rx="36" ry="10" fill="#8c1513"/>
${body(shape, url)}
<path d="M104 150 C112 120 160 106 198 118 C210 122 208 142 196 142 C166 134 134 138 122 158 C114 166 100 160 104 150 Z" fill="${url('brow')}"/>
<path d="M408 152 C400 122 352 108 314 120 C302 124 304 144 316 144 C346 136 378 140 390 160 C398 168 412 162 408 152 Z" fill="${url('brow')}"/>
<circle cx="165" cy="258" r="76" fill="${light(0.15)}"/>
<circle cx="165" cy="258" r="69" fill="${url('white')}"/>
<circle cx="172" cy="265" r="60" fill="${url('pupil')}"/>
<rect x="110" y="272" width="124" height="52" fill="${url('lower')}" clip-path="${url('pl')}"/>
<path d="M118 272 Q172 266 228 272" fill="none" stroke="#7a6a68" stroke-opacity="0.7" stroke-width="3" clip-path="${url('pl')}"/>
<circle cx="350" cy="255" r="76" fill="${light(0.15)}"/>
<circle cx="350" cy="255" r="69" fill="${url('white')}"/>
<circle cx="336" cy="262" r="60" fill="${url('pupil')}"/>
<rect x="276" y="270" width="124" height="52" fill="${url('lower')}" clip-path="${url('pr')}"/>
<path d="M282 270 Q336 264 392 270" fill="none" stroke="#7a6a68" stroke-opacity="0.7" stroke-width="3" clip-path="${url('pr')}"/>
<circle cx="355" cy="233" r="9" fill="#ffffff"/>
<circle cx="258" cy="312" r="17" fill="${url('nose')}"/>
<ellipse cx="253" cy="306" rx="6" ry="4" fill="#ffffff" opacity="0.6"/>`;
}

function sunny({ main, light, dark, id, url }: Paint): string {
  const shape = 'M258 74 C386 74 442 166 442 276 C442 392 366 456 258 456 C150 456 74 392 74 276 C74 166 130 74 258 74 Z';
  return `<defs>
${linear(id('body'), [[0, light(0.2)], [0.45, main], [0.8, dark(0.06)], [1, dark(0.15)]])}
${radial(id('sheen'), 0.38, 0.28, 0.55, [[0, light(0.7), 0.75], [1, light(0.7), 0]])}
${radial(id('rim'), 0.5, 0.45, 0.5, [[0.8, dark(0.25), 0], [1, dark(0.25), 0.35]])}
${radial(id('limb'), 0.4, 0.3, 0.8, [[0, light(0.15)], [0.6, dark(0.03)], [1, dark(0.15)]])}
${linear(id('frame'), [[0, light(0.35)], [1, dark(0.04)]])}
${linear(id('lensL'), [[0, '#d9ece9'], [1, '#a9cbc8']], 1, 1)}
${linear(id('lensR'), [[0, '#fff6f2'], [1, '#f1d6d0']], 1, 1)}
${radial(id('white'), 0.45, 0.35, 0.65, [[0, '#ffffff'], [0.7, '#f6f1ee'], [1, '#ecd9d2']])}
${linear(id('pupil'), [[0, '#2e3034'], [0.55, '#3a3a3e'], [0.56, '#7a4a2c'], [1, '#5a3420']])}
${linear(id('ring'), [[0, '#ef6b6b'], [1, '#d64a55']])}
<clipPath id="${id('el')}"><circle cx="180" cy="240" r="65"/></clipPath>
<clipPath id="${id('er')}"><circle cx="362" cy="236" r="65"/></clipPath>
</defs>
<circle cx="54" cy="292" r="27" fill="${url('limb')}"/>
<circle cx="52" cy="292" r="12" fill="${dark(0.1)}"/>
<circle cx="460" cy="292" r="27" fill="${url('limb')}"/>
<circle cx="462" cy="292" r="12" fill="${dark(0.1)}"/>
<rect x="164" y="418" width="52" height="72" rx="24" fill="${url('limb')}"/>
<rect x="296" y="418" width="52" height="72" rx="24" fill="${url('limb')}"/>
${body(shape, url)}
<path d="M128 98 C104 130 88 180 90 232" fill="none" stroke="${dark(0.05)}" stroke-width="5" stroke-linecap="round"/>
<path d="M404 100 C424 132 436 180 434 232" fill="none" stroke="${dark(0.05)}" stroke-width="5" stroke-linecap="round"/>
<path d="M120 52 Q120 34 140 34 L226 34 Q240 34 240 48 L272 48 Q274 34 290 34 L392 34 Q410 34 408 54 L402 104 Q398 120 380 120 L312 118 Q292 118 288 100 L284 64 Q256 56 232 64 L226 100 Q222 116 204 116 L142 114 Q124 114 122 96 Z" fill="${url('frame')}"/>
<path d="M136 52 Q136 46 144 46 L218 46 Q226 46 225 54 L220 96 Q218 104 208 104 L148 102 Q138 102 138 94 Z" fill="${url('lensL')}"/>
<path d="M298 50 Q298 46 306 46 L388 46 Q396 46 395 54 L390 98 Q388 106 378 106 L314 104 Q304 104 302 96 Z" fill="${url('lensR')}"/>
<circle cx="180" cy="240" r="65" fill="${url('white')}"/>
<circle cx="204" cy="222" r="42" fill="${url('pupil')}" clip-path="${url('el')}"/>
<circle cx="362" cy="236" r="65" fill="${url('white')}"/>
<circle cx="338" cy="218" r="42" fill="${url('pupil')}" clip-path="${url('er')}"/>
<ellipse cx="190" cy="194" rx="14" ry="6" fill="#ffffff" opacity="0.35"/>
<ellipse cx="324" cy="190" rx="14" ry="6" fill="#ffffff" opacity="0.35"/>
<path d="M108 236 L94 232" stroke="${url('ring')}" stroke-width="10" stroke-linecap="round"/>
<path d="M434 232 L446 226" stroke="${url('ring')}" stroke-width="10" stroke-linecap="round"/>
<path d="M252 238 Q272 228 290 236" fill="none" stroke="${url('ring')}" stroke-width="10" stroke-linecap="round"/>
<circle cx="180" cy="240" r="72" fill="none" stroke="${url('ring')}" stroke-width="14"/>
<circle cx="362" cy="236" r="72" fill="none" stroke="${url('ring')}" stroke-width="14"/>
<path d="M130 196 A60 60 0 0 1 170 176" fill="none" stroke="#ffffff" stroke-opacity="0.5" stroke-width="4" stroke-linecap="round"/>
<path d="M312 192 A60 60 0 0 1 352 172" fill="none" stroke="#ffffff" stroke-opacity="0.5" stroke-width="4" stroke-linecap="round"/>
<ellipse cx="268" cy="344" rx="20" ry="15" fill="#5a2a14"/>
<ellipse cx="268" cy="350" rx="11" ry="6" fill="#a8452a"/>`;
}

const ART: Record<AvatarCharacter, (paint: Paint) => string> = { sprout, drop, sunny };

export function avatarSvg(character: AvatarCharacter, mainColor: string): string {
  const main = mix(mainColor, mainColor, 0);
  const prefix = `wcav${(counter += 1)}`;
  const paint: Paint = {
    main,
    light: (amount) => mix(main, '#ffffff', amount),
    dark: (amount) => mix(main, '#000000', amount),
    id: (name) => `${prefix}-${name}`,
    url: (name) => `url(#${prefix}-${name})`,
  };
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512" aria-hidden="true" focusable="false">${ART[character](paint)}</svg>`;
}
