/* The moving board behind the title: sources feed one engine, which turns loose bits into even rows and sends them to storage. */
/* ---- The stage: two sharp canvases (the board that stands still, the bits that move) and a clock that stops when it should.
      stage({ warm, build(w, h, keep, phone, left), still(ctx), step(dt), draw(ctx) })
      keep are the areas that must stay empty, first the one round the words, then the links; left is where the pane of glass begins; warm is how many seconds the board has already been running when the page opens */
function stage(o) {
    const cv = document.querySelector(".hero canvas"), g = cv.getContext("2d"), back = cv.cloneNode(), bg = back.getContext("2d"), btn = document.querySelector(".hold"), calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
    cv.before(back);
    let w = 0, h = 0, dpr = 1, held = calm, seen = true, raf = 0, last = 0, key = "";
    const area = (sel, mx, my) => [...document.querySelectorAll(sel)].map((e) => {
        const r = e.getBoundingClientRect(), t = cv.getBoundingClientRect();
        return [r.left - t.left - mx, r.top - t.top - my, r.right - t.left + mx, r.bottom - t.top + my];
    });
    const paint = () => {
        g.setTransform(dpr, 0, 0, dpr, 0, 0);
        g.clearRect(0, 0, w, h);
        o.draw(g);
    };
    const run = (s) => {
        for (let i = 0, n = Math.round(s * 20); i < n; i++) o.step(0.05);
    };
    const build = (s = o.warm) => {
        const phone = isPhone();
        const [t] = area(".title", phone ? 60 : 44, phone ? 12 : 26), pane = area(".title", 0, 0)[0];
        /* above and below the words the board may run under the edges of the glass */
        if (isWide(h) && !phone) t[2] = pane[2] + 20, [, t[1], , t[3]] = area(".words", 0, 26)[0];
        if (phone) t[0] = 0, t[2] = w, t[3] = h;
        else if (t[0] < 190) t[0] = 0;
        o.build(w, h, [t, ...area(".bar a", 14, 8), ...area(".hold", 14, 4)], phone, pane[0]);
        bg.setTransform(dpr, 0, 0, dpr, 0, 0);
        bg.clearRect(0, 0, w, h);
        run(s);
        o.still(bg);
        paint();
    };
    const size = () => {
        const W = cv.clientWidth, H = cv.clientHeight, D = W > 2e3 ? Math.min(2, devicePixelRatio || 1) : 2, k = [W, H, D, ...area(".title", 0, 0)[0].map(Math.round), ...area(".words", 0, 0)[0].map(Math.round)].join();
        if (k === key) return;
        key = k;
        w = W;
        h = H;
        dpr = D;
        for (const c of [cv, back]) {
            c.width = Math.round(w * dpr);
            c.height = Math.round(h * dpr);
        }
        build();
    };
    const tick = (now) => {
        raf = 0;
        if (held || !seen) return;
        const dt = Math.min(0.05, (now - last) / 1e3 || 0);
        last = now;
        o.step(dt);
        paint();
        raf = requestAnimationFrame(tick);
    };
    const go = () => {
        if (!raf && seen && !held) {
            last = performance.now();
            raf = requestAnimationFrame(tick);
        }
    };
    btn.hidden = false;
    const word = () => {
        btn.textContent = held ? "Play" : "Pause";
        btn.setAttribute("aria-label", held ? "Play the background" : "Pause the background");
    };
    btn.onclick = () => {
        held = !held;
        word();
        go();
    };
    word();
    /* the board is laid round the words, so it waits for their typeface (not for long) and then fades in once */
    const open = () => {
        size();
        cv.parentNode.classList.add("on");
        go();
        let rz;
        const watch = new ResizeObserver(() => {
            clearTimeout(rz);
            rz = setTimeout(size, 120);
        });
        watch.observe(cv);
        watch.observe(document.querySelector(".title"));
        new IntersectionObserver((e) => {
            seen = e.at(-1).isIntersecting;
            go();
        }).observe(cv);
    };
    const face = getComputedStyle(document.body).fontFamily;
    Promise.race([Promise.all([400, 500, 600].map((n) => document.fonts.load(n + " 20px " + face))), new Promise((r) => setTimeout(r, 1500))]).then(open, open);
}
const smooth = (x, a = 0, b = 1) => {
    x = Math.min(1, Math.max(0, (x - a) / (b - a)));
    return x * x * (3 - 2 * x);
};
const isPhone = () => matchMedia("(max-width:599px), (max-width:900px) and (min-height:481px)").matches;
const isWide = (h) => h > 480;
const random = (s) => () => (s = s * 16807 % 2147483647) / 2147483647;
const white = (a) => `rgba(255,255,255,${a})`;
/* A trace: its corners in pixels and how far along each corner is */
const trace = (at) => {
    const len = [0];
    for (let i = 1; i < at.length; i++) len.push(len[i - 1] + Math.hypot(at[i][0] - at[i - 1][0], at[i][1] - at[i - 1][1]));
    return { at, len, long: len.at(-1) };
};
/* n traces side by side along a way with square corners; every corner is cut at 45 degrees so that the traces keep their distance */
const bus = (way, n = 1, gap = 8, cut = 14) => {
    way = way.filter((p, i) => !i || Math.hypot(p[0] - way[i - 1][0], p[1] - way[i - 1][1]) > 0.5);
    const dir = way.slice(1).map((p, i) => [Math.sign(Math.round(p[0] - way[i][0])), Math.sign(Math.round(p[1] - way[i][1]))]);
    return Array.from({ length: n }, (_, k) => {
        const o = (k - (n - 1) / 2) * gap, side = (d) => [-d[1] * o, d[0] * o], at = [];
        way.forEach((p, i) => {
            const a = dir[i - 1], b = dir[i];
            if (!a || !b || a[0] === b[0] && a[1] === b[1]) {
                const s2 = side(a || b);
                at.push([p[0] + s2[0], p[1] + s2[1]]);
                return;
            }
            const s = side(a), q = side(b), c = [p[0] + s[0] + q[0], p[1] + s[1] + q[1]], turn = Math.sign(a[0] * b[1] - a[1] * b[0]), room = Math.min(...[i - 1, i].map((j) => Math.hypot(way[j + 1][0] - way[j][0], way[j + 1][1] - way[j][1]) * (j && j < dir.length - 1 ? 0.5 : 0.9))), e = Math.max(1, Math.min(cut + (n - 1) * gap * 0.3, room) - turn * o * 0.586);
            at.push([c[0] - a[0] * e, c[1] - a[1] * e], [c[0] + b[0] * e, c[1] + b[1] * e]);
        });
        return trace(at);
    });
};
const spot = (t, d) => {
    d = Math.min(t.long, Math.max(0, d));
    let i = 1;
    while (i < t.len.length - 1 && t.len[i] < d) i++;
    const k = (d - t.len[i - 1]) / (t.len[i] - t.len[i - 1] || 1), a = t.at[i - 1], b = t.at[i];
    return [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k];
};
/* where the things that travel side by side on a bus are: d along its middle trace, o beside it */
const beside = (t, d, o) => {
    const p = spot(t, d), a = spot(t, d - 5), b = spot(t, d + 5), l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
    return [p[0] - (b[1] - a[1]) / l * o, p[1] + (b[0] - a[0]) / l * o];
};
/* the part of a trace from a to b, added to the current path */
const stretch = (g, t, a, b) => {
    a = Math.max(0, a);
    b = Math.min(t.long, b);
    if (b <= a) return;
    g.moveTo(...spot(t, a));
    for (let i = 1; i < t.len.length - 1; i++) if (t.len[i] > a && t.len[i] < b) g.lineTo(...t.at[i]);
    g.lineTo(...spot(t, b));
};
/* ---- The parts of the board, drawn as plain symbols that cannot be mistaken for each other.
      part(g, kind, x, y, size, t, v): t is the time (for what turns), v from 0 to 1 how full it is */
const BODY = "#153d84", LINE = white(0.92), THIN = white(0.5);
const PARTS = {
    /* database: a cylinder of three sections that fill from below */
    db(g, t, v) {
        const a = 17, b = 5.5, top = -15, one = 11.5, side = (y, k) => {
            g.ellipse(0, y, a, b, 0, k ? 0 : Math.PI, k ? Math.PI : 0, !k);
        };
        g.beginPath();
        g.moveTo(-a, top);
        g.lineTo(-a, top + 3 * one);
        side(top + 3 * one, 0);
        g.lineTo(a, top);
        g.closePath();
        g.fillStyle = BODY;
        g.fill();
        for (let k = 0; k < 3; k++) {
            const f = Math.min(1, Math.max(0, v * 3 - k)), lo = top + (3 - k) * one - 1.5, hi = lo - (one - 3) * f;
            if (f < 0.02) continue;
            g.beginPath();
            g.moveTo(-a + 2.5, hi);
            g.lineTo(-a + 2.5, lo);
            g.ellipse(0, lo, a - 2.5, b - 1, 0, Math.PI, 0, true);
            g.lineTo(a - 2.5, hi);
            g.ellipse(0, hi, a - 2.5, b - 1, 0, 0, Math.PI);
            g.fillStyle = white(0.9);
            g.fill();
        }
        g.strokeStyle = LINE;
        g.beginPath();
        g.moveTo(-a, top);
        g.lineTo(-a, top + 3 * one);
        side(top + 3 * one, 0);
        g.lineTo(a, top);
        for (let k = 1; k < 3; k++) {
            g.moveTo(-a, top + k * one);
            side(top + k * one, 0);
        }
        g.stroke();
        g.beginPath();
        g.ellipse(0, top, a, b, 0, 0, 7);
        g.fillStyle = BODY;
        g.fill();
        g.stroke();
    },
    /* hard disk from above: the platter turns, the arm looks for its track */
    disk(g, t, v) {
        box(g, -16, -20, 32, 40, 3);
        g.beginPath();
        g.arc(0, -4, 12.5, 0, 7);
        g.moveTo(3, -4);
        g.arc(0, -4, 3, 0, 7);
        g.stroke();
        g.strokeStyle = THIN;
        g.beginPath();
        for (const k of [0, 2.1, 4.2]) {
            g.moveTo(Math.cos(t * 1.1 + k) * 5, -4 + Math.sin(t * 1.1 + k) * 5);
            g.lineTo(Math.cos(t * 1.1 + k) * 10.5, -4 + Math.sin(t * 1.1 + k) * 10.5);
        }
        g.stroke();
        if (v > 0) {
            g.strokeStyle = white(0.9);
            g.lineWidth *= 2.2;
            g.beginPath();
            g.arc(0, -4, 7.8, -1.6, -1.6 + v * 6.28);
            g.stroke();
            g.lineWidth /= 2.2;
        }
        const a = -2.25 + Math.sin(t * 0.5) * 0.22;
        g.strokeStyle = LINE;
        g.lineWidth *= 1.6;
        g.beginPath();
        g.moveTo(11, 15);
        g.lineTo(11 + Math.cos(a) * 17, 15 + Math.sin(a) * 17);
        g.stroke();
        g.lineWidth /= 1.6;
        g.fillStyle = "#fff";
        g.beginPath();
        g.arc(11, 15, 2.4, 0, 7);
        g.fill();
    },
    /* files: three sheets */
    files(g) {
        for (const [x, y] of [[5, -5], [0, 0], [-5, 5]]) {
            g.beginPath();
            g.moveTo(x - 12, y - 15);
            g.lineTo(x + 5, y - 15);
            g.lineTo(x + 12, y - 8);
            g.lineTo(x + 12, y + 15);
            g.lineTo(x - 12, y + 15);
            g.closePath();
            g.fillStyle = BODY;
            g.fill();
            g.strokeStyle = LINE;
            g.moveTo(x + 5, y - 15);
            g.lineTo(x + 5, y - 8);
            g.lineTo(x + 12, y - 8);
            g.stroke();
        }
        g.strokeStyle = THIN;
        g.beginPath();
        for (const [y, l] of [[1, 9], [5, 14], [9, 12], [13, 15]]) {
            g.moveTo(-13, y);
            g.lineTo(-13 + l, y);
        }
        g.stroke();
    },
    /* tape: two reels */
    tape(g, t, v) {
        box(g, -24, -15, 48, 30, 3);
        for (const [x, r] of [[-11, 9 - 3 * v], [11, 6 + 3 * v]]) {
            g.beginPath();
            g.arc(x, -2, r, 0, 7);
            g.stroke();
            g.beginPath();
            for (let k = 0; k < 3; k++) {
                const a = t * 0.7 + k * 2.1;
                g.moveTo(x, -2);
                g.lineTo(x + Math.cos(a) * 4, -2 + Math.sin(a) * 4);
            }
            g.stroke();
        }
        g.strokeStyle = THIN;
        g.beginPath();
        g.moveTo(-16, 10.5);
        g.lineTo(16, 10.5);
        g.stroke();
    },
    /* queue: a pipe with things waiting in it */
    queue(g, t) {
        const a = 24, b = 9;
        g.beginPath();
        g.moveTo(-a + 4, -b);
        g.lineTo(a - 4, -b);
        g.ellipse(a - 4, 0, 4, b, 0, -Math.PI / 2, Math.PI / 2);
        g.lineTo(-a + 4, b);
        g.ellipse(-a + 4, 0, 4, b, 0, Math.PI / 2, Math.PI * 1.5);
        g.fillStyle = BODY;
        g.fill();
        g.strokeStyle = LINE;
        g.stroke();
        g.beginPath();
        g.ellipse(a - 4, 0, 4, b, 0, 0, 7);
        g.stroke();
        g.beginPath();
        for (let k = 0; k < 4; k++) {
            const x = -19 + (k * 9 + t * 3) % 36;
            if (x < 14) {
                g.moveTo(x, -4.5);
                g.lineTo(x, 4.5);
            }
        }
        g.lineWidth *= 2;
        g.stroke();
        g.lineWidth /= 2;
    },
    /* server: drawers with lights */
    server(g, t) {
        box(g, -16, -20, 32, 40, 2);
        g.strokeStyle = LINE;
        g.beginPath();
        for (const y of [-10, 0, 10]) {
            g.moveTo(-16, y);
            g.lineTo(16, y);
        }
        g.stroke();
        g.strokeStyle = THIN;
        g.beginPath();
        for (const y of [-15, -5, 5, 15]) {
            g.moveTo(-11, y);
            g.lineTo(3, y);
        }
        g.stroke();
        [-15, -5, 5, 15].forEach((y, k) => {
            g.fillStyle = white(Math.sin(t * (0.7 + k * 0.23) + k * 2) > 0 ? 1 : 0.25);
            g.beginPath();
            g.arc(10.5, y, 1.9, 0, 7);
            g.fill();
        });
    },
    /* bucket: storage for anything */
    bucket(g, t, v) {
        const s = (k) => 16 - 5 * k, y = (k) => -12 + 27 * k;
        g.beginPath();
        g.moveTo(-16, -12);
        g.lineTo(-11, 15);
        g.ellipse(0, 15, 11, 3.6, 0, Math.PI, 0, true);
        g.lineTo(16, -12);
        g.closePath();
        g.fillStyle = BODY;
        g.fill();
        if (v > 0.02) {
            const k = 1 - v * 0.78;
            g.beginPath();
            g.moveTo(-s(k) + 2.5, y(k));
            g.lineTo(-9, 14);
            g.ellipse(0, 14, 9, 2.8, 0, Math.PI, 0, true);
            g.lineTo(s(k) - 2.5, y(k));
            g.ellipse(0, y(k), s(k) - 2.5, 3.6, 0, 0, Math.PI);
            g.fillStyle = white(0.9);
            g.fill();
        }
        g.strokeStyle = LINE;
        g.beginPath();
        g.moveTo(-16, -12);
        g.lineTo(-11, 15);
        g.ellipse(0, 15, 11, 3.6, 0, Math.PI, 0, true);
        g.lineTo(16, -12);
        g.stroke();
        g.beginPath();
        g.ellipse(0, -12, 16, 5, 0, 0, 7);
        g.fillStyle = BODY;
        g.fill();
        g.stroke();
    },
    /* table: a head and rows that are filled in */
    table(g, t, v) {
        box(g, -19, -19, 38, 38, 0);
        g.fillStyle = white(0.9);
        g.fillRect(-19, -19, 38, 7);
        const n = v * 12;
        for (let k = 0; k < 12; k++) {
            const f = Math.min(1, Math.max(0, n - k));
            if (f) {
                g.globalAlpha = f;
                g.fillRect(-16.6 + k % 3 * 12.7, -9 + Math.floor(k / 3) * 7, 7.8, 3.6);
                g.globalAlpha = 1;
            }
        }
        g.strokeStyle = THIN;
        g.beginPath();
        for (const x of [-6.3, 6.3]) {
            g.moveTo(x, -12);
            g.lineTo(x, 19);
        }
        for (const y of [-3.7, 3.3, 10.3]) {
            g.moveTo(-19, y);
            g.lineTo(19, y);
        }
        g.stroke();
    },
    /* chart: columns that grow */
    chart(g, t, v) {
        g.fillStyle = BODY;
        g.fillRect(-20, -19, 40, 38);
        g.fillStyle = white(0.9);
        [0.3, 0.5, 0.75, 1].forEach((k, i) => {
            const h = 3 + 27 * k * smooth(v * 1.15 - i * 0.04);
            g.fillRect(-14 + i * 8.2, 15.5 - h, 5.2, h);
        });
        g.strokeStyle = LINE;
        g.beginPath();
        g.moveTo(-20, -19);
        g.lineTo(-20, 19);
        g.lineTo(20, 19);
        g.stroke();
    },
    /* sensor: a signal that never stops */
    signal(g, t) {
        g.beginPath();
        g.arc(0, 0, 18, 0, 7);
        g.fillStyle = BODY;
        g.fill();
        g.strokeStyle = LINE;
        g.stroke();
        g.beginPath();
        for (let x = -12; x <= 12; x += 1.5) g.lineTo(x, Math.sin(x * 0.42 - t * 1.4) * 6.5 * (1 - (x / 15) ** 2));
        g.stroke();
    }
};
const box = (g, x, y, w, h, r) => {
    g.beginPath();
    r ? g.roundRect(x, y, w, h, r) : g.rect(x, y, w, h);
    g.fillStyle = BODY;
    g.fill();
    g.strokeStyle = LINE;
    g.stroke();
};
const part = (g, kind, x, y, size = 1, t = 0, v = 0) => {
    g.save();
    g.translate(x, y);
    g.scale(size, size);
    g.lineWidth = 1.3 / size;
    g.lineJoin = "round";
    PARTS[kind](g, t, v);
    g.restore();
};
/* how far a part reaches: up, right, down, left */
const REACH = { db: [21, 17, 25, 17], disk: [20, 16, 20, 16], files: [20, 17, 20, 17], tape: [15, 24, 15, 24], queue: [9, 24, 9, 24], server: [20, 16, 20, 16], bucket: [17, 16, 19, 16], table: [19, 19, 19, 19], chart: [19, 20, 19, 20], signal: [18, 18, 18, 18] };
/* a wheel with teeth */
const gear = (g, x, y, r, n, a) => {
    g.beginPath();
    for (let i = 0; i < n; i++) for (const [k, q] of [[-0.28, r * 0.8], [-0.17, r], [0.17, r], [0.28, r * 0.8]]) g.lineTo(x + Math.cos(a + (i + k) * 6.2832 / n) * q, y + Math.sin(a + (i + k) * 6.2832 / n) * q);
    g.closePath();
    g.fillStyle = BODY;
    g.fill();
    g.stroke();
    g.beginPath();
    g.arc(x, y, r * 0.45, 0, 7);
    g.stroke();
};
/* loose bits of data: each kind has its own form */
const BIT = {
    ring: (g, r) => g.arc(0, 0, r, 0, 7),
    tri: (g, r) => {
        g.moveTo(0, -r * 1.1);
        g.lineTo(r, r * 0.75);
        g.lineTo(-r, r * 0.75);
        g.closePath();
    },
    cross: (g, r) => {
        g.moveTo(-r, -r);
        g.lineTo(r, r);
        g.moveTo(r, -r);
        g.lineTo(-r, r);
    },
    dia: (g, r) => {
        g.moveTo(0, -r * 1.2);
        g.lineTo(r * 1.2, 0);
        g.lineTo(0, r * 1.2);
        g.lineTo(-r * 1.2, 0);
        g.closePath();
    },
    wave: (g, r) => {
        g.moveTo(-r * 1.2, 0);
        g.bezierCurveTo(-r * 0.5, -r * 1.8, r * 0.5, r * 1.8, r * 1.2, 0);
    },
    half: (g, r) => {
        g.arc(0, 0, r, Math.PI * 0.5, Math.PI * 1.5);
        g.closePath();
    },
    plus: (g, r) => {
        g.moveTo(-r, 0);
        g.lineTo(r, 0);
        g.moveTo(0, -r);
        g.lineTo(0, r);
    },
    box: (g, r) => g.rect(-r * 0.85, -r * 0.85, r * 1.7, r * 1.7)
};
const bit = (g, kind, x, y, r, turn = 0, full = false, back = true) => {
    g.save();
    g.translate(x, y);
    g.rotate(turn);
    g.beginPath();
    BIT[kind](g, r);
    if (full && !/cross|plus|wave/.test(kind)) {
        g.fillStyle = "#fff";
        g.fill();
    } else {
        if (back && !/cross|plus|wave/.test(kind)) {
            g.fillStyle = "#1b4a97";
            g.fill();
        }
        g.strokeStyle = "#fff";
        g.lineWidth = 1.5;
        g.stroke();
    }
    g.restore();
};
/* ---- The engine. Sources send loose bits of every form along single traces into one engine. Its wheels turn each bit into the same small block,
      the blocks line up in rows of three, and every full row travels on three traces side by side to storage, which fills up. */
{
    const RAW = 24, ROW = 30, N = 3;
    let GAP = 8, E, F, cx, cy, sources, stores, bits, rows, cells, wheels, slots, side, r, t;
    const FORM = { db: "ring", files: "tri", tape: "cross", signal: "wave", server: "dia", queue: "half", bucket: "plus", disk: "box" };
    const col = (c) => cx + (c - 1) * E * 0.28, easy = (a, b, k) => a + (b - a) * smooth(k);
    /* parts in a row and their way to the engine: one trace each, nested, so that none crosses another. low = the engine is below the parts;
       glass = how far down (or up) the traces on the left may come, so that the innermost one passes under the edge of the pane */
    const wire = (list, low, far, pitch, n, gap, glass) => {
        const y = (p) => low ? p.y + REACH[p.kind][2] * p.s : p.y - REACH[p.kind][0] * p.s, edge = low ? cy - F / 2 : cy + F / 2, L = list.filter((p) => p.x < cx), R = list.filter((p) => p.x >= cx), all = [...L, ...R], pin = Math.min(n > 1 ? 40 : 19, (E - (GAP < 8 ? 16 : 26) - (n - 1) * gap) / Math.max(1, all.length - 1));
        all.forEach((p, i) => {
            const k = p.x < cx ? L.length - 1 - i : i - L.length - (Math.abs(R[0].x - cx) < 3 ? 1 : 0), x = cx + (i - (all.length - 1) / 2) * pin, G = p.x < cx ? L : R, last = far + (G.length - 1) * pitch, more = glass && G === L ? Math.max(0, low ? glass - Math.max(...G.map(y)) - last : Math.min(...G.map(y)) - last - glass) : 0, v = low ? Math.max(...G.map(y)) + far + more + k * pitch : Math.min(...G.map(y)) - far - more - k * pitch, off = Math.abs(x - p.x);
            const way = off < 3 ? [[x, y(p)], [x, edge]] : [[p.x, y(p)], [p.x, v], [x, v], [x, edge]];
            p.pin = x;
            p.ways = bus(low ? way : way.reverse(), n, gap, off < 40 ? off / 2.2 : 15);
            if (!low) p.ways.sort((a, b) => a.at[0][0] - b.at[0][0]);
        });
    };
    stage({
        warm: 70,
        build(w, h, keep, phone, left) {
            r = random(7);
            t = 0;
            const [tx, ty, tr, tb] = keep[0], wide = !phone && isWide(h), few = phone && ty < 320, S = wide ? Math.min(1.25, Math.max(1, w / 1440)) : few ? 0.7 : phone && w >= 600 ? 1.05 : 0.84;
            GAP = few ? 6 : 8;
            let ins, outs;
            if (wide) {
                E = Math.min(220, Math.max(150, w * 0.122));
                F = E * 1.1;
                cx = Math.round((tr + w - left) / 2);
                cy = Math.round(Math.min(h * 0.5, (ty + tb) / 2 + 10));
                const room = cx - E / 2 - 20 - left, step = 118 * S, n = Math.min(7, Math.max(3, Math.floor(room / step))), kinds = ["files", "db", "tape", "signal", "server", "queue", "bucket"], y = 24 * S + 24;
                ins = Array.from({ length: n }, (_, i) => ({ kind: kinds[i], x: left + 17 * S + i * (room - 30) / n, y }));
                ins.push({ kind: "disk", x: w - left - 20 - (w > 1300 ? 130 * S : 0), y: y + 92 * S });
                if (w > 1300) ins.push({ kind: "db", x: w - left - 20, y: y + 92 * S });
                const m = Math.min(4, Math.max(2, Math.floor(room / 190))), to = ["db", "table", "bucket", "chart"], Y = h - 26 * S - 26;
                /* only as many traces under the words as there is room for; the other stores stand between the words and the engine */
                const fit = Math.max(0, Math.floor((Y - 43 * S - tb - 2) / (N * GAP + 4))), under = Array.from({ length: m }, (_, i) => left + 20 * S + i * (room - 30) / m), xs = under.filter((x) => x < tr + 10).length <= fit ? under : [...under.slice(0, Math.min(1, fit)), tr + 24 * S, tr + 24 * S + Math.max(56 * S, (cx - E / 2 - tr) * 0.46)];
                outs = xs.map((x, i) => ({ kind: to[i], x, y: Y }));
                outs.push({ kind: "disk", x: w - left - 20 - (w > 1300 ? 130 * S : 0), y: Y - 62 * S });
                if (w > 1300) outs.push({ kind: "table", x: w - left - 20, y: Y - 62 * S });
                for (const p of [...ins, ...outs]) p.s = S;
                side = [{ kind: "db", x: w - left - 20, y: cy, s: S }];
            } else {
                const a = phone ? 0 : tr - 50, top = few ? 70 : phone ? 76 : 66, low = phone ? ty - 8 : h - 14, H = low - top;
                const tab = phone && w >= 600 && !few;
                E = Math.min(tab ? 190 : 132, H * (few ? 0.4 : 0.36));
                F = E * 1.08;
                cx = Math.round((a + (phone ? w : keep.at(-1)[0] + 8)) / 2);
                cy = Math.round((top + low) / 2);
                const wid = Math.min((phone ? w : keep.at(-1)[0] + 8) - a - 62, tab ? 660 : 420), from = tab ? ["files", "db", "tape", "signal", "server", "queue", "disk"] : wid < 190 ? ["files", "db", "server"] : ["files", "db", "signal", "tape", "server"], to = tab ? ["db", "table", "bucket", "chart"] : ["db", "table", "bucket"];
                ins = from.map((kind, i) => ({ kind, x: cx + (i / (from.length - 1) - 0.5) * wid, y: top + 17 * (tab ? 1.3 : few ? 0.86 : 1), s: S }));
                outs = to.map((kind, i) => ({ kind, x: cx + (i / (to.length - 1) - 0.5) * wid * 0.84, y: low - (tab ? 30 : few ? 17 : 19), s: S }));
                side = [];
            }
            wire(ins, true, few ? 7 : 20 * S, wide ? Math.min(14, (ty - ins[0].y - 48 * S) / Math.max(1, ins.length - 3)) : few ? 9 : 11, 1, 0, wide && ty + 6);
            wire(outs, false, few ? 11 : 22 * S, N * GAP + 4, N, GAP, wide && tb - 15);
            if (phone && ty < 210) ins = outs = [];
            /* no room above the words */
            sources = ins.map((p, i) => ({ ...p, form: FORM[p.kind], next: r() * 7 }));
            stores = outs.map((p) => ({ ...p, has: Math.floor(r() * 7), v: 0, due: 0 }));
            for (const p of side) p.ways = bus([[cx + E / 2, p.y], [p.x - 17 * p.s, p.y]], 2, 10, 4);
            wheels = [0, 1, 2].map((c) => ({ c, bit: null }));
            cells = [null, null, null];
            bits = [];
            rows = [];
            slots = Array.from({ length: 10 }, (_, i) => ({ x: cx + (i % 5 - 2) * E * 0.17 + (r() - 0.5) * 7, y: cy - E * (i < 5 ? 0.225 : 0.37) + (r() - 0.5) * 6, bit: null })).filter((q, i) => !few || i % 5 % 2 === 0);
        },
        still(g) {
            if (!sources.length) return;
            g.lineWidth = 1;
            g.strokeStyle = white(0.42);
            g.beginPath();
            for (const p of [...sources, ...stores, ...side]) for (const q of p.ways) stretch(g, q, 0, q.long);
            g.stroke();
            g.fillStyle = white(0.8);
            for (const p of sources) {
                const e = p.ways[0].at.at(-1);
                g.fillRect(e[0] - 2, e[1] - 5, 4, 5);
            }
            for (const p of stores) for (const q of p.ways) g.fillRect(q.at[0][0] - 2, q.at[0][1], 4, 5);
            for (const p of side) for (const q of p.ways) g.fillRect(q.at[0][0], q.at[0][1] - 2, 5, 4);
            g.lineWidth = 1.5;
            g.strokeStyle = LINE;
            g.fillStyle = BODY;
            g.beginPath();
            g.rect(cx - E / 2, cy - F / 2, E, F);
            g.fill();
            g.stroke();
            g.lineWidth = 1;
            g.strokeStyle = THIN;
            g.strokeRect(cx - E / 2 + 5, cy - F / 2 + 5, E - 10, F - 10);
        },
        step(dt) {
            t += dt;
            for (const s of sources) {
                s.next -= dt;
                if (s.next <= 0) {
                    s.next = 8 + r() * 5;
                    if (slots.filter((q) => q.bit).length + bits.filter((b) => b.at === "way" && b.d > b.s.ways[0].long - 60).length < 12) bits.push({ form: s.form, s, at: "way", d: 0, turn: (r() - 0.5) * 0.4, spin: 0, k: 0 });
                }
            }
            for (const b of bits) {
                if (b.at === "way") {
                    const long = b.s.ways[0].long;
                    if (b.d < long - 6 || b.slot) b.d += RAW * dt;
                    if (b.d >= long - 7 && !b.slot) {
                        const q = slots.filter((q2) => !q2.bit);
                        if (q.length) {
                            b.slot = q[Math.floor(r() * q.length)];
                            b.slot.bit = b;
                        }
                    }
                    if (b.d >= long) {
                        b.at = "in";
                        b.k = 0;
                        [b.x0, b.y0] = b.s.ways[0].at.at(-1);
                    }
                } else if (b.at === "in") {
                    b.k += dt / 1.8;
                    if (b.k >= 1) b.at = "wait";
                } else if (b.at === "down") {
                    b.k += dt / 1.3;
                    if (b.k >= 1) {
                        b.at = "wheel";
                        b.k = 0;
                    }
                } else if (b.at === "wheel") {
                    b.k += dt / 1.3;
                    if (b.k >= 1) {
                        b.at = "out";
                        b.k = 0;
                    }
                } else if (b.at === "out") {
                    b.k += dt / 0.9;
                    if (b.k >= 1) {
                        b.at = "cell";
                    }
                }
                b.turn += b.spin * dt;
            }
            for (const w of wheels) if (!w.bit && !cells[w.c]) {
                const q = bits.filter((b) => b.at === "wait").sort((a, b) => Math.abs(a.slot.x - col(w.c)) - Math.abs(b.slot.x - col(w.c)))[0];
                if (q) {
                    w.bit = q;
                    q.w = w;
                    q.at = "down";
                    q.k = 0;
                    q.x0 = q.slot.x;
                    q.y0 = q.slot.y;
                    q.slot.bit = null;
                    cells[w.c] = q;
                }
            } else if (w.bit && w.bit.at === "cell") w.bit = null;
            if (cells.every((b) => b && b.at === "cell")) {
                const s = stores.filter((s2) => s2.has + s2.due < 12).sort(() => r() - 0.5)[0];
                if (s && !rows.some((q) => q.at === "pack" || q.s === s && q.d < 26)) {
                    rows.push({ s, at: "pack", k: 0, d: 0 });
                    s.due++;
                    bits = bits.filter((b) => !cells.includes(b));
                    cells = [null, null, null];
                }
            }
            for (const q of rows) {
                if (q.at === "pack") {
                    q.k += dt / 2.8;
                    if (q.k >= 1) q.at = "way";
                } else q.d += ROW * dt;
                if (q.d > q.s.ways[1].long + 4) {
                    q.done = true;
                    q.s.due--;
                    q.s.has++;
                }
            }
            rows = rows.filter((q) => !q.done);
            for (const s of stores) {
                s.v += Math.sign(s.has / 12 - s.v) * Math.min(Math.abs(s.has / 12 - s.v), dt * (s.empty ? 0.25 : 0.06));
                if (s.has >= 12 && s.v > 0.995) {
                    s.full = (s.full || 0) + dt;
                    if (s.full > 4) {
                        s.has = 0;
                        s.full = 0;
                        s.empty = true;
                    }
                }
                if (s.empty && s.v < 0.01) s.empty = false;
            }
        },
        draw(g) {
            if (!sources.length) return;
            const block = (x, y, a) => g.fillRect(x - a / 2, y - a / 2, a, a), R = E < 140 ? 4.2 : 5, B = E < 140 ? 9 : 11;
            for (const b of bits) if (b.at === "way") bit(g, b.form, ...spot(b.s.ways[0], b.d), R, b.turn);
            g.fillStyle = "#fff";
            for (const q of rows) if (q.at === "way") for (const o of [-1, 0, 1]) block(...beside(q.s.ways[1], q.d, o * GAP), GAP - 2);
            for (const p of side) p.ways.forEach((q, i) => {
                for (let k = 0; k < 3; k++) {
                    const d = (t * 16 + k * q.long / 3 + i * 9) % q.long;
                    block(...spot(q, i ? q.long - d : d), 4);
                }
            });
            /* inside the engine */
            for (const b of bits) {
                if (b.at === "in") bit(g, b.form, easy(b.x0, b.slot.x, b.k), easy(b.y0 + 4, b.slot.y, b.k), R, b.turn, false, false);
                else if (b.at === "wait") bit(g, b.form, b.slot.x, b.slot.y, R, b.turn, false, false);
            }
            g.fillStyle = "#fff";
            const low = cy + E * 0.29;
            cells.forEach((b, c) => {
                if (b && b.at === "cell") block(col(c), low, B);
            });
            for (const q of rows) if (q.at === "pack") q.s.ways.forEach((l, c) => block(easy(col(c), l.at[0][0], q.k * 2 - 0.6), low + (F / 2 - E * 0.29 - 9) * smooth(q.k * 2.6) + 7 * smooth(q.k * 4 - 3), easy(B, GAP - 2, q.k * 2)));
            g.strokeStyle = "#fff";
            g.lineWidth = 1.4;
            wheels.forEach((w, c) => gear(g, col(c), cy, E * 0.145, 10, (c % 2 ? -1 : 1) * t * 0.5 + (c % 2 ? 0.3142 : 0)));
            /* the change itself happens in the middle of the wheel, where everybody can see it: the form turns with the wheel, draws together and comes out as a block */
            for (const b of bits) if (b.at === "down") bit(g, b.form, easy(b.x0, col(b.w.c), b.k * 1.5), easy(b.y0, cy, b.k), R, b.turn, false, false);
            else if (b.at === "wheel") {
                const x = col(b.w.c), s = b.w.c % 2 ? -1 : 1, k = smooth(b.k);
                if (b.k < 0.5) bit(g, b.form, x, cy, R * (1 - 0.5 * smooth(b.k * 2)), b.turn + s * k * 1.57, b.k > 0.3, false);
                else {
                    g.save();
                    g.translate(x, cy);
                    g.rotate(s * (k - 1) * 1.57);
                    g.fillStyle = "#fff";
                    block(0, 0, B * (0.45 + 0.55 * smooth(b.k * 2 - 1)));
                    g.restore();
                }
            } else if (b.at === "out") {
                g.fillStyle = "#fff";
                block(col(b.w.c), easy(cy, low, b.k), B);
            }
            g.strokeStyle = THIN;
            g.lineWidth = 1;
            g.beginPath();
            for (let c = 0; c < 3; c++) g.rect(col(c) - B / 2 - 4, low - B / 2 - 4, B + 8, B + 8);
            g.stroke();
            for (const p of sources) part(g, p.kind, p.x, p.y, p.s, t, 0.55);
            for (const p of stores) part(g, p.kind, p.x, p.y, p.s, t, p.v);
            for (const p of side) part(g, p.kind, p.x, p.y, p.s, t, 1);
        }
    });
}
