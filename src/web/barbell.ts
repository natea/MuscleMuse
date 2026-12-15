const PLATES = ["red", "blue", "yellow", "green", "white"];

/** Every clean rep slides one plate on. A full bar is a finished set. */
export function barbell(total: number, done: number) {
  const perSide = Math.ceil(total / 2);
  const w = Math.min(26, 250 / perSide - 3), step = w + 3;
  const plate = (i: number) => {
    const slot = Math.floor(i / 2), right = i % 2 === 1;
    const tier = Math.min(4, Math.floor((slot / perSide) * 5));
    const h = 112 - tier * 15;
    const x = right ? 660 + slot * step : 340 - slot * step - w;
    return `<rect class="plate ${i < done ? PLATES[tier] : "empty"}${i === done - 1 ? " new" : ""}" style="--from:${right ? 90 : -90}px" x="${x}" y="${60 - h / 2}" width="${w}" height="${h}" rx="4"/>`;
  };
  return `<svg class="barbell" viewBox="40 0 920 120" role="img" aria-label="${done} of ${total} reps">
    <rect class="steel" x="345" y="56" width="310" height="8"/><rect class="sleeve" x="60" y="52" width="280" height="16" rx="3"/>
    <rect class="sleeve" x="660" y="52" width="280" height="16" rx="3"/><rect class="steel" x="340" y="44" width="8" height="32" rx="2"/><rect class="steel" x="652" y="44" width="8" height="32" rx="2"/>
    ${Array.from({ length: total }, (_, i) => plate(i)).join("")}</svg>`;
}
