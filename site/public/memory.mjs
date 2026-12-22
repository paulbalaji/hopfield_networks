export const side = 12;
export const count = side * side;
export const patterns = [
  ["Heart", [0, 0x39c, 0x7fe, 0x7fe, 0x7fe, 0x7fe, 0x3fc, 0x1f8, 0xf0, 0x60, 0, 0]],
  ["Bolt", [0x01c, 0x038, 0x070, 0x0e0, 0x1c0, 0x3fc, 0x3fc, 0x038, 0x070, 0x0e0, 0x1c0, 0x380]],
  ["Face", [0, 0x3fc, 0x402, 0x492, 0x492, 0x402, 0x50a, 0x492, 0x462, 0x402, 0x3fc, 0]],
].map(([name, rows]) => ({
  name,
  bits: rows.flatMap((row) =>
    Array.from({ length: side }, (_, i) => (row & (1 << (side - 1 - i)) ? 1 : -1)),
  ),
}));

function order() {
  const ids = Array.from({ length: count }, (_, i) => i);
  for (let i = count - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [ids[i], ids[j]] = [ids[j], ids[i]];
  }
  return ids;
}

export function corrupt(input, percent) {
  const copy = input.slice();
  for (const i of order().slice(0, Math.round((count * percent) / 100))) copy[i] *= -1;
  return copy;
}

export function learn(bank) {
  // Keep integer fields until the final energy normalization.
  const weights = Array.from({ length: count }, (_, i) =>
    Array.from({ length: count }, (_, j) =>
      i === j ? 0 : bank.reduce((w, { bits }) => w + bits[i] * bits[j], 0),
    ),
  );
  const field = (x, i) => weights[i].reduce((sum, w, j) => sum + w * x[j], 0);
  return {
    energy: (x) => -x.reduce((sum, v, i) => sum + v * field(x, i), 0) / (2 * count),
    flip(x) {
      for (const i of order()) {
        if (x[i] * field(x, i) < 0) {
          x[i] *= -1;
          return i;
        }
      }
      return -1;
    },
  };
}
