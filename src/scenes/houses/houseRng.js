// Utilitários determinísticos para a geração de casas.
// Sem Math.random e sem Date: o mesmo lote precisa gerar sempre a mesma casa,
// em qualquer ordem de carregamento dos chunks.

export function hashString(value) {
  let h = 2166136261;
  const text = String(value);
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

export function mulberry32(seed) {
  let a = seed | 0;
  return function next() {
    a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function makeRng(seed) {
  const next = mulberry32(seed);
  return {
    next,
    range: (min, max) => min + (max - min) * next(),
    int: (min, max) => Math.floor(min + (max - min + 1) * next()),
    pick: items => items[Math.floor(next() * items.length)],
    // items: [{ ..., weight }] -> devolve o item sorteado
    weighted(items) {
      let total = 0;
      for (const item of items) total += item.weight ?? 1;
      let r = next() * total;
      for (const item of items) {
        r -= item.weight ?? 1;
        if (r < 0) return item;
      }
      return items[items.length - 1];
    }
  };
}
