import type { MuscleId } from "../game/movements";

type Shape = [MuscleId | "body", string];
// Each half is drawn once and mirrored around x = 100.
const FRONT: Shape[] = [
  ["body", "M100 60 L109 60 L111 68 Q132 70 142 80 Q153 88 154 112 Q157 134 159 156 Q163 184 165 206 Q166 220 160 222 Q154 220 154 206 Q148 180 146 160 Q142 138 139 118 Q135 146 130 168 Q134 188 137 208 Q143 250 136 288 Q141 326 133 366 L133 380 Q141 388 139 392 L117 392 L117 368 Q111 330 114 292 Q106 254 102 218 L100 216 Z"],
  ["shoulders", "M122 73 Q143 73 150 90 Q153 102 150 108 Q141 104 137 94 Q132 82 122 73 Z"],
  ["chest", "M102 80 Q116 75 125 79 Q135 88 137 101 Q130 114 116 115 Q106 115 102 110 Z"],
  ["biceps", "M141 109 Q148 111 151 116 Q154 134 152 148 Q147 152 145 146 Q141 128 141 109 Z"],
  ["abs", "M102 119 L116 120 Q120 121 119 127 L118 136 L102 136 Z M102 140 L118 140 L118 157 L102 157 Z M102 161 L118 161 Q119 170 117 178 L102 178 Z M102 182 L116 182 Q113 198 102 206 Z"],
  ["quads", "M107 224 Q118 208 133 212 Q139 246 132 278 Q127 288 119 284 Q110 256 107 224 Z"],
];
const BACK: Shape[] = [
  ["body", FRONT[0]![1]],
  ["shoulders", "M124 74 Q143 73 150 90 Q153 102 150 108 Q141 106 136 96 Q132 84 124 74 Z"],
  ["back", "M102 96 Q116 92 134 101 Q137 108 135 122 Q132 144 124 160 Q112 158 102 174 Z"],
  ["triceps", "M141 111 Q149 111 152 118 Q155 134 152 150 Q147 152 145 146 Q141 130 141 111 Z"],
  ["glutes", "M102 190 Q114 180 130 186 Q137 202 134 220 Q124 232 108 228 Q102 222 102 212 Z"],
  ["hamstrings", "M108 234 Q120 236 135 226 Q139 256 132 284 Q126 290 119 286 Q111 262 108 234 Z"],
];

const draw = (shapes: Shape[], on: Set<string>) => {
  const half = shapes.map(([id, d]) => (id === "body" ? `<path class="body" d="${d}"/>` : `<path class="muscle${on.has(id) ? " on" : ""}" data-toggle="${id}" d="${d}"/>`)).join("");
  return `<ellipse class="body" cx="100" cy="36" rx="17" ry="22"/><g>${half}</g><g transform="translate(200 0) scale(-1 1)">${half}</g>`;
};
/** Decorative: the muscle list next to it offers the same toggles to keyboards and screen readers. */
export const figure = (selected: MuscleId[]) => {
  const on = new Set<string>(selected);
  return `<div class="figure" aria-hidden="true">
    <svg viewBox="28 8 144 390">${draw(FRONT, on)}</svg><svg viewBox="28 8 144 390">${draw(BACK, on)}</svg></div>`;
};
