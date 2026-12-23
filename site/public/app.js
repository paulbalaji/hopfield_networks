import { copyLink } from "./share.js";
import { patterns, corrupt, count, side, learn } from "./memory.mjs";
const $ = (id) => document.getElementById(id);
const grid = $("grid");
const cells = Array.from({ length: count }, (_, i) => {
  const button = document.createElement("button");
  button.tabIndex = i === 0 ? 0 : -1;
  button.setAttribute(
    "aria-label",
    "Row " + (1 + Math.floor(i / side)) + ", column " + ((i % side) + 1),
  );
  button.addEventListener("click", (e) => {
    if (!e.detail) paint(i, -pixels[i]);
  });
  button.addEventListener("focus", () => {
    grid.querySelector('[tabindex="0"]').tabIndex = -1;
    button.tabIndex = 0;
  });
  grid.append(button);
  return button;
});
grid.addEventListener("keydown", (e) => {
  const move = { ArrowLeft: -1, ArrowRight: 1, ArrowDown: side, ArrowUp: -side }[e.key];
  if (move) {
    e.preventDefault();
    const i = cells.indexOf(e.target);
    if ((move === 1 && i % side === side - 1) || (move === -1 && i % side === 0)) return;
    cells[i + move]?.focus();
  }
});
let drag, lastCell;
grid.addEventListener("pointerdown", (e) => {
  const index = cells.indexOf(e.target);
  if (e.button !== 0 || index < 0 || !e.isPrimary) return;
  drag = -pixels[index];
  lastCell = index;
  grid.setPointerCapture(e.pointerId);
  paint(index, drag);
});
grid.addEventListener("pointermove", (e) => {
  if (!drag || !e.isPrimary) return;
  const i = cells.indexOf(document.elementFromPoint(e.clientX, e.clientY));
  if (i < 0 || i === lastCell) return;
  // Fill skipped cells when a pointer moves more than one pixel between events.
  const col = lastCell % side,
    row = Math.floor(lastCell / side);
  const dx = (i % side) - col,
    dy = Math.floor(i / side) - row;
  const steps = Math.max(Math.abs(dx), Math.abs(dy));
  const next = pixels.slice();
  for (let n = 1; n <= steps; n++) {
    next[(row + Math.round((n * dy) / steps)) * side + col + Math.round((n * dx) / steps)] = drag;
  }
  lastCell = i;
  edited(next);
});
grid.addEventListener("lostpointercapture", () => {
  drag = 0;
});

let bank, net, base, pixels, history, timer;
function render() {
  cells.forEach((cell, i) => {
    const pressed = String(pixels[i] === 1);
    if (cell.ariaPressed !== pressed) cell.setAttribute("aria-pressed", pressed);
  });
  const match = bank.map(({ bits }) => bits.filter((v, i) => v === pixels[i]).length);
  match.forEach((value, i) => {
    const label = Math.round((value / count) * 100) + "%";
    const card = $("bank").children[i];
    card.setAttribute("aria-description", label + " match");
    card.style.setProperty("--similarity", label);
    card.querySelector("small").textContent = label;
  });
  const best = Math.max(...match);
  $("match").textContent =
    bank[match.indexOf(best)].name + " · " + Math.round((best / count) * 100) + "% match";
  $("energy").textContent = history.at(-1).toFixed(2);
  $("count").textContent = history.length - 1 + (history.length === 2 ? " flip" : " flips");
  const top = history[0],
    span = Math.max(12, top - history.at(-1));
  const point = (i) => [
    5 + (390 * i) / Math.max(history.length - 1, 10),
    8 + (72 * (top - history[i])) / span,
  ];
  const line = "M" + history.map((_, i) => point(i).join(",")).join(" L");
  const [x, y] = point(history.length - 1);
  $("curve").setAttribute("d", line);
  $("area").setAttribute("d", line + " L" + x + ",88 L5,88 Z");
  $("dot").setAttribute("cx", x);
  $("dot").setAttribute("cy", y);
  $("save").disabled =
    bank.some(({ bits }) => bits.every((v, i) => v === pixels[i])) ||
    pixels.every((v) => v === pixels[0]);
}
function stop() {
  clearInterval(timer);
  timer = null;
  $("recall").textContent = "▶ Recall";
}
function start(x, status = "Ready") {
  stop();
  pixels = x;
  history = [net.energy(x)];
  $("state").textContent = status;
  $("step").disabled = $("recall").disabled = false;
  render();
}
function paint(i, value) {
  const x = pixels.slice();
  x[i] = value;
  edited(x);
}
function edited(x) {
  mark(-1);
  base = x.slice();
  setLevel(0);
  start(x, "Edited");
}
function setLevel(n) {
  $("level").value = n;
  $("amount").textContent = n + "%";
  $("level").style.setProperty("--pct", (n / 60) * 100 + "%");
}
function mark(i) {
  [...$("bank").children].forEach((b, j) => b.setAttribute("aria-pressed", String(j === i)));
}
function select(i, level = 0) {
  base = bank[i].bits.slice();
  mark(i);
  setLevel(level);
  start(corrupt(base, level));
}
function train() {
  net = learn(bank);
  $("bank").replaceChildren();
  bank.forEach(({ bits, name }, i) => {
    const b = document.createElement("button");
    const path = bits
      .map((v, i) => (v === 1 ? "M" + (i % side) + " " + Math.floor(i / side) + "h1v1h-1z" : ""))
      .join("");
    b.innerHTML =
      '<svg viewBox="0 0 12 12" aria-hidden="true"><path d="' + path + '"/></svg>' + name;
    b.setAttribute("aria-label", name);
    b.append(document.createElement("small"));
    b.onclick = () => select(i);
    $("bank").append(b);
  });
  $("save").textContent = bank.length > 3 ? "Replace custom" : "+ Store pattern";
}
function reset() {
  bank = patterns.slice();
  train();
  select(0, 20);
}
function step() {
  const i = net.flip(pixels);
  if (i === -1) {
    stop();
    $("state").textContent = bank.some(({ bits }) => bits.every((v, j) => pixels[j] === v))
      ? "Recalled"
      : "Stable";
    $("step").disabled = $("recall").disabled = true;
    return;
  }
  $("state").textContent = timer ? "Recalling…" : "Paused";
  history.push(net.energy(pixels));
  if (!reduced.matches) cells[i].classList.add("flash");
  render();
}
grid.addEventListener("animationend", (e) => e.target.classList.remove("flash"));
$("recall").onclick = () => {
  if (timer) {
    stop();
    $("state").textContent = "Paused";
    return;
  }
  $("recall").textContent = "Ⅱ Pause";
  timer = setInterval(step, 65);
  step();
};
$("step").onclick = () => {
  stop();
  step();
};
$("save").onclick = () => {
  bank[3] = { name: "Custom", bits: pixels.slice() };
  train();
  select(3);
  $("state").textContent = "Stored";
};
$("clear").onclick = () => {
  mark(-1);
  base = Array(count).fill(-1);
  setLevel(0);
  start(base.slice(), "Draw a pattern");
};
$("shuffle").onclick = () => {
  const n = Number($("level").value) || 20;
  setLevel(n);
  start(corrupt(base, n));
};
$("level").oninput = (e) => {
  const level = Number(e.target.value);
  setLevel(level);
  start(corrupt(base, level));
};
const reduced = matchMedia("(prefers-reduced-motion: reduce)");

// One hex digit per four cells. Links never contain executable markup.
function pack(bits) {
  return bits
    .map((v) => (v === 1 ? "1" : "0"))
    .join("")
    .replace(/.{4}/g, (nibble) => parseInt(nibble, 2).toString(16));
}
function unpack(value) {
  if (!value || value.length !== count / 4 || !/^[0-9a-f]+$/.test(value)) return null;
  return Array.from(value).flatMap((n) =>
    [8, 4, 2, 1].map((mask) => (parseInt(n, 16) & mask ? 1 : -1)),
  );
}
function pause() {
  if (!timer) return;
  stop();
  $("state").textContent = "Paused";
}
function load() {
  if (location.hash === "#guide") return;
  const state = new URLSearchParams(location.hash.length <= 256 ? location.hash.slice(1) : "");
  const current = unpack(state.get("grid"));
  if (!current) return reset();
  bank = patterns.slice();
  const custom = unpack(state.get("memory"));
  if (
    custom &&
    custom.some((v) => v !== custom[0]) &&
    !bank.some((p) => p.bits.every((v, i) => v === custom[i]))
  )
    bank.push({ name: "Custom", bits: custom });
  train();
  base = unpack(state.get("source")) ?? current.slice();
  mark(bank.findIndex((p) => p.bits.every((v, i) => v === base[i])));
  const level = state.get("noise");
  setLevel(/^\d{1,2}$/.test(level) && Number(level) <= 60 ? Number(level) : 0);
  start(current, "Loaded");
}
$("share").onclick = () => {
  pause();
  const state = new URLSearchParams({
    grid: pack(pixels),
    source: pack(base),
    noise: $("level").value,
  });
  if (bank[3]) state.set("memory", pack(bank[3].bits));
  copyLink(state);
};
$("reset").onclick = reset;
document.addEventListener("visibilitychange", () => {
  if (document.hidden) pause();
});
window.addEventListener("hashchange", load);
if (location.hash === "#guide") reset();
else load();
