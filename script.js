const W = 51, H = 27, T = 32, TICK = 125;
const EMPTY = 0, DIRT = 1, WALL = 2, CHIP = 3, ROCK = 4, GEM = 5, BOMB = 6, PLAYER = 7, EXIT = 8, ENEMY = 9, BOOM = 10;
const DX = [0, 1, 0, -1], DY = [-1, 0, 1, 0];
const STYLES = ["Mağara", "Odalar", "Şeritler", "Adalar", "Halkalar", "Labirent"];
let g, st, dir, rnd, level = 1, seed, style = -1, px, py, need, got, state, exitPos, tick = 0;
let inMenu = true, active = null; // kayıt sistemi: menü açık mı, hangi oyuncu oynuyor
const run = { gems: 0, kills: 0 }; // bu bölümde toplananlar; bölüm geçilmeden kayda eklenmez
const total = kind => active ? active[kind] + run[kind] : 0;

function mulberry(a) { return () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296 } }
const ri = (a, b) => a + Math.floor(rnd() * (b - a + 1));
const I = (x, y) => y * W + x;
const inside = (x, y) => x > 0 && y > 0 && x < W - 1 && y < H - 1;
function set(x, y, v) { if (inside(x, y)) { g[I(x, y)] = v; st[I(x, y)] = 0 } }

const build = [
    function cave() {
        let m = Array.from({ length: W * H }, () => rnd() < .43 ? 1 : 0);
        for (let n = 0; n < 4; n++)m = m.map((v, i) => { const x = i % W, y = i / W | 0; let c = 0; for (let a = -1; a < 2; a++)for (let b = -1; b < 2; b++)c += inside(x + a, y + b) ? m[I(x + a, y + b)] : 1; return c > 4 ? 1 : 0 });
        m.forEach((v, i) => { if (v) set(i % W, i / W | 0, rnd() < .75 ? WALL : CHIP) });
    },
    function rooms() {
        const xs = [0], ys = [0];
        while (xs.at(-1) < W - 10) xs.push(xs.at(-1) + ri(7, 11));
        while (ys.at(-1) < H - 8) ys.push(ys.at(-1) + ri(5, 8));
        xs.push(W - 1); ys.push(H - 1);
        for (const x of xs) for (let y = 0; y < H; y++)set(x, y, WALL);
        for (const y of ys) for (let x = 0; x < W; x++)set(x, y, WALL);
        for (let i = 1; i < xs.length - 1; i++)for (let j = 0; j < ys.length - 1; j++) { const y = ri(ys[j] + 1, ys[j + 1] - 2); set(xs[i], y, DIRT); set(xs[i], y + 1, DIRT) }
        for (let j = 1; j < ys.length - 1; j++)for (let i = 0; i < xs.length - 1; i++) { const x = ri(xs[i] + 1, xs[i + 1] - 2); set(x, ys[j], DIRT); set(x + 1, ys[j], DIRT) }
    },
    function stripes() {
        for (let y = 4; y < H - 2; y += ri(3, 4)) {
            const m = rnd() < .5 ? WALL : CHIP;
            for (let x = 1; x < W - 1; x++)set(x, y, m);
            for (let k = ri(2, 4); k; k--) { const x = ri(1, W - 4); for (let i = 0; i < 3; i++)set(x + i, y, DIRT) }
        }
    },
    function islands() {
        for (let n = ri(28, 40); n; n--) {
            const x = ri(2, W - 6), y = ri(2, H - 5), w = ri(2, 5), h = ri(1, 3), m = rnd() < .6 ? CHIP : WALL;
            for (let a = 0; a < w; a++)for (let b = 0; b < h; b++)set(x + a, y + b, m);
        }
    },
    function rings() {
        for (let k = 3; k < H / 2 - 1; k += 3) {
            const x0 = k + ri(0, 2), x1 = W - 1 - x0, y0 = k, y1 = H - 1 - k;
            for (let x = x0; x <= x1; x++) { set(x, y0, WALL); set(x, y1, WALL) }
            for (let y = y0; y <= y1; y++) { set(x0, y, CHIP); set(x1, y, CHIP) }
            for (let n = 4; n; n--) { const x = ri(x0 + 1, x1 - 2), y = rnd() < .5 ? y0 : y1; set(x, y, DIRT); set(x + 1, y, DIRT) }
            const sx = rnd() < .5 ? x0 : x1, sy = ri(y0 + 1, y1 - 2); set(sx, sy, DIRT); set(sx, sy + 1, DIRT);
        }
    },
    function maze() {
        for (let y = 4; y < H - 1; y += 4)for (let x = 4; x < W - 1; x += 4) {
            set(x, y, WALL);
            const d = ri(0, 3); for (let i = 1; i <= ri(2, 4); i++)set(x + DX[d] * i, y + DY[d] * i, rnd() < .8 ? WALL : CHIP);
        }
    }
];

let anim = [];
function mark(to, from, dur) { anim[to] = { dx: from % W - to % W, dy: (from / W | 0) - (to / W | 0), t0: performance.now(), dur } }

let ac = null, noiseBuf, muted = false;
try { muted = localStorage.getItem("km-mute") === "1" } catch (e) { }
const sounds = new Set();
function sfx(n) { if (state !== "gen") sounds.add(n) }
function unlock() {
    if (!ac) {
        const A = window.AudioContext || window.webkitAudioContext; if (!A) return;
        ac = new A(); noiseBuf = ac.createBuffer(1, ac.sampleRate, ac.sampleRate);
        const d = noiseBuf.getChannelData(0); for (let i = 0; i < d.length; i++)d[i] = Math.random() * 2 - 1;
    }
    if (ac.state === "suspended") ac.resume();
}
function env(node, vol, at, len) {
    const a = ac.createGain(); a.gain.setValueAtTime(vol, at); a.gain.exponentialRampToValueAtTime(.001, at + len);
    node.connect(a); a.connect(ac.destination);
}
function tone(type, f0, f1, len, vol, delay = 0) {
    const at = ac.currentTime + delay, o = ac.createOscillator(); o.type = type;
    o.frequency.setValueAtTime(f0, at); o.frequency.exponentialRampToValueAtTime(f1, at + len);
    env(o, vol, at, len); o.start(at); o.stop(at + len);
}
function noise(freq, len, vol) {
    const at = ac.currentTime, n = ac.createBufferSource(), f = ac.createBiquadFilter();
    n.buffer = noiseBuf; f.type = "lowpass"; f.frequency.value = freq; n.connect(f);
    env(f, vol, at, len); n.start(at); n.stop(at + len);
}
const SFX = {
    dig: () => noise(2200, .09, .18),
    gem: () => { tone("sine", 1320, 1320, .09, .18); tone("sine", 1980, 1980, .18, .14, .06) },
    land: () => { tone("sine", 120, 45, .14, .45); noise(350, .1, .3) },
    boom: () => { noise(900, .7, .8); tone("sawtooth", 110, 30, .5, .3) },
    open: () => [523, 659, 784].forEach((f, i) => tone("square", f, f, .14, .08, i * .09)),
    win: () => [784, 659, 784, 1047].forEach((f, i) => tone("square", f, f, i < 3 ? .13 : .34, .09, i * .1)),
    badge: () => { [784, 1047, 1319].forEach((f, i) => tone("triangle", f, f, .16, .22, i * .09)); tone("triangle", 1568, 1568, .6, .25, .27); tone("sine", 3136, 3136, .5, .08, .3) },
    die: () => [392, 294, 220, 147].forEach((f, i) => tone("sawtooth", f, f * .9, .22, .1, .15 + i * .14))
};
function flush() { if (ac && !muted) for (const n of sounds) SFX[n](); sounds.clear() }

// Carves one enemy lair at a random spot: a corridor, an L-shaped tunnel or a small room.
// Returns how many enemies moved in (0 if it did not fit).
function nest(pockets, left) {
    const kind = ri(0, 3), x = ri(1, W - 2), y = ri(1, H - 2), cells = [];
    const line = (x, y, d, len) => { for (let k = 0; k < len; k++)cells.push([x + DX[d] * k, y + DY[d] * k, d]) };
    if (kind === 0) line(x, y, 1, ri(6, 12));
    else if (kind === 1) line(x, y, 2, ri(4, 8));
    else if (kind === 2) {
        const d = rnd() < .5 ? 1 : 3, a = ri(4, 7); line(x, y, d, a);
        line(x + DX[d] * (a - 1), y + (rnd() < .5 ? 1 : -1), 0, 1);
        const e = cells[a][1] > y ? 2 : 0; cells[a][2] = e; line(cells[a][0], cells[a][1] + DY[e], e, ri(2, 4));
    } else { const w = ri(4, 6), h = ri(3, 4); for (let b = 0; b < h; b++)line(x, y + b, 1, w) }
    for (const [cx, cy] of cells) {
        if (!inside(cx, cy) || Math.abs(cx - px) + Math.abs(cy - py) < 10) return 0;
        if (g[I(cx, cy)] === WALL || g[I(cx, cy)] === CHIP) return 0;
        // keep a gap between lairs so they stay separate
        for (let a = -1; a <= 1; a++)for (let b = -1; b <= 1; b++)if (pockets.has(I(cx + a, cy + b))) return 0;
    }
    for (const [cx, cy] of cells) { set(cx, cy, EMPTY); pockets.add(I(cx, cy)) }
    for (const [cx, cy] of cells) if (falls(g[I(cx, cy - 1)])) set(cx, cy - 1, DIRT);
    const k = ri(0, cells.length - 1), spots = [cells[k]];
    // now and then two share a lair: side by side, or with one tile between them
    if (left > 1 && rnd() < .25) {
        const other = cells[k + ri(1, 2)];
        if (other) spots.push(other);
    }
    for (const [cx, cy, d] of spots) { set(cx, cy, ENEMY); dir[I(cx, cy)] = rnd() < .5 ? d : (d + 2) % 4 }
    return spots.length;
}

function generate() {
    rnd = mulberry(seed); state = "gen";
    const s = style;
    for (let attempt = 0; attempt < 200; attempt++) {
        g = new Uint8Array(W * H).fill(DIRT); st = new Uint8Array(W * H); dir = new Uint8Array(W * H);
        for (let x = 0; x < W; x++)g[I(x, 0)] = g[I(x, H - 1)] = WALL;
        for (let y = 0; y < H; y++)g[I(0, y)] = g[I(W - 1, y)] = WALL;
        build[s]();
        const free = [];
        for (let i = 0; i < g.length; i++)if (g[i] === DIRT) free.push(i);
        for (let i = free.length - 1; i > 0; i--) { const j = ri(0, i);[free[i], free[j]] = [free[j], free[i]] }
        for (const [v, n] of [[ROCK, ri(40, 125)], [BOMB, ri(7, 19)], [GEM, ri(20, 40)], [EMPTY, Math.round(free.length * ri(5, 10) / 100)]])
            for (let k = 0; k < n && free.length; k++)g[free.pop()] = v;
        px = ri(2, 7); py = ri(2, 5);
        for (let a = -1; a <= 1; a++)for (let b = -1; b <= 1; b++)set(px + a, py + b, DIRT);
        set(px, py, PLAYER);
        state = "gen";
        for (let n = 0; n < 60; n++) { tick++; physics() }
        if (g[I(px, py)] !== PLAYER) continue;
        const pockets = new Set(), total = ri(5, 10);
        let foes = total;
        for (let n = 0; n < 3000 && foes; n++) foes -= nest(pockets, foes);
        for (let n = 0; n < 30; n++) { tick++; physics() }
        if (g[I(px, py)] !== PLAYER) continue;
        const seen = new Map([[I(px, py), 0]]), q = [I(px, py)]; let gems = 0;
        for (let h = 0; h < q.length; h++) {
            const i = q[h];
            for (let d = 0; d < 4; d++) {
                const j = i + DX[d] + DY[d] * W, v = g[j];
                if (!seen.has(j) && !pockets.has(j) && (v === EMPTY || v === DIRT || v === GEM)) { seen.set(j, seen.get(i) + 1); q.push(j); if (v === GEM) gems++ }
            }
        }
        const count = v => g.reduce((n, c) => n + (c === v), 0);
        const within = (v, lo, hi) => { const n = count(v); return n >= lo && n <= hi };
        if (g[q[q.length - 1]] === GEM) continue; // the exit must not swallow a gem
        const need70 = Math.ceil(count(GEM) * 7 / 10);
        if (gems < need70 || q.length < 180 || !within(ENEMY, total, total) || !within(ROCK, 40, 125) || !within(BOMB, 7, 19) || !within(GEM, 20, 40)) continue;
        exitPos = q[q.length - 1]; g[exitPos] = EXIT;
        need = need70;
        return true;
    }
    return false;
}

function start(newMap) {
    if (newMap) {
        let s; do s = Math.floor(Math.random() * 6); while (s === style);
        style = s;
        do seed = Math.random() * 2 ** 31 | 0; while (!generate());
    } else generate();
    anim = []; sounds.clear();
    got = 0; state = "play"; queued = -1;
    pausedAt = 0; pauseLabel();
    run.gems = run.kills = 0; // ölünce ya da harita yeniden başlayınca bu bölümdekiler silinir
    saveProgress();
    drawBadges();
    hud();
}

let pausedAt = 0;
function pauseLabel() { document.getElementById("pause").textContent = pausedAt ? "Devam (P)" : "Duraklat (P)" }
function togglePause() {
    const now = performance.now();
    if (!pausedAt) { pausedAt = now; held.length = 0; queued = -1 }
    else {
        const gap = now - pausedAt; pausedAt = 0;
        for (const a of anim) if (a) a.t0 += gap;
        endAt += gap;
    }
    pauseLabel();
}

function falls(v) { return v === ROCK || v === GEM || v === BOMB }
function round(v) { return v === ROCK || v === GEM || v === BOMB || v === CHIP }

function explode(x, y) {
    sfx("boom");
    const chain = [];
    for (let a = -1; a <= 1; a++)for (let b = -1; b <= 1; b++) {
        const X = x + a, Y = y + b, i = I(X, Y);
        if (!inside(X, Y) || g[i] === EXIT || g[i] === WALL) continue; // metal plakalar yok edilemez
        if (g[i] === PLAYER) die();
        if (!a && !b && g[i] === ENEMY && state !== "gen") addStat("kills");
        if ((a || b) && (g[i] === BOMB || g[i] === ENEMY)) chain.push([X, Y]);
        else { g[i] = BOOM; st[i] = 4; anim[i] = null }
    }
    for (const [X, Y] of chain) if (g[I(X, Y)] !== BOOM) explode(X, Y);
}
function die() { if (state === "play") { sfx("die"); state = "dead"; endAt = performance.now() } }
let endAt = 0;
function selfDestruct() { if (state === "play") explode(px, py) }

function physics() {
    const moved = new Set();
    for (let y = H - 2; y > 0; y--)for (let x = 1; x < W - 1; x++) {
        const i = I(x, y), v = g[i];
        if (v === BOOM) { if (!--st[i]) g[i] = EMPTY; continue }
        if (!falls(v) || moved.has(i)) continue;
        const b = i + W, u = g[b];
        const go = j => { g[j] = v; st[j] = st[i] === 0 ? 1 : 2; g[i] = EMPTY; st[i] = 0; moved.add(j); mark(j, i, TICK) };
        if (u === EMPTY) {
            if (st[i] === 0) st[i] = 1; else { st[i] = 2; go(b) }
            continue;
        }
        if (st[i] === 2) {
            if (u !== EMPTY) sfx("land");
            if (u === PLAYER || u === ENEMY) { explode(x, y + 1); continue }
            if (u === BOMB) { explode(x, y + 1); continue }
            if (v === BOMB) { explode(x, y); continue }
        }
        if (round(u)) {
            let rolled = false;
            for (const s of [-1, 1]) if (g[i + s] === EMPTY && g[b + s] === EMPTY) { st[i] = 1; go(i + s); rolled = true; break }
            if (rolled) continue;
        }
        st[i] = 0;
    }
}

function enemies() {
    const list = [], moved = new Set();
    for (let i = 0; i < g.length; i++)if (g[i] === ENEMY) list.push(i);
    for (const i of list) {
        if (g[i] !== ENEMY || moved.has(i)) continue;
        const d = dir[i], left = (d + 3) % 4, right = (d + 1) % 4, back = (d + 2) % 4;
        const to = k => i + DX[k] + DY[k] * W, at = k => g[to(k)];
        const pick = list => list[Math.random() * list.length | 0];
        const sides = [left, right].filter(k => at(k) === EMPTY);
        // a real side opening (a tunnel mouth), not just more open space
        const openings = sides.filter(k => g[to(k) - DX[d] - DY[d] * W] !== EMPTY);
        let n;
        // Go straight; sometimes turn into a side tunnel. With the player ahead, a side tunnel wins.
        if (at(d) === PLAYER) n = openings.length ? pick(openings) : d;
        else if (at(d) === EMPTY) n = openings.length && Math.random() < .5 ? pick(openings) : d;
        else if (sides.length) n = pick(sides);
        else n = at(back) === EMPTY ? back : [left, right, back].find(k => at(k) === PLAYER);
        if (n === undefined) continue;
        // Only the enemy's real next step can hurt: passing beside the player is safe.
        if (at(n) === PLAYER) { explode(px, py); continue }
        const j = to(n); g[j] = ENEMY; dir[j] = n; g[i] = EMPTY; moved.add(j); mark(j, i, TICK * 2);
    }
}

let pushing = 0, facing = 1;
function movePlayer(d, snap) {
    if (d === 1 || d === 3) facing = d;
    const x = px + DX[d], y = py + DY[d], i = I(x, y), v = g[i], from = I(px, py);
    let go = false;
    if (v === EMPTY) { go = !snap }
    else if (v === DIRT || v === GEM) { if (v === GEM) { got++; addStat("gems"); sfx("gem"); if (got === need) sfx("open") } else sfx("dig"); g[i] = EMPTY; st[i] = 0; go = !snap }
    else if (v === EXIT) {
        if (got >= need && !snap) { g[from] = EMPTY; px = x; py = y; win(); return }
    } else if (v === ENEMY) { die(); explode(x, y); return }
    else if ((v === ROCK || v === BOMB) && !DY[d] && !snap && st[i] === 0 && g[i + DX[d]] === EMPTY) {
        if (++pushing > 1) { g[i + DX[d]] = v; st[i + DX[d]] = 0; mark(i + DX[d], i, TICK); g[i] = EMPTY; go = true; pushing = 0 }
        return go ? step(i, from, x, y) : 0;
    }
    pushing = 0;
    if (go) step(i, from, x, y);
}
function step(i, from, x, y) { g[i] = PLAYER; st[i] = 0; g[from] = EMPTY; mark(i, from, TICK); px = x; py = y }
function win() { if (active) { active.gems += run.gems; active.kills += run.kills } level++; held.length = 0; start(true); camX = camY = 0; acc = 0; last = performance.now(); sfx("win") }

function hud() {
    lv.textContent = level;
    puan.textContent = total("gems") + total("kills") * 10; // kristal 1, düşman 10 puan
    map.textContent = STYLES[style];
    gem.textContent = got + " / " + need + (got >= need ? " · Kapı açıldı." : "");
}

const held = []; let queued = -1, space = false;
function press(d) { if (!held.includes(d)) held.unshift(d); queued = d }
function release(d) { const i = held.indexOf(d); if (i >= 0) held.splice(i, 1) }
const KEYS = { ArrowUp: 0, ArrowRight: 1, ArrowDown: 2, ArrowLeft: 3 };
addEventListener("pointerdown", unlock);
addEventListener("keydown", e => {
    unlock();
    if (inMenu) { // menüde yalnızca M ve ESC oyuna döndürür (nickname yazarken M harftir)
        if (active && !e.repeat && (e.code === "Escape" || (e.code === "KeyM" && e.target.id !== "nick"))) { e.preventDefault(); play(active) }
        return;
    }
    if (e.code in KEYS) { e.preventDefault(); if (!e.repeat) press(KEYS[e.code]) }
    else if (e.code === "Space") { e.preventDefault(); space = true }
    else if (e.code === "KeyP") { if (!e.repeat) togglePause() }
    else if (e.code === "KeyR") start(false);
    else if (e.code === "KeyN") start(true);
    else if (e.code === "Escape") { e.preventDefault(); if (!e.repeat && !pausedAt) selfDestruct() }
    else if (e.code === "KeyM") { if (!e.repeat) openMenu() }
    else if (e.code === "KeyS") { if (!e.repeat) toggleMute() }
});
addEventListener("keyup", e => { if (e.code in KEYS) release(KEYS[e.code]); if (e.code === "Space") space = false });
addEventListener("blur", () => { held.length = 0; space = false });
for (const b of document.querySelectorAll("[data-d]")) {
    b.onpointerdown = e => { e.preventDefault(); press(+b.dataset.d) };
    b.onpointerup = b.onpointerleave = b.onpointercancel = () => release(+b.dataset.d);
}
const soundBtn = document.getElementById("sound");
function soundLabel() { soundBtn.textContent = muted ? "Ses: kapalı (S)" : "Ses: açık (S)" }
function toggleMute() { muted = !muted; try { localStorage.setItem("km-mute", muted ? "1" : "0") } catch (e) { } soundLabel() }
soundBtn.onclick = () => { soundBtn.blur(); toggleMute() }; soundLabel();
snap.onclick = () => { space = !space; snap.classList.toggle("on", space) };
document.getElementById("new").onclick = e => { e.target.blur(); start(true) };
document.getElementById("boom").onclick = e => { e.target.blur(); if (!pausedAt) selfDestruct() };
document.getElementById("pause").onclick = e => { e.target.blur(); togglePause() };

const cv = document.getElementById("c"), ctx = cv.getContext("2d");
const S = 2;
let camX = 0, camY = 0, vw = 30, vh = 18;
// Fixed-size game window; the camera scrolls over the rest of the map.
// It only gets smaller if the browser window cannot hold it. Tiles keep their size.
const VIEW_W = 1394, VIEW_H = 738, TILE_PX = 41; // 34 x 18 tiles
function resize() {
    const small = innerWidth < 600;
    const parts = ["hud", "wrap", "help", "pad"].map(id => document.getElementById(id));
    const set = w => parts.forEach(p => p.style.maxWidth = w);
    if (small) { set(""); vw = 15; vh = 13; cv.width = vw * T * S; cv.height = vh * T * S; return }
    const wide = Math.min(VIEW_W, innerWidth - 24);
    set(wide + 4 + "px");
    const others = [parts[0], parts[2], parts[3]].reduce((n, p) => n + (p.offsetHeight ? p.offsetHeight + 8 : 0), 0);
    const high = Math.min(VIEW_H, Math.max(200, innerHeight - others - 24));
    vw = wide / TILE_PX; vh = high / TILE_PX;
    cv.width = Math.round(vw * T * S); cv.height = Math.round(vh * T * S);
}
addEventListener("resize", resize); resize();

function poly(c, p, col) { c.fillStyle = col; c.beginPath(); p.forEach(([a, b], i) => i ? c.lineTo(a, b) : c.moveTo(a, b)); c.fill() }
function circle(c, col, x, y, r) { c.fillStyle = col; c.beginPath(); c.arc(x, y, r, 0, 7); c.fill() }
function box(c, col, x, y, w, h) { c.fillStyle = col; c.fillRect(x, y, w, h) }
function rbox(c, col, x, y, w, h, r) { c.fillStyle = col; c.beginPath(); c.roundRect ? c.roundRect(x, y, w, h, r) : c.rect(x, y, w, h); c.fill() }
function linear(c, x0, y0, x1, y1, ...cols) { const g = c.createLinearGradient(x0, y0, x1, y1); cols.forEach((k, i) => g.addColorStop(i / (cols.length - 1), k)); return g }
function radial(c, x, y, r, ...cols) { const g = c.createRadialGradient(x - r * .35, y - r * .4, r * .05, x, y, r); cols.forEach((k, i) => g.addColorStop(i / (cols.length - 1), k)); return g }
function sprite(paint) {
    const s = document.createElement("canvas"); s.width = s.height = T * S;
    const c = s.getContext("2d"); c.scale(S, S); paint(c); return s;
}

const deco = mulberry(99);
const speckle = (c, n, cols, min, max) => { for (let k = 0; k < n; k++)circle(c, cols[k % cols.length], 2 + deco() * 28, 2 + deco() * 28, min + deco() * (max - min)) };
const many = fn => Array.from({ length: 4 }, () => sprite(fn));
const floor = many(c => { box(c, "#120e12", 0, 0, 32, 32); speckle(c, 9, ["#1d171b", "#0b080b"], .6, 2) });
const dirt = many(c => { box(c, "#5a3d28", 0, 0, 32, 32); speckle(c, 26, ["#72503300", "#754f32", "#452d1d", "#8a6440"], .6, 2.6); speckle(c, 3, ["#a88a68"], .8, 1.6) });

const wall = sprite(c => {
    box(c, linear(c, 0, 0, 32, 32, "#8b9bb4", "#55657e", "#303b4f"), 0, 0, 32, 32);
    poly(c, [[0, 0], [32, 0], [28, 4], [4, 4], [4, 28], [0, 32]], "#b4c3d9");
    poly(c, [[32, 0], [32, 32], [0, 32], [4, 28], [28, 28], [28, 4]], "#222b3b");
    box(c, linear(c, 4, 4, 28, 28, "#6f8099", "#46546c"), 4, 4, 24, 24);
    for (const x of [8, 24]) for (const y of [8, 24]) { circle(c, "#222b3b", x + .5, y + .8, 2.2); circle(c, "#c6d3e6", x, y, 1.6) }
});
const chip = sprite(c => {
    // rounded cut stone: the soft corners show why things roll off it
    rbox(c, "#050705", .5, .5, 31, 31, 8);
    rbox(c, linear(c, 4, 2, 28, 30, "#4a5440", "#2e3729", "#181e17"), 2, 2, 28, 28, 7);
    rbox(c, linear(c, 6, 5, 26, 27, "#333c2d", "#20271d"), 5, 5, 22, 22, 5);
    speckle(c, 16, ["#0002", "#fff2", "#0003"], .5, 1.4);
    speckle(c, 7, ["#6f7d4488", "#56663588"], 1, 2.4); // moss
    c.lineCap = "round"; c.lineWidth = 1.2;
    c.strokeStyle = "#0d110c"; c.beginPath(); c.moveTo(5, 18); c.lineTo(11, 16); c.lineTo(15, 19); c.moveTo(22, 5); c.lineTo(20, 10); c.lineTo(23, 13); c.stroke();
    c.strokeStyle = "#8d9a7666"; c.beginPath(); c.moveTo(9, 3.5); c.lineTo(22, 3.5); c.moveTo(3.5, 9); c.lineTo(3.5, 20); c.stroke();
});
const rock = sprite(c => {
    circle(c, radial(c, 16, 16, 15.5, "#e8e2d8", "#9a928a", "#3d3835"), 16, 16, 15);
    c.save(); c.beginPath(); c.arc(16, 16, 14, 0, 7); c.clip();
    speckle(c, 14, ["#0003", "#fff2"], .6, 2);
    c.strokeStyle = "#4a443f"; c.lineWidth = 1.1; c.beginPath(); c.moveTo(18, 6); c.lineTo(21, 12); c.lineTo(19, 16); c.moveTo(21, 12); c.lineTo(27, 14); c.moveTo(7, 22); c.lineTo(12, 23); c.lineTo(14, 27); c.stroke();
    c.restore();
});
const gemSprite = sprite(c => {
    const top = [16, 2], l = [3, 12], r = [29, 12], a = [10, 11], b = [22, 11], bot = [16, 30];
    poly(c, [top, a, l], "#7ff7e6"); poly(c, [top, b, a], "#c9fff6"); poly(c, [top, r, b], "#3fd9c4");
    poly(c, [l, a, bot], "#22b8a8"); poly(c, [a, b, bot], linear(c, 10, 11, 22, 30, "#8dfdec", "#14907f")); poly(c, [b, r, bot], "#0d6f68");
    c.strokeStyle = "#d8fffa88"; c.lineWidth = .8; c.beginPath(); c.moveTo(...l); c.lineTo(...a); c.lineTo(...b); c.lineTo(...r); c.moveTo(...a); c.lineTo(...top); c.lineTo(...b); c.stroke();
});
const bomb = sprite(c => {
    rbox(c, linear(c, 11, 0, 21, 0, "#777e8c", "#2b2f38"), 11, 2, 10, 9, 2);
    circle(c, radial(c, 16, 18, 13, "#ff9a9a", "#d2323f", "#5c0c16"), 16, 18, 13);
    box(c, "#0004", 4, 17, 24, 3); circle(c, "#fff9", 11, 12, 2.5);
});

function glow(x, y, r, col) { const g = ctx.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, col); g.addColorStop(1, "#0000"); ctx.fillStyle = g; ctx.fillRect(x - r, y - r, r * 2, r * 2) }

// Kapı: taş kemer; kapalıyken kırmızı kanatlar, açıkken mavi geçit
const arch = (c, x, y, w, h) => { c.beginPath(); c.moveTo(x, y + h); c.lineTo(x, y + w / 2); c.arc(x + w / 2, y + w / 2, w / 2, Math.PI, 0); c.lineTo(x + w, y + h); c.closePath() };
const doorFrame = sprite(c => {
    arch(c, 1, 0, 30, 32); c.fillStyle = linear(c, 0, 0, 32, 32, "#aab8ce", "#67768f", "#333e52"); c.fill();
    arch(c, 5, 4, 22, 28); c.fillStyle = "#0b0f18"; c.fill();
    c.strokeStyle = "#2a3344"; c.lineWidth = .9; c.beginPath();
    for (const [a, b, d, e] of [[1, 16, 5, 16], [27, 16, 31, 16], [1, 24, 5, 24], [27, 24, 31, 24], [6, 4.5, 9, 8], [26, 4.5, 23, 8]]) { c.moveTo(a, b); c.lineTo(d, e) }
    c.stroke();
    poly(c, [[13, 0], [19, 0], [18, 5], [14, 5]], "#c9d6ea");
    box(c, "#8b9bb4", 3, 30, 26, 2);
});
function drawDoor(X, Y, open, t) {
    const c = ctx, cx = X + 16;
    c.drawImage(floor[0], X, Y, T, T);
    if (open) glow(cx, Y + 17, 30 + Math.sin(t / 220) * 5, "#3fa9ff77");
    c.drawImage(doorFrame, X, Y, T, T);
    c.save(); arch(c, X + 6, Y + 5, 20, 25); c.clip();
    if (open) {
        const p = c.createRadialGradient(cx, Y + 19, 1, cx, Y + 19, 15);
        p.addColorStop(0, "#f2fdff"); p.addColorStop(.3, "#7fd8ff"); p.addColorStop(.65, "#2476e8"); p.addColorStop(1, "#0a1f66");
        c.fillStyle = p; c.fillRect(X + 6, Y + 5, 20, 25);
        c.strokeStyle = "#cdefffaa"; c.lineWidth = 1.2; c.lineCap = "round";
        for (let k = 0; k < 3; k++) { const a = t / 300 + k * 2.09; c.beginPath(); c.arc(cx, Y + 19, 3.5 + k * 2.4, a, a + 1.8); c.stroke() }
        for (let k = 0; k < 4; k++) { const q = (t / 900 + k / 4) % 1; circle(c, "#fff", X + 9 + k * 4.6, Y + 29 - q * 20, 1.1 * (1 - q)) }
    } else {
        box(c, linear(c, X + 6, Y, X + 26, Y, "#c23a45", "#8e1f2c", "#5c0f1a"), X + 6, Y + 5, 20, 25);
        for (const x of [11, 21]) box(c, "#0003", X + x, Y + 5, 1, 25);
        box(c, "#2a060b", cx - .6, Y + 5, 1.2, 25);
        for (const y of [13, 25]) {
            box(c, "#3b4252", X + 6, Y + y, 20, 2.4);
            for (const x of [8.5, 13, 19, 23.5]) circle(c, "#c6d3e6", X + x, Y + y + 1.2, .8);
        }
        circle(c, "#f2b63c", cx, Y + 19.5, 3.6); circle(c, "#2a060b", cx, Y + 18.8, 1.2); box(c, "#2a060b", cx - .6, Y + 19, 1.2, 2.6);
    }
    c.restore();
    circle(c, open ? "#8fe0ff" : "#ff5a66", cx, Y + 2.6, 1.6);
}

function tile(v, X, Y, i, t, moving) {
    const c = ctx, cx = X + 16, cy = Y + 16, put = s => c.drawImage(s, X, Y, T, T);
    if (v === DIRT) put(dirt[(i * 7 + (i / W | 0)) % 4]);
    else if (v === WALL) put(wall);
    else if (v === CHIP) put(chip);
    else if (v === ROCK) {
        const a = anim[i];
        if (moving && a && a.dx) { c.save(); c.translate(cx, cy); c.rotate(a.dx * (1 - moving) * Math.PI / 2); c.drawImage(rock, -16, -16, T, T); c.restore() }
        else put(rock);
    } else if (v === GEM) {
        glow(cx, cy, 20, "#2fe8cc33"); put(gemSprite);
        const p = (t / 90 + i * 13) % 34;
        if (p < 6) { const s = Math.sin(p / 6 * Math.PI) * 6; box(c, "#fff", cx - 5 - s, cy - 7, s * 2, 1); box(c, "#fff", cx - 5, cy - 7 - s, 1, s * 2) }
    } else if (v === BOMB) {
        put(bomb);
        const f = 2 + Math.random() * 1.5; glow(cx + 6, Y + 3, 8, "#ffb52ecc"); circle(c, "#fff3b0", cx + 6, Y + 3, f * .7);
    } else if (v === PLAYER) {
        const step = moving ? Math.sin(moving * Math.PI * 2) * 2.5 : 0, f = facing === 3 ? -1 : 1;
        glow(cx, cy, 30, "#ffd27022");
        rbox(c, "#232a38", X + 9 + step, Y + 25, 6, 7, 2); rbox(c, "#232a38", X + 17 - step, Y + 25, 6, 7, 2);
        rbox(c, linear(c, X + 7, Y + 17, X + 25, Y + 28, "#ffab45", "#c25a12"), X + 8, Y + 17, 16, 11, 4);
        box(c, "#4a3020", X + 8, Y + 24, 16, 2);
        circle(c, "#f6cfa6", cx, Y + 13, 7.5);
        circle(c, "#fff", cx + f * 2 - 2.5, Y + 13, 2); circle(c, "#fff", cx + f * 2 + 2.5, Y + 13, 2);
        circle(c, "#1a1a22", cx + f * 3 - 2.5, Y + 13, 1.1); circle(c, "#1a1a22", cx + f * 3 + 2.5, Y + 13, 1.1);
        c.fillStyle = linear(c, X, Y + 1, X, Y + 11, "#fff08a", "#e8a500"); c.beginPath(); c.arc(cx, Y + 10, 9, Math.PI, 0); c.fill();
        rbox(c, "#c98a00", X + 5, Y + 8.5, 22, 3, 1.5);
        glow(cx + f * 8, Y + 6, 9, "#fffbe0cc"); circle(c, "#fff", cx + f * 5, Y + 6, 2.2);
    } else if (v === EXIT) {
        drawDoor(X, Y, got >= need, t);
    } else if (v === ENEMY) {
        const a = t / 170; glow(cx, cy, 24, "#d65cff55");
        for (let k = 0; k < 4; k++) { const q = a + k * Math.PI / 2; poly(c, [[cx, cy], [cx + Math.cos(q) * 16, cy + Math.sin(q) * 16], [cx + Math.cos(q + 1) * 9, cy + Math.sin(q + 1) * 9]], k % 2 ? "#e58bff" : "#b33be0") }
        circle(c, radial(c, cx, cy, 9, "#9a48bd", "#2b0a3a"), cx, cy, 9);
    }
}

function offset(i, now) {
    const a = anim[i]; if (!a) return [0, 0, 0];
    const p = (now - a.t0) / a.dur;
    if (p >= 1) return [0, 0, 0];
    const q = 1 - Math.max(0, p);
    return [a.dx * T * q, a.dy * T * q, Math.max(.01, p)];
}

function draw(t) {
    const now = pausedAt || performance.now();
    const clamp = (v, m) => Math.max(0, Math.min(m, v));
    const [ax, ay] = g[I(px, py)] === PLAYER ? offset(I(px, py), now) : [0, 0];
    const tx = clamp(px * T + ax - (vw / 2 - .5) * T, (W - vw) * T), ty = clamp(py * T + ay - (vh / 2 - .5) * T, (H - vh) * T);
    camX += (tx - camX) * .18; camY += (ty - camY) * .18;
    const ox = Math.round(camX * S) / S, oy = Math.round(camY * S) / S;
    ctx.setTransform(S, 0, 0, S, 0, 0);
    const x0 = ox / T | 0, y0 = oy / T | 0, x1 = Math.min(W, x0 + vw + 2), y1 = Math.min(H, y0 + vh + 2);
    for (let y = y0; y < y1; y++)for (let x = x0; x < x1; x++)ctx.drawImage(floor[(x * 5 + y * 3) % 4], x * T - ox, y * T - oy, T, T);
    const booms = [];
    for (let y = Math.max(0, y0 - 1); y < y1; y++)for (let x = Math.max(0, x0 - 1); x < x1; x++) {
        const i = I(x, y), v = g[i];
        if (v === EMPTY) continue;
        if (v === BOOM) { booms.push([x * T - ox + 16, y * T - oy + 16, st[i], i]); continue }
        const [dx, dy, p] = offset(i, now);
        tile(v, x * T - ox + dx, y * T - oy + dy, i, t, p);
    }
    ctx.globalCompositeOperation = "lighter";
    for (const [x, y, life, i] of booms) {
        glow(x, y, 14 + life * 6, "#ff6a1acc"); glow(x, y, 6 + life * 3, "#fff0a0");
        for (let k = 0; k < 5; k++) { const q = k * 1.26 + i, d = (5 - life) * 6; circle(ctx, "#ffb03a", x + Math.cos(q) * d, y + Math.sin(q) * d, life * .6) }
    }
    ctx.globalCompositeOperation = "source-over";
    if (pausedAt) {
        box(ctx, "#000a", 0, 0, vw * T, vh * T);
        ctx.fillStyle = "#fff"; ctx.font = "bold 40px system-ui, sans-serif"; ctx.textAlign = "center"; ctx.textBaseline = "middle";
        ctx.fillText("Duraklatıldı", vw * T / 2, vh * T / 2);
    }
}

let last = performance.now(), acc = 0;
function loop(t) {
    if (inMenu) { last = t; requestAnimationFrame(loop); return }
    const dt = Math.min(t - last, 500); last = t; if (!pausedAt) acc += dt;
    while (!pausedAt && acc >= TICK) {
        acc -= TICK;
        tick++;
        if (state === "play") {
            const d = queued >= 0 ? queued : held.length ? held[0] : -1; queued = -1;
            if (d >= 0) movePlayer(d, space); else pushing = 0;
        }
        physics(); if (tick % 2 === 0) enemies();
        hud();
    }
    if (!pausedAt && state === "dead" && t - endAt > 1200) { held.length = 0; start(false) }
    flush();
    draw(pausedAt || t);
    requestAnimationFrame(loop);
}
// ---------- Başarımlar ----------
const GOALS = { gems: [50, 100, 250, 500, 1000, 5000, 10000], kills: [10, 25, 50, 100, 250, 500, 1000] };
const BADGE = {
    gems: { name: "Kristal başarımı", color: "#5ff0d0", paint: c => c.drawImage(gemSprite, 0, 0, 32, 32) },
    kills: {
        name: "Düşman başarımı", color: "#d65cff", paint: c => {
            for (let k = 0; k < 4; k++) { const q = .4 + k * Math.PI / 2; poly(c, [[16, 16], [16 + Math.cos(q) * 16, 16 + Math.sin(q) * 16], [16 + Math.cos(q + 1) * 9, 16 + Math.sin(q + 1) * 9]], k % 2 ? "#e58bff" : "#b33be0") }
            circle(c, radial(c, 16, 16, 9, "#9a48bd", "#2b0a3a"), 16, 16, 9);
        }
    }
};
const shown = {};
function drawBadge(kind) {
    const level_ = GOALS[kind].filter(n => total(kind) >= n).pop() || 0;
    if (shown[kind] === level_) return;
    shown[kind] = level_;
    const el = document.getElementById("badge-" + kind), c = el.getContext("2d"), b = BADGE[kind];
    c.setTransform(S, 0, 0, S, 0, 0); c.clearRect(0, 0, 52, 52);
    c.globalAlpha = level_ ? 1 : .3;
    rbox(c, "#1c2430", 1, 1, 50, 50, 9);
    c.strokeStyle = level_ ? b.color : "#3a475a"; c.lineWidth = 2; c.stroke();
    c.save(); c.translate(13, 4); c.scale(.81, .81); b.paint(c); c.restore();
    c.fillStyle = "#fff"; c.font = "bold 12px system-ui, sans-serif"; c.textAlign = "center"; c.fillText(level_, 26, 44);
    el.setAttribute("aria-label", b.name + ": " + level_);
}
function drawBadges() { drawBadge("gems"); drawBadge("kills") }

function addStat(kind) {
    if (!active) return;
    run[kind]++;
    if (GOALS[kind].includes(total(kind))) {
        sfx("badge");
        drawBadge(kind);
    }
}

// ---------- Kayıt sistemi ----------
const SAVE_KEY = "km-saves";
const el = id => document.getElementById(id);
const sameName = (a, b) => a.toLocaleLowerCase("tr") === b.toLocaleLowerCase("tr");
const isCount = n => Number.isSafeInteger(n) && n >= 0;
function validPlayer(p) {
    return p && typeof p.name === "string" && p.name.length > 0 && p.name.length <= 20 && !/\s/.test(p.name)
        && isCount(p.level) && p.level >= 1 && isCount(p.seed) && p.seed < 2 ** 31
        && isCount(p.style) && p.style < STYLES.length && isCount(p.gems) && isCount(p.kills);
}
function readSaves() {
    let raw = null;
    try {
        raw = localStorage.getItem(SAVE_KEY);
        return raw ? JSON.parse(raw).filter(validPlayer) : [];
    } catch (e) {
        try { if (raw) localStorage.setItem(SAVE_KEY + "-bozuk", raw) } catch (e2) { }
        return [];
    }
}
const players = readSaves();
let saveFailed = false;
function persist() {
    try { localStorage.setItem(SAVE_KEY, JSON.stringify(players)); saveFailed = false }
    catch (e) { saveFailed = true }
}
function saveProgress() {
    if (!active) return;
    active.level = level; active.style = style; active.seed = seed;
    persist();
}

function message(text) { el("menu-msg").textContent = text }
function view(id) {
    for (const v of ["menu-main", "menu-new", "menu-saved"]) el(v).hidden = v !== id;
    message(saveFailed ? "Uyarı: tarayıcı kayda izin vermiyor. Kaydı indirmeyi unutmayın." : "");
}
function openMenu() {
    if (!pausedAt) togglePause();
    inMenu = true; space = false; el("snap").classList.remove("on");
    el("menu").hidden = false; view("menu-main");
}
function closeMenu() {
    inMenu = false; el("menu").hidden = true;
    if (document.activeElement) document.activeElement.blur();
    last = performance.now(); acc = 0;
}
function play(p) {
    // Menüden aynı oyuncuyla dönülüyorsa oyun kaldığı andan sürer
    if (p === active) { closeMenu(); togglePause(); return }
    active = p; level = p.level; style = p.style; seed = p.seed;
    held.length = 0; camX = camY = 0;
    closeMenu();
    if (style < 0 || !generate()) start(true); else start(false);
    drawBadges();
}

el("m-new").onclick = () => { view("menu-new"); el("nick").value = ""; el("nick").focus() };
el("nick").oninput = () => {
    const box = el("nick"), clean = box.value.replace(/\s/g, "");
    if (clean !== box.value) { box.value = clean; message("Nickname boşluk içeremez.") } else message("");
};
el("menu-new").onsubmit = e => {
    e.preventDefault();
    const name = el("nick").value;
    if (!name || /\s/.test(name)) return message("Boşluksuz bir nickname yazın.");
    if (players.some(p => sameName(p.name, name))) return message("Bu nickname kayıtlı. Kayıtlı Oyun'dan devam edin.");
    const p = { name, level: 1, seed: 0, style: -1, gems: 0, kills: 0 };
    players.push(p);
    active = p; level = 1; style = -1; held.length = 0; camX = camY = 0;
    closeMenu();
    start(true);
    drawBadges();
};
el("m-saved").onclick = () => {
    view("menu-saved");
    el("save-list").replaceChildren(...players.map(p => {
        const b = document.createElement("button");
        b.textContent = p.name + " · Bölüm " + p.level;
        b.onclick = () => play(p);
        return b;
    }));
    if (!players.length) message("Henüz kayıt yok.");
};
el("m-download").onclick = () => {
    if (!players.length) return message("İndirilecek kayıt yok.");
    const blob = new Blob([JSON.stringify({ game: "crystal-mine", players }, null, 2)], { type: "application/json" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob); a.download = "kayit.json"; a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
    message("Kayıt dosyası indirildi: kayit.json");
};
el("m-upload").onclick = () => el("save-file").click();
el("save-file").onchange = async () => {
    const file = el("save-file").files[0];
    el("save-file").value = "";
    if (!file) return;
    try {
        const data = JSON.parse(await file.text());
        const list = data.game === "crystal-mine" && data.players.filter(validPlayer);
        if (!list || !list.length) throw 0;
        // Dosyadaki isimler güncellenir, diğer kayıtlar olduğu gibi kalır
        for (const p of list) {
            const i = players.findIndex(q => sameName(q.name, p.name));
            if (i < 0) players.push(p); else players[i] = p;
        }
        active = null; delete shown.gems; delete shown.kills; drawBadges();
        persist();
        message(list.length + " kayıt yüklendi. Kayıtlı Oyun'dan devam edebilirsiniz.");
    } catch (e) {
        message("Bu dosya geçerli bir kayıt dosyası değil.");
    }
};
for (const b of document.querySelectorAll(".back")) b.onclick = () => view("menu-main");
el("menu-btn").onclick = e => { e.target.blur(); openMenu() };

drawBadges();
resize();
view("menu-main");
requestAnimationFrame(loop);
