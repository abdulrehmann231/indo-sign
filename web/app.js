/* BISINDO Trans demo — browser side.
 *
 * MediaPipe Hands gives 21 landmarks per detected hand. We derive which
 * fingers are extended, turn that into a "finger code", and map the code to a
 * demo gloss. Holding a shape steady commits the gloss to the sequence, which
 * is then sent to the Python backend (real bisindo-trans) for translation.
 */

// finger code = [thumb, index, middle, ring, pinky] booleans -> gloss
const GESTURES = [
  { code: "01000", gloss: "SAYA",         desc: "index up" },
  { code: "01100", gloss: "KAMU",         desc: "index + middle (V)" },
  { code: "00000", gloss: "MAKAN",        desc: "fist" },
  { code: "11111", gloss: "HALO",         desc: "open hand" },
  { code: "10000", gloss: "YA",           desc: "thumb up" },
  { code: "00001", gloss: "TIDAK",        desc: "pinky only" },
  { code: "01001", gloss: "MINUM",        desc: "index + pinky" },
  { code: "11001", gloss: "SUKA",         desc: "thumb + index + pinky" },
  { code: "01110", gloss: "TERIMA KASIH", desc: "three fingers" },
  { code: "11000", gloss: "MAU",          desc: "thumb + index (L)" },
  { code: "01111", gloss: "PERGI",        desc: "four fingers" },
  { code: "10001", gloss: "SEKOLAH",      desc: "thumb + pinky" },
];
const CODE_TO_GLOSS = Object.fromEntries(GESTURES.map((g) => [g.code, g.gloss]));

// palette words to tap (glosses fed straight to bisindo-trans)
const PALETTE = [
  "SAYA","KAMU","NAMA","SIAPA","APA","MAKAN","MINUM","NASI","AIR",
  "MAU","PERGI","SEKOLAH","RUMAH","SUKA","BELAJAR","TIDUR","SENANG",
  "SEDIH","IBU","BAPAK","TERIMA KASIH","SELAMAT PAGI","HALO","YA","TIDAK",
];

const HOLD_MS = 900; // steady time to commit a gloss

let glosses = [];
let camera = null;
let running = false;

// steadiness tracking
let currentGesture = null;
let gestureSince = 0;
let lastCommitted = null;

const $ = (id) => document.getElementById(id);
const video = $("video");
const overlay = $("overlay");
const octx = overlay.getContext("2d");

/* ---------- gesture math ---------- */
function fingersUp(lm, handedness) {
  // lm: 21 landmarks {x,y,z} normalized. y grows downward.
  const up = [];

  // Thumb: compare tip(4) to IP(3) on x, direction depends on hand.
  // In the mirrored view handedness label is already for the real hand.
  const isRight = handedness === "Right";
  up.push(isRight ? lm[4].x < lm[3].x : lm[4].x > lm[3].x);

  // Other fingers: tip above PIP (smaller y) => extended
  const pairs = [
    [8, 6],
    [12, 10],
    [16, 14],
    [20, 18],
  ];
  for (const [tip, pip] of pairs) up.push(lm[tip].y < lm[pip].y - 0.02);

  return up.map((b) => (b ? "1" : "0")).join("");
}

/* ---------- MediaPipe wiring ---------- */
const hands = new Hands({
  locateFile: (f) =>
    `https://cdn.jsdelivr.net/npm/@mediapipe/hands@0.4.1675469240/${f}`,
});
hands.setOptions({
  maxNumHands: 1,
  modelComplexity: 1,
  minDetectionConfidence: 0.7,
  minTrackingConfidence: 0.6,
});
hands.onResults(onResults);

function onResults(res) {
  octx.save();
  octx.clearRect(0, 0, overlay.width, overlay.height);

  let code = null;
  if (res.multiHandLandmarks && res.multiHandLandmarks.length) {
    const lm = res.multiHandLandmarks[0];
    const label = res.multiHandedness?.[0]?.label || "Right";

    if (window.drawConnectors && window.HAND_CONNECTIONS) {
      drawConnectors(octx, lm, HAND_CONNECTIONS, { color: "#34d399", lineWidth: 3 });
      drawLandmarks(octx, lm, { color: "#6c8cff", lineWidth: 1, radius: 3 });
    }
    code = fingersUp(lm, label);
  }
  octx.restore();

  updateRecognition(code);
}

function updateRecognition(code) {
  const gloss = code ? CODE_TO_GLOSS[code] : null;
  $("fingerCode").textContent = code
    ? code.replace(/1/g, "●").replace(/0/g, "·")
    : "·····";
  $("detected").textContent = gloss || (code ? "unknown shape" : "—");

  const now = performance.now();

  if (gloss && gloss === currentGesture) {
    // still holding same gloss
    const held = now - gestureSince;
    const pct = Math.min(100, (held / HOLD_MS) * 100);
    $("holdFill").style.width = pct + "%";
    if (held >= HOLD_MS && gloss !== lastCommitted) {
      addGloss(gloss);
      lastCommitted = gloss;
      gestureSince = now + 400; // small cooldown before re-committing
    }
  } else {
    currentGesture = gloss;
    gestureSince = now;
    $("holdFill").style.width = "0%";
    if (!gloss) lastCommitted = null; // hand left / changed -> allow re-add later
  }
}

/* ---------- gloss list ---------- */
function renderGlosses() {
  const el = $("glossList");
  if (!glosses.length) {
    el.innerHTML = '<em class="ph">Sign or tap a word below…</em>';
    return;
  }
  el.innerHTML = "";
  glosses.forEach((g) => {
    const s = document.createElement("span");
    s.className = "chip";
    s.textContent = g;
    el.appendChild(s);
  });
}
function addGloss(g) {
  glosses.push(g);
  renderGlosses();
}

/* ---------- camera control ---------- */
async function startCamera() {
  try {
    overlay.width = 640;
    overlay.height = 480;
    camera = new Camera(video, {
      onFrame: async () => {
        await hands.send({ image: video });
      },
      width: 640,
      height: 480,
    });
    await camera.start();
    running = true;
    $("camStatus").textContent = "● Live";
    $("startBtn").disabled = true;
    $("stopBtn").disabled = false;
  } catch (e) {
    $("camStatus").textContent = "Camera error";
    alert(
      "Could not start the camera: " +
        e.message +
        "\n\nAllow camera access, and make sure you opened the page over https."
    );
  }
}
function stopCamera() {
  if (camera) camera.stop();
  running = false;
  $("camStatus").textContent = "Camera off";
  $("startBtn").disabled = false;
  $("stopBtn").disabled = true;
  octx.clearRect(0, 0, overlay.width, overlay.height);
  $("holdFill").style.width = "0%";
}

/* ---------- translate ---------- */
async function translate() {
  if (!glosses.length) {
    $("note").textContent = "Add some glosses first (sign or tap words).";
    return;
  }
  $("note").textContent = "Translating…";
  $("outId").textContent = "…";
  $("outEn").textContent = "…";
  try {
    const r = await fetch("/api/translate", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ glosses, method: $("method").value }),
    });
    const data = await r.json();
    if (data.error) throw new Error(data.error);
    $("outId").textContent = data.indonesian || "—";
    $("outEn").textContent = data.english || "—";
    $("note").textContent = data.unknown && data.unknown.length
      ? "Note: no English dictionary entry for: " + data.unknown.join(", ")
      : "";
  } catch (e) {
    $("note").textContent = "Error: " + e.message;
  }
}

/* ---------- build static UI ---------- */
function buildPalette() {
  const box = $("paletteBtns");
  PALETTE.forEach((w) => {
    const b = document.createElement("button");
    b.textContent = w;
    b.onclick = () => addGloss(w);
    box.appendChild(b);
  });
}
function buildLegend() {
  const grid = $("legendGrid");
  GESTURES.forEach((g) => {
    const d = document.createElement("div");
    d.className = "legend-item";
    d.innerHTML = `<b>${g.gloss}</b><br><span class="g">${g.desc}</span>`;
    grid.appendChild(d);
  });
}

/* ---------- events ---------- */
$("startBtn").onclick = startCamera;
$("stopBtn").onclick = stopCamera;
$("translateBtn").onclick = translate;
$("clearBtn").onclick = () => {
  glosses = [];
  renderGlosses();
  $("outId").textContent = "—";
  $("outEn").textContent = "—";
  $("note").textContent = "";
};
$("undoBtn").onclick = () => {
  glosses.pop();
  renderGlosses();
};

buildPalette();
buildLegend();
renderGlosses();
