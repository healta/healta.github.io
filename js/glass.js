/*
 * Bends what is behind the edges of everything with the class "glass", the way a thick piece of glass does.
 * Only Chromium can draw an SVG filter behind an element; in other browsers css/glass.css falls back to a blur.
 * More elements can be named on the script tag: <script src="glass.js" data-glass=".menu, .popup"></script>
 * data-blur and data-bend on an element set how soft and how strongly bent the things behind it look.
 */
(() => {
    if (!/Chrom(?:e|ium)\//.test(navigator.userAgent) || !CSS.supports("backdrop-filter", "url(#a)")) return;
    const more = document.currentScript?.dataset.glass, GLASS = ".glass" + (more ? ", " + more : "");
    const made = new Map(), drawn = new Map();
    let defs, count = 0;

    const svg = (tag, attrs, ...kids) => {
        const el = document.createElementNS("http://www.w3.org/2000/svg", tag);
        for (const k in attrs) el.setAttribute(k, attrs[k]);
        el.append(...kids);
        return el;
    };

    /* Which way, and how far, each point of a rounded slab bends the light: red is left to right, green is up and down. */
    function bend(w, h, radius, rim) {
        const key = [w, h, radius, rim].join();
        if (!drawn.has(key)) drawn.set(key, draw(w, h, radius, rim));
        return drawn.get(key);
    }

    function draw(w, h, radius, rim) {
        const k = w * h > 90000 ? 2 : 1, W = Math.ceil(w / k), H = Math.ceil(h / k);
        const c = Object.assign(document.createElement("canvas"), { width: W, height: H }), g = c.getContext("2d", { willReadFrequently: true });
        const img = g.createImageData(W, H), px = img.data;
        for (let y = 0, p = 0; y < H; y++) for (let x = 0; x < W; x++, p += 4) {
            /* distance to the edge of a rounded rectangle, and the direction straight out of it */
            const X = (x + .5) * k - w / 2, Y = (y + .5) * k - h / 2, qx = Math.abs(X) - w / 2 + radius, qy = Math.abs(Y) - h / 2 + radius;
            const ox = Math.max(qx, 0), oy = Math.max(qy, 0), len = Math.hypot(ox, oy), inside = radius - len - Math.min(Math.max(qx, qy), 0);
            let nx = 0, ny = 0;
            if (len > 0) { nx = ox / len * Math.sign(X); ny = oy / len * Math.sign(Y); } else if (qx > qy) nx = Math.sign(X); else ny = Math.sign(Y);
            const t = Math.max(0, 1 - Math.max(0, inside) / rim), m = t * t * (1.6 - .6 * t);
            px[p] = 127.5 - nx * m * 127.5; px[p + 1] = 127.5 - ny * m * 127.5; px[p + 2] = 128; px[p + 3] = 255;
        }
        g.putImageData(img, 0, 0);
        return c.toDataURL();
    }

    function shape(el) {
        const old = made.get(el), w = el.offsetWidth, h = el.offsetHeight;
        if (!el.isConnected) { old?.filter.remove(); made.delete(el); watch.unobserve(el); return; }
        if (!w || !h || (old && old.w === w && old.h === h)) return;
        const radius = Math.min(parseFloat(getComputedStyle(el).borderTopLeftRadius) || 0, w / 2, h / 2), big = h > 90, rim = Math.min(big ? 26 : 18, h / 2), id = old?.id || `lens-${++count}`;
        const filter = svg("filter", { id, x: 0, y: 0, width: w, height: h, filterUnits: "userSpaceOnUse", primitiveUnits: "userSpaceOnUse", "color-interpolation-filters": "sRGB" },
            svg("feGaussianBlur", { in: "SourceGraphic", stdDeviation: el.dataset.blur || (big ? 7 : 2.6), result: "soft" }),
            svg("feImage", { href: bend(w, h, radius, rim), x: 0, y: 0, width: w, height: h, preserveAspectRatio: "none", result: "map" }),
            svg("feDisplacementMap", { in: "soft", in2: "map", scale: el.dataset.bend || (big ? 90 : 46), xChannelSelector: "R", yChannelSelector: "G" }));
        if (!defs) { defs = svg("svg", { width: 0, height: 0, "aria-hidden": "true", style: "position:absolute" }); document.body.append(defs); }
        if (old) old.filter.replaceWith(filter); else defs.append(filter);
        made.set(el, { id, w, h, filter });
        el.style.setProperty("--lens", `url(#${id})`);
    }

    const watch = new ResizeObserver(list => requestAnimationFrame(() => list.forEach(e => shape(e.target))));
    const seek = () => {
        for (const el of made.keys()) if (!el.isConnected) shape(el);
        for (const el of document.querySelectorAll(GLASS)) if (!made.has(el)) watch.observe(el);
    };
    /* pages that draw their own content add glass later */
    let due = 0;
    new MutationObserver(() => { if (!due) due = requestAnimationFrame(() => { due = 0; seek(); }); }).observe(document.body, { childList: true, subtree: true });
    seek();
})();
