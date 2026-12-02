"use strict";

const byId = id => document.getElementById(id);

// The publication list lives on the homepage; the Distribution Explorer on a teaching page.
if (byId("publication-list")) setUpPublications();
if (byId("distribution")) setUpExplorer();

function setUpPublications() {
const filterButtons = [...document.querySelectorAll("[data-filter]")];
const recentList = byId("publication-list");
const olderList = byId("older-publications");
const publicationArchive = byId("publication-archive");
const currentYear = new Date().getFullYear();

// Recalculate the cutoff in the browser so the list rolls forward each January.
const publications = [...document.querySelectorAll(".publication")].sort((a, b) => {
  const year = item => Number(item.querySelector(".year").textContent) || 0;
  return year(b) - year(a);
});
for (const publication of publications) {
  const year = Number(publication.querySelector(".year").textContent);
  const isRecent = year >= currentYear - 2 && year <= currentYear;
  (isRecent ? recentList : olderList).append(publication);
}

function filterPublications(filter) {
  for (const button of filterButtons) {
    button.setAttribute("aria-pressed", String(button.dataset.filter === filter));
  }
  let recentCount = 0;
  let olderCount = 0;
  for (const publication of publications) {
    publication.hidden = filter !== "all" && publication.dataset.type !== filter;
    if (publication.hidden) continue;
    if (publication.parentElement === recentList) recentCount++;
    else olderCount++;
  }
  byId("pub-count").textContent = recentCount
    ? recentCount + (recentCount === 1 ? " entry" : " entries")
    : "No matching publications in the last three calendar years.";
  byId("archive-count").textContent = "(" + olderCount + ")";
  publicationArchive.hidden = olderCount === 0;
}

for (const button of filterButtons) {
  button.addEventListener("click", () => filterPublications(button.dataset.filter));
}
filterPublications("all");
byId("publication-filters").hidden = false;
}

function setUpExplorer() {

const lanczos = [676.5203681218851,-1259.1392167224028,771.3234287776531,
  -176.6150291621406,12.507343278686905,-.13857109526572012,
  9.984369578019572e-6,1.5056327351493116e-7];

function logGamma(z) {
  const x = z - 1;
  let sum = .9999999999998099;
  for (let i = 0; i < lanczos.length; i++) sum += lanczos[i] / (x + i + 1);
  const t = x + 7.5;
  return .5 * Math.log(2 * Math.PI) + (x + .5) * Math.log(t) - t + Math.log(sum);
}

const tiny = 1e-300;
const tolerance = 1e-13;
function nonzero(value) {
  return Math.abs(value) < tiny ? (value < 0 ? -tiny : tiny) : value;
}

// Use the series for the lower gamma tail and a continued fraction for the upper tail.
function gammaTails(a, x) {
  if (x <= 0) return [0, 1];
  const scale = Math.exp(a * Math.log(x) - x - logGamma(a));
  if (x < a + 1) {
    let term = 1 / a;
    let sum = term;
    for (let n = 1; n <= 300; n++) {
      term *= x / (a + n);
      sum += term;
      if (Math.abs(term) < Math.abs(sum) * tolerance) break;
    }
    const lower = scale * sum;
    return [lower, 1 - lower];
  }
  let b = x + 1 - a;
  let c = 1 / tiny;
  let d = 1 / b;
  let fraction = d;
  for (let i = 1; i <= 300; i++) {
    const numerator = -i * (i - a);
    b += 2;
    d = 1 / nonzero(numerator * d + b);
    c = nonzero(b + numerator / c);
    const step = c * d;
    fraction *= step;
    if (Math.abs(step - 1) < tolerance) break;
  }
  const upper = scale * fraction;
  return [1 - upper, upper];
}

// Evaluate the smaller beta tail directly to preserve precision far into the tails.
function betaTails(a, b, x) {
  if (x <= 0) return [0, 1];
  if (x >= 1) return [1, 0];
  const flipped = x > (a + 1) / (a + b + 2);
  if (flipped) {
    [a, b] = [b, a];
    x = 1 - x;
  }
  const scale = Math.exp(logGamma(a + b) - logGamma(a) - logGamma(b)
    + a * Math.log(x) + b * Math.log1p(-x)) / a;
  let c = 1;
  let d = 1 / nonzero(1 - (a + b) * x / (a + 1));
  let fraction = d;
  function advance(term) {
    d = 1 / nonzero(1 + term * d);
    c = nonzero(1 + term / c);
    const step = d * c;
    fraction *= step;
    return step;
  }
  for (let m = 1; m <= 300; m++) {
    const twice = 2 * m;
    advance(m * (b - m) * x / ((a + twice - 1) * (a + twice)));
    const step = advance(-(a + m) * (a + b + m) * x / ((a + twice) * (a + twice + 1)));
    if (Math.abs(step - 1) < tolerance) break;
  }
  const tail = scale * fraction;
  return flipped ? [1 - tail, tail] : [tail, 1 - tail];
}

function symmetricTails(x, halfTail) {
  return x < 0 ? [halfTail, 1 - halfTail] : [1 - halfTail, halfTail];
}

const degrees = ["Degrees of freedom", 1, 100, 1, 10];
const distributions = {
  normal: {
    name: "Normal",
    parameters: [["Mean (μ)", -10, 10, .1, 0], ["Standard deviation (σ)", .25, 4, .05, 1]],
    start: 1.65,
    range: (mean, sd) => [mean - 4.5 * sd, mean + 4.5 * sd],
    pdf: (x, mean, sd) => Math.exp(-.5 * ((x - mean) / sd) ** 2) / (sd * Math.sqrt(2 * Math.PI)),
    tails(x, mean, sd) {
      const z = (x - mean) / sd;
      return symmetricTails(z, .5 * gammaTails(.5, z * z / 2)[1]);
    }
  },
  t: {
    name: "Student’s t", parameters: [degrees], start: 1.8,
    range: () => [-8, 8],
    pdf(x, n) {
      return Math.exp(logGamma((n + 1) / 2) - logGamma(n / 2) - .5 * Math.log(n * Math.PI)
        - ((n + 1) / 2) * Math.log1p(x * x / n));
    },
    tails(x, n) {
      return symmetricTails(x, .5 * betaTails(n / 2, .5, n / (n + x * x))[0]);
    }
  },
  chi: {
    name: "Chi-square", parameters: [degrees], start: 18.3,
    range: n => [0, Math.ceil(n + 5 * Math.sqrt(2 * n))],
    pdf(x, n) {
      const a = n / 2;
      if (x <= 0) return n === 1 ? Infinity : n === 2 ? .5 : 0;
      return Math.exp((a - 1) * Math.log(x / 2) - x / 2 - logGamma(a)) / 2;
    },
    tails: (x, n) => gammaTails(n / 2, x / 2)
  },
  f: {
    name: "F",
    parameters: [["Numerator degrees of freedom", 1, 100, 1, 5], ["Denominator degrees of freedom", 1, 100, 1, 10]],
    start: 3.33,
    range: () => [0, 8],
    pdf(x, n, k) {
      if (x <= 0) return n === 1 ? Infinity : n === 2 ? 1 : 0;
      const a = n / 2;
      const b = k / 2;
      const ratio = n / k;
      return Math.exp(a * Math.log(ratio) + (a - 1) * Math.log(x)
        - (a + b) * Math.log1p(ratio * x) + logGamma(a + b) - logGamma(a) - logGamma(b));
    },
    tails(x, n, k) {
      const nx = Math.max(0, n * x);
      return betaTails(n / 2, k / 2, nx / (nx + k));
    }
  }
};

const distribution = byId("distribution");
const parameters = [byId("parameter-one"), byId("parameter-two")];
const cutoff = byId("cutoff");
const tailDirection = byId("tail");
const canvas = byId("density");
const displayNumber = new Intl.NumberFormat("en", {maximumFractionDigits: 2});
const percent = new Intl.NumberFormat("en", {style: "percent", maximumFractionDigits: 2, minimumFractionDigits: 2});

function configureSlider(input, min, max, step) {
  input.min = String(min);
  input.max = String(max);
  input.step = String(step);
}

function update(resetCutoff = false) {
  const model = distributions[distribution.value];
  const values = model.parameters.map((_, i) => Number(parameters[i].value));
  const bounds = model.range(...values);
  const previous = Number(cutoff.value);
  configureSlider(cutoff, Math.ceil(bounds[0] * 100) / 100, Math.floor(bounds[1] * 100) / 100, .01);
  cutoff.value = String(resetCutoff ? model.start : previous);
  const point = Number(cutoff.value);
  const right = tailDirection.value === "right";
  const probability = Math.max(0, Math.min(1, model.tails(point, ...values)[right ? 1 : 0]));
  const cutoffLabel = displayNumber.format(point);
  const probabilityLabel = probability > 0 && probability < .00005
    ? (probability * 100).toExponential(2) + "%"
    : probability < 1 && probability > .99995 ? ">99.99%" : percent.format(probability);

  model.parameters.forEach((_, i) => {
    byId(parameters[i].id + "-value").value = displayNumber.format(values[i]);
    parameters[i].setAttribute("aria-valuetext", displayNumber.format(values[i]));
  });
  byId("cutoff-value").value = cutoffLabel;
  cutoff.setAttribute("aria-valuetext", cutoffLabel);
  byId("event").textContent = "P(X " + (right ? "≥" : "≤") + " " + cutoffLabel + ")";
  byId("probability").value = probabilityLabel;
  canvas.setAttribute("aria-label", model.name + " probability density. "
    + (right ? "Right" : "Left") + " tail shaded at cutoff " + cutoffLabel + ". Probability " + probabilityLabel + ".");
  draw(model, values, bounds, point, right);
}

function selectDistribution() {
  const model = distributions[distribution.value];
  byId("parameter-two-group").hidden = model.parameters.length < 2;
  for (const [i, [label, min, max, step, value]] of model.parameters.entries()) {
    const parameter = parameters[i];
    configureSlider(parameter, min, max, step);
    parameter.value = String(value);
    byId(parameter.id + "-label").textContent = label;
  }
  update(true);
}

function draw(model, values, [min, max], point, right) {
  const width = canvas.clientWidth;
  const height = canvas.clientHeight;
  const pixelRatio = window.devicePixelRatio || 1;
  if (!width || !height) return;
  canvas.width = Math.round(width * pixelRatio);
  canvas.height = Math.round(height * pixelRatio);
  const ctx = canvas.getContext("2d");
  if (!ctx) return;
  ctx.scale(pixelRatio, pixelRatio);
  const theme = getComputedStyle(canvas);
  const color = name => theme.getPropertyValue(name).trim();

  const density = x => model.pdf(x, ...values);
  const samples = 480;
  const at = i => min + (max - min) * i / samples;
  const singular = !Number.isFinite(density(min));
  let peak = 0;
  for (let i = singular ? 5 : 0; i <= samples; i++) peak = Math.max(peak, density(at(i)));
  const ceiling = peak * 1.12;
  const left = 44, top = 27, bottom = height - 33, edge = width - 14;
  const xPos = x => left + (x - min) / (max - min) * (edge - left);
  const yPos = y => bottom - Math.min(y / ceiling, 1) * (bottom - top);
  ctx.font = "12px system-ui, sans-serif";
  ctx.fillStyle = color("--muted");
  ctx.fillText("Density", left, 14);
  for (let i = 1; i <= 3; i++) {
    const value = ceiling * i / 3;
    const y = yPos(value);
    ctx.strokeStyle = color("--line");
    ctx.beginPath();
    ctx.moveTo(left, y);
    ctx.lineTo(edge, y);
    ctx.stroke();
    ctx.textAlign = "right";
    ctx.fillText(value < .01 ? value.toPrecision(2) : displayNumber.format(value), left - 6, y + 4);
  }

  function trace(from, to) {
    for (let i = 0; i <= samples; i++) {
      const x = from + (to - from) * i / samples;
      ctx.lineTo(xPos(x), yPos(density(x)));
    }
  }

  const from = right ? point : min;
  const to = right ? max : point;
  ctx.beginPath();
  ctx.moveTo(xPos(from), bottom);
  trace(from, to);
  ctx.lineTo(xPos(to), bottom);
  ctx.closePath();
  ctx.fillStyle = color("--plot-fill");
  ctx.fill();

  ctx.beginPath();
  ctx.moveTo(xPos(min), yPos(density(min)));
  trace(min, max);
  ctx.strokeStyle = color("--accent");
  ctx.lineWidth = 2.4;
  ctx.stroke();

  ctx.strokeStyle = color("--muted");
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(left, top);
  ctx.lineTo(left, bottom);
  ctx.lineTo(edge, bottom);
  ctx.stroke();
  const ticks = width < 400 ? 4 : 6;
  ctx.textAlign = "center";
  ctx.fillStyle = color("--muted");
  for (let i = 0; i <= ticks; i++) {
    const value = min + (max - min) * i / ticks;
    const x = xPos(value);
    ctx.fillRect(x, bottom, 1, 4);
    ctx.textAlign = i === ticks ? "right" : "center";
    ctx.fillText(displayNumber.format(value), x, bottom + 19);
  }
  const x = xPos(point);
  ctx.strokeStyle = color("--plot-marker");
  ctx.lineWidth = 1.5;
  ctx.setLineDash([4, 3]);
  ctx.beginPath();
  ctx.moveTo(x, top);
  ctx.lineTo(x, bottom);
  ctx.stroke();
  ctx.setLineDash([]);
  byId("plot-note").textContent = (singular ? "The density rises without bound at zero and is clipped in the plot. " : "")
    + "The probability includes the full tail beyond the displayed range.";
}

distribution.addEventListener("change", selectDistribution);
for (const parameter of parameters) parameter.addEventListener("input", () => update());
cutoff.addEventListener("input", () => update());
tailDirection.addEventListener("change", () => update());
selectDistribution();
new ResizeObserver(() => update()).observe(canvas);
}
