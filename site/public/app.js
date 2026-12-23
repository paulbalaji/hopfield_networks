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
    for (const cell of cells) cell.tabIndex = cell === button ? 0 : -1;
  });
  grid.append(button);
  return button;
});
grid.addEventListener("keydown", (e) => {
  const move = { ArrowLeft: -1, ArrowRight: 1, ArrowDown: side, ArrowUp: -side }[e.key];
  if (move) {
    e.preventDefault();
    cells[cells.indexOf(e.target) + move]?.focus();
  }
});
let drag;
grid.addEventListener("pointerdown", (e) => {
  const index = cells.indexOf(e.target);
  if (e.button !== 0 || index < 0 || !e.isPrimary) return;
  drag = -pixels[index];
  grid.setPointerCapture(e.pointerId);
  paint(index, drag);
});
grid.addEventListener("pointermove", (e) => {
  if (!drag || !e.isPrimary) return;
  const i = cells.indexOf(document.elementFromPoint(e.clientX, e.clientY));
  if (i >= 0 && pixels[i] !== drag) paint(i, drag);
});
grid.addEventListener("lostpointercapture", () => {
  drag = 0;
});

let bank, net, base, pixels, history, timer;
function render() {
  cells.forEach((cell, i) => cell.setAttribute("aria-pressed", String(pixels[i] === 1)));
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
  base = x.slice();
  setLevel(0);
  start(x, "Edited");
}
function setLevel(n) {
  $("level").value = n;
  $("amount").textContent = n + "%";
  $("level").style.setProperty("--pct", (n / 60) * 100 + "%");
}
function select(i, level = 0) {
  base = bank[i].bits.slice();
  [...$("bank").children].forEach((b, j) => b.setAttribute("aria-pressed", String(j === i)));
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
  cells[i].classList.add("flash");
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
$("reset").onclick = reset;
reset();
