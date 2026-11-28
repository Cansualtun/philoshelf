import React from 'react';

// 30 handcrafted organic leaf coordinates arranged gracefully across 5 main branch arcs,
// progressing from lower inner shoots (Day 1) up to the sunlit crown (Day 30).
export const TREE_LEAVES = [
  // Phase 1 (Days 1–10): Lower & inner foundation branches
  {day: 1, x: 147, y: 204, angle: -42, scale: 0.92, tone: '#5c825f'},
  {day: 2, x: 212, y: 200, angle: 38, scale: 0.92, tone: '#3d644d'},
  {day: 3, x: 122, y: 194, angle: -64, scale: 0.96, tone: '#284638'},
  {day: 4, x: 237, y: 190, angle: 58, scale: 0.96, tone: '#5c825f'},
  {day: 5, x: 100, y: 178, angle: -72, scale: 0.94, tone: '#7d9b67'},
  {day: 6, x: 259, y: 174, angle: 68, scale: 0.94, tone: '#284638'},
  {day: 7, x: 158, y: 176, angle: -24, scale: 0.98, tone: '#3d644d'},
  {day: 8, x: 201, y: 174, angle: 26, scale: 0.98, tone: '#7d9b67'},
  {day: 9, x: 126, y: 162, angle: -48, scale: 1.02, tone: '#5c825f'},
  {day: 10, x: 233, y: 158, angle: 46, scale: 1.02, tone: '#284638'},

  // Phase 2 (Days 11–20): Mid-canopy expansion
  {day: 11, x: 88, y: 152, angle: -78, scale: 0.96, tone: '#3d644d'},
  {day: 12, x: 271, y: 148, angle: 74, scale: 0.96, tone: '#5c825f'},
  {day: 13, x: 148, y: 146, angle: -30, scale: 1.04, tone: '#284638'},
  {day: 14, x: 212, y: 144, angle: 30, scale: 1.04, tone: '#3d644d'},
  {day: 15, x: 180, y: 150, angle: -4, scale: 1.02, tone: '#7d9b67'},
  {day: 16, x: 108, y: 129, angle: -56, scale: 1.0, tone: '#5c825f'},
  {day: 17, x: 251, y: 126, angle: 54, scale: 1.0, tone: '#7d9b67'},
  {day: 18, x: 134, y: 118, angle: -34, scale: 1.05, tone: '#3d644d'},
  {day: 19, x: 226, y: 116, angle: 34, scale: 1.05, tone: '#284638'},
  {day: 20, x: 180, y: 122, angle: 8, scale: 1.06, tone: '#5c825f'},

  // Phase 3 (Days 21–30): Sunlit upper crown
  {day: 21, x: 96, y: 105, angle: -62, scale: 0.92, tone: '#7d9b67'},
  {day: 22, x: 263, y: 102, angle: 60, scale: 0.92, tone: '#3d644d'},
  {day: 23, x: 154, y: 98, angle: -22, scale: 1.02, tone: '#284638'},
  {day: 24, x: 206, y: 96, angle: 22, scale: 1.02, tone: '#5c825f'},
  {day: 25, x: 124, y: 86, angle: -42, scale: 0.96, tone: '#5c825f'},
  {day: 26, x: 236, y: 84, angle: 40, scale: 0.96, tone: '#7d9b67'},
  {day: 27, x: 180, y: 86, angle: -6, scale: 1.05, tone: '#3d644d'},
  {day: 28, x: 152, y: 67, angle: -20, scale: 0.95, tone: '#7d9b67'},
  {day: 29, x: 208, y: 66, angle: 18, scale: 0.95, tone: '#284638'},
  {day: 30, x: 180, y: 50, angle: 0, scale: 1.08, tone: '#284638'},
];

export const TREE_BLOSSOMS = [
  {milestone: 10, x: 114, y: 171, scale: 0.92},
  {milestone: 20, x: 245, y: 138, scale: 0.96},
  {milestone: 30, x: 180, y: 34, scale: 1.12},
];

export function getTreeStage(completedCount) {
  if (completedCount <= 0) {
    return {
      name: 'Tohum',
      summary: 'İlk 15 dakikanla filizlenmeye hazır.',
    };
  }
  if (completedCount <= 5) {
    return {
      name: 'Filiz',
      summary: 'İlk yapraklar açtı, günlük ritmin oluşuyor.',
    };
  }
  if (completedCount <= 12) {
    return {
      name: 'Fidan',
      summary: 'Köklerin güçleniyor, düzenin oturuyor.',
    };
  }
  if (completedCount <= 21) {
    return {
      name: 'Genç Ağaç',
      summary: 'Yarıyı aştın, dalların gürleşiyor.',
    };
  }
  if (completedCount < 30) {
    return {
      name: 'Gür Ağaç',
      summary: 'Zirveye çok az kaldı, istikrarın parlıyor.',
    };
  }
  return {
    name: 'Tam Çiçeklenme',
    summary: '30 gün boyunca her gün 15 dakika. Eşsiz bir birikim!',
  };
}

export function getPhaseStats(completedSet) {
  const ranges = [
    {label: '1. Faz', range: 'Gün 1–10', start: 1, end: 10},
    {label: '2. Faz', range: 'Gün 11–20', start: 11, end: 20},
    {label: '3. Faz', range: 'Gün 21–30', start: 21, end: 30},
  ];
  return ranges.map((phase) => {
    let done = 0;
    for (let d = phase.start; d <= phase.end; d++) {
      if (completedSet.has(d)) done += 1;
    }
    return {...phase, done, total: 10, pct: Math.round((done / 10) * 100)};
  });
}

// Pure standalone SVG markup string (zero external CSS deps) for crisp Canvas rendering.
export function buildTreeSvgString(completedDays) {
  const doneSet = new Set(completedDays);
  const count = doneSet.size;
  const trunkOpacity = count === 0 ? 0.24 : 1;

  const leavesMarkup = TREE_LEAVES.map((leaf) => {
    const done = doneSet.has(leaf.day);
    const fill = done ? leaf.tone : '#ecefe2';
    const stroke = done ? '#1e362b' : '#cbd3bf';
    const strokeOpacity = done ? '0.28' : '0.85';
    const vein = done
      ? `<path d="M0 -11 L0 8" stroke="#f4f1e9" stroke-opacity="0.34" stroke-width="1" stroke-linecap="round"/>`
      : '';
    return `<g transform="translate(${leaf.x} ${leaf.y}) rotate(${leaf.angle}) scale(${leaf.scale})">
      <path d="M0 -14 C7 -9 8 2 0 11 C-8 2 -7 -9 0 -14 Z" fill="${fill}" stroke="${stroke}" stroke-opacity="${strokeOpacity}" stroke-width="1"/>
      ${vein}
    </g>`;
  }).join('');

  const blossomsMarkup = TREE_BLOSSOMS.filter((b) => count >= b.milestone)
    .map(
      (b) => `<g transform="translate(${b.x} ${b.y}) scale(${b.scale})">
        <circle cx="0" cy="-5.2" r="3.4" fill="#d9a876"/>
        <circle cx="5" cy="-1.6" r="3.4" fill="#cf9863"/>
        <circle cx="3.1" cy="4.2" r="3.4" fill="#d9a876"/>
        <circle cx="-3.1" cy="4.2" r="3.4" fill="#cf9863"/>
        <circle cx="-5" cy="-1.6" r="3.4" fill="#d9a876"/>
        <circle cx="0" cy="0" r="2.6" fill="#fffdf8"/>
      </g>`
    )
    .join('');

  const seedMarkup =
    count === 0
      ? `<g transform="translate(180 264)">
          <ellipse cx="0" cy="4" rx="7" ry="4.5" fill="#a77b50"/>
          <path d="M0 1 C0 -8 7 -13 11 -11 C9 -4 4 -1 0 1 Z" fill="#6f9162"/>
        </g>`
      : '';

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 360 305" width="720" height="610">
    <circle cx="180" cy="144" r="118" fill="#dfe7d3" fill-opacity="0.45"/>
    <circle cx="180" cy="144" r="96" fill="none" stroke="#b9c6a9" stroke-opacity="0.4" stroke-width="1" stroke-dasharray="3 5"/>
    <path d="M56 276 Q180 250 304 276" fill="none" stroke="#c7cfbc" stroke-width="1.5" stroke-linecap="round"/>
    <ellipse cx="180" cy="272" rx="78" ry="10" fill="#e5ead9" fill-opacity="0.8"/>

    <g opacity="${trunkOpacity}" fill="none" stroke="#2c4a3b" stroke-linecap="round" stroke-linejoin="round">
      <path d="M180 272 C178 242 179 216 180 184 C181 152 180 112 180 68" stroke-width="8.5"/>
      <path d="M178 269 C165 274 152 275 140 274" stroke-width="3.2" stroke-opacity="0.7"/>
      <path d="M182 269 C195 274 208 275 220 274" stroke-width="3.2" stroke-opacity="0.7"/>

      <path d="M179 214 C154 206 126 198 100 178" stroke-width="4.8"/>
      <path d="M181 210 C206 202 234 194 259 174" stroke-width="4.8"/>

      <path d="M179 182 C148 168 116 154 90 132" stroke-width="4.2"/>
      <path d="M181 178 C212 165 244 150 269 128" stroke-width="4.2"/>

      <path d="M179 144 C155 126 128 108 106 94" stroke-width="3.4"/>
      <path d="M181 142 C205 124 232 106 254 92" stroke-width="3.4"/>

      <path d="M180 108 C166 90 156 76 150 66" stroke-width="2.6"/>
      <path d="M180 106 C194 88 204 75 210 65" stroke-width="2.6"/>
    </g>

    ${leavesMarkup}
    ${blossomsMarkup}
    ${seedMarkup}
  </svg>`;
}

export function ProgressTree({completedSet, selectedDay, onSelectDay}) {
  const count = completedSet.size;
  const trunkOpacity = count === 0 ? 0.24 : 1;

  return (
    <svg
      className="tree-svg"
      viewBox="0 0 360 305"
      role="img"
      aria-label={`30 yapraklı ilerleme ağacı: ${count} yaprak tamamlandı`}
    >
      <circle cx="180" cy="144" r="118" fill="#dfe7d3" fillOpacity="0.45" />
      <circle
        cx="180"
        cy="144"
        r="96"
        fill="none"
        stroke="#b9c6a9"
        strokeOpacity="0.45"
        strokeWidth="1"
        strokeDasharray="3 5"
      />
      <path
        d="M56 276 Q180 250 304 276"
        fill="none"
        stroke="#c7cfbc"
        strokeWidth="1.5"
        strokeLinecap="round"
      />
      <ellipse cx="180" cy="272" rx="78" ry="10" fill="#e5ead9" fillOpacity="0.8" />

      <g
        opacity={trunkOpacity}
        fill="none"
        stroke="#2c4a3b"
        strokeLinecap="round"
        strokeLinejoin="round"
        className="tree-branches"
      >
        <path d="M180 272 C178 242 179 216 180 184 C181 152 180 112 180 68" strokeWidth="8.5" />
        <path d="M178 269 C165 274 152 275 140 274" strokeWidth="3.2" strokeOpacity="0.7" />
        <path d="M182 269 C195 274 208 275 220 274" strokeWidth="3.2" strokeOpacity="0.7" />

        <path d="M179 214 C154 206 126 198 100 178" strokeWidth="4.8" />
        <path d="M181 210 C206 202 234 194 259 174" strokeWidth="4.8" />

        <path d="M179 182 C148 168 116 154 90 132" strokeWidth="4.2" />
        <path d="M181 178 C212 165 244 150 269 128" strokeWidth="4.2" />

        <path d="M179 144 C155 126 128 108 106 94" strokeWidth="3.4" />
        <path d="M181 142 C205 124 232 106 254 92" strokeWidth="3.4" />

        <path d="M180 108 C166 90 156 76 150 66" strokeWidth="2.6" />
        <path d="M180 106 C194 88 204 75 210 65" strokeWidth="2.6" />
      </g>

      {TREE_LEAVES.map((leaf) => {
        const done = completedSet.has(leaf.day);
        const isSelected = selectedDay === leaf.day;
        return (
          <g
            key={leaf.day}
            transform={`translate(${leaf.x} ${leaf.y}) rotate(${leaf.angle}) scale(${leaf.scale})`}
            className={`tree-leaf${done ? ' is-done' : ''}${isSelected ? ' is-selected' : ''}`}
            onClick={() => onSelectDay?.(leaf.day)}
          >
            <title>{`${leaf.day}. Gün — ${done ? 'Tamamlandı ✓' : 'Bekliyor'}`}</title>
            <path
              d="M0 -14 C7 -9 8 2 0 11 C-8 2 -7 -9 0 -14 Z"
              fill={done ? leaf.tone : '#ecefe2'}
              stroke={isSelected ? '#a77b50' : done ? '#1e362b' : '#cbd3bf'}
              strokeOpacity={isSelected ? 1 : done ? 0.28 : 0.85}
              strokeWidth={isSelected ? 2 : 1}
            />
            {done && (
              <path
                d="M0 -11 L0 8"
                stroke="#f4f1e9"
                strokeOpacity="0.35"
                strokeWidth="1"
                strokeLinecap="round"
              />
            )}
          </g>
        );
      })}

      {TREE_BLOSSOMS.filter((b) => count >= b.milestone).map((b) => (
        <g key={b.milestone} transform={`translate(${b.x} ${b.y}) scale(${b.scale})`} className="tree-blossom">
          <title>{`${b.milestone}. gün dönüm noktası çiçeği`}</title>
          <circle cx="0" cy="-5.2" r="3.4" fill="#d9a876" />
          <circle cx="5" cy="-1.6" r="3.4" fill="#cf9863" />
          <circle cx="3.1" cy="4.2" r="3.4" fill="#d9a876" />
          <circle cx="-3.1" cy="4.2" r="3.4" fill="#cf9863" />
          <circle cx="-5" cy="-1.6" r="3.4" fill="#d9a876" />
          <circle cx="0" cy="0" r="2.6" fill="#fffdf8" />
        </g>
      ))}

      {count === 0 && (
        <g transform="translate(180 264)">
          <ellipse cx="0" cy="4" rx="7" ry="4.5" fill="#a77b50" />
          <path d="M0 1 C0 -8 7 -13 11 -11 C9 -4 4 -1 0 1 Z" fill="#6f9162" />
        </g>
      )}
    </svg>
  );
}
