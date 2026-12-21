// Anatomical bodybuilder figure (original drawing) for the muscle map.
// Each part: [muscleId or null (neutral), svg path d, fibre angle or null]. Left half is mirrored to the right.
// Canvas: 200 × 420. Centre line x = 100.

const ANAT_FRONT_SIDE = [
  // neck & traps
  [null, "M88 46 C86 54 85 60 84 66 L100 70 L100 46 Z", null],
  ["traps", "M86 56 C80 62 72 66 62 70 C70 72 80 72 88 70 C88 66 87 60 86 56 Z", 55],
  [null, "M90 50 C94 58 97 64 99 70 L96 71 C93 64 90 58 88 52 Z", 75], // sternocleidomastoid
  // deltoid (front + side head)
  ["shoulders", "M60 68 C46 68 34 78 30 94 C28 106 32 116 38 124 C42 118 46 108 50 100 C54 92 60 86 66 82 C70 78 68 70 60 68 Z", 82],
  // pectoralis major
  ["chest", "M100 74 L100 120 C92 126 80 128 68 122 C58 118 52 110 50 102 C52 94 58 86 66 80 C76 74 88 72 100 74 Z", 12],
  // biceps + brachialis
  ["biceps", "M46 110 C38 118 32 132 32 146 C32 156 36 164 40 168 C46 160 50 146 50 132 C50 122 48 114 46 110 Z", 86],
  [null, "M50 140 C52 150 50 160 46 168 L42 168 C46 160 49 150 50 140 Z", null],
  // triceps visible on the outside of the arm
  ["triceps", "M30 112 C24 124 22 142 26 158 C28 164 32 168 36 170 C32 156 30 140 32 120 Z", 88],
  // forearm
  ["forearms", "M36 170 C26 180 20 198 22 216 C24 226 26 234 28 240 L40 240 C42 226 46 208 48 192 C48 182 44 174 38 170 Z", 80],
  [null, "M27 242 C22 250 22 262 28 268 C34 270 40 266 42 256 C42 250 40 244 38 242 Z", null], // hand
  // serratus anterior
  ["abs", "M54 118 C52 124 52 128 54 132 L64 130 C62 126 60 122 58 120 Z", 30],
  ["abs", "M55 134 C53 140 54 144 56 148 L66 145 C64 141 62 137 60 135 Z", 30],
  ["abs", "M57 150 C56 155 57 159 59 163 L68 159 C66 155 64 152 62 150 Z", 30],
  // external obliques
  ["abs", "M60 166 C60 180 64 192 72 202 L82 206 C80 190 78 172 78 152 C72 156 66 160 60 166 Z", 62],
  // rectus abdominis (8 pack)
  ["abs", "M84 126 L99 126 L99 142 L84 143 C83 137 83 131 84 126 Z", null],
  ["abs", "M84 146 L99 145 L99 162 L83 163 C83 157 83 151 84 146 Z", null],
  ["abs", "M83 166 L99 165 L99 182 L83 183 C82 177 82 171 83 166 Z", null],
  ["abs", "M83 186 L99 185 L99 212 C94 214 89 210 86 204 C84 198 83 192 83 186 Z", null],
  // hip / groin (neutral)
  [null, "M76 204 C82 210 90 216 99 220 L100 232 C90 228 80 220 72 210 Z", null],
  // quadriceps: vastus lateralis, rectus femoris, vastus medialis, sartorius/adductors
  ["quads", "M62 206 C52 232 50 270 58 302 C62 312 66 318 72 320 C70 288 68 254 70 224 C68 216 66 210 62 206 Z", 86],
  ["quads", "M72 210 C68 242 70 280 76 310 C82 284 86 250 86 220 C82 212 78 208 72 210 Z", 88],
  ["quads", "M86 268 C80 282 78 300 82 316 C88 318 94 314 95 302 C96 290 92 278 86 268 Z", 70],
  ["quads", "M88 222 C94 238 97 256 95 272 C92 256 89 240 85 226 Z", 70],
  ["quads", "M90 226 C96 230 99 236 99 248 C98 260 96 266 95 270 C95 256 93 240 90 226 Z", 80],
  [null, "M72 318 C70 326 72 334 78 336 C84 336 88 330 87 322 C84 318 78 316 72 318 Z", null], // knee
  // lower leg: tibialis + inner gastrocnemius
  ["calves", "M70 338 C64 356 64 382 70 404 L78 404 C79 382 79 358 77 340 Z", 88],
  ["calves", "M82 338 C92 350 94 372 88 394 C85 374 83 356 80 340 Z", 84],
  [null, "M68 406 C64 410 62 414 64 418 L84 418 C86 414 84 408 80 406 Z", null], // foot
];
const ANAT_FRONT_MID = [
  [null, "M100 12 C88 12 82 22 82 34 C82 44 88 52 100 54 C112 52 118 44 118 34 C118 22 112 12 100 12 Z", null], // head
];

const ANAT_BACK_SIDE = [
  [null, "M88 46 C86 54 85 60 84 66 L100 70 L100 46 Z", null],
  // trapezius (upper/middle/lower)
  ["traps", "M100 48 C94 56 84 62 64 70 C74 78 84 90 90 106 C94 122 97 138 100 154 Z", 60],
  // rear deltoid
  ["shoulders", "M60 68 C46 68 34 78 30 94 C28 106 32 116 38 124 C44 116 50 106 56 98 C62 90 66 82 64 74 C63 70 62 68 60 68 Z", 70],
  // infraspinatus / teres
  ["lats", "M66 86 C62 96 64 108 72 118 C80 114 86 106 88 98 C82 92 74 88 66 86 Z", 25],
  // latissimus dorsi
  ["lats", "M62 112 C56 142 60 172 74 196 C82 202 92 202 98 196 C97 176 94 150 86 128 C80 122 70 116 62 112 Z", 55],
  // erector spinae (lower back)
  ["lowerback", "M90 150 C88 170 88 190 90 208 L99 210 L99 152 Z", 90],
  // triceps (horseshoe)
  ["triceps", "M46 104 C36 112 30 128 30 146 C30 156 34 164 40 168 C44 152 48 134 48 118 C48 112 48 108 46 104 Z", 90],
  ["triceps", "M30 116 C24 128 22 144 26 158 C28 163 31 166 34 168 C30 152 29 136 31 122 Z", 90],
  // forearm extensors
  ["forearms", "M38 170 C28 180 22 198 22 216 C24 226 26 234 28 240 L40 240 C42 226 46 208 48 192 C48 182 44 174 40 170 Z", 80],
  [null, "M27 242 C22 250 22 262 28 268 C34 270 40 266 42 256 C42 250 40 244 38 242 Z", null],
  // gluteus medius + maximus
  ["glutes", "M64 196 C60 204 60 212 62 218 C70 210 80 206 90 206 C82 198 72 194 64 196 Z", 30],
  ["glutes", "M100 210 C92 204 78 204 68 212 C60 224 62 246 72 256 C84 262 96 258 100 250 Z", 35],
  // hamstrings: biceps femoris + semitendinosus
  ["hamstrings", "M64 260 C58 284 60 306 68 320 C74 302 78 282 80 262 Z", 88],
  ["hamstrings", "M82 262 C82 286 84 306 88 320 C96 302 98 280 96 260 Z", 90],
  [null, "M70 322 C70 328 74 334 80 334 C86 334 90 328 90 322 Z", null], // back of knee
  // calves: gastrocnemius heads + soleus
  ["calves", "M68 334 C58 348 58 366 64 380 C70 374 76 360 78 344 C76 338 72 334 68 334 Z", 84],
  ["calves", "M80 336 C82 354 86 370 92 378 C97 364 96 346 90 334 C86 332 82 334 80 336 Z", 92],
  ["calves", "M66 382 C68 394 72 402 78 406 L88 406 C92 398 92 388 90 380 C84 386 74 386 66 382 Z", 88],
  [null, "M68 408 C64 412 62 416 64 419 L84 419 C86 415 84 410 80 408 Z", null],
];
const ANAT_BACK_MID = [
  [null, "M100 12 C88 12 82 22 82 34 C82 44 88 52 100 54 C112 52 118 44 118 34 C118 22 112 12 100 12 Z", null],
];

const ANAT_SILHOUETTE = "M100 46 L88 46 C86 56 80 62 62 67 C44 68 31 80 28 96 C25 116 21 140 23 168 C19 190 19 214 23 236 C19 250 21 266 29 271 C38 273 44 263 42 249 C46 226 50 196 51 170 C52 150 52 132 54 120 C55 142 57 168 60 196 C51 226 48 270 55 304 C59 316 65 324 68 332 C60 352 60 382 66 406 C62 410 61 416 63 420 L87 420 C89 414 87 408 85 404 C93 384 96 356 89 334 C93 326 96 314 97 300 C99 270 99 246 100 228 Z";

function anatDefs(svg) {
  const defs = el("defs", {});
  const g = el("radialGradient", { id: "anat-shade", cx: "35%", cy: "30%", r: "75%" });
  g.appendChild(el("stop", { offset: "0%", "stop-color": "#ffffff", "stop-opacity": "0.28" }));
  g.appendChild(el("stop", { offset: "55%", "stop-color": "#ffffff", "stop-opacity": "0.04" }));
  g.appendChild(el("stop", { offset: "100%", "stop-color": "#000000", "stop-opacity": "0.30" }));
  defs.appendChild(g);
  [0, 12, 25, 30, 35, 55, 60, 62, 70, 75, 80, 82, 84, 86, 88, 90, 92].forEach((a) => {
    const p = el("pattern", { id: `fib-${a}`, width: 2.6, height: 2.6, patternUnits: "userSpaceOnUse", patternTransform: `rotate(${a})` });
    p.appendChild(el("line", { x1: 0, y1: 0, x2: 0, y2: 2.6, stroke: "#000000", "stroke-width": 0.55, "stroke-opacity": 0.35 }));
    defs.appendChild(p);
  });
  svg.appendChild(defs);
}

function drawAnatomy(svgId, side, mid, lv, selected) {
  const svg = document.getElementById(svgId);
  svg.setAttribute("viewBox", "0 0 200 420");
  svg.innerHTML = "";
  anatDefs(svg);
  const mirror = "translate(200 0) scale(-1 1)";
  [false, true].forEach((flip) => {
    const sil = el("path", Object.assign({ d: ANAT_SILHOUETTE }, flip ? { transform: mirror } : {}));
    sil.setAttribute("class", "anat-sil");
    svg.appendChild(sil);
  });
  const layer = (parts, flip) => {
    const g = el("g", flip ? { transform: mirror } : {});
    parts.forEach(([id, d, fib]) => {
      const base = el("path", { d });
      base.setAttribute("class", id ? `mus l${lv[id] || 0}${selected === id ? " sel" : ""}` : "anat-neutral");
      if (id) { base.dataset.m = id; base.setAttribute("aria-label", MUSCLES[id]); }
      g.appendChild(base);
      if (fib != null) { const f = el("path", { d, fill: `url(#fib-${fib})` }); f.setAttribute("class", "anat-over"); g.appendChild(f); }
      const sh = el("path", { d, fill: "url(#anat-shade)" }); sh.setAttribute("class", "anat-over"); g.appendChild(sh);
    });
    svg.appendChild(g);
  };
  layer(side, false);
  layer(side, true);
  layer(mid, false);
  // linea alba / spine line for definition
  if (svgId === "map-front") svg.appendChild(Object.assign(el("path", { d: "M100 74 L100 214", stroke: "#0F1218", "stroke-width": 1.4 }), {}));
  else svg.appendChild(el("path", { d: "M100 56 L100 212", stroke: "#0F1218", "stroke-width": 1.2 }));
}
