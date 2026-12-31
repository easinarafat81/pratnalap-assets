(function(){
"use strict";
var DP = window.DP = window.DP || {};
var U = DP.u;
function normalizeHeadingOrder(root){
if (!root || root.getAttribute("data-dp-h-norm")) return;
root.setAttribute("data-dp-h-norm", "1");
var lastLv = 1;
Array.prototype.slice.call(root.querySelectorAll("h2,h3,h4,h5,h6")).forEach(function(h){
var lv = parseInt(h.tagName.slice(1), 10) || 2;
if (lv > lastLv + 1) {
var targetLv = lastLv + 1;
var rep = document.createElement("h" + targetLv);
Array.prototype.slice.call(h.attributes).forEach(function(a){ rep.setAttribute(a.name, a.value); });
while (h.firstChild) rep.appendChild(h.firstChild);
if (h.parentNode) h.parentNode.replaceChild(rep, h);
lv = targetLv;
}
lastLv = lv;
});
}
function placeMountAfterHero(mount){
if (!mount) return;
var body = document.getElementById("post-body");
if (!body) return;
var firstImg = body.querySelector("img");
var heroBlock = firstImg && (firstImg.closest("figure, .separator, .tr-caption-container") || firstImg.parentElement);
if (heroBlock && heroBlock.parentElement === body) {
var idx = Array.prototype.indexOf.call(body.children, heroBlock);
if (idx >= 0 && idx <= 2) {
var anchor = body.querySelector("#dp-post-hero-mounts");
if (!anchor) {
anchor = document.createElement("div");
anchor.id = "dp-post-hero-mounts";
heroBlock.insertAdjacentElement("afterend", anchor);
}
anchor.appendChild(mount);
}
}
}
function buildToc(){
var body = document.getElementById("post-body");
if (body) normalizeHeadingOrder(body);
if (document.getElementById("toc-post") || String(dpAutoTOC).toLowerCase() === "false") return;
var cfg = U.getCfg();
if (U.isOff(cfg, "toc_enable")) return;
if (!body) return;
var headings = Array.prototype.slice.call(body.querySelectorAll("h2,h3,h4")).filter(function(h){
return !h.closest(".dp-inline-related-card,.dp-related-inline,.dp-quiz,.dp-tabs,.dp-keyfacts") && (h.textContent || "").trim().length > 0;
});
if (headings.length < 2) return;
var used = {}, minLv = 6, items = [];
headings.forEach(function(h, i){
var lv = parseInt(h.tagName.replace(/^H/i, ""), 10) || 2;
if (lv < minLv) minLv = lv;
var id = (h.id || "").trim();
if (!id || /^_+$/.test(id) || used[id]) id = "dp-sec-" + (i + 1);
used[id] = true; h.id = id;
items.push({ id: id, level: lv, title: h.textContent.trim().replace(/^[০-৯\d]+[\.\)\-–:\s]+(?=\S)/, "").trim() || h.textContent.trim() });
});
var c0 = 0, c1 = 0, c2 = 0, tocLabel = cfg.toc_title || "সূচিপত্র";
var listHtml = items.map(function(it){
var depth = Math.max(0, Math.min(2, it.level - minLv)), num = "";
if (depth === 0) { c0++; c1 = 0; c2 = 0; num = U.toBn(c0); }
else if (depth === 1) { if (!c0) c0 = 1; c1++; c2 = 0; num = U.toBn(c0) + "." + U.toBn(c1); }
else { if (!c0) c0 = 1; if (!c1) c1 = 1; c2++; num = U.toBn(c0) + "." + U.toBn(c1) + "." + U.toBn(c2); }
return "<li class='toc-item toc-depth-" + depth + "'><a class='toc-link' href='#" + U.esc(it.id) + "'><span class='toc-num'>" + num + "</span><span>" + U.esc(it.title) + "</span></a></li>";
}).join("");
var inlineMount = document.getElementById("dp-inline-toc-mount");
if (inlineMount && items.length >= 3) {
placeMountAfterHero(inlineMount);
inlineMount.innerHTML = "<details class='dp-inline-toc'><summary><span>" + U.esc(tocLabel) + " (" + U.toBn(items.length) + "টি অংশ)</span></summary><ol class='dp-inline-toc-list'>" + listHtml + "</ol></details>";
}
var railMount = document.getElementById("dp-toc-rail");
if (railMount && items.length >= 2) {
var groups = [];
items.forEach(function(it){
var depth = Math.max(0, Math.min(2, it.level - minLv));
if (depth === 0 || !groups.length) groups.push({ head: it, depth: 0, subs: [] });
else groups[groups.length - 1].subs.push({ item: it, depth: depth });
});
railMount.innerHTML = "<div class='dp-toc-rail-head'><span>" + U.esc(tocLabel) + "</span><span class='dp-toc-rail-pct' id='dp-toc-rail-pct'>০%</span></div><ol class='dp-toc-rail-list'>" +
groups.map(function(g, gi){
var subHtml = g.subs.length ? ("<ol class='dp-toc-sub'>" + g.subs.map(function(s, si){
return "<li class='toc-item toc-depth-" + s.depth + "'><a href='#" + U.esc(s.item.id) + "'><span class='dp-toc-rail-num'>" + U.toBn(gi + 1) + "." + U.toBn(si + 1) + "</span><span>" + U.esc(s.item.title) + "</span></a></li>";
}).join("") + "</ol>") : "";
return "<li class='toc-item toc-depth-0 toc-group" + (gi === 0 ? " is-open" : "") + "'><a href='#" + U.esc(g.head.id) + "'><span class='dp-toc-rail-num'>" + U.toBn(gi + 1) + "</span><span>" + U.esc(g.head.title) + "</span></a>" + subHtml + "</li>";
}).join("") + "</ol>";
}
var wrap = document.createElement("div");
wrap.innerHTML = "<div id='toc-post' class='toc-floating'><div class='toc-backdrop' id='dp-toc-backdrop' aria-hidden='true'></div><button id='toc-toggle-btn' type='button' class='toc-fab' aria-expanded='false' aria-controls='dp-toc-panel'><span>☰</span><span>" + U.esc(tocLabel) + "</span></button><nav id='dp-toc-panel' class='toc-panel' aria-label='" + U.esc(tocLabel) + "'><div class='toc-header'><div class='toc-title'><span class='toc-title-dot'></span><span>" + U.esc(tocLabel) + "</span><span class='toc-count-badge'>" + U.toBn(items.length) + "</span></div><button id='toc-close-btn' type='button' class='toc-close-btn' aria-label='বন্ধ করুন'>✕</button></div><div class='toc-body'><ol class='toc-list'>" + listHtml + "</ol></div></nav></div>";
var tocEl = wrap.firstElementChild;
document.body.appendChild(tocEl);
if (inlineMount && inlineMount.querySelector('.dp-inline-toc') && 'IntersectionObserver' in window) { var fabBtn = tocEl.querySelector('#toc-toggle-btn'); if (fabBtn) { var tocIo = new IntersectionObserver(function(es){ fabBtn.classList.toggle('is-hidden-top', !!(es[0] && es[0].isIntersecting)); }, { threshold: 0.05 }); tocIo.observe(inlineMount); } }
var tog = document.getElementById("toc-toggle-btn"), cls = document.getElementById("toc-close-btn"), bd = document.getElementById("dp-toc-backdrop");
function setOpen(on){ tocEl.classList.toggle("is-open", on); if (tog) tog.setAttribute("aria-expanded", on ? "true" : "false"); var d = document.querySelector("[data-dock='toc']"); if (d) d.setAttribute("aria-pressed", on ? "true" : "false"); }
DP.toggleToc = function(){ setOpen(!tocEl.classList.contains("is-open")); };
if (tog) tog.addEventListener("click", function(ev){ ev.stopPropagation(); setOpen(!tocEl.classList.contains("is-open")); });
if (cls) cls.addEventListener("click", function(){ setOpen(false); });
if (bd) bd.addEventListener("click", function(){ setOpen(false); });
document.addEventListener("click", function(ev){ if (tocEl.classList.contains("is-open") && !tocEl.contains(ev.target) && !ev.target.closest("[data-dock='toc']")) setOpen(false); });
document.addEventListener("keydown", function(ev){ if (ev.key === "Escape" && tocEl.classList.contains("is-open")) setOpen(false); });
var allLinks = Array.prototype.slice.call(document.querySelectorAll("#toc-post a[href^='#'], .dp-inline-toc a[href^='#'], #dp-toc-rail a[href^='#']"));
var linkById = {}, railById = {};
allLinks.forEach(function(a){
var tid = a.getAttribute("href").slice(1);
if (a.closest("#toc-post")) linkById[tid] = a;
if (a.closest("#dp-toc-rail")) railById[tid] = a;
a.addEventListener("click", function(ev){
var target = document.getElementById(tid); if (!target) return;
ev.preventDefault(); setOpen(false);
if (railMount && a.closest("#dp-toc-rail")) {
var grp = a.closest(".toc-group");
railMount.querySelectorAll(".toc-group.is-open").forEach(function(g){ if (g !== grp) g.classList.remove("is-open"); });
if (grp) grp.classList.add("is-open");
}
var hdr = document.getElementById("header");
var off = (hdr ? hdr.offsetHeight : 68) + 18;
window.scrollTo({ top: Math.max(0, target.getBoundingClientRect().top + window.pageYOffset - off), behavior: "smooth" });
if (history.replaceState) history.replaceState(null, "", "#" + tid);
});
});
if ("IntersectionObserver" in window) {
var io = new IntersectionObserver(function(entries){
entries.forEach(function(en){
if (en.isIntersecting) {
if (linkById[en.target.id]) {
Object.keys(linkById).forEach(function(k){ linkById[k].classList.remove("is-active"); });
var activeLink = linkById[en.target.id];
activeLink.classList.add("is-active");
if (tocEl.classList.contains("is-open") && activeLink.scrollIntoView) {
try { activeLink.scrollIntoView({ block: "nearest", behavior: "smooth" }); } catch(e){ if (window.DP && DP.debug) DP.debug(e); }
}
}
if (railById[en.target.id]) {
Object.keys(railById).forEach(function(k){ railById[k].classList.remove("is-active"); });
var activeRail = railById[en.target.id];
activeRail.classList.add("is-active");
if (railMount) {
var grp = activeRail.closest(".toc-group");
railMount.querySelectorAll(".toc-group.is-open").forEach(function(g){ if (g !== grp) g.classList.remove("is-open"); });
if (grp) grp.classList.add("is-open");
}
}
}
});
}, { rootMargin: "-90px 0px -68% 0px", threshold: 0 });
headings.forEach(function(h){ io.observe(h); });
}
}
function initPostLoader(){ document.documentElement.classList.remove("dp-post-loading"); document.documentElement.classList.add("dp-post-ready"); }
function encodeQrMatrix(text){
var bytes = [];
if (window.TextEncoder) {
bytes = Array.prototype.slice.call(new TextEncoder().encode(String(text || "")));
} else {
var u8 = unescape(encodeURIComponent(String(text || "")));
for (var bi = 0; bi < u8.length; bi++) bytes.push(u8.charCodeAt(bi) & 255);
}
var specs = [
{ v: 1, cap: 17, g1: [1, 26, 19], g2: null, align: [] },
{ v: 2, cap: 32, g1: [1, 44, 34], g2: null, align: [6, 18] },
{ v: 3, cap: 53, g1: [1, 70, 55], g2: null, align: [6, 22] },
{ v: 4, cap: 78, g1: [1, 100, 80], g2: null, align: [6, 26] },
{ v: 5, cap: 106, g1: [1, 134, 108], g2: null, align: [6, 30] },
{ v: 6, cap: 134, g1: [2, 86, 68], g2: null, align: [6, 34] },
{ v: 7, cap: 154, g1: [2, 98, 78], g2: null, align: [6, 22, 38] },
{ v: 8, cap: 192, g1: [2, 121, 97], g2: null, align: [6, 24, 42] },
{ v: 9, cap: 230, g1: [2, 146, 116], g2: null, align: [6, 26, 46] },
{ v: 10, cap: 271, g1: [2, 86, 68], g2: [2, 87, 69], align: [6, 28, 50] }
];
var sp = specs[specs.length - 1];
for (var si = 0; si < specs.length; si++) { if (bytes.length <= specs[si].cap) { sp = specs[si]; break; } }
if (bytes.length > sp.cap) bytes = bytes.slice(0, sp.cap);
var totalDataCw = sp.g1[0] * sp.g1[2] + (sp.g2 ? sp.g2[0] * sp.g2[2] : 0);
var bits = [];
function pushBits(val, len){ for (var i = len - 1; i >= 0; i--) bits.push((val >> i) & 1); }
pushBits(4, 4); pushBits(bytes.length, sp.v >= 10 ? 16 : 8);
bytes.forEach(function(b){ pushBits(b, 8); });
for (var t = 0; t < 4 && bits.length < totalDataCw * 8; t++) bits.push(0);
while (bits.length % 8 !== 0) bits.push(0);
var pad = [0xec, 0x11], pi = 0;
while (bits.length < totalDataCw * 8) { pushBits(pad[pi % 2], 8); pi++; }
var cw = [];
for (var ci = 0; ci < bits.length; ci += 8) {
var byteV = 0; for (var k = 0; k < 8; k++) byteV = (byteV << 1) | bits[ci + k];
cw.push(byteV);
}
var gfExp = new Array(512), gfLog = new Array(256), x = 1;
for (var g = 0; g < 255; g++) { gfExp[g] = x; gfLog[x] = g; x <<= 1; if (x & 0x100) x ^= 0x11d; }
for (var g2 = 255; g2 < 512; g2++) gfExp[g2] = gfExp[g2 - 255];
function gfMul(a, b){ return (a === 0 || b === 0) ? 0 : gfExp[gfLog[a] + gfLog[b]]; }
function rsGen(deg){
var poly = [1];
for (var d = 0; d < deg; d++) {
var next = new Array(poly.length + 1).fill(0), r = gfExp[d];
for (var j = 0; j < poly.length; j++) { next[j] ^= poly[j]; next[j + 1] ^= gfMul(poly[j], r); }
poly = next;
}
return poly;
}
function rsEncode(data, ecLen){
var gen = rsGen(ecLen), res = data.concat(new Array(ecLen).fill(0));
for (var i = 0; i < data.length; i++) {
var c = res[i]; if (!c) continue;
for (var j = 0; j < gen.length; j++) res[i + j] ^= gfMul(gen[j], c);
}
return res.slice(data.length);
}
var blocks = [], ecBlocks = [], offset = 0, ecLen = sp.g1[1] - sp.g1[2];
for (var b1 = 0; b1 < sp.g1[0]; b1++) { var d1 = cw.slice(offset, offset + sp.g1[2]); offset += sp.g1[2]; blocks.push(d1); ecBlocks.push(rsEncode(d1, ecLen)); }
if (sp.g2) { for (var b2 = 0; b2 < sp.g2[0]; b2++) { var d2 = cw.slice(offset, offset + sp.g2[2]); offset += sp.g2[2]; blocks.push(d2); ecBlocks.push(rsEncode(d2, ecLen)); } }
var stream = [], maxDataLen = sp.g2 ? sp.g2[2] : sp.g1[2];
for (var di = 0; di < maxDataLen; di++) blocks.forEach(function(blk){ if (di < blk.length) stream.push(blk[di]); });
for (var ei = 0; ei < ecLen; ei++) ecBlocks.forEach(function(ec){ if (ei < ec.length) stream.push(ec[ei]); });
var N = sp.v * 4 + 17, mat = [], isFunc = [];
for (var r = 0; r < N; r++) { mat.push(new Array(N).fill(0)); isFunc.push(new Array(N).fill(false)); }
function setMod(r, c, v, fn){ if (r >= 0 && r < N && c >= 0 && c < N) { mat[r][c] = v ? 1 : 0; if (fn) isFunc[r][c] = true; } }
function addFinder(tr, tc){
for (var dr = -1; dr <= 7; dr++) for (var dc = -1; dc <= 7; dc++) {
var r = tr + dr, c = tc + dc; if (r < 0 || r >= N || c < 0 || c >= N) continue;
var on = dr >= 0 && dr <= 6 && dc >= 0 && dc <= 6 && (dr === 0 || dr === 6 || dc === 0 || dc === 6 || (dr >= 2 && dr <= 4 && dc >= 2 && dc <= 4));
setMod(r, c, on, true);
}
}
addFinder(0, 0); addFinder(0, N - 7); addFinder(N - 7, 0);
for (var ti = 8; ti < N - 8; ti++) { setMod(6, ti, ti % 2 === 0, true); setMod(ti, 6, ti % 2 === 0, true); }
setMod(N - 8, 8, 1, true);
for (var ar = 0; ar < sp.align.length; ar++) for (var ac = 0; ac < sp.align.length; ac++) {
var cr = sp.align[ar], cc = sp.align[ac];
if ((cr === 6 && cc === 6) || (cr === 6 && cc === N - 7) || (cr === N - 7 && cc === 6)) continue;
for (var dr = -2; dr <= 2; dr++) for (var dc = -2; dc <= 2; dc++) setMod(cr + dr, cc + dc, Math.max(Math.abs(dr), Math.abs(dc)) !== 1, true);
}
for (var fi = 0; fi < 9; fi++) { if (fi !== 6) { setMod(8, fi, 0, true); setMod(fi, 8, 0, true); } }
for (var fj = 0; fj < 8; fj++) { setMod(8, N - 1 - fj, 0, true); if (fj < 7) setMod(N - 1 - fj, 8, 0, true); }
if (sp.v >= 7) {
var vRem = sp.v << 12; for (var vi = 17; vi >= 12; vi--) if ((vRem >> vi) & 1) vRem ^= (0x1f25 << (vi - 12));
var vBits = (sp.v << 12) | vRem;
for (var vb = 0; vb < 18; vb++) { var bVal = (vBits >> vb) & 1; setMod(Math.floor(vb / 3), N - 11 + (vb % 3), bVal, true); setMod(N - 11 + (vb % 3), Math.floor(vb / 3), bVal, true); }
}
var bitList = []; stream.forEach(function(byt){ for (var b = 7; b >= 0; b--) bitList.push((byt >> b) & 1); });
var biPtr = 0, dirUp = true;
for (var col = N - 1; col > 0; col -= 2) {
if (col === 6) col--;
for (var ri = 0; ri < N; ri++) {
var row = dirUp ? (N - 1 - ri) : ri;
for (var dc = 0; dc < 2; dc++) {
var cc2 = col - dc;
if (!isFunc[row][cc2]) { mat[row][cc2] = biPtr < bitList.length ? bitList[biPtr++] : 0; }
}
}
dirUp = !dirUp;
}
function applyFormat(m, maskIdx){
var d = (1 << 3) | maskIdx, rem = d << 10;
for (var i = 14; i >= 10; i--) if ((rem >> i) & 1) rem ^= (0x537 << (i - 10));
var fb = ((d << 10) | rem) ^ 0x5412;
for (var k = 0; k <= 5; k++) m[8][k] = (fb >> (14 - k)) & 1;
m[8][7] = (fb >> 8) & 1; m[8][8] = (fb >> 7) & 1; m[7][8] = (fb >> 6) & 1;
for (var k2 = 0; k2 < 6; k2++) m[k2][8] = (fb >> k2) & 1;
for (var k3 = 0; k3 < 8; k3++) m[8][N - 1 - k3] = (fb >> k3) & 1;
for (var k4 = 8; k4 < 15; k4++) m[N - 15 + k4][8] = (fb >> k4) & 1;
}
function maskCond(maskIdx, r, c){
if (maskIdx === 0) return (r + c) % 2 === 0;
if (maskIdx === 1) return r % 2 === 0;
if (maskIdx === 2) return c % 3 === 0;
if (maskIdx === 3) return (r + c) % 3 === 0;
if (maskIdx === 4) return (Math.floor(r / 2) + Math.floor(c / 3)) % 2 === 0;
if (maskIdx === 5) return ((r * c) % 2) + ((r * c) % 3) === 0;
if (maskIdx === 6) return (((r * c) % 2) + ((r * c) % 3)) % 2 === 0;
return (((r + c) % 2) + ((r * c) % 3)) % 2 === 0;
}
var bestMask = 0, bestPen = 1e9;
for (var mi = 0; mi < 8; mi++) {
var cand = mat.map(function(row){ return row.slice(); });
for (var rr = 0; rr < N; rr++) for (var cc3 = 0; cc3 < N; cc3++) if (!isFunc[rr][cc3] && maskCond(mi, rr, cc3)) cand[rr][cc3] ^= 1;
applyFormat(cand, mi);
var pen = 0, ones = 0;
for (var rr2 = 0; rr2 < N; rr2++) {
var rRun = 1, cRun = 1;
for (var cc4 = 0; cc4 < N; cc4++) {
ones += cand[rr2][cc4];
if (cc4 > 0) { if (cand[rr2][cc4] === cand[rr2][cc4 - 1]) rRun++; else { if (rRun >= 5) pen += rRun - 2; rRun = 1; } if (cand[cc4][rr2] === cand[cc4 - 1][rr2]) cRun++; else { if (cRun >= 5) pen += cRun - 2; cRun = 1; } }
if (rr2 < N - 1 && cc4 < N - 1 && cand[rr2][cc4] === cand[rr2][cc4 + 1] && cand[rr2][cc4] === cand[rr2 + 1][cc4] && cand[rr2][cc4] === cand[rr2 + 1][cc4 + 1]) pen += 3;
}
if (rRun >= 5) pen += rRun - 2;
if (cRun >= 5) pen += cRun - 2;
}
pen += Math.abs(Math.round((ones * 100) / (N * N) - 50) / 5) * 10;
if (pen < bestPen) { bestPen = pen; bestMask = mi; }
}
for (var mr = 0; mr < N; mr++) for (var mc = 0; mc < N; mc++) if (!isFunc[mr][mc] && maskCond(bestMask, mr, mc)) mat[mr][mc] ^= 1;
applyFormat(mat, bestMask);
return mat;
}
function renderQrToCanvas(canvas, text){
if (!canvas || !canvas.getContext) return false;
try {
var mat = encodeQrMatrix(text), n = mat.length, quiet = 2, total = n + quiet * 2;
var cell = Math.max(3, Math.floor(184 / total)), size = cell * total;
canvas.width = size; canvas.height = size;
var ctx = canvas.getContext("2d");
ctx.fillStyle = "#FFFFFF"; ctx.fillRect(0, 0, size, size);
ctx.fillStyle = "#0F172A";
for (var r = 0; r < n; r++) for (var c = 0; c < n; c++) if (mat[r][c]) ctx.fillRect((c + quiet) * cell, (r + quiet) * cell, cell, cell);
var dl = document.getElementById("dp-qr-dl");
if (dl) dl.href = canvas.toDataURL("image/png");
return true;
} catch(e){ return false; }
}
function initShareSheet(){
var sheet = document.getElementById("dp-share-sheet"), back = document.getElementById("dp-share-backdrop"), closeBtn = document.getElementById("dp-share-close"), handle = document.getElementById("dp-share-handle");
var cfg = U.getCfg ? U.getCfg() : {};
var h1El = document.getElementById("dp-post-h1");
var defTitle = (h1El && h1El.textContent.trim()) || document.title;
var defUrl = location.href.split("#")[0];
var ogImg = document.querySelector("meta[property='og:image']"), firstBodyImg = document.querySelector("#post-body img");
var defImg = (ogImg && ogImg.getAttribute("content")) || (firstBodyImg && (firstBodyImg.currentSrc || firstBodyImg.getAttribute("src"))) || "";
function shareCatalog(url, title, img){
var eu = encodeURIComponent(url), et = encodeURIComponent(title), ei = encodeURIComponent(img || "");
var prompt = encodeURIComponent("এই বাংলা ঐতিহাসিক লেখাটি সহজ ভাষায় সারসংক্ষেপ করুন এবং মূল পয়েন্টগুলো তুলে ধরুন: " + title + " — " + url);
var isMob = /Mobi|Android|iPhone/i.test(navigator.userAgent || "");
return {
social: [
{ key: "share_facebook", id: "facebook", label: "Facebook", ico: "#i-facebook", bg: "#1877F2", fg: "#fff", href: "https://www.facebook.com/sharer/sharer.php?u=" + eu },
{ key: "share_whatsapp", id: "whatsapp", label: "WhatsApp", ico: "#i-whatsapp", bg: "#25D366", fg: "#fff", href: "https://wa.me/?text=" + et + "%20" + eu },
{ key: "share_messenger", id: "messenger", label: "Messenger", ico: "#i-messenger", bg: "#0084FF", fg: "#fff", href: isMob ? ("fb-messenger://share/?link=" + eu) : "https://www.messenger.com/", copyFallback: !isMob },
{ key: "share_telegram", id: "telegram", label: "Telegram", ico: "#i-telegram", bg: "#26A5E4", fg: "#fff", href: "https://t.me/share/url?url=" + eu + "&text=" + et },
{ key: "share_x", id: "x", label: "X (Twitter)", ico: "#i-x", bg: "#0F1419", fg: "#fff", href: "https://twitter.com/intent/tweet?text=" + et + "&url=" + eu },
{ key: "share_linkedin", id: "linkedin", label: "LinkedIn", ico: "#i-linkedin", bg: "#0A66C2", fg: "#fff", href: "https://www.linkedin.com/sharing/share-offsite/?url=" + eu },
{ key: "share_pinterest", id: "pinterest", label: "Pinterest", ico: "#i-pinterest", bg: "#E60023", fg: "#fff", href: "https://pinterest.com/pin/create/button/?url=" + eu + (ei ? "&media=" + ei : "") + "&description=" + et },
{ key: "share_email", id: "email", label: "Email", ico: "#i-mail", bg: "#475569", fg: "#fff", href: "mailto:?subject=" + et + "&body=" + et + "%0A%0A" + eu }
],
ai: [
{ key: "share_chatgpt", label: "ChatGPT", ico: "#i-chatgpt", bg: "#10A37F", fg: "#fff", href: "https://chatgpt.com/?q=" + prompt },
{ key: "share_claude", label: "Claude", ico: "#i-claude", bg: "#D97757", fg: "#fff", href: "https://claude.ai/new?q=" + prompt },
{ key: "share_gemini", label: "Gemini", ico: "#i-gemini", bg: "#4285F4", fg: "#fff", href: "https://gemini.google.com/app", copyPrompt: true, rawPrompt: decodeURIComponent(prompt) },
{ key: "share_perplexity", label: "Perplexity", ico: "#i-perplexity", bg: "#20808D", fg: "#fff", href: "https://www.perplexity.ai/search?q=" + prompt }
]
};
}
var inlinePlats = document.querySelectorAll("#dp-share-platforms [data-share-platform]");
var cfgChannels = String(cfg.share_channels || "").split(",").map(function(s){ return s.trim().toLowerCase(); }).filter(Boolean);
if (inlinePlats.length) {
var cat = shareCatalog(defUrl, defTitle, defImg), byId = {};
cat.social.forEach(function(item){ byId[item.id] = item; });
inlinePlats.forEach(function(a){
var id = a.getAttribute("data-share-platform"), item = byId[id];
if (!item) return;
if (U.isOff(cfg, item.key) || (cfgChannels.length && cfgChannels.indexOf(id) < 0)) { a.style.display = "none"; return; }
a.href = item.href;
});
}
if (!sheet) return;
var activeUrl = defUrl, activeTitle = defTitle, activeImg = defImg;
function setSheet(open, url, title, img){
if (open && U.isOff(cfg, "share_buttons_enable")) return;
if (open) {
activeUrl = (url || defUrl).split("#")[0]; activeTitle = title || defTitle; activeImg = img || defImg;
var sub = document.getElementById("dp-share-sub"), urlPrev = document.getElementById("dp-share-url-preview");
var prevTitle = document.getElementById("dp-share-prev-title"), prevHost = document.getElementById("dp-share-prev-host"), prevImgWrap = document.getElementById("dp-share-prev-img-wrap");
if (sub) sub.textContent = activeTitle;
if (urlPrev) urlPrev.textContent = activeUrl;
if (prevTitle) prevTitle.textContent = activeTitle;
if (prevHost) { try { prevHost.textContent = new URL(activeUrl).hostname; } catch(e){ prevHost.textContent = activeUrl; } }
if (prevImgWrap) {
if (activeImg && /^https?:\/\//i.test(activeImg)) prevImgWrap.innerHTML = "<img src='" + U.esc(U.optImg ? U.optImg(activeImg, 180, 180) : activeImg) + "' alt='' loading='eager' onerror='this.parentNode.textContent=String.fromCharCode(2474)'/>";
else prevImgWrap.textContent = "প";
}
var data = shareCatalog(activeUrl, activeTitle, activeImg);
var sGrid = document.getElementById("dp-share-social-grid"), sSec = document.getElementById("dp-share-sec-social");
var shareChannels = String(cfg.share_channels || "").split(",").map(function(s){ return s.trim(); }).filter(Boolean);
var enSocial = data.social.filter(function(item){ return shareChannels.length ? shareChannels.indexOf(item.id) > -1 : !U.isOff(cfg, item.key); });
if (sSec) sSec.style.display = enSocial.length ? "" : "none";
if (sGrid) {
sGrid.innerHTML = enSocial.map(function(it){
var darkNeed = (it.id === "x" || it.id === "threads" || it.id === "tumblr") ? " data-dark-fg='1'" : "";
return "<a class='dp-sh-tile' href='" + U.esc(it.href) + "' rel='nofollow noopener noreferrer' target='_blank' data-sh-id='" + U.esc(it.id) + "'" + (it.copyFallback ? " data-sh-copy='1'" : "") + "><span class='dp-sh-brand-circle'" + darkNeed + " style='--sh-bg:" + U.esc(it.bg) + ";--sh-fg:" + U.esc(it.fg) + "'><svg aria-hidden='true' class='dp-icon'><use href='" + U.esc(it.ico) + "'/></svg></span><span>" + U.esc(it.label) + "</span></a>";
}).join("");
sGrid.querySelectorAll("[data-sh-copy='1']").forEach(function(a){
a.addEventListener("click", function(){ U.copyText(activeUrl, "লিংক কপি হয়েছে — মেসেঞ্জারে পেস্ট করুন"); });
});
}
var aGrid = document.getElementById("dp-share-ai-grid"), aSec = document.getElementById("dp-share-sec-ai");
var enAi = U.isOff(cfg, "share_ai_enable") ? [] : data.ai.filter(function(item){ return !U.isOff(cfg, item.key); });
if (aSec) aSec.style.display = enAi.length ? "" : "none";
if (aGrid) {
aGrid.innerHTML = enAi.map(function(it){
return "<a class='dp-sh-ai-btn' href='" + U.esc(it.href) + "' rel='nofollow noopener noreferrer' target='_blank'" + (it.copyPrompt ? " data-ai-prompt='" + U.esc(it.rawPrompt) + "'" : "") + " style='--sh-bg:" + U.esc(it.bg) + ";--sh-fg:" + U.esc(it.fg) + "'><span class='dp-sh-ai-left'><span class='dp-sh-brand-circle' style='--sh-bg:" + U.esc(it.bg) + ";--sh-fg:" + U.esc(it.fg) + "'><svg aria-hidden='true' class='dp-icon'><use href='" + U.esc(it.ico) + "'/></svg></span><span>" + U.esc(it.label) + "</span></span><span aria-hidden='true' class='dp-sh-ai-ext'>&#8599;</span></a>";
}).join("");
aGrid.querySelectorAll("[data-ai-prompt]").forEach(function(a){
a.addEventListener("click", function(){ U.copyText(a.getAttribute("data-ai-prompt"), "প্রম্পট কপি হয়েছে — Gemini-তে পেস্ট করুন"); });
});
}
var showCopy = !U.isOff(cfg, "share_copy"), showQr = !U.isOff(cfg, "share_qr"), showPrint = !U.isOff(cfg, "share_print") && !U.isOff(cfg, "print_button_enable"), showNative = !!navigator.share && !U.isOff(cfg, "share_native");
var copyBar = document.getElementById("dp-share-copy-bar"), qrBtn = document.getElementById("dp-share-qr-btn"), prBtn = document.getElementById("dp-share-print-btn"), natBtn = document.getElementById("dp-share-native-btn"), uSec = document.getElementById("dp-share-sec-utils"), qrBox = document.getElementById("dp-qr-box");
if (copyBar) copyBar.style.display = showCopy ? "" : "none";
if (qrBtn) { qrBtn.style.display = showQr ? "" : "none"; qrBtn.setAttribute("aria-expanded", "false"); }
if (prBtn) prBtn.style.display = showPrint ? "" : "none";
if (natBtn) natBtn.classList.toggle("d-none", !showNative);
if (qrBox) qrBox.classList.remove("is-open");
if (uSec) uSec.style.display = (showCopy || showQr || showPrint || showNative) ? "" : "none";
DP._shOpener = document.activeElement;
sheet.style.transform = ""; sheet.classList.remove("is-dragging");
sheet.inert = false; sheet.removeAttribute("inert"); sheet.classList.add("is-open"); sheet.setAttribute("aria-hidden", "false");
if (back) back.classList.add("is-open");
var trig = document.getElementById("native-post-share"); if (trig) trig.setAttribute("aria-expanded", "true");
if (DP.lockScroll) DP.lockScroll(true, "share");
U.trapFocus(sheet);
if (closeBtn) closeBtn.focus();
} else {
sheet.classList.remove("is-open"); sheet.setAttribute("aria-hidden", "true"); sheet.inert = true; sheet.style.transform = "";
if (back) back.classList.remove("is-open");
var trig2 = document.getElementById("native-post-share"); if (trig2) trig2.setAttribute("aria-expanded", "false");
if (DP.lockScroll) DP.lockScroll(false, "share");
if (DP._shOpener && DP._shOpener.focus) DP._shOpener.focus();
}
}
DP.openShareSheet = function(u, t, i){ setSheet(true, u, t, i); };
DP.closeShareSheet = function(){ setSheet(false); };
if (closeBtn) closeBtn.addEventListener("click", function(){ setSheet(false); });
if (back) back.addEventListener("click", function(){ setSheet(false); });
document.addEventListener("keydown", function(ev){ if (ev.key === "Escape" && sheet.classList.contains("is-open")) setSheet(false); });
var copyGo = document.getElementById("dp-share-copy-go"), qrToggle = document.getElementById("dp-share-qr-btn"), qrDl = document.getElementById("dp-qr-dl"), prGo = document.getElementById("dp-share-print-btn"), natGo = document.getElementById("dp-share-native-btn");
if (copyGo) copyGo.addEventListener("click", function(){
U.copyText(activeUrl, "পোস্টের লিংক কপি হয়েছে");
copyGo.classList.add("is-copied");
var sp = copyGo.querySelector("span");
if (sp) { var orig = sp.textContent; sp.textContent = "কপি হয়েছে ✓"; setTimeout(function(){ copyGo.classList.remove("is-copied"); sp.textContent = orig; }, 1600); }
});
if (prGo) prGo.addEventListener("click", function(){ setSheet(false); setTimeout(function(){ window.print(); }, 180); });
if (natGo) natGo.addEventListener("click", function(){ if (navigator.share) navigator.share({ title: activeTitle, url: activeUrl }).catch(function(e){ if (window.DP && DP.debug) DP.debug(e); }); });
if (qrToggle) {
qrToggle.addEventListener("click", function(){
var box = document.getElementById("dp-qr-box"), cvs = document.getElementById("dp-qr-canvas");
if (!box) return;
var open = box.classList.toggle("is-open");
qrToggle.setAttribute("aria-expanded", open ? "true" : "false");
if (open && cvs) renderQrToCanvas(cvs, activeUrl);
});
}
if (qrDl) {
qrDl.addEventListener("click", function(ev){
ev.preventDefault();
var cvs = document.getElementById("dp-qr-canvas");
if (!cvs || !renderQrToCanvas(cvs, activeUrl)) { U.toast("QR কোড তৈরি করা যায়নি"); return; }
if (cvs.toBlob) {
cvs.toBlob(function(blob){
if (!blob) { U.toast("QR কোড তৈরি করা যায়নি"); return; }
var u = URL.createObjectURL(blob), a = document.createElement("a");
a.href = u; a.download = "pratnalap-qr.png"; document.body.appendChild(a); a.click(); document.body.removeChild(a);
setTimeout(function(){ URL.revokeObjectURL(u); }, 1200);
U.toast("QR কোড PNG ডাউনলোড হয়েছে");
}, "image/png");
} else {
try {
var a2 = document.createElement("a"); a2.href = cvs.toDataURL("image/png"); a2.download = "pratnalap-qr.png";
document.body.appendChild(a2); a2.click(); document.body.removeChild(a2);
U.toast("QR কোড PNG ডাউনলোড হয়েছে");
} catch(e){ U.toast("QR কোড তৈরি করা যায়নি"); }
}
});
}
if (handle) {
var hy = 0, curDy = 0, dragging = false;
handle.addEventListener("touchstart", function(ev){ if (ev.touches && ev.touches[0]) { hy = ev.touches[0].clientY; curDy = 0; dragging = true; sheet.classList.add("is-dragging"); } }, { passive: true });
handle.addEventListener("touchmove", function(ev){ if (!dragging || !ev.touches || !ev.touches[0]) return; curDy = Math.max(0, ev.touches[0].clientY - hy); sheet.style.transform = "translate3d(-50%," + curDy + "px,0)"; if (ev.cancelable) ev.preventDefault(); }, { passive: false });
var endShDrag = function(){ if (!dragging) return; dragging = false; sheet.classList.remove("is-dragging"); if (curDy > 80) setSheet(false); else sheet.style.transform = ""; };
handle.addEventListener("touchend", endShDrag, { passive: true }); handle.addEventListener("touchcancel", endShDrag, { passive: true });
}
}
function initReader(){
var toolbar = document.getElementById("dp-reader-toolbar"), single = document.getElementById("single-content");
if (!toolbar || !single) return;
var cfg = U.getCfg ? U.getCfg() : {};
function readThemePostSize(){
try {
var raw = window.getComputedStyle(document.documentElement).getPropertyValue("--dp-post-size").trim();
var px = parseInt(raw, 10);
if (px >= 14 && px <= 26) return px;
} catch(e){}
return 20;
}
var baseSize = readThemePostSize();
var prefs = { size: baseSize, sizeCustom: false, type: "sans", width: "standard", lh: "normal", sepia: "auto" };
try {
var s = window.__dpEarlyReader || JSON.parse(localStorage.getItem("dpReaderPrefs_v1") || "null");
if (s && typeof s === "object") {
if (s.sizeCustom && s.size >= 14 && s.size <= 26) { prefs.size = parseInt(s.size, 10); prefs.sizeCustom = true; }
prefs.type = s.type === "serif" ? "serif" : "sans";
prefs.width = (s.width === "narrow" || s.width === "wide") ? s.width : "standard";
prefs.lh = (s.lh === "compact" || s.lh === "relaxed") ? s.lh : "normal";
prefs.sepia = (s.sepia === "light-sepia" || s.sepia === "dark-sepia") ? s.sepia : "auto";
}
} catch(e){ if (window.DP && DP.debug) DP.debug(e); }
function ensureSerifFont(){
if (U.isOff(cfg, "editorial_serif_enable") || document.getElementById("dp-serif-font-css")) return;
var l = document.createElement("link");
l.id = "dp-serif-font-css"; l.rel = "stylesheet";
l.href = "https://fonts.googleapis.com/css2?family=Noto+Serif+Bengali:wght@400;600;700&display=swap";
document.head.appendChild(l);
}
var controls = document.getElementById("dp-reader-controls"), rmBtn = document.getElementById("dp-rm-toggle"), rmExit = document.getElementById("dp-rm-exit"), resetBtn = document.getElementById("dp-rc-reset"), sizeVal = document.getElementById("dp-rc-size-val");
function save(){ try { localStorage.setItem("dpReaderPrefs_v1", JSON.stringify(prefs)); } catch(e){ if (window.DP && DP.debug) DP.debug(e); } }
function apply(){
var de = document.documentElement;
document.body.setAttribute("data-post-reader-type", prefs.type);
document.body.setAttribute("data-post-reader-width", prefs.width);
if (prefs.type === "serif") ensureSerifFont();
if (prefs.sizeCustom) single.style.setProperty("--dp-reader-font-size", prefs.size + "px");
else single.style.removeProperty("--dp-reader-font-size");
var lhVal = prefs.lh === "compact" ? "1.58" : (prefs.lh === "relaxed" ? "2.05" : "1.8");
single.style.setProperty("--dp-reader-line-height", lhVal);
if (de.classList.contains("dp-reading-mode")) {
var autoTone = de.classList.contains("dark-mode") ? "dark-sepia" : "light-sepia";
de.setAttribute("data-rm-sepia", prefs.sepia === "auto" ? autoTone : prefs.sepia);
}
if (sizeVal) sizeVal.textContent = (prefs.sizeCustom ? prefs.size : baseSize) + "px";
document.querySelectorAll("[data-rc-type]").forEach(function(b){ b.setAttribute("aria-pressed", b.getAttribute("data-rc-type") === prefs.type ? "true" : "false"); });
document.querySelectorAll("[data-rc-width]").forEach(function(b){ b.setAttribute("aria-pressed", b.getAttribute("data-rc-width") === prefs.width ? "true" : "false"); });
document.querySelectorAll("[data-rc-lh]").forEach(function(b){ b.setAttribute("aria-pressed", b.getAttribute("data-rc-lh") === prefs.lh ? "true" : "false"); });
document.querySelectorAll("[data-rc-sepia]").forEach(function(b){ b.setAttribute("aria-pressed", b.getAttribute("data-rc-sepia") === prefs.sepia ? "true" : "false"); });
}
apply();
function setRm(on){
var de = document.documentElement;
if (on && typeof DP.closeThemePanel === "function") DP.closeThemePanel();
if (on) {
var wasDark = de.classList.contains("dark-mode");
de.setAttribute("data-rm-sepia", prefs.sepia === "auto" ? (wasDark ? "dark-sepia" : "light-sepia") : prefs.sepia);
de.classList.add("dp-reading-mode");
} else {
de.classList.remove("dp-reading-mode");
de.removeAttribute("data-rm-sepia");
if (typeof DP.applyTheme === "function") DP.applyTheme();
}
if (rmBtn) rmBtn.setAttribute("aria-pressed", on ? "true" : "false");
if (controls) controls.classList.toggle("is-open", on);
var dRm = document.querySelector("[data-dock='readmode']"); if (dRm) dRm.setAttribute("aria-pressed", on ? "true" : "false");
var rt = document.getElementById("dp-rm-title"), h1 = document.getElementById("dp-post-h1");
if (rt && h1) rt.textContent = h1.textContent.trim();
apply();
}
DP.toggleReadingMode = function(){ setRm(!document.documentElement.classList.contains("dp-reading-mode")); };
if (rmBtn) rmBtn.addEventListener("click", DP.toggleReadingMode);
if (rmExit) rmExit.addEventListener("click", function(){ setRm(false); });
document.addEventListener("keydown", function(ev){
if (ev.key === "Escape" && document.documentElement.classList.contains("dp-reading-mode")) { setRm(false); return; }
if (ev.ctrlKey || ev.metaKey || ev.altKey) return;
var ae = document.activeElement, tag = ae && ae.tagName ? ae.tagName.toLowerCase() : "";
if (tag === "input" || tag === "textarea" || tag === "select" || (ae && ae.isContentEditable)) return;
if (ev.key === "r" || ev.key === "R") { ev.preventDefault(); DP.toggleReadingMode(); }
else if ((ev.key === "s" || ev.key === "S") && DP.openShareSheet) { ev.preventDefault(); DP.openShareSheet(); }
else if (ev.key === "b" || ev.key === "B") { var bm = document.getElementById("dp-rt-bookmark"); if (bm) { ev.preventDefault(); bm.click(); } }
});
var dec = document.getElementById("dp-rc-size-dec"), inc = document.getElementById("dp-rc-size-inc");
if (dec) dec.addEventListener("click", function(){ prefs.size = Math.max(14, (prefs.sizeCustom ? prefs.size : baseSize) - 1); prefs.sizeCustom = true; save(); apply(); });
if (inc) inc.addEventListener("click", function(){ prefs.size = Math.min(26, (prefs.sizeCustom ? prefs.size : baseSize) + 1); prefs.sizeCustom = true; save(); apply(); });
document.querySelectorAll("[data-rc-type]").forEach(function(b){ b.addEventListener("click", function(){ prefs.type = b.getAttribute("data-rc-type"); save(); apply(); }); });
document.querySelectorAll("[data-rc-width]").forEach(function(b){ b.addEventListener("click", function(){ prefs.width = b.getAttribute("data-rc-width"); save(); apply(); }); });
document.querySelectorAll("[data-rc-lh]").forEach(function(b){ b.addEventListener("click", function(){ prefs.lh = b.getAttribute("data-rc-lh") || "normal"; save(); apply(); }); });
document.querySelectorAll("[data-rc-sepia]").forEach(function(b){ b.addEventListener("click", function(){ prefs.sepia = b.getAttribute("data-rc-sepia") || "auto"; save(); apply(); }); });
if (resetBtn) resetBtn.addEventListener("click", function(){ baseSize = readThemePostSize(); prefs = { size: baseSize, sizeCustom: false, type: "sans", width: "standard", lh: "normal", sepia: "auto" }; document.documentElement.style.removeProperty("--dp-reader-font-size"); document.documentElement.style.removeProperty("--dp-reader-line-height"); document.documentElement.style.removeProperty("--dp-reader-measure"); try { localStorage.removeItem("dpReaderPrefs_v1"); } catch(e){} apply(); U.toast("পাঠের সেটিংস রিসেট হয়েছে"); });
var h1El = document.getElementById("dp-post-h1") || document.querySelector("h1.dp-page-body-title");
if (h1El && "IntersectionObserver" in window) {
new IntersectionObserver(function(entries){
document.body.classList.toggle("dp-title-pinned", !entries[0].isIntersecting);
}, { rootMargin: "-64px 0px 0px 0px", threshold: 0 }).observe(h1El);
}
var mobBm = document.getElementById("dp-mobile-post-bm"), rtBm = document.getElementById("dp-rt-bookmark"), mobDock = document.getElementById("dp-mobile-dock"), rtBar = document.querySelector(".dp-rt-actions, .dp-post-actions, #dp-rt-listen"); if (mobDock && rtBar && "IntersectionObserver" in window) { mobDock.classList.add("is-dock-standby"); var dockIo = new IntersectionObserver(function(es){ mobDock.classList.toggle("is-dock-standby", !!(es[0] && es[0].isIntersecting)); }, { threshold: 0.05 }); dockIo.observe(rtBar); }
if (mobBm && rtBm) ["data-bm-url","data-bm-title","data-bm-img","data-bm-cat"].forEach(function(a){ var v = rtBm.getAttribute(a); if (v) mobBm.setAttribute(a, v); });
var shareFn = function(ev){
var t = ev && ev.currentTarget;
var u = (t && t.getAttribute("data-share-url")) || location.href;
var ttl = (t && t.getAttribute("data-share-title")) || (h1El && h1El.textContent.trim()) || document.title;
var img = (t && t.getAttribute("data-share-img")) || "";
if (DP.openShareSheet) DP.openShareSheet(u, ttl, img);
};
var rtShare = document.getElementById("dp-rt-share"); if (rtShare) rtShare.addEventListener("click", shareFn);
document.querySelectorAll("[data-dock]").forEach(function(btn){
btn.addEventListener("click", function(){
var act = btn.getAttribute("data-dock");
if (act === "listen") { var lb = document.getElementById("dp-rt-listen"); if (lb) { lb.click(); var pl = document.getElementById("dp-tts-player"); if (pl && pl.classList.contains("is-open")) pl.scrollIntoView({ behavior: "smooth", block: "center" }); } }
else if (act === "toc") { if (DP.toggleToc) DP.toggleToc(); else U.toast("এই গল্পে কোনো সূচিপত্র নেই"); }
else if (act === "bookmark") { if (rtBm) rtBm.click(); }
else if (act === "readmode") { DP.toggleReadingMode(); }
else if (act === "share") { shareFn(); }
});
});
var copyBtn = document.getElementById("copy-post-link");
if (copyBtn) copyBtn.addEventListener("click", function(){
U.copyText(copyBtn.getAttribute("data-copy-url") || location.href, "পোস্টের লিংক কপি হয়েছে");
copyBtn.classList.add("is-copied");
var lb = copyBtn.querySelector(".dp-copy-label");
if (lb) { var orig = lb.textContent; lb.textContent = "কপি হয়েছে ✓"; setTimeout(function(){ copyBtn.classList.remove("is-copied"); lb.textContent = orig; }, 1800); }
});
var natShare = document.getElementById("native-post-share"); if (natShare) natShare.addEventListener("click", shareFn);
var printBtn = document.getElementById("dp-print-btn"); if (printBtn) printBtn.addEventListener("click", function(){ window.print(); });
}
function openQuoteStudio(quoteText, postTitleText){
var modal = document.getElementById("dp-quote-studio"), cvs = document.getElementById("dp-qs-canvas"), clsBtn = document.getElementById("dp-qs-close"), dlBtn = document.getElementById("dp-qs-dl"), cpBtn = document.getElementById("dp-qs-copy");
if (!modal || !cvs) return;
var state = { ratio: "4:5", theme: "paper", size: "md" };
var palettes = {
paper:      { bg1: "#FAF7F2", bg2: "#F1EAE0", border: "rgba(23,50,77,0.26)", accent: "#9E472A", text: "#141A21", meta: "#555D66" },
obsidian:   { bg1: "#11141B", bg2: "#1B212E", border: "rgba(227,179,65,0.34)", accent: "#E3B341", text: "#F8FAFC", meta: "#94A3B8" },
terracotta: { bg1: "#3A1910", bg2: "#5A2718", border: "rgba(245,208,169,0.36)", accent: "#F5D0A9", text: "#FDF8F3", meta: "#E6C7B3" }
};
var sizeMults = { sm: 0.86, md: 1, lg: 1.16 };
function paint(){
var W = state.ratio === "16:9" ? 1200 : 1080;
var H = state.ratio === "16:9" ? 630 : (state.ratio === "4:5" ? 1350 : 1080);
cvs.width = W; cvs.height = H;
var ctx = cvs.getContext("2d"), p = palettes[state.theme] || palettes.paper;
var g = ctx.createLinearGradient(0, 0, W, H); g.addColorStop(0, p.bg1); g.addColorStop(1, p.bg2);
ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
ctx.strokeStyle = p.border; ctx.lineWidth = 2; ctx.strokeRect(42, 42, W - 84, H - 84);
ctx.strokeRect(54, 54, W - 108, H - 108);
ctx.fillStyle = p.accent; ctx.fillRect(42, 42, W - 84, 9);
ctx.font = "700 22px 'Bornomala','Noto Sans Bengali',sans-serif";
ctx.fillText("✦ প্রত্নালাপ আর্কাইভাল উদ্ধৃতি", 96, state.ratio === "16:9" ? 108 : 124);
ctx.font = "bold " + (state.ratio === "16:9" ? 78 : 96) + "px Georgia, serif"; ctx.fillText("\u201C", 92, state.ratio === "16:9" ? 170 : 226);
var words = String(quoteText || "").trim().slice(0, 420).split(/\s+/);
var baseSz = state.ratio === "16:9" ? (words.length > 26 ? 30 : 36) : (words.length > 42 ? 36 : (words.length > 26 ? 42 : 48));
var fSz = Math.round(baseSz * (sizeMults[state.size] || 1)), lineH = Math.round(fSz * 1.54);
ctx.font = "700 " + fSz + "px 'Bornomala','Noto Sans Bengali',sans-serif"; ctx.fillStyle = p.text;
var lines = [], line = "", maxW = W - 192, maxL = state.ratio === "16:9" ? 5 : 11;
for (var i = 0; i < words.length; i++) {
var test = line ? (line + " " + words[i]) : words[i];
if (ctx.measureText(test).width > maxW && line) { lines.push(line); line = words[i]; if (lines.length >= maxL) break; }
else line = test;
}
if (line && lines.length <= maxL) lines.push(line);
var startY = state.ratio === "16:9" ? 216 : Math.max(290, Math.round((H - 180) / 2 - (lines.length * lineH) / 2));
for (var j = 0; j < lines.length; j++) ctx.fillText(lines[j], 96, startY + j * lineH);
ctx.fillStyle = p.border; ctx.fillRect(96, H - 180, W - 192, 2);
ctx.font = "700 24px 'Bornomala','Noto Sans Bengali',sans-serif"; ctx.fillStyle = p.meta;
ctx.fillText(String(postTitleText || "").trim().slice(0, 62), 96, H - 134);
ctx.font = "800 28px 'Bornomala','Noto Sans Bengali',sans-serif"; ctx.fillStyle = p.accent;
ctx.fillText("প্রত্নালাপ · যা লেখা হয়নি, সেই গল্পের আড্ডা", 96, H - 90);
}
function closeStudio(){ modal.classList.remove("is-open"); modal.setAttribute("aria-hidden", "true"); modal.inert = true; if (DP.lockScroll) DP.lockScroll(false, "qs"); }
if (!modal._bound) {
modal._bound = true;
if (clsBtn) clsBtn.addEventListener("click", closeStudio);
modal.addEventListener("click", function(ev){ if (ev.target === modal) closeStudio(); });
document.addEventListener("keydown", function(ev){ if (ev.key === "Escape" && modal.classList.contains("is-open")) closeStudio(); });
}
modal.querySelectorAll("[data-qs-ratio]").forEach(function(b){ b.onclick = function(){ state.ratio = b.getAttribute("data-qs-ratio"); modal.querySelectorAll("[data-qs-ratio]").forEach(function(x){ x.setAttribute("aria-pressed", x === b ? "true" : "false"); }); paint(); }; });
modal.querySelectorAll("[data-qs-theme]").forEach(function(b){ b.onclick = function(){ state.theme = b.getAttribute("data-qs-theme"); modal.querySelectorAll("[data-qs-theme]").forEach(function(x){ x.setAttribute("aria-pressed", x === b ? "true" : "false"); }); paint(); }; });
modal.querySelectorAll("[data-qs-size]").forEach(function(b){ b.onclick = function(){ state.size = b.getAttribute("data-qs-size") || "md"; modal.querySelectorAll("[data-qs-size]").forEach(function(x){ x.setAttribute("aria-pressed", x === b ? "true" : "false"); }); paint(); }; });
if (dlBtn) dlBtn.onclick = function(){ cvs.toBlob(function(blob){ if (!blob) return; var u = URL.createObjectURL(blob), a = document.createElement("a"); a.href = u; a.download = "pratnalap-quote.png"; document.body.appendChild(a); a.click(); document.body.removeChild(a); setTimeout(function(){ URL.revokeObjectURL(u); }, 1200); U.toast("উক্তি কার্ড ডাউনলোড হয়েছে"); }, "image/png"); };
if (cpBtn) cpBtn.onclick = function(){
if (navigator.clipboard && window.ClipboardItem && cvs.toBlob) {
cvs.toBlob(function(blob){ if (blob) navigator.clipboard.write([new ClipboardItem({ "image/png": blob })]).then(function(){ U.toast("কার্ডের ছবি কপি হয়েছে"); }).catch(function(){ U.copyText("“" + quoteText + "”", "উদ্ধৃতি কপি হয়েছে"); }); }, "image/png");
} else U.copyText("“" + quoteText + "”", "উদ্ধৃতি কপি হয়েছে");
};
modal.inert = false; modal.removeAttribute("inert"); modal.classList.add("is-open"); modal.setAttribute("aria-hidden", "false");
if (DP.lockScroll) DP.lockScroll(true, "qs");
U.trapFocus(modal);
if (document.fonts && document.fonts.ready) document.fonts.ready.then(paint); else paint();
}
DP.renderQuoteCard = openQuoteStudio;
function initPostNavigation(){
var nav = document.getElementById("dp-post-nav"), pager = document.getElementById("pager");
if (!nav || !pager) return;
var cfg = U.getCfg ? U.getCfg() : {};
if (U.isOff(cfg, "up_next_enable")) { pager.remove(); return; }
var hydrated = false;
function fetchTitleFromHtml(url){
var wantNorm = U.normUrl(url);
if (DP._indexData && Array.isArray(DP._indexData.posts)) {
for (var ii = 0; ii < DP._indexData.posts.length; ii++) {
if (DP._indexData.posts[ii] && U.normUrl(DP._indexData.posts[ii].url) === wantNorm && DP._indexData.posts[ii].title) return Promise.resolve(DP._indexData.posts[ii].title);
}
}
var target = url + (url.indexOf("?") > -1 ? "&" : "?") + "m=0";
var ctrl = (typeof AbortController !== "undefined") ? new AbortController() : null;
if (ctrl) setTimeout(function(){ try { ctrl.abort(); } catch(e){ if (window.DP && DP.debug) DP.debug(e); } }, 5500);
return fetch(target, { credentials: "same-origin", signal: ctrl ? ctrl.signal : undefined }).then(function(r){
if (!r.ok) throw new Error("HTTP " + r.status);
return r.text();
}).then(function(html){
var doc = new DOMParser().parseFromString(html, "text/html");
var h1 = doc.querySelector("h1.entry-title, h1.dp-post-body-title, h1");
if (h1 && h1.textContent.trim()) return h1.textContent.trim();
var og = doc.querySelector("meta[property='og:title']");
if (og && og.getAttribute("content")) return og.getAttribute("content").trim();
return (doc.title || "").split("|")[0].trim();
});
}
function run(){
if (hydrated) return; hydrated = true;
var links = Array.prototype.slice.call(nav.querySelectorAll("a.o, a.n"));
if (!links.length) { nav.classList.remove("loading"); nav.classList.add("loaded"); return; }
var finishNav = function(){ nav.classList.remove("loading"); nav.classList.add("loaded"); };
setTimeout(finishNav, 4000);
var feedP = (DP.feeds && DP.feeds.fetch && typeof fetch === "function") ? DP.feeds.fetch("", 50) : Promise.resolve({ posts: [] });
feedP.then(function(res){
var list = (res && res.posts) ? res.posts : [];
var tasks = links.map(function(a){
var href = a.getAttribute("href"), tEl = a.querySelector(".t");
if (!href || !tEl) return Promise.resolve();
var cleanU = href.split("#")[0], targetNorm = U.normUrl(cleanU);
var match = list.filter(function(p){ return p.norm === targetNorm; })[0];
if (match && match.title) { tEl.textContent = match.title; return Promise.resolve(); }
if (typeof fetch !== "function") { tEl.textContent = a.classList.contains("o") ? "পূর্ববর্তী গল্প পড়ুন" : "পরবর্তী গল্প পড়ুন"; return Promise.resolve(); }
return fetchTitleFromHtml(cleanU).then(function(title){
tEl.textContent = title || (a.classList.contains("o") ? "পূর্ববর্তী গল্প পড়ুন" : "পরবর্তী গল্প পড়ুন");
}).catch(function(){
if (!tEl.textContent.trim()) tEl.textContent = a.classList.contains("o") ? "পূর্ববর্তী গল্প পড়ুন" : "পরবর্তী গল্প পড়ুন";
});
});
return Promise.all(tasks).then(finishNav).catch(finishNav);
}).catch(finishNav);
}
if ("IntersectionObserver" in window) {
var io = new IntersectionObserver(function(entries){
if (entries[0].isIntersecting) { io.disconnect(); run(); }
}, { rootMargin: "280px 0px" });
io.observe(pager);
} else run();
}
function initAutoAuthoring(){
var pb = document.getElementById("post-body") || document.getElementById("page-body");
if (!pb || pb.getAttribute("data-dp-authored")) return;
pb.setAttribute("data-dp-authored", "1");
normalizeHeadingOrder(pb);
var h1 = document.getElementById("dp-post-h1"), fallbackTitle = (h1 && h1.textContent.trim()) || document.title || "ইতিহাসের ছবি";
function upgradeBloggerImgUrl(u, width){
if (!u || !/blogger\.googleusercontent\.com|bp\.blogspot\.com/i.test(u)) return u;
if (/\/(?:s\d+|w\d+)(?:-[a-z0-9-]+)?\//i.test(u)) {
return u.replace(/\/(?:s\d+|w\d+)(?:-[a-z0-9-]+)?\//i, "/w" + width + "-rw/");
}
if (/=s\d+(?:-[a-z0-9-]+)?$/i.test(u)) {
return u.replace(/=s\d+(?:-[a-z0-9-]+)?$/i, "=w" + width + "-rw");
}
return u;
}
pb.querySelectorAll("img").forEach(function(img, imgIdx){
if (img.closest(".dp-hp-app, .dp-tl-thumb, .dp-adda-turn-av, .adda-chip-ring, .dp-adda-stories-sec, .dp-fig-medallion, .dp-debate-av")) return;
if (!img.getAttribute("alt")) {
var fig = img.closest("figure"), cap = fig && fig.querySelector("figcaption");
img.setAttribute("alt", (cap && cap.textContent.trim()) || fallbackTitle);
}
var origSrc = img.getAttribute("src") || "";
if (origSrc && /blogger\.googleusercontent\.com|bp\.blogspot\.com/i.test(origSrc) && !img.getAttribute("srcset")) {
var isHero = imgIdx === 0;
var mainW = isHero ? 1000 : 800;
img.setAttribute("src", upgradeBloggerImgUrl(origSrc, mainW));
img.setAttribute("srcset", upgradeBloggerImgUrl(origSrc, 480) + " 480w, " + upgradeBloggerImgUrl(origSrc, 800) + " 800w, " + upgradeBloggerImgUrl(origSrc, 1200) + " 1200w");
img.setAttribute("sizes", "(max-width: 768px) 100vw, 860px");
img.setAttribute("decoding", "async");
if (isHero) { img.setAttribute("fetchpriority", "high"); img.removeAttribute("loading"); }
else if (!img.getAttribute("loading")) { img.setAttribute("loading", "lazy"); }
}
if (imgIdx === 0 && pb.id === "post-body") {
var markPortrait = function(){
if (img.naturalWidth > 0 && img.naturalHeight > img.naturalWidth * 1.05) {
var wrapFig = img.closest("figure, .separator, .tr-caption-container");
if (wrapFig) wrapFig.classList.add("is-portrait-hero");
}
};
if (img.complete) markPortrait(); else img.addEventListener("load", markPortrait, { once: true });
}
});
pb.querySelectorAll("iframe[src]").forEach(function(ifr){
var m = (ifr.getAttribute("src") || "").match(/(?:youtube\.com\/embed\/|youtube-nocookie\.com\/embed\/|youtu\.be\/)([a-zA-Z0-9_-]{6,})/);
if (!m || !m[1]) return;
var fac = document.createElement("div");
fac.className = "dp-yt-facade"; fac.setAttribute("data-yt-id", m[1]);
fac.setAttribute("data-yt-title", ifr.getAttribute("title") || "ভিডিও দেখুন");
ifr.parentNode.replaceChild(fac, ifr);
});
var calloutMap = [
{ re: /^\[তথ্য\s*:\]\s*/i, cls: "dp-callout", title: "গুরুত্বপূর্ণ তথ্য" },
{ re: /^\[সতর্কতা\s*:\]\s*/i, cls: "dp-callout dp-callout-warning", title: "সতর্কতা" },
{ re: /^\[টিপস\s*:\]\s*/i, cls: "dp-callout dp-callout-tip", title: "সহায়ক টিপস" },
{ re: /^\[উৎস\s*:\]\s*/i, cls: "dp-source-box", title: "তথ্যসূত্র" }
];
pb.querySelectorAll("p").forEach(function(p){
var txt = p.textContent || "";
for (var i = 0; i < calloutMap.length; i++) {
if (calloutMap[i].re.test(txt)) {
p.innerHTML = p.innerHTML.replace(calloutMap[i].re, "");
var box = document.createElement("aside"); box.className = calloutMap[i].cls;
box.innerHTML = "<p class='dp-callout-title'>" + calloutMap[i].title + "</p><p>" + p.innerHTML + "</p>";
p.parentNode.replaceChild(box, p);
break;
}
}
});
var fns = [];
function walkText(node){
if (node.nodeType === 3) {
var val = node.nodeValue || "";
if (val.indexOf("[[fn:") === -1 && val.indexOf("{{") === -1) return;
var span = document.createElement("span"), dirty = false;
var html = U.esc(val).replace(/\[\[fn:([^\]]+)\]\]/g, function(_, body){
dirty = true; var idx = fns.length + 1; fns.push(body.trim());
return "<a class='dp-fn-ref' id='fnref-" + idx + "' href='#fn-" + idx + "'>[" + U.toBn(idx) + "]</a>";
}).replace(/\{\{([^|{}]+)\|([^|{}]+)\}\}/g, function(_, term, def){
dirty = true;
return "<span class='dp-glossary' data-tip='" + def.trim() + "'>" + term.trim() + "</span>";
});
if (dirty) { span.innerHTML = html; while (span.firstChild) node.parentNode.insertBefore(span.firstChild, node); node.parentNode.removeChild(node); }
} else if (node.nodeType === 1 && !/^(CODE|PRE|SCRIPT|STYLE|A)$/.test(node.tagName)) {
Array.prototype.slice.call(node.childNodes).forEach(walkText);
}
}
walkText(pb);
if (fns.length) {
var fnBox = document.createElement("section"); fnBox.className = "dp-source-box"; fnBox.setAttribute("aria-label", "পাদটীকা ও তথ্যসূত্র");
fnBox.innerHTML = "<p class='dp-callout-title'>পাদটীকা ও তথ্যসূত্র</p><ol>" + fns.map(function(txt, i){
var num = i + 1; return "<li id='fn-" + num + "'>" + txt + " <a class='dp-fn-backref' href='#fnref-" + num + "' aria-label='ফিরে যান'>↩</a></li>";
}).join("") + "</ol>";
pb.appendChild(fnBox);
}
}
function initDiscoveryAndSchema(){
var postBody = document.getElementById("post-body"); if (!postBody) return;
var qPop = document.getElementById("dp-quote-pop");
var lastSelText = "";
if (qPop) {
document.addEventListener("selectionchange", function(){
var sel = window.getSelection ? window.getSelection() : null;
var txt = sel ? sel.toString().trim() : "";
if (txt.length < 15 || txt.length > 420 || !sel.rangeCount || !postBody.contains(sel.anchorNode)) { qPop.classList.remove("is-show"); return; }
lastSelText = txt;
var rect = sel.getRangeAt(0).getBoundingClientRect();
var topPos = rect.top - 52;
if (topPos < 72) topPos = rect.bottom + 10;
qPop.style.top = Math.max(66, Math.min(window.innerHeight - 60, topPos)) + "px";
qPop.style.left = Math.max(12, Math.min(window.innerWidth - 290, rect.left + rect.width / 2 - 135)) + "px";
qPop.classList.add("is-show");
});
window.addEventListener("scroll", function(){ if (qPop.classList.contains("is-show")) qPop.classList.remove("is-show"); }, { passive: true });
document.addEventListener("touchstart", function(ev){ if (qPop.classList.contains("is-show") && !qPop.contains(ev.target)) qPop.classList.remove("is-show"); }, { passive: true });
qPop.querySelectorAll("[data-qpop]").forEach(function(b){
b.addEventListener("click", function(){
var act = b.getAttribute("data-qpop");
qPop.classList.remove("is-show");
if (act === "copy") U.copyText("“" + lastSelText + "” — " + location.href, "উদ্ধৃতি কপি হয়েছে");
else if (act === "share") {
if (DP.openShareSheet) DP.openShareSheet(location.href, "“" + lastSelText.slice(0, 120) + "”");
else if (navigator.share) navigator.share({ text: "“" + lastSelText + "”", url: location.href }).catch(function(e){ if (window.DP && DP.debug) DP.debug(e); });
else U.copyText("“" + lastSelText + "” — " + location.href, "শেয়ারের জন্য উদ্ধৃতি কপি হয়েছে");
} else if (act === "card") {
var h1El = document.getElementById("dp-post-h1");
openQuoteStudio(lastSelText, (h1El && h1El.textContent) || document.title);
} else if (act === "speak" && DP.tts && DP.tts.speakSnippet) {
DP.tts.speakSnippet(lastSelText);
}
});
});
}
var rawLblEl = document.getElementById("dp-raw-post-labels");
var rawLbls = rawLblEl ? rawLblEl.textContent.split(",").map(function(s){ return s.trim(); }).filter(Boolean) : [];
var seriesTag = rawLbls.filter(function(l){ return l.indexOf("#series:") === 0 || l.indexOf("#series-") === 0; })[0];
var seriesMount = document.getElementById("dp-series-mount");
if (seriesTag && seriesMount && typeof fetch === "function") {
DP.feeds.fetch(seriesTag, 20).then(function(r){
var list = (r.posts || []).slice().reverse();
if (list.length < 2) return;
var curNorm = U.normUrl(location.href), sName = seriesTag.replace(/^#series[:-]/, "").trim(), curIdx = -1;
list.forEach(function(p, idx){ if (p.norm === curNorm) curIdx = idx; });
var navHtml = "";
if (curIdx > -1 && (curIdx > 0 || curIdx < list.length - 1)) {
var prevP = curIdx > 0 ? list[curIdx - 1] : null;
var nextP = curIdx < list.length - 1 ? list[curIdx + 1] : null;
navHtml = "<nav class='dp-series-nav' aria-label='ধারাবাহিক নেভিগেশন'>" +
(prevP ? "<a class='dp-series-nav-link is-prev' href='" + U.esc(U.safeUrl(prevP.url)) + "'><span class='dp-series-nav-dir'>← আগের পর্ব (পর্ব " + U.toBn(curIdx) + ")</span><span class='dp-series-nav-title'>" + U.esc(prevP.title) + "</span></a>" : "<span></span>") +
(nextP ? "<a class='dp-series-nav-link is-next' href='" + U.esc(U.safeUrl(nextP.url)) + "'><span class='dp-series-nav-dir'>পরের পর্ব (পর্ব " + U.toBn(curIdx + 2) + ") →</span><span class='dp-series-nav-title'>" + U.esc(nextP.title) + "</span></a>" : "") +
"</nav>";
}
var histRead = {};
if (DP.store && DP.store.getHistory) DP.store.getHistory().forEach(function(h){ if (h && h.norm && (h.completed || h.pct >= 70)) histRead[h.norm] = true; });
seriesMount.innerHTML = "<aside class='dp-series-box' aria-label='ধারাবাহিক'><div class='dp-series-head'><svg aria-hidden='true' class='dp-icon'><use href='#i-scroll'/></svg><span>ধারাবাহিক: " + U.esc(sName) + " (" + U.toBn(list.length) + " পর্ব)</span></div><ol class='dp-series-list'>" + list.map(function(p, idx){
var isCur = p.norm === curNorm, doneBadge = (!isCur && histRead[p.norm]) ? "<span class='dp-series-done-badge'>পড়া হয়েছে</span>" : "";
return "<li class='d-flex align-items-center gap-2'>" + (isCur ? "<span class='is-current'>পর্ব " + U.toBn(idx + 1) + ": " + U.esc(p.title) + " (বর্তমানে পড়ছেন)</span>" : "<a href='" + U.esc(U.safeUrl(p.url)) + "'>পর্ব " + U.toBn(idx + 1) + ": " + U.esc(p.title) + "</a>" + doneBadge) + "</li>";
}).join("") + "</ol>" + navHtml + "</aside>";
});
}
var citeBox = document.getElementById("dp-cite-box");
if (citeBox) {
var h1Cite = document.getElementById("dp-post-h1"), authEl = document.querySelector(".dp-post-meta-strip .dp-pm-item a"), pubTimeEl = document.querySelector(".dp-pm-time");
var cTitle = (h1Cite && h1Cite.textContent.trim()) || document.title;
var cSiteEl = document.querySelector("meta[property='og:site_name']"); var cSite = (cSiteEl && cSiteEl.getAttribute("content")) || "প্রত্নালাপ"; var cAuth = (authEl && authEl.textContent.trim()) || cSite;
var cIso = (pubTimeEl && pubTimeEl.getAttribute("datetime")) || "";
var cYear = cIso.slice(0, 4) || String(new Date().getFullYear());
var cDateFull = U.fmtDate(cIso) || U.toBn(cYear);
var canonLink = document.querySelector("link[rel='canonical']");
var cUrl = (canonLink && canonLink.getAttribute("href")) ? canonLink.getAttribute("href").split("#")[0].split("?")[0] : (location.origin + location.pathname);
var citeFormats = {
bn: cAuth + " (" + U.toBn(cYear) + ")। \"" + cTitle + "\"। " + cSite + "। " + cUrl,
apa: cAuth + ". (" + cYear + "). " + cTitle + ". " + cSite + ". " + cUrl,
mla: cAuth + ". \"" + cTitle + ".\" " + cSite + ", " + cDateFull + ", " + cUrl + "."
};
var activeCiteMode = "bn";
citeBox.classList.remove("d-none");
citeBox.innerHTML = "<div class='dp-cite-text'><div class='dp-cite-head-row'><strong>তথ্যসূত্র (Citation)</strong><div class='dp-cite-modes' role='group' aria-label='উদ্ধৃতি ধরন'><button type='button' class='dp-cite-mode-btn' data-cite-fmt='bn' aria-pressed='true'>বাংলা</button><button type='button' class='dp-cite-mode-btn' data-cite-fmt='apa' aria-pressed='false'>APA</button><button type='button' class='dp-cite-mode-btn' data-cite-fmt='mla' aria-pressed='false'>MLA</button></div></div><span id='dp-cite-out'>" + U.esc(citeFormats.bn) + "</span></div><button class='dp-trust-link' id='dp-cite-copy' type='button'><svg aria-hidden='true' class='dp-icon'><use href='#i-copy'/></svg><span>কপি করুন</span></button>";
var citeOut = document.getElementById("dp-cite-out"), ccBtn = document.getElementById("dp-cite-copy");
citeBox.querySelectorAll("[data-cite-fmt]").forEach(function(btn){
btn.addEventListener("click", function(){
activeCiteMode = btn.getAttribute("data-cite-fmt") || "bn";
citeBox.querySelectorAll("[data-cite-fmt]").forEach(function(x){ x.setAttribute("aria-pressed", x === btn ? "true" : "false"); });
if (citeOut) citeOut.textContent = citeFormats[activeCiteMode] || citeFormats.bn;
});
});
if (ccBtn) ccBtn.addEventListener("click", function(){ U.copyText(citeFormats[activeCiteMode] || citeFormats.bn, "তথ্যসূত্র কপি হয়েছে"); });
}
var cfg = U.getCfg(), outerRel = document.getElementById("dp-outer-related"), outerWrap = document.getElementById("dp-outer-related-wrap");
var ymBlocks = Array.prototype.slice.call(document.querySelectorAll(".ym-auto"));
var postLabels = rawLbls.filter(function(l){ return l.charAt(0) !== "#" && !(DP.meta && DP.meta.isMetaLabel && DP.meta.isMetaLabel(l)); });
var primaryLabel = postLabels[0] || "";
if (ymBlocks.length) {
if (U.isOff(cfg, "inpost_related")) { ymBlocks.forEach(function(b){ b.remove(); }); ymBlocks = []; }
else {
var cands = Array.prototype.slice.call(postBody.querySelectorAll(":scope > p, :scope > blockquote, :scope > ul, :scope > ol")).filter(function(el){ return el.textContent.trim().length > 40; });
if (cands.length >= 5) {
[Math.floor(cands.length * 0.32), Math.floor(cands.length * 0.62), Math.min(cands.length - 1, Math.floor(cands.length * 0.88))].forEach(function(idx, si){
if (ymBlocks[si] && cands[idx]) cands[idx].insertAdjacentElement("afterend", ymBlocks[si]);
});
} else if (cands.length > 0) {
cands[cands.length - 1].insertAdjacentElement("afterend", ymBlocks[0]);
ymBlocks.slice(1).forEach(function(b){ b.remove(); }); ymBlocks = [ymBlocks[0]];
} else { ymBlocks.forEach(function(b){ b.remove(); }); ymBlocks = []; }
}
}
var wantOuter = outerRel && !U.isOff(cfg, "outer_related_enable");
if (outerWrap && !wantOuter) outerWrap.style.display = "none";
if ((wantOuter || ymBlocks.length) && typeof fetch === "function") {
var curNorm = U.normUrl(location.href), outerLimit = Math.max(2, parseInt(cfg.outer_related_count, 10) || parseInt(outerRel && outerRel.getAttribute("data-items"), 10) || 6);
var h1Words = U.nfc((document.getElementById("dp-post-h1") && document.getElementById("dp-post-h1").textContent) || "").toLowerCase().split(/\s+/).filter(function(w){ return w.length >= 3; });
DP.feeds.fetch(primaryLabel, 24).then(function(r){
var pool = (r.posts || []).filter(function(p){ return p.norm !== curNorm; });
var needMore = pool.length < (outerLimit + ymBlocks.length + 1) && !U.isOff(cfg, "category_fallback") && !!primaryLabel;
return needMore ? DP.feeds.fetch("", 24).then(function(allR){
var seen = {}; pool.forEach(function(p){ seen[p.norm] = true; });
(allR.posts || []).forEach(function(p){ if (p.norm !== curNorm && !seen[p.norm]) { seen[p.norm] = true; pool.push(p); } });
return pool;
}) : pool;
}).then(function(pool){
if (!pool.length) return;
pool.sort(function(a, b){
function score(p){
var s = 0;
(p.labels || []).forEach(function(l){
if (l === primaryLabel) s += 16;
else if (postLabels.indexOf(l) > -1) s += 10;
else if (seriesTag && l === seriesTag) s += 12;
});
var tl = U.nfc(p.title || "").toLowerCase();
h1Words.forEach(function(w){ if (tl.indexOf(w) > -1) s += 4; });
if (p.isUpdated) s += 2;
return s;
}
return score(b) - score(a);
});
var inlinePicked = pool.slice(0, ymBlocks.length);
ymBlocks.forEach(function(block, bi){
var chosen = inlinePicked[bi]; if (!chosen) return;
var u = U.esc(U.safeUrl(chosen.url)), lbl = cfg.inpost_related_title || "আরও পড়ুন";
block.innerHTML = "<aside class='dp-inline-related-card'><div class='dp-inline-related-kicker'><span class='dp-inline-related-dot'></span><span>" + U.esc(lbl) + "</span><span>· " + U.esc(U.postLabel(chosen)) + "</span></div><div class='dp-inline-related-body'><div class='dp-inline-related-thumb'><a href='" + u + "' tabindex='-1' aria-hidden='true'>" + U.imgTag(chosen, "w264-h152-c", false) + "</a></div><div class='dp-inline-related-info'><p class='dp-inline-related-title'><a href='" + u + "'>" + U.esc(chosen.title) + "</a></p><a class='dp-inline-related-cta' aria-label='পড়ুন: " + U.esc(chosen.title) + "' href='" + u + "'>পড়ুন →</a></div></div></aside>";
block.classList.remove("visually-hidden");
});
if (wantOuter && outerRel) {
var inlineNorms = {}; inlinePicked.forEach(function(ip){ if (ip && ip.norm) inlineNorms[ip.norm] = 1; });
var freshOuter = pool.filter(function(p){ return !inlineNorms[p.norm]; });
var outerPosts = freshOuter.length >= Math.min(2, outerLimit) ? freshOuter.slice(0, outerLimit) : freshOuter.concat(inlinePicked).slice(0, outerLimit);
var curMeta = DP._dpMeta || {};
var idxByNorm = {};
if (DP._indexData && Array.isArray(DP._indexData.posts)) {
DP._indexData.posts.forEach(function(ip){ if (ip && ip.url) idxByNorm[U.normUrl(ip.url)] = ip; });
}
var curPlaces = (curMeta.places || []).map(function(x){ return typeof x === "string" ? x : (x && x.name); }).filter(Boolean);
var curPeople = (curMeta.people || []).map(function(x){ return typeof x === "string" ? x : (x && x.name); }).filter(Boolean);
var curYear = (curMeta.eventStart != null && isFinite(curMeta.eventStart)) ? Number(curMeta.eventStart) : null;
outerPosts = outerPosts.map(function(op){
var copy = Object.assign({}, op);
var im = idxByNorm[op.norm] || {};
var cPlaces = (im.places || []).map(function(x){ return typeof x === "string" ? x : (x && x.name); }).filter(Boolean);
var cPeople = (im.people || []).filter(Boolean);
var sharedPl = curPlaces.filter(function(pl){ return cPlaces.indexOf(pl) > -1; })[0];
var sharedPe = curPeople.filter(function(pe){ return cPeople.indexOf(pe) > -1; })[0];
var sharedLbl = (op.labels || []).filter(function(l){ return postLabels.indexOf(l) > -1; })[0];
if (curYear != null && im.eventStart != null && Math.abs(curYear - Number(im.eventStart)) <= 15) {
var y = Number(im.eventStart);
copy.connReason = "একই সময়কাল (" + (y < 0 ? "খ্রি.পূ. " + U.toBn(-y) : U.toBn(y)) + ")";
} else if (sharedPl) {
copy.connReason = "একই স্থান · " + sharedPl;
} else if (sharedPe) {
copy.connReason = "একই ব্যক্তিত্ব · " + sharedPe;
} else if (curMeta.era && im.era && curMeta.era === im.era) {
copy.connReason = "একই যুগ · " + im.era;
} else if (sharedLbl) {
copy.connReason = (sharedLbl === U.postLabel(op)) ? "সমধর্মী প্রামাণ্য গল্প" : ("একই বিষয় · " + sharedLbl);
} else {
copy.connReason = "সম্পাদকের বাছাই সংযোগ";
}
return copy;
});
outerRel.innerHTML = DP.layouts.related_temp({ title: cfg.outer_related_title || "গল্পের সংযোগ ও সম্পর্কিত লেখা", items: outerLimit, posts: outerPosts });
outerRel.classList.remove("visually-hidden");
}
if (DP.bindReveals) DP.bindReveals();
});
}
}
function initComments(){
var cSection = document.getElementById("comments"); if (!cSection) return;
var bar = document.getElementById("dp-cmt-bar");
var openBtn = document.getElementById("dp-cmt-open-btn");
var drawer = document.getElementById("dp-cmt-drawer");
var backdrop = document.getElementById("dp-cmt-backdrop");
var closeBtn = document.getElementById("dp-cmt-close");
var scrollBox = document.getElementById("dp-cmt-scroll");
var lastOpener = null;
if (document.body.classList.contains("is-single") && bar && !document.getElementById("dp-debate-prompt")) {
var qPrompt = "";
var metaObj = DP._dpMeta || null;
if (!metaObj) {
var msCmt = document.querySelector("#post-body script.dp-meta");
if (msCmt) { try { metaObj = JSON.parse(msCmt.textContent.trim()); } catch(e){} }
}
var decCmt = function(s){
var raw = String(s || ""); if (raw.indexOf("&") < 0) return raw;
var ta = document.createElement("textarea"); ta.innerHTML = raw; return ta.value;
};
if (metaObj && Array.isArray(metaObj.claims) && metaObj.claims.length && metaObj.claims[0] && metaObj.claims[0].claim) {
var clTxt = decCmt(metaObj.claims[0].claim).replace(/[।.?؟\s]+$/, "");
qPrompt = "“" + clTxt + "” — ঐতিহাসিক প্রমাণের আলোকে এই বিষয়ে আপনার ভাবনা কী?";
} else {
var h1Cmt = (document.getElementById("dp-post-h1") && document.getElementById("dp-post-h1").textContent.trim()) || "";
if (/[?？]$/.test(h1Cmt)) qPrompt = h1Cmt + " — আড্ডার বন্ধুদের আলোচনায় আপনার দৃষ্টিভঙ্গি কী?";
else qPrompt = "এই গল্পের কোন অজানা তথ্য বা অধ্যায়টি আপনাকে সবচেয়ে বেশি ভাবিয়ে তুলল?";
}
var hostChar = (Array.isArray(DP.addaChars) && DP.addaChars[0]) || { name: "নিরব", img: "" };
var dpBox = document.createElement("aside");
dpBox.className = "dp-debate-prompt"; dpBox.id = "dp-debate-prompt"; dpBox.setAttribute("aria-label", "আড্ডার শেষ প্রশ্ন ও পাঠক জরিপ");
dpBox.innerHTML = (hostChar.img ? "<img class='dp-debate-av' src='" + U.esc(hostChar.img) + "' alt='" + U.esc(hostChar.name) + "' width='42' height='42' loading='lazy'/>" : "") +
"<div class='dp-debate-body'><span class='dp-debate-kicker'>আড্ডার শেষ প্রশ্ন ও আপনার রায় · " + U.esc(hostChar.name) + "</span><p class='dp-debate-q'>" + U.esc(qPrompt) + "</p>" +
"<div class='dp-poll-wrap' id='dp-reader-poll' role='group' aria-label='পাঠকের তাৎক্ষণিক মতামত'>" +
"<button type='button' class='dp-poll-opt' data-poll-opt='a' aria-pressed='false'><span class='dp-poll-fill' style='transform:scaleX(0)'></span><span class='dp-poll-lbl'>প্রমাণের যুক্তিটা পরিষ্কার</span><span class='dp-poll-pct' data-poll-pct='a'></span></button>" +
"<button type='button' class='dp-poll-opt' data-poll-opt='b' aria-pressed='false'><span class='dp-poll-fill' style='transform:scaleX(0)'></span><span class='dp-poll-lbl'>আরও দলিল ও সংশয় রয়ে গেল</span><span class='dp-poll-pct' data-poll-pct='b'></span></button>" +
"<button type='button' class='dp-poll-opt' data-poll-opt='c' aria-pressed='false'><span class='dp-poll-fill' style='transform:scaleX(0)'></span><span class='dp-poll-lbl'>আজ সম্পূর্ণ নতুন কিছু জানলাম</span><span class='dp-poll-pct' data-poll-pct='c'></span></button>" +
"<span class='dp-poll-meta' id='dp-poll-meta'>১ ক্লিকে আপনার মত জানান</span>" +
"</div>" +
"<button type='button' class='dp-debate-cta' id='dp-debate-reply-btn'>বিস্তারিত মন্তব্য লিখুন &#8594;</button></div>";
bar.parentNode.insertBefore(dpBox, bar);
var drBtn = document.getElementById("dp-debate-reply-btn");
if (drBtn) drBtn.addEventListener("click", function(){ openDrawer({ opener: drBtn, loadForm: true, scrollForm: true }); });
var pollWrap = document.getElementById("dp-reader-poll"), pollMeta = document.getElementById("dp-poll-meta");
if (pollWrap) {
var pCfg = U.getCfg();
var pollApi = pCfg.poll_endpoint || (pCfg.reactions_endpoint ? pCfg.reactions_endpoint.replace(/\/api\/react\b/, "/api/poll") : "https://pratnalap-api.nsdnirob-93.workers.dev/api/poll");
var reactBar = document.getElementById("dp-reactions-bar");
var postKey = (reactBar && reactBar.getAttribute("data-post-id")) || location.pathname.replace(/[^a-zA-Z0-9-]/g, "").slice(-48) || "post";
var lsPollKey = "dpPollVote_v1_" + postKey;
var myVote = ""; try { myVote = localStorage.getItem(lsPollKey) || ""; } catch(e){}
var pollData = { a: 0, b: 0, c: 0, total: 0 };
var paintPoll = function(d, reveal){
pollData = d || pollData;
var tot = Math.max(0, Number(pollData.total) || ((pollData.a || 0) + (pollData.b || 0) + (pollData.c || 0)));
["a", "b", "c"].forEach(function(k){
var btn = pollWrap.querySelector("[data-poll-opt='" + k + "']");
if (!btn) return;
var picked = myVote === k;
btn.classList.toggle("is-picked", picked);
btn.setAttribute("aria-pressed", picked ? "true" : "false");
var pct = (reveal && tot > 0) ? Math.round(((Number(pollData[k]) || 0) / tot) * 100) : 0;
var fill = btn.querySelector(".dp-poll-fill"), pTxt = btn.querySelector("[data-poll-pct]");
if (fill) fill.style.transform = "scaleX(" + (pct / 100).toFixed(4) + ")";
if (pTxt) pTxt.textContent = (reveal && tot > 0) ? (U.toBn(pct) + "%") : "";
});
if (pollMeta) pollMeta.textContent = (reveal && tot > 0) ? ("মোট " + U.toBn(tot) + " জন পাঠক মতামত দিয়েছেন") : "১ ক্লিকে আপনার মত জানান";
};
if (typeof fetch === "function" && /^https?:\/\//i.test(pollApi)) {
fetch(pollApi + "?postId=" + encodeURIComponent(postKey)).then(function(r){ return r.ok ? r.json() : null; }).then(function(d){
if (d) paintPoll(d, !!myVote || (d.total > 0));
}).catch(function(){});
}
pollWrap.addEventListener("click", function(ev){
var optBtn = ev.target.closest("[data-poll-opt]"); if (!optBtn) return;
var ch = optBtn.getAttribute("data-poll-opt");
if (!ch || ch === myVote) return;
var prevVote = myVote;
myVote = ch;
try { localStorage.setItem(lsPollKey, ch); } catch(e){}
if (prevVote && pollData[prevVote] > 0) pollData[prevVote]--;
pollData[ch] = (Number(pollData[ch]) || 0) + 1;
pollData.total = (Number(pollData.a) || 0) + (Number(pollData.b) || 0) + (Number(pollData.c) || 0);
paintPoll(pollData, true);
U.toast("আপনার মতামত আড্ডায় যুক্ত হয়েছে");
if (typeof fetch === "function" && /^https?:\/\//i.test(pollApi)) {
fetch(pollApi, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ postId: postKey, choice: ch, prev: prevVote }) })
.then(function(r){ return r.ok ? r.json() : null; })
.then(function(d){ if (d && d.ok) paintPoll(d, true); })
.catch(function(){});
}
});
}
}
if (backdrop && backdrop.parentNode !== document.body) document.body.appendChild(backdrop);
if (drawer && drawer.parentNode !== document.body) document.body.appendChild(drawer);
var bodyScope = drawer || cSection;
bodyScope.querySelectorAll(".dp-cmt-body a[href]").forEach(function(a){
var card = a.closest(".dp-cmt-card");
if (card && card.querySelector(".dp-cmt-author-badge")) {
a.setAttribute("rel", "noopener noreferrer"); a.setAttribute("target", "_blank"); return;
}
var sp = document.createElement("span");
sp.className = "dp-cmt-link-stripped";
sp.title = "নিরাপত্তার কারণে মন্তব্যে বহিঃসংযোগ নিষ্ক্রিয় করা হয়েছে";
sp.textContent = a.textContent || "";
a.parentNode.replaceChild(sp, a);
});
bodyScope.querySelectorAll(".dp-cmt-body").forEach(function(bodyEl){
function fmtCmtNode(node){
if (node.nodeType === 3) {
var v = node.nodeValue || "";
if (v.indexOf("[quote]") === -1 && v.indexOf("`") === -1) return;
var sp = document.createElement("span"), changed = false;
var html = U.esc(v).replace(/\[quote\]([\s\S]*?)\[\/quote\]/gi, function(_, q){
changed = true; return "<span class='dp-cmt-quote d-block'>" + q.trim() + "</span>";
}).replace(/`([^`\n]{1,120})`/g, function(_, code){
changed = true; return "<code class='dp-cmt-inline-code'>" + code + "</code>";
});
if (changed) { sp.innerHTML = html; while (sp.firstChild) node.parentNode.insertBefore(sp.firstChild, node); node.parentNode.removeChild(node); }
} else if (node.nodeType === 1 && !/^(CODE|PRE|SCRIPT|STYLE)$/.test(node.tagName)) {
Array.prototype.slice.call(node.childNodes).forEach(fmtCmtNode);
}
}
fmtCmtNode(bodyEl);
});
var writeBtn = document.getElementById("comment-button");
var formWrap = document.getElementById("threaded-comment-form");
var iframe = document.getElementById("comment-editor");
var srcLink = document.getElementById("comment-editor-src");
var scriptTa = document.getElementById("comment-script");
var addHolder = document.getElementById("add-comment");
var formTitle = document.getElementById("dp-cmt-form-title");
var cancelBtn = document.getElementById("dp-cmt-cancel-reply");
var rpcLoaded = false;
function loadIframe(url, replyAuthor, shouldScroll){
if (!formWrap || !iframe || !url) return;
var cLoad = document.getElementById("dp-cmt-loading");
if (!cLoad && iframe.parentNode) {
cLoad = document.createElement("div"); cLoad.id = "dp-cmt-loading"; cLoad.className = "dp-cmt-loading";
cLoad.innerHTML = "<span class='dp-inf-spinner' style='display:inline-block'></span><span>মন্তব্য বক্স লোড হচ্ছে...</span>";
iframe.parentNode.insertBefore(cLoad, iframe);
iframe.addEventListener("load", function(){ cLoad.classList.add("d-none"); });
}
if (iframe.getAttribute("src") !== url) { if (cLoad) cLoad.classList.remove("d-none"); iframe.setAttribute("src", url); }
formWrap.classList.remove("d-none");
if (formTitle) formTitle.textContent = replyAuthor ? (replyAuthor + " এর মন্তব্যের উত্তর দিন") : "আপনার মন্তব্য লিখুন";
if (cancelBtn) cancelBtn.classList.toggle("d-none", !replyAuthor);
if (!rpcLoaded && scriptTa) {
rpcLoaded = true;
var m = (scriptTa.value || "").match(/src=['"]([^'"]+)['"]/);
if (m && m[1]) {
var s = document.createElement("script"); s.src = m[1]; s.async = true;
s.onload = function(){ if (typeof window.BLOG_CMT_createIframe === "function") window.BLOG_CMT_createIframe("https://www.blogger.com/rpc_relay.html"); };
document.head.appendChild(s);
}
}
if (shouldScroll) {
setTimeout(function(){ try { formWrap.scrollIntoView({ behavior: "smooth", block: "nearest" }); } catch(e){} }, 120);
}
}
function openDrawer(opts){
if (!drawer) return;
opts = opts || {};
lastOpener = opts.opener || document.activeElement;
drawer.inert = false; drawer.removeAttribute("inert");
drawer.classList.add("is-open");
drawer.setAttribute("aria-hidden", "false");
if (backdrop) { backdrop.classList.add("is-open"); backdrop.setAttribute("aria-hidden", "false"); }
if (openBtn) openBtn.setAttribute("aria-expanded", "true");
document.body.classList.add("dp-cmt-open");
if (DP.lockScroll) DP.lockScroll(true, "cmt");
U.trapFocus(drawer);
var baseSrc = (writeBtn && writeBtn.getAttribute("href")) || (srcLink && srcLink.getAttribute("href"));
if (opts.loadForm && baseSrc) {
if (addHolder && formWrap && formWrap.parentNode !== addHolder) addHolder.appendChild(formWrap);
loadIframe(baseSrc, "", !!opts.scrollForm);
}
if (opts.focusTarget && typeof opts.focusTarget.scrollIntoView === "function") {
setTimeout(function(){ try { opts.focusTarget.scrollIntoView({ behavior: "smooth", block: "center" }); } catch(e){} }, 160);
} else if (closeBtn) {
setTimeout(function(){ try { closeBtn.focus({ preventScroll: true }); } catch(e){ try { closeBtn.focus(); } catch(e2){} } }, 80);
}
}
function closeDrawer(){
if (!drawer || !drawer.classList.contains("is-open")) return;
drawer.classList.remove("is-open");
drawer.setAttribute("aria-hidden", "true");
drawer.inert = true;
if (backdrop) { backdrop.classList.remove("is-open"); backdrop.setAttribute("aria-hidden", "true"); }
if (openBtn) openBtn.setAttribute("aria-expanded", "false");
document.body.classList.remove("dp-cmt-open");
if (DP.lockScroll) DP.lockScroll(false, "cmt");
if (lastOpener && typeof lastOpener.focus === "function") {
try { lastOpener.focus({ preventScroll: true }); } catch(e){}
}
}
if (openBtn) {
openBtn.addEventListener("click", function(ev){
ev.stopPropagation();
openDrawer({ opener: openBtn, loadForm: true, scrollForm: false });
});
}
if (bar) {
bar.addEventListener("click", function(ev){
if (ev.target.closest("#dp-cmt-open-btn")) return;
openDrawer({ opener: openBtn || bar, loadForm: true, scrollForm: false });
});
}
if (closeBtn) closeBtn.addEventListener("click", closeDrawer);
if (backdrop) backdrop.addEventListener("click", closeDrawer);
document.addEventListener("keydown", function(ev){
if (ev.key === "Escape" && drawer && drawer.classList.contains("is-open")) closeDrawer();
});
document.querySelectorAll("a[href='#comments'], a[href$='#comments']").forEach(function(lnk){
lnk.addEventListener("click", function(ev){
if (ev.ctrlKey || ev.metaKey || ev.shiftKey) return;
ev.preventDefault();
openDrawer({ opener: lnk, loadForm: true, scrollForm: false });
});
});
if (writeBtn) {
writeBtn.addEventListener("click", function(ev){
ev.preventDefault();
if (addHolder && formWrap && formWrap.parentNode !== addHolder) addHolder.appendChild(formWrap);
if (drawer && !drawer.classList.contains("is-open")) openDrawer({ opener: writeBtn, loadForm: true, scrollForm: true });
else loadIframe(writeBtn.getAttribute("href") || (srcLink && srcLink.getAttribute("href")), "", true);
});
}
if (cancelBtn) {
cancelBtn.addEventListener("click", function(){
if (addHolder && formWrap) addHolder.appendChild(formWrap);
loadIframe(srcLink && srcLink.getAttribute("href"), "", true);
});
}
bodyScope.querySelectorAll(".comment-reply").forEach(function(rep){
rep.addEventListener("click", function(ev){
ev.preventDefault();
var cid = rep.getAttribute("data-comment-id"), auth = rep.getAttribute("data-comment-author") || "";
var hostLi = rep.closest("li.comment") || document.getElementById("c" + cid);
if (hostLi && formWrap) hostLi.appendChild(formWrap);
if (drawer && !drawer.classList.contains("is-open")) openDrawer({ opener: rep, loadForm: false, scrollForm: false });
loadIframe(rep.getAttribute("href"), auth, true);
});
});
var sortBar = document.getElementById("dp-cmt-sort"), topList = bodyScope.querySelector(".comments-content > ul");
if (sortBar && topList) {
var origItems = Array.prototype.slice.call(topList.children).filter(function(li){ return li.tagName === "LI"; });
origItems.forEach(function(li, idx){ li.setAttribute("data-cmt-idx", String(idx)); });
sortBar.querySelectorAll("[data-cmt-sort]").forEach(function(btn){
btn.addEventListener("click", function(){
var mode = btn.getAttribute("data-cmt-sort");
sortBar.querySelectorAll("[data-cmt-sort]").forEach(function(b){ b.setAttribute("aria-pressed", b === btn ? "true" : "false"); });
var sorted = origItems.slice().sort(function(a, b){
var ia = parseInt(a.getAttribute("data-cmt-idx"), 10) || 0, ib = parseInt(b.getAttribute("data-cmt-idx"), 10) || 0;
return mode === "newest" ? (ib - ia) : (ia - ib);
});
var frag = document.createDocumentFragment();
sorted.forEach(function(li){ frag.appendChild(li); });
topList.appendChild(frag);
if (scrollBox) scrollBox.scrollTop = 0;
});
});
}
var h = window.location.hash || "";
if (h === "#comments" || h === "#comment-form") {
openDrawer({ loadForm: true, scrollForm: h === "#comment-form" });
} else if (/^#c\d+/.test(h)) {
var tgt = document.getElementById(h.slice(1));
if (tgt) openDrawer({ loadForm: false, focusTarget: tgt });
}
}
function initGlossaryAndFootnotes(root){
var triggers = Array.prototype.slice.call(root.querySelectorAll(".dp-glossary[data-tip], a.dp-fn-ref[href^='#fn-']"));
if (!triggers.length) return;
var pop = document.getElementById("dp-tip-popover");
if (!pop) {
pop = document.createElement("div");
pop.id = "dp-tip-popover";
pop.className = "dp-tip-popover";
pop.setAttribute("role", "dialog");
pop.setAttribute("aria-modal", "false");
pop.innerHTML = "<div class='dp-tip-pop-head'><span id='dp-tip-pop-title'></span><button type='button' class='dp-tip-pop-close' aria-label='বন্ধ করুন'>✕</button></div><div id='dp-tip-pop-body'></div>";
document.body.appendChild(pop);
}
var titleEl = document.getElementById("dp-tip-pop-title"), bodyEl = document.getElementById("dp-tip-pop-body"), clsBtn = pop.querySelector(".dp-tip-pop-close"), activeEl = null;
function hidePop(){ pop.classList.remove("is-open"); if (activeEl) { activeEl.setAttribute("aria-expanded", "false"); activeEl = null; } }
function showPop(el, title, tipText){
if (!tipText) return;
activeEl = el;
el.setAttribute("aria-expanded", "true");
if (titleEl) titleEl.textContent = title || "টীকা";
if (bodyEl) bodyEl.textContent = tipText;
pop.classList.add("is-open");
var r = el.getBoundingClientRect(), pw = pop.offsetWidth || 300, ph = pop.offsetHeight || 120;
var left = Math.max(12, Math.min(window.innerWidth - pw - 12, r.left + r.width / 2 - pw / 2));
var top = (r.top - ph - 10 >= 64) ? (r.top - ph - 10) : Math.min(window.innerHeight - ph - 12, r.bottom + 10);
pop.style.left = left + "px";
pop.style.top = Math.max(12, top) + "px";
}
if (clsBtn) clsBtn.addEventListener("click", hidePop);
document.addEventListener("click", function(ev){ if (pop.classList.contains("is-open") && !pop.contains(ev.target) && !ev.target.closest(".dp-glossary[data-tip], a.dp-fn-ref[href^='#fn-']")) hidePop(); });
document.addEventListener("keydown", function(ev){ if (ev.key === "Escape" && pop.classList.contains("is-open")) hidePop(); });
triggers.forEach(function(el){
if (el._dpGlossBound) return; el._dpGlossBound = true;
var isFn = el.matches("a.dp-fn-ref[href^='#fn-']");
if (!isFn) { el.setAttribute("role", "button"); el.setAttribute("tabindex", "0"); }
el.setAttribute("aria-expanded", "false");
function openTrigger(ev){
if (ev.ctrlKey || ev.metaKey) return;
var tip = "", heading = el.textContent.trim();
if (isFn) {
var targetFn = document.getElementById(el.getAttribute("href").slice(1));
if (!targetFn) return;
var clone = targetFn.cloneNode(true);
clone.querySelectorAll(".dp-fn-backref").forEach(function(b){ b.remove(); });
tip = clone.textContent.trim();
heading = "তথ্যসূত্র " + heading;
} else {
tip = (el.getAttribute("data-tip") || "").trim();
}
if (!tip) return;
ev.preventDefault();
if (activeEl === el && pop.classList.contains("is-open")) { hidePop(); return; }
showPop(el, heading, tip);
}
el.addEventListener("click", openTrigger);
el.addEventListener("keydown", function(ev){ if (ev.key === "Enter" || ev.key === " ") openTrigger(ev); });
});
var gCfg = U.getCfg ? U.getCfg() : {};
if (!U.isOff(gCfg, "glossary_index_enable") && !root.querySelector(".dp-glossary-index")) {
var seenTerms = Object.create(null), termList = [];
root.querySelectorAll(".dp-glossary[data-tip]").forEach(function(g){
var term = (g.textContent || "").trim(), tip = (g.getAttribute("data-tip") || "").trim();
var key = term.toLowerCase();
if (!term || !tip || seenTerms[key]) return;
seenTerms[key] = true;
termList.push({ term: term, tip: tip });
});
if (termList.length >= 3) {
var idxBox = document.createElement("details");
idxBox.className = "dp-glossary-index";
idxBox.innerHTML = "<summary>এই লেখার শব্দকোষ (" + U.toBn(termList.length) + "টি পরিভাষা)</summary><ul class='dp-glossary-index-list'>" + termList.map(function(it){ return "<li><strong>" + U.esc(it.term) + ":</strong> " + U.esc(it.tip) + "</li>"; }).join("") + "</ul>";
var srcAnchor = root.querySelector(".dp-sources-v2, .dp-hist-citation, .dp-revision-log");
if (srcAnchor && srcAnchor.parentNode === root) root.insertBefore(idxBox, srcAnchor);
else root.appendChild(idxBox);
}
}
}
function initPostComponents(){
var root = document.getElementById("post-body") || document.getElementById("page-body");
if (!root) return;
var subSrc = root.querySelector("[data-post-subtitle]");
var subEl = document.getElementById("dp-post-subtitle");
if (subSrc && !subSrc.classList.contains("dp-post-subtitle-data") && subEl) {
var subTxt = (subSrc.getAttribute("data-post-subtitle") || "").trim();
if (subTxt) { subEl.textContent = subTxt; subEl.classList.remove("d-none"); }
}
if (document.body.classList.contains("is-single")) {
var cats = Array.prototype.map.call(document.querySelectorAll(".dp-pm-cat, .entry-tag a"), function(el){ return (el.textContent || "").trim(); });
if (cats.some(function(c){ return c === "বিশেষ সংখ্যা" || /^fullpage$/i.test(c); }) || root.querySelector(".dp-fullpage-flag,[data-post-layout='fullpage']")) {
document.body.classList.add("dp-post-fullpage");
}
if (cats.some(function(c){ return c === "স্পনসরড" || /^#?sponsored$/i.test(c); }) || root.querySelector(".dp-sponsored-flag,[data-sponsored]")) {
document.body.classList.add("dp-post-sponsored");
var metaStrip = document.querySelector(".dp-post-meta-strip");
if (metaStrip && !metaStrip.querySelector(".dp-sponsored-badge")) {
var spBadge = document.createElement("span"); spBadge.className = "dp-sponsored-badge"; spBadge.textContent = "স্পনসরড প্রতিবেদন";
metaStrip.insertBefore(spBadge, metaStrip.firstChild);
}
}
var coSrc = root.querySelector("[data-coauthors], .dp-coauthors-data");
if (coSrc) {
var coRaw = (coSrc.getAttribute("data-coauthors") || coSrc.textContent || "").trim();
if (coSrc.classList.contains("dp-coauthors-data")) coSrc.style.display = "none";
var coNames = coRaw.split(/[,\u0964;|]+/).map(function(s){ return s.trim(); }).filter(Boolean);
var authorHost = document.querySelector(".post-author") || document.querySelector(".dp-post-header-v3");
if (coNames.length && authorHost && !authorHost.querySelector(".dp-coauthor-row")) {
var coRow = document.createElement("div"); coRow.className = "dp-coauthor-row";
coRow.innerHTML = "<span>সহ-লেখক ও গবেষণা:</span>" + coNames.map(function(n){ return "<span class='dp-coauthor-chip'>" + U.esc(n) + "</span>"; }).join("");
authorHost.appendChild(coRow);
}
}
}
root.querySelectorAll(".dp-sources-v2").forEach(function(box){
if (box.querySelector(".dp-sources-v2-head")) return;
var cnt = box.querySelectorAll("li").length;
var h = document.createElement("div"); h.className = "dp-sources-v2-head";
h.innerHTML = "<span><svg aria-hidden='true' class='dp-icon'><use href='#i-scroll'/></svg>আর্কাইভ ও তথ্যসূত্র</span>" + (cnt ? "<span class='dp-status-pill is-new'>" + U.toBn(cnt) + "টি সূত্র</span>" : "");
box.insertBefore(h, box.firstChild);
var seenLinkTxt = {};
box.querySelectorAll("li").forEach(function(li, liIdx){
var liTitle = (li.textContent || "").replace(/https?:\/\/\S+/g, "").replace(/\s+/g, " ").trim().slice(0, 56);
li.querySelectorAll("a[href^='http']").forEach(function(a){
var href = a.getAttribute("href") || "", txt = (a.textContent || "").trim();
if (/^https?:\/\//i.test(txt)) {
try { var uObj = new URL(href); a.textContent = uObj.hostname.replace(/^www\./, "") + (uObj.pathname && uObj.pathname !== "/" ? uObj.pathname.slice(0, 32) : ""); } catch(e){ if (window.DP && DP.debug) DP.debug(e); }
}
var normTxt = (a.textContent || "").trim().toLowerCase();
if (normTxt) {
seenLinkTxt[normTxt] = (seenLinkTxt[normTxt] || 0) + 1;
if (seenLinkTxt[normTxt] > 1 || normTxt.length <= 16) {
var ctxLabel = liTitle && liTitle.toLowerCase() !== normTxt ? (a.textContent.trim() + " — " + liTitle) : (a.textContent.trim() + " (সূত্র " + U.toBn(liIdx + 1) + ")");
a.setAttribute("aria-label", ctxLabel);
if (seenLinkTxt[normTxt] > 1) a.textContent = a.textContent.trim() + " [" + U.toBn(seenLinkTxt[normTxt]) + "]";
}
}
Array.prototype.slice.call(li.childNodes).forEach(function(cn){
if (cn.nodeType === 3 && cn.nodeValue && cn.nodeValue.indexOf(href.replace(/^https?:\/\//i, "").slice(0, 24)) > -1) {
cn.nodeValue = cn.nodeValue.replace(/https?:\/\/\S+/g, "").replace(/[()\[\]\s—–-]+$/g, " ").trim();
}
});
});
});
});
var chronoHost = root.querySelector(".dp-auto-chronology, [data-auto-chronology]");
if (chronoHost && !chronoHost.querySelector(".dp-chrono-list")) {
var chronoClone = root.cloneNode(true);
chronoClone.querySelectorAll("script,style,noscript,.dp-auto-chronology,[data-auto-chronology]").forEach(function(el){ el.remove(); });
var bodyTxt = chronoClone.textContent || "";
var yrs = {}, orderedYrs = [];
var ymRe = /(?:^|[^0-9০-৯])([১২][০-৯]{3}|1[0-9]{3}|20[0-2][0-9])(?=[^0-9০-৯]|$)/g, mYr;
while ((mYr = ymRe.exec(bodyTxt)) !== null && orderedYrs.length < 10) {
var yv = U.toBn(mYr[1]);
if (!yrs[yv]) { yrs[yv] = true; orderedYrs.push(yv); }
}
if (orderedYrs.length >= 2) {
chronoHost.classList.add("dp-chrono-bar");
chronoHost.innerHTML = "<p class='dp-chrono-title'><svg aria-hidden='true' class='dp-icon'><use href='#i-hourglass'/></svg><span>ঐতিহাসিক কালপঞ্জি</span></p><div class='dp-chrono-list'>" + orderedYrs.map(function(y){ return "<span class='dp-chrono-chip'>" + U.esc(y) + "</span>"; }).join("") + "</div>";
}
}
root.querySelectorAll(".dp-revision-log").forEach(function(box){
if (box.querySelector(".dp-revision-log-head")) return;
var h = document.createElement("div"); h.className = "dp-revision-log-head";
h.innerHTML = "<span><svg aria-hidden='true' class='dp-icon'><use href='#i-history'/></svg>সংশোধনী ও হালনাগাদ লগ</span>";
box.insertBefore(h, box.firstChild);
});
root.querySelectorAll(".dp-adda-card[data-speaker], [data-speaker]").forEach(function(card){
var sp = (card.getAttribute("data-speaker") || "").trim();
if (!sp || card.querySelector(".dp-speaker-chip")) return;
var chip = document.createElement("span"); chip.className = "dp-speaker-chip"; chip.textContent = sp;
card.insertBefore(chip, card.firstChild);
});
root.querySelectorAll(".dp-timeline-item[data-era]").forEach(function(item){
var era = (item.getAttribute("data-era") || "").trim();
if (!era || item.querySelector(".dp-timeline-era")) return;
var badge = document.createElement("span"); badge.className = "dp-timeline-era";
badge.innerHTML = "<svg aria-hidden='true' class='dp-icon'><use href='#i-hourglass'/></svg>" + U.esc(era);
var dt = item.querySelector(".dp-timeline-date");
if (dt && dt.nextSibling) item.insertBefore(badge, dt.nextSibling);
else item.insertBefore(badge, item.firstChild);
});
root.querySelectorAll(".dp-reading-path").forEach(function(rp){
var list = rp.querySelector("ol, ul"); if (!list) return;
list.classList.add("dp-reading-path-list");
Array.prototype.slice.call(list.children).forEach(function(li, idx){
if (li.tagName !== "LI") return;
li.classList.add("dp-reading-path-step");
if (!li.querySelector(".dp-sec-num")) {
var num = document.createElement("span"); num.className = "dp-sec-num"; num.textContent = U.toBn(idx + 1);
li.insertBefore(num, li.firstChild);
}
});
});
root.querySelectorAll(".dp-map-embed iframe").forEach(function(ifr){
if (!ifr.getAttribute("loading")) ifr.setAttribute("loading", "lazy");
if (!ifr.getAttribute("title")) ifr.setAttribute("title", "ঐতিহাসিক মানচিত্র");
});
root.querySelectorAll("table").forEach(function(tbl){
if (tbl.parentElement && tbl.parentElement.classList.contains("dp-table-scroll")) return;
var w = document.createElement("div"); w.className = "dp-table-scroll";
tbl.parentNode.insertBefore(w, tbl); w.appendChild(tbl);
});
var bodyImgIdx = 0;
root.querySelectorAll("img").forEach(function(im){
if (im.closest(".dp-inline-related-thumb,.dp-embed-card-thumb,.dp-guide-card-thumb,.dp-yt-facade,.dp-yt-defer,.dp-tn-slider")) return;
var rawSrc = im.getAttribute("src") || "";
if (rawSrc && !im.hasAttribute("data-zoom-src")) im.setAttribute("data-zoom-src", rawSrc);
if (bodyImgIdx === 0) { im.setAttribute("loading", "eager"); im.setAttribute("fetchpriority", "high"); im.setAttribute("decoding", "sync"); }
else {
if (!im.hasAttribute("loading")) im.setAttribute("loading", "lazy");
if (!im.hasAttribute("decoding")) im.setAttribute("decoding", "async");
}
bodyImgIdx++;
});
root.querySelectorAll("a[href^='http']").forEach(function(a){
try {
var u = new URL(a.getAttribute("href"), location.href);
if (u.origin !== location.origin) {
if (!a.getAttribute("target")) a.setAttribute("target", "_blank");
var rel = (a.getAttribute("rel") || "").split(/\s+/).filter(Boolean);
if (rel.indexOf("noopener") < 0) rel.push("noopener");
if (rel.indexOf("noreferrer") < 0) rel.push("noreferrer");
a.setAttribute("rel", rel.join(" "));
}
} catch(e){ if (window.DP && DP.debug) DP.debug(e); }
});
initGlossaryAndFootnotes(root);
DP.rebindGlossary = function(){ initGlossaryAndFootnotes(root); };
var lb = document.getElementById("dp-lightbox"), lbStage = document.getElementById("dp-lb-stage"), lbImg = document.getElementById("dp-lb-img"), lbCap = document.getElementById("dp-lb-cap"), lbCnt = document.getElementById("dp-lb-counter"), lbCls = document.getElementById("dp-lb-close"), lbPrev = document.getElementById("dp-lb-prev"), lbNext = document.getElementById("dp-lb-next");
if (lbImg) { lbImg.removeAttribute("width"); lbImg.removeAttribute("height"); }
function isImgUrl(href){ return /\.(jpe?g|png|webp|avif|gif|svg)(\?.*)?$/i.test(href) || /googleusercontent\.com|bp\.blogspot\.com/i.test(href) || /^data:image\//i.test(href); }
var rawCandidates = Array.prototype.slice.call(root.querySelectorAll("[data-zoom],.separator img,.tr-caption-container img,figure img,p > img,.dp-grid-2x2 img,.dp-grid-expand img,.dp-filmstrip-item img,.dp-artifact-card img,.dp-hist-bio img"));
var zoomImgs = [];
rawCandidates.forEach(function(el){
if (el.tagName !== "IMG" || zoomImgs.indexOf(el) >= 0) return;
if (el.getAttribute("data-lightbox") === "false" || el.hasAttribute("data-no-zoom") || el.classList.contains("dp-no-zoom")) return;
if (el.closest("[data-lightbox='false'],[data-no-zoom],.dp-no-zoom,.dp-yt-facade,.dp-yt-defer,.dp-tn-slider,.dp-inline-related-thumb,.dp-embed-card-thumb,.dp-guide-card-thumb,.dp-ad-section,.dp-map-embed")) return;
if (el.complete && el.naturalWidth > 0 && el.naturalWidth < 40 && el.getAttribute("data-zoom") !== "true") return;
var wrapA = el.closest("a[href]");
if (wrapA && !isImgUrl(wrapA.getAttribute("href") || "") && !el.hasAttribute("data-zoom")) return;
zoomImgs.push(el);
});
var lbItems = [], lbIdx = 0, lbOpener = null;
function buildLbItem(el){
var f = el.closest("figure"), tc = el.closest(".tr-caption-container"), a = el.closest("a[href]");
var href = a ? (a.getAttribute("href") || "") : "";
var fallback = el.currentSrc || el.src || el.getAttribute("data-src") || "";
var zoomSrc = el.getAttribute("data-zoom-src") || (a && isImgUrl(href) ? href : "") || fallback;
var capAttr = el.getAttribute("data-caption");
var cap = "";
if (capAttr !== "false") {
var tcCap = tc ? tc.querySelector(".tr-caption") : null;
var figCap = f ? f.querySelector("figcaption") : null;
cap = capAttr || (figCap ? figCap.textContent.trim() : (tcCap ? tcCap.textContent.trim() : (el.getAttribute("title") || el.alt || "")));
}
return { src: zoomSrc, fallback: fallback, cap: cap };
}
function showLb(){
if (!lb || !lbItems.length) return;
lbIdx = (lbIdx + lbItems.length) % lbItems.length;
var c = lbItems[lbIdx];
if (lbStage) lbStage.classList.add("is-loading");
if (lbImg) {
lbImg.onload = function(){ if (lbStage) lbStage.classList.remove("is-loading"); };
lbImg.onerror = function(){
if (c.fallback && lbImg.src !== c.fallback) { lbImg.src = c.fallback; }
else if (lbStage) { lbStage.classList.remove("is-loading"); }
};
lbImg.src = c.src;
lbImg.alt = c.cap || "";
if (lbImg.complete && lbImg.naturalWidth > 0 && lbStage) lbStage.classList.remove("is-loading");
}
if (lbCap) lbCap.textContent = c.cap || "";
if (lbCnt) lbCnt.textContent = U.toBn(lbIdx + 1) + " / " + U.toBn(lbItems.length);
if (lbImg) lbImg.classList.remove("is-zoomed");
if (lbItems.length > 1 && lbItems[(lbIdx + 1) % lbItems.length]) { var nxPre = new Image(); nxPre.src = lbItems[(lbIdx + 1) % lbItems.length].src; }
if (lbPrev) lbPrev.style.display = lbItems.length > 1 ? "inline-flex" : "none";
if (lbNext) lbNext.style.display = lbItems.length > 1 ? "inline-flex" : "none";
lb.inert = false; lb.removeAttribute("inert"); lb.classList.add("is-open"); lb.setAttribute("aria-hidden", "false");
U.trapFocus(lb); if (U.lockScroll) U.lockScroll(true, "lb"); if (lbCls) lbCls.focus();
}
function closeLb(){
if (!lb) return;
lb.classList.remove("is-open"); lb.setAttribute("aria-hidden", "true"); lb.inert = true;
if (lbStage) lbStage.classList.remove("is-loading");
if (U.lockScroll) U.lockScroll(false, "lb");
if (lbOpener && lbOpener.focus) lbOpener.focus();
}
zoomImgs.forEach(function(img, i){
var wrapA = img.closest("a[href]"), useLink = wrapA && isImgUrl(wrapA.getAttribute("href") || "");
img.setAttribute("data-zoom", "true");
var trigger = useLink ? wrapA : img;
if (!useLink) img.setAttribute("tabindex", "0");
else wrapA.setAttribute("data-zoom", "true");
var open = function(ev){
if (ev.ctrlKey || ev.metaKey) return;
ev.preventDefault(); lbOpener = trigger;
lbItems = zoomImgs.map(buildLbItem);
lbIdx = i; showLb();
};
trigger.addEventListener("click", open);
if (!useLink) trigger.addEventListener("keydown", function(ev){ if (ev.key === "Enter" || ev.key === " ") open(ev); });
});
if (lb && !lb._bound) {
lb._bound = true;
var lbTx = 0;
if (lbCls) lbCls.addEventListener("click", closeLb);
if (lbImg) lbImg.addEventListener("click", function(){ lbImg.classList.toggle("is-zoomed"); });
if (lbPrev) lbPrev.addEventListener("click", function(){ lbIdx--; showLb(); });
if (lbNext) lbNext.addEventListener("click", function(){ lbIdx++; showLb(); });
lb.addEventListener("click", function(ev){ if (ev.target === lb || ev.target === lbStage) closeLb(); });
lb.addEventListener("touchstart", function(ev){ if (ev.touches && ev.touches[0]) lbTx = ev.touches[0].clientX; }, { passive: true });
lb.addEventListener("touchend", function(ev){
if (!lbItems.length || lbItems.length < 2 || !ev.changedTouches || !ev.changedTouches[0]) return;
var dx = ev.changedTouches[0].clientX - lbTx;
if (Math.abs(dx) > 45) { lbIdx += (dx < 0 ? 1 : -1); showLb(); }
}, { passive: true });
document.addEventListener("keydown", function(ev){ if (!lb.classList.contains("is-open")) return; if (ev.key === "Escape") closeLb(); else if (ev.key === "ArrowLeft") { lbIdx--; showLb(); } else if (ev.key === "ArrowRight") { lbIdx++; showLb(); } });
}
root.querySelectorAll(".dp-filmstrip-box").forEach(function(box){
var tr = box.querySelector(".dp-filmstrip-track"), p = box.querySelector("[data-strip-prev]"), n = box.querySelector("[data-strip-next]");
if (tr && p) p.addEventListener("click", function(){ tr.scrollBy({ left: -260, behavior: "smooth" }); });
if (tr && n) n.addEventListener("click", function(){ tr.scrollBy({ left: 260, behavior: "smooth" }); });
});
root.querySelectorAll(".dp-yt-facade[data-yt-id], .dp-yt-defer[data-yt-id]").forEach(function(el){
var vid = (el.getAttribute("data-yt-id") || "").replace(/[^a-zA-Z0-9_-]/g, ""); if (!vid) return;
var ratio = (el.getAttribute("data-ratio") || "").trim();
if (ratio) el.style.setProperty("--dp-ratio", ratio);
var title = el.getAttribute("data-yt-title") || "ভিডিও দেখুন", dur = el.getAttribute("data-yt-dur") || "";
if (!el.querySelector("img")) el.innerHTML = "<img src='https://i.ytimg.com/vi/" + U.esc(vid) + "/hqdefault.jpg' alt='" + U.esc(title) + "' width='480' height='360' loading='lazy' decoding='async'/><button type='button' class='dp-yt-play' aria-label='" + U.esc(title) + "'><svg aria-hidden='true' class='dp-icon'><use href='#i-play'/></svg></button><div class='dp-yt-meta'><span>" + U.esc(title) + "</span>" + (dur ? "<span class='dp-yt-dur'>" + U.esc(dur) + "</span>" : "") + "</div>";
el.addEventListener("click", function(){ var ifr = document.createElement("iframe"); ifr.src = "https://www.youtube-nocookie.com/embed/" + encodeURIComponent(vid) + "?autoplay=1&rel=0"; ifr.title = title; ifr.allow = "accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"; ifr.allowFullscreen = true; el.innerHTML = ""; el.appendChild(ifr); }, { once: true });
});
var bodyVideos = Array.prototype.slice.call(root.querySelectorAll("video"));
if (bodyVideos.length && "IntersectionObserver" in window) {
var vidObs = new IntersectionObserver(function(entries){
entries.forEach(function(en){
var v = en.target;
if (!en.isIntersecting && !v.paused && document.pictureInPictureElement !== v && document.fullscreenElement !== v) {
try { v.pause(); } catch(e){ if (window.DP && DP.debug) DP.debug(e); }
}
});
}, { threshold: 0.15 });
bodyVideos.forEach(function(v){ vidObs.observe(v); });
}
root.querySelectorAll("[data-tabs]").forEach(function(group, gIdx){
var btns = Array.prototype.slice.call(group.querySelectorAll(".dp-tab-btn")), panels = Array.prototype.slice.call(group.querySelectorAll(".dp-tab-panel"));
if (!btns.length || !panels.length) return;
var nav = group.querySelector(".dp-tabs-nav"); if (nav) nav.setAttribute("role", "tablist");
var pKey = group.getAttribute("data-tabs-id") ? ("dpTabs_" + group.getAttribute("data-tabs-id")) : "";
function act(idx, moveFocus){
idx = Math.max(0, Math.min(btns.length - 1, idx));
btns.forEach(function(b, i){
var on = i === idx;
b.setAttribute("role", "tab"); b.setAttribute("aria-selected", on ? "true" : "false"); b.setAttribute("tabindex", on ? "0" : "-1");
if (!b.id) b.id = "dp-t-" + gIdx + "-" + i;
if (panels[i]) { if (!panels[i].id) panels[i].id = "dp-tp-" + gIdx + "-" + i; b.setAttribute("aria-controls", panels[i].id); panels[i].setAttribute("role", "tabpanel"); panels[i].setAttribute("aria-labelledby", b.id); panels[i].hidden = !on; }
});
if (moveFocus && btns[idx]) btns[idx].focus();
if (pKey) { try { localStorage.setItem(pKey, String(idx)); } catch(e){ if (window.DP && DP.debug) DP.debug(e); } }
}
var startIdx = 0;
if (pKey) { try { var sv = parseInt(localStorage.getItem(pKey), 10); if (!isNaN(sv) && sv >= 0 && sv < btns.length) startIdx = sv; } catch(e){ if (window.DP && DP.debug) DP.debug(e); } }
act(startIdx, false);
btns.forEach(function(b, i){
b.addEventListener("click", function(){ act(i, false); });
b.addEventListener("keydown", function(ev){
if (ev.key === "ArrowRight") { ev.preventDefault(); act((i + 1) % btns.length, true); }
else if (ev.key === "ArrowLeft") { ev.preventDefault(); act((i - 1 + btns.length) % btns.length, true); }
else if (ev.key === "Home") { ev.preventDefault(); act(0, true); }
else if (ev.key === "End") { ev.preventDefault(); act(btns.length - 1, true); }
});
});
});
root.querySelectorAll("[data-quiz]").forEach(function(quiz){
var qs = Array.prototype.slice.call(quiz.querySelectorAll(".dp-quiz-q")); if (!qs.length) return;
var title = quiz.getAttribute("data-quiz-title") || "জ্ঞান যাচাই কুইজ", cur = 0, score = 0;
var head = document.createElement("div"); head.className = "dp-quiz-head"; head.innerHTML = "<span class='dp-quiz-title'>" + U.esc(title) + "</span><div class='dp-quiz-stats'><span class='dp-quiz-q-counter'></span><span class='dp-quiz-score-pill'></span></div>";
var prog = document.createElement("div"); prog.className = "dp-quiz-prog-track"; prog.innerHTML = "<div class='dp-quiz-prog-fill'></div>";
var resBox = document.createElement("div"); resBox.className = "dp-quiz-result"; resBox.innerHTML = "<div class='dp-quiz-ring-wrap'><svg class='dp-quiz-ring-svg' viewBox='0 0 96 96'><circle class='dp-quiz-ring-bg' cx='48' cy='48' r='40'/><circle class='dp-quiz-ring-fg' cx='48' cy='48' r='40'/></svg><div class='dp-quiz-ring-pct'>0%</div></div><p class='dp-quiz-res-summary fw-bold mb-2'></p><button type='button' class='dp-quiz-action-btn dp-quiz-retake'>আবার অংশ নিন</button>";
var bodyW = document.createElement("div"); bodyW.className = "dp-quiz-body"; qs.forEach(function(q){ bodyW.appendChild(q); }); bodyW.appendChild(resBox);
quiz.innerHTML = ""; quiz.appendChild(head); quiz.appendChild(prog); quiz.appendChild(bodyW);
var qCnt = head.querySelector(".dp-quiz-q-counter"), sPill = head.querySelector(".dp-quiz-score-pill"), pFill = prog.querySelector(".dp-quiz-prog-fill");
function updH(){ qCnt.textContent = "প্রশ্ন " + U.toBn(Math.min(cur + 1, qs.length)) + " / " + U.toBn(qs.length); sPill.textContent = "স্কোর: " + U.toBn(score); pFill.style.width = Math.round((cur / qs.length) * 100) + "%"; }
qs.forEach(function(q, qi){
var opts = Array.prototype.slice.call(q.querySelectorAll(".dp-quiz-opt")), exp = q.querySelector(".dp-quiz-explain");
var ft = document.createElement("div"); ft.className = "dp-quiz-foot"; ft.innerHTML = "<span class='dp-quiz-hint'>একটি উত্তর বেছে নিন</span><button type='button' class='dp-quiz-action-btn' disabled>যাচাই করুন</button>";
q.appendChild(ft);
var hint = ft.querySelector(".dp-quiz-hint"), act = ft.querySelector(".dp-quiz-action-btn"), sel = null, chk = false;
opts.forEach(function(o){ o.addEventListener("click", function(){ if (chk) return; opts.forEach(function(x){ x.classList.remove("is-selected"); }); o.classList.add("is-selected"); sel = o; act.disabled = false; hint.textContent = "উত্তর যাচাই করুন"; }); });
act.addEventListener("click", function(){
if (!chk) {
if (!sel) return; chk = true; var ok = sel.getAttribute("data-correct") === "true"; if (ok) score++;
opts.forEach(function(o){ o.disabled = true; if (o.getAttribute("data-correct") === "true") o.classList.add("is-correct"); else if (o === sel && !ok) o.classList.add("is-wrong"); });
hint.textContent = ok ? "✓ সঠিক উত্তর!" : "✕ ভুল উত্তর"; if (exp) exp.classList.add("is-show");
act.textContent = qi === qs.length - 1 ? "ফলাফল দেখুন" : "পরের প্রশ্ন →"; updH();
} else {
q.hidden = true; cur++;
if (cur < qs.length) { qs[cur].hidden = false; updH(); }
else {
pFill.style.width = "100%"; var pct = Math.round((score / qs.length) * 100);
resBox.querySelector(".dp-quiz-ring-pct").textContent = U.toBn(pct) + "%";
resBox.querySelector(".dp-quiz-ring-fg").style.strokeDashoffset = String(251.33 - (251.33 * pct / 100));
resBox.querySelector(".dp-quiz-res-summary").textContent = U.toBn(qs.length) + "টির মধ্যে " + U.toBn(score) + "টি সঠিক উত্তর দিয়েছেন।";
resBox.classList.add("is-show");
}
}
});
q._reset = function(){ sel = null; chk = false; opts.forEach(function(o){ o.disabled = false; o.classList.remove("is-selected","is-correct","is-wrong"); }); if (exp) exp.classList.remove("is-show"); hint.textContent = "একটি উত্তর বেছে নিন"; act.textContent = "যাচাই করুন"; act.disabled = true; };
});
function resetAll(){ cur = 0; score = 0; resBox.classList.remove("is-show"); qs.forEach(function(q,i){ q._reset(); q.hidden = i !== 0; }); updH(); }
resBox.querySelector(".dp-quiz-retake").addEventListener("click", resetAll);
resetAll();
});
root.querySelectorAll(".dp-spoiler-inline").forEach(function(sp){
sp.setAttribute("role","button"); sp.setAttribute("tabindex","0");
var t = function(){ sp.classList.toggle("is-revealed"); };
sp.addEventListener("click", t); sp.addEventListener("keydown", function(ev){ if (ev.key==="Enter"||ev.key===" "){ ev.preventDefault(); t(); } });
});
root.querySelectorAll(".dp-tn-slider").forEach(function(sl){
var rng = sl.querySelector(".dp-tn-range");
if (!rng) return;
var syncTn = function(){
var v = Math.max(0, Math.min(100, parseFloat(rng.value) || 50));
sl.style.setProperty("--dp-tn-pos", v + "%");
rng.setAttribute("aria-valuenow", String(v));
};
rng.addEventListener("input", syncTn);
syncTn();
});
root.querySelectorAll(".dp-hist-citation .dp-cit-copy").forEach(function(btn){
btn.addEventListener("click", function(){
var txt = btn.getAttribute("data-copy-text") || "";
if (!txt) {
var li = btn.closest("li");
if (li) {
var cl = li.cloneNode(true);
cl.querySelectorAll(".dp-cit-copy, .dp-cit-tag").forEach(function(n){ n.remove(); });
txt = (cl.textContent || "").trim();
}
}
if (!txt) return;
U.copyText(txt, "তথ্যসূত্র কপি হয়েছে");
var pv = btn.textContent;
btn.textContent = "কপি হয়েছে ✓";
setTimeout(function(){ btn.textContent = pv; }, 1600);
});
});
if (DP.feeds && DP.feeds.fetch) {
root.querySelectorAll(".dp-auto-related[data-label]").forEach(function(box){
if (box._dpLoaded) return;
box._dpLoaded = true;
var lbl = (box.getAttribute("data-label") || "").trim();
var max = Math.max(1, Math.min(8, parseInt(box.getAttribute("data-max") || "3", 10) || 3));
if (!lbl) return;
DP.feeds.fetch(lbl, max + 2).then(function(res){
var list = (res && Array.isArray(res.posts)) ? res.posts : [];
var cur = U.normUrl(location.href);
var picked = list.filter(function(p){ return U.normUrl(p.url) !== cur; }).slice(0, max);
if (!picked.length) return;
box.innerHTML = picked.map(function(p){
var imgUrl = p.img ? U.optImg(p.img, 240, 152) : "";
var th = imgUrl ? "<div class='dp-embed-card-thumb'><img src='" + U.esc(imgUrl) + "' alt='" + U.esc(p.title) + "' loading='lazy' decoding='async' width='124' height='78'/></div>" : "";
return "<article class='dp-embed-card'>" + th + "<div class='dp-embed-card-body'><div class='dp-embed-card-kicker'>" + U.esc(U.postLabel(p) || lbl) + "</div><h3 class='dp-embed-card-title'><a href='" + U.esc(U.safeUrl(p.url)) + "'>" + U.esc(p.title) + "</a></h3></div></article>";
}).join("");
}).catch(function(e){ if (window.DP && DP.debug) DP.debug(e); });
});
}
(function initSmoothDetails(scope){
var reduceM = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
function closeInstant(d){
if (d._dpAnim) { d._dpAnim.cancel(); d._dpAnim = null; }
d._dpClosing = false; d.style.height = ""; d.style.overflow = ""; d.open = false;
}
function toggleSmooth(d, summary, forceOpen){
var willOpen = typeof forceOpen === "boolean" ? forceOpen : (!d.open || !!d._dpClosing);
if (willOpen) {
var grp = d.closest(".dp-accordion-group[data-single]");
if (grp) {
grp.querySelectorAll("details[open]").forEach(function(other){ if (other !== d) toggleSmooth(other, other.querySelector("summary"), false); });
}
}
if (reduceM || !d.animate) { d.open = willOpen; return; }
if (d._dpAnim) { d._dpAnim.cancel(); d._dpAnim = null; }
d.style.overflow = "hidden";
if (willOpen) {
var startH = d.open ? d.offsetHeight : summary.offsetHeight;
d.open = true;
d._dpClosing = false;
var endH = d.offsetHeight;
d.style.height = startH + "px";
d._dpAnim = d.animate([{ height: startH + "px" }, { height: endH + "px" }], { duration: 240, easing: "cubic-bezier(0.22, 1, 0.36, 1)" });
d._dpAnim.onfinish = d._dpAnim.oncancel = function(){ d.style.height = ""; d.style.overflow = ""; d._dpAnim = null; };
} else {
if (!d.open) { d.style.overflow = ""; return; }
var startH2 = d.offsetHeight, endH2 = summary.offsetHeight;
d._dpClosing = true;
d.style.height = startH2 + "px";
d._dpAnim = d.animate([{ height: startH2 + "px" }, { height: endH2 + "px" }], { duration: 210, easing: "cubic-bezier(0.22, 1, 0.36, 1)" });
d._dpAnim.onfinish = function(){ d._dpClosing = false; d.open = false; d.style.height = ""; d.style.overflow = ""; d._dpAnim = null; };
d._dpAnim.oncancel = function(){ d._dpClosing = false; d.style.height = ""; d.style.overflow = ""; d._dpAnim = null; };
}
}
scope.querySelectorAll("details").forEach(function(d){
if (d._dpSmooth || d.closest(".dp-file-tree")) return;
var s = d.querySelector(":scope > summary");
if (!s) return;
d._dpSmooth = true;
s.addEventListener("click", function(ev){
ev.preventDefault();
toggleSmooth(d, s);
});
});
})(root);
}
var BN_MONTHS = ["জানুয়ারি","ফেব্রুয়ারি","মার্চ","এপ্রিল","মে","জুন","জুলাই","আগস্ট","সেপ্টেম্বর","অক্টোবর","নভেম্বর","ডিসেম্বর"];
var BN_DIGIT_WORDS = ["শূন্য","এক","দুই","তিন","চার","পাঁচ","ছয়","সাত","আট","নয়"];
function toEnDigits(s){ return String(s).replace(/[০-৯]/g, function(ch){ return String(ch.charCodeAt(0) - 2534); }); }
function spellDigitsBn(s){ return toEnDigits(s).replace(/\D/g, "").split("").map(function(d){ return BN_DIGIT_WORDS[+d] || d; }).join(" "); }
function normalizeBanglaText(raw, isBn){
var txt = String(raw || "");
txt = txt.replace(/https?:\/\/\S+/gi, " ");
txt = txt.replace(/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/gu, " ");
txt = txt.replace(/[✦★☆•●▪▫▶►→←↑↓↔⇒✓✔✕✖×|_~^*`<>[\]{}]/g, " ");
txt = txt.replace(/\s*[—–]\s*/g, ", ");
if (!isBn) return txt.replace(/\s+/g, " ").trim();
txt = txt.replace(/(^|[\s(])(Dr|Mr|Ms|Mrs|No|St|Ave|etc)\./g, "$1$2 ");
txt = txt.replace(/৳\s*([0-9০-৯,]+(?:\.[0-9০-৯]+)?)/g, function(_, num){ return num.replace(/,/g, "") + " টাকা "; });
txt = txt.replace(/([0-9০-৯]+(?:\.[0-9০-৯]+)?)\s*৳/g, "$1 টাকা ");
txt = txt.replace(/(?:Tk\.?|BDT)\s*([0-9০-৯,]+(?:\.[0-9০-৯]+)?)/gi, function(_, num){ return num.replace(/,/g, "") + " টাকা "; });
txt = txt.replace(/\$\s*([0-9]+(?:\.[0-9]+)?)/g, "$1 ডলার ");
txt = txt.replace(/(^|[\s,(])([1-2১-২][0-9০-৯]{3})[\/\-]([0-1০-১]?[0-9০-৯])[\/\-]([0-3০-৩]?[0-9০-৯])(?=$|[\s.,?!।;:\)])/g, function(m, pre, y, mo, d){
var mi = parseInt(toEnDigits(mo), 10) - 1, di = parseInt(toEnDigits(d), 10);
if (mi >= 0 && mi < 12 && di >= 1 && di <= 31) return pre + U.toBn(di) + " " + BN_MONTHS[mi] + " " + U.toBn(toEnDigits(y));
return m;
});
txt = txt.replace(/(^|[\s,(])([0-3০-৩]?[0-9০-৯])[\/\-]([0-1০-১]?[0-9০-৯])[\/\-]([1-2১-২][0-9০-৯]{3})(?=$|[\s.,?!।;:\)])/g, function(m, pre, d, mo, y){
var mi = parseInt(toEnDigits(mo), 10) - 1;
if (mi >= 0 && mi < 12) return pre + U.toBn(parseInt(toEnDigits(d), 10)) + " " + BN_MONTHS[mi] + " " + U.toBn(toEnDigits(y));
return m;
});
txt = txt.replace(/(^|[\s,(])(?:\+?88)?(01[3-9][0-9]{2})[- ]?([0-9]{6})(?=$|[\s.,?!।;:\)])/g, function(_, pre, a, b){ return pre + spellDigitsBn(a) + ", " + spellDigitsBn(b); });
txt = txt.replace(/(^|[\s,(])(999|333|109|106|16123|16263|16430)(?=$|[\s.,?!।;:\)])/g, function(_, pre, num){ return pre + spellDigitsBn(num); });
txt = txt.replace(/([0-9০-৯]+)\s*[-–]\s*([0-9০-৯]+)/g, "$1 থেকে $2");
txt = txt.replace(/([0-9০-৯]+)\.([0-9০-৯]+)/g, "$1 দশমিক $2");
txt = txt.replace(/%/g, " শতাংশ ");
var lex = [
[/\bNID\b/g,"N I D"],[/\bOTP\b/g,"O T P"],[/\bSMS\b/g,"S M S"],[/\bPDF\b/g,"P D F"],
[/\bURL\b/g,"U R L"],[/\bGPS\b/g,"G P S"],[/\bAI\b/g,"A I"],[/\bvs\.?\b/gi,"বনাম"]
];
for (var i = 0; i < lex.length; i++) txt = txt.replace(lex[i][0], lex[i][1]);
return txt.replace(/\s+/g, " ").replace(/\s+([.,?!।;:])/g, "$1").trim();
}
function scoreVoice(v, prefLang){
var lang = (v.lang || "").toLowerCase(), name = (v.name || "").toLowerCase(), score = 0;
if (prefLang === "bn") {
if (lang === "bn-bd" || lang === "bn_bd") score += 260;
else if (lang.indexOf("bn") === 0) score += 190;
else return -100;
} else {
if (lang.indexOf(prefLang) === 0) score += 180;
else if (lang.indexOf("en") === 0) score += 90;
else return -100;
}
if (/natural|neural|online/i.test(name)) score += 110;
if (/nabanita|pradeep/i.test(name)) score += 95;
if (/google/i.test(name)) score += 85;
if (/tanishaa|bashkar/i.test(name)) score += 70;
if (/espeak|robot|compact/i.test(name)) score -= 90;
if (!v.localService) score += 20;
return score;
}
function initBanglaTTS(){
var cfg = U.getCfg(), listenBtn = document.getElementById("dp-rt-listen"), player = document.getElementById("dp-tts-player");
if (!listenBtn || !player) return;
if (U.isOff(cfg, "audio_listen")) { listenBtn.style.display = "none"; return; }
var supported = ("speechSynthesis" in window) && ("SpeechSynthesisUtterance" in window);
var playBtn = document.getElementById("dp-tts-play"), prevBtn = document.getElementById("dp-tts-prev"), nextBtn = document.getElementById("dp-tts-next"), stopBtn = document.getElementById("dp-tts-stop"), closeBtn = document.getElementById("dp-tts-close");
var statusEl = document.getElementById("dp-tts-status"), timeEl = document.getElementById("dp-tts-time"), progEl = document.getElementById("dp-tts-prog"), progTrack = document.getElementById("dp-tts-prog-track"), voiceSel = document.getElementById("dp-tts-voices"), chapSel = document.getElementById("dp-tts-chapters"), pitchRange = document.getElementById("dp-tts-pitch"), noticeEl = document.getElementById("dp-tts-notice");
var ADDA_VOICES = {
"নিরব": { pitch: 1.00, rate: 1.00 },
"শাহিন": { pitch: 0.90, rate: 0.94 },
"মোহন": { pitch: 1.05, rate: 0.98 },
"ইলিয়াস": { pitch: 0.94, rate: 0.95 },
"জহির": { pitch: 1.12, rate: 1.06 },
"হাসান": { pitch: 0.86, rate: 0.91 },
"জিসান": { pitch: 1.03, rate: 1.01 }
};
var state = { chunks: [], idx: 0, rate: 1, pitch: 1, voice: "", playing: false, paused: false, voices: [], token: 0, activeUtt: null, pauseTimer: null, watchdog: null, highlightedEl: null, activeSpeaker: "" };
var ssKey = "dpTtsIdx_" + U.normUrl(location.href);
try {
var savedTts = JSON.parse(localStorage.getItem("dpTtsPrefs_v1") || "null");
if (savedTts) {
if (savedTts.rate >= 0.7 && savedTts.rate <= 2) state.rate = savedTts.rate;
if (savedTts.pitch >= 0.8 && savedTts.pitch <= 1.2) state.pitch = savedTts.pitch;
if (savedTts.voice) state.voice = String(savedTts.voice);
} else if (cfg.tts_default_rate) {
var dr = parseFloat(cfg.tts_default_rate); if (dr >= 0.7 && dr <= 2) state.rate = dr;
}
var savedIdx = parseInt(sessionStorage.getItem(ssKey) || "0", 10);
if (savedIdx > 0) state.idx = savedIdx;
} catch(e){ if (window.DP && DP.debug) DP.debug(e); }
if (pitchRange) pitchRange.value = String(state.pitch);
player.querySelectorAll("[data-tts-rate]").forEach(function(b){ b.setAttribute("aria-pressed", parseFloat(b.getAttribute("data-tts-rate")) === state.rate ? "true" : "false"); });
function saveTtsPrefs(){ try { localStorage.setItem("dpTtsPrefs_v1", JSON.stringify({ rate: state.rate, pitch: state.pitch, voice: state.voice })); } catch(e){ if (window.DP && DP.debug) DP.debug(e); } }
function saveIdx(){ try { sessionStorage.setItem(ssKey, String(state.idx)); } catch(e){ if (window.DP && DP.debug) DP.debug(e); } }
function detectLang(){ return ((document.documentElement.getAttribute("lang") || "bn").toLowerCase().split("-")[0]) || "bn"; }
var isMobileUa = /Android|iPhone|iPad|iPod/i.test(navigator.userAgent || "");
function clearHighlight(){
if (state.highlightedEl) { state.highlightedEl.classList.remove("dp-tts-speaking", "dp-adda-speaking"); state.highlightedEl = null; }
state.activeSpeaker = "";
}
function setHighlight(el, speaker){
clearHighlight();
state.activeSpeaker = speaker || "";
if (!el || !el.classList) return;
state.highlightedEl = el;
el.classList.add("dp-tts-speaking");
if (speaker && el.classList.contains("dp-adda-turn")) el.classList.add("dp-adda-speaking");
var r = el.getBoundingClientRect();
if (r.top < 80 || r.bottom > window.innerHeight - 90) {
el.scrollIntoView({ behavior: "smooth", block: "center" });
}
}
function splitIntoClauses(text, maxLen){
var parts = [];
if (text.length <= maxLen) return [text];
var sub = text.split(/([,;:])/);
var buf = "";
for (var i = 0; i < sub.length; i++) {
if ((buf + sub[i]).length > maxLen && buf.trim().length > 22) { parts.push(buf.trim()); buf = sub[i]; }
else buf += sub[i];
}
if (buf.trim()) parts.push(buf.trim());
return parts;
}
function buildChunks(){
if (state.chunks.length) return state.chunks;
var body = document.getElementById("post-body"); if (!body) return [];
var isBn = detectLang() === "bn", out = [];
var h1 = document.getElementById("dp-post-h1");
if (h1) {
var h1t = normalizeBanglaText(h1.textContent, isBn);
if (h1t.length > 2) out.push({ text: h1t, pauseMs: 520, pitchScale: 0.94, rateScale: 0.92, node: h1 });
}
var nodes = Array.prototype.slice.call(body.querySelectorAll("h2,h3,h4,p,li,blockquote"));
nodes.forEach(function(node){
if (node.closest("pre,code,.dp-code-box,.dp-terminal,.post-ad-slot,.dp-ad-slot,.dp-ad-section,.dp-inline-related-card,.dp-quiz,.dp-yt-facade,.dp-yt-defer,figcaption,script,style")) return;
if (node.tagName === "P" && node.closest("blockquote,li")) return;
var clean = normalizeBanglaText(node.textContent, isBn);
if (clean.length < 3) return;
var isHead = /^H[2-4]$/.test(node.tagName);
var isQuote = node.tagName === "BLOCKQUOTE";
var addaTurn = node.closest ? node.closest(".dp-adda-turn") : null;
var speaker = addaTurn ? (addaTurn.getAttribute("data-adda-speaker") || "") : "";
var vProf = (speaker && ADDA_VOICES[speaker]) ? ADDA_VOICES[speaker] : null;
if (isHead) {
out.push({ text: clean, pauseMs: 480, pitchScale: 0.94, rateScale: 0.92, node: node, highlightNode: node, speaker: "" });
return;
}
var sentences = clean.match(/[^.?!।]+[.?!।]?/g) || [clean];
sentences.forEach(function(s){
s = s.trim(); if (s.length < 2) return;
var isQ = /\?$/.test(s), isEx = /!$/.test(s);
var pScale = (isQuote ? 0.96 : (isQ ? 1.06 : (isEx ? 1.04 : 1.0))) * (vProf ? vProf.pitch : 1.0);
var rScale = (isQuote ? 0.91 : (isQ ? 0.97 : (isEx ? 1.02 : 1.0))) * (vProf ? vProf.rate : 1.0);
var pMs = isQuote ? 440 : (isQ ? 420 : (isEx ? 380 : 270));
var clauses = splitIntoClauses(s, 145);
clauses.forEach(function(cl, ci){
out.push({ text: cl, pauseMs: (ci === clauses.length - 1) ? pMs : 135, pitchScale: pScale, rateScale: rScale, node: node, highlightNode: addaTurn || node, speaker: speaker });
});
});
});
state.chunks = out;
if (state.idx >= out.length) state.idx = 0;
if (chapSel && !U.isOff(cfg, "tts_chapters_enable")) {
var chaps = [];
out.forEach(function(ch, ci){ if (ch.node && /^H[12]$/.test(ch.node.tagName)) chaps.push({ idx: ci, label: ch.node.textContent.trim().slice(0, 48) }); });
if (chaps.length > 1) {
chapSel.innerHTML = chaps.map(function(c){ return "<option value='" + c.idx + "'>" + U.esc(c.label) + "</option>"; }).join("");
chapSel.classList.remove("d-none");
} else { chapSel.classList.add("d-none"); }
}
return out;
}
function populateVoices(){
if (!supported || !voiceSel) return;
state.voices = window.speechSynthesis.getVoices() || [];
if (!state.voices.length) { voiceSel.innerHTML = "<option value=''>ডিফল্ট ভয়েস</option>"; return; }
var pref = detectLang();
var ranked = state.voices.map(function(v){ return { v: v, s: scoreVoice(v, pref) }; });
var matched = ranked.filter(function(x){ return x.s >= 0; }).sort(function(a, b){ return b.s - a.s; });
var others = ranked.filter(function(x){ return x.s < 0; }).slice(0, 8);
var ordered = matched.concat(others);
var matchedSaved = state.voice && ordered.some(function(x){ return (x.v.voiceURI || x.v.name) === state.voice; });
voiceSel.innerHTML = ordered.map(function(x, i){
var uri = x.v.voiceURI || x.v.name;
var sel = matchedSaved ? (uri === state.voice) : (i === 0);
var star = x.s >= 280 ? "★ " : "";
var tag = /natural|neural|online|google/i.test(x.v.name) ? " · Natural" : "";
return "<option value='" + U.esc(uri) + "'" + (sel ? " selected='selected'" : "") + ">" + U.esc(star + x.v.name + tag + " (" + x.v.lang + ")") + "</option>";
}).join("");
if (noticeEl) {
noticeEl.textContent = (pref === "bn" && !matched.length) ? "আপনার ডিভাইসে বাংলা ভয়েস ইনস্টল নেই — ব্রাউজার ডিফল্ট ভয়েসে পাঠ শোনানো হবে।" : "";
}
}
var headerOut = false;
function syncStickyTts(){
if (!player) return;
player.classList.toggle("is-sticky", !!(state.playing && !state.paused && headerOut && player.classList.contains("is-open")));
}
var ttsHdr = document.querySelector(".dp-post-header-v3");
if (ttsHdr && "IntersectionObserver" in window) {
new IntersectionObserver(function(entries){
headerOut = !entries[0].isIntersecting;
syncStickyTts();
}, { rootMargin: "-72px 0px 0px 0px", threshold: 0 }).observe(ttsHdr);
}
var msBound = false;
function updateMediaSession(){
if (!("mediaSession" in navigator)) return;
try {
navigator.mediaSession.playbackState = state.playing && !state.paused ? "playing" : (state.paused ? "paused" : "none");
if (msBound) return;
msBound = true;
var h1 = document.getElementById("dp-post-h1");
navigator.mediaSession.metadata = new MediaMetadata({
title: (h1 && h1.textContent.trim()) || document.title,
artist: blogTitle || "প্রত্নালাপ"
});
navigator.mediaSession.setActionHandler("play", function(){ if (playBtn) playBtn.click(); });
navigator.mediaSession.setActionHandler("pause", function(){ if (playBtn) playBtn.click(); });
navigator.mediaSession.setActionHandler("previoustrack", function(){ if (prevBtn) prevBtn.click(); });
navigator.mediaSession.setActionHandler("nexttrack", function(){ if (nextBtn) nextBtn.click(); });
navigator.mediaSession.setActionHandler("stop", function(){ stopAudio(); });
} catch(e){ if (window.DP && DP.debug) DP.debug(e); }
}
function updateUI(){
var tot = state.chunks.length || 1;
var pct = state.chunks.length ? Math.round(((state.idx + (state.playing ? 0.5 : 0)) / tot) * 100) : 0;
if (progEl) progEl.style.width = Math.min(100, pct) + "%";
if (statusEl) {
var spPrefix = (state.playing && !state.paused && state.activeSpeaker) ? ("বলছেন: " + state.activeSpeaker + " · ") : (state.playing && !state.paused ? "চলছে · " : (state.paused ? "থামানো · " : "প্রস্তুত · "));
statusEl.textContent = !supported ? "এই ব্রাউজার সমর্থিত নয়" : (spPrefix + U.toBn(Math.min(state.idx + 1, tot)) + " / " + U.toBn(tot));
}
if (timeEl && state.chunks.length) {
var words = state.chunks.map(function(c){ return c.text; }).join(" ").split(/\s+/).length;
var totSec = Math.max(10, Math.round((words / (145 * state.rate)) * 60));
var curSec = Math.round((state.idx / tot) * totSec);
var fmt = function(s){ var m = Math.floor(s / 60), r = s % 60; return U.toBn(m) + ":" + U.toBn(r < 10 ? "0" + r : r); };
timeEl.textContent = fmt(curSec) + " / " + fmt(totSec);
}
if (playBtn) {
var u = playBtn.querySelector("use"); if (u) u.setAttribute("href", (state.playing && !state.paused) ? "#i-pause" : "#i-play");
playBtn.setAttribute("aria-label", (state.playing && !state.paused) ? "থামান" : "শুনুন");
}
listenBtn.setAttribute("aria-pressed", player.classList.contains("is-open") ? "true" : "false");
syncStickyTts();
updateMediaSession();
}
function clearTimers(){
if (state.pauseTimer) { clearTimeout(state.pauseTimer); state.pauseTimer = null; }
if (state.watchdog) { clearTimeout(state.watchdog); state.watchdog = null; }
}
function speakIdx(){
if (!supported) return;
clearTimers();
buildChunks();
if (!state.chunks.length) { if (noticeEl) noticeEl.textContent = "এই গল্পে পড়ার মতো কোনো লেখা পাওয়া যায়নি।"; return; }
if (state.idx >= state.chunks.length) { stopAudio(); return; }
var myToken = ++state.token;
window.speechSynthesis.cancel();
saveIdx();
var item = state.chunks[state.idx];
var utt = new SpeechSynthesisUtterance(item.text);
state.activeUtt = utt;
utt.rate = Math.max(0.65, Math.min(2.0, state.rate * (item.rateScale || 1)));
utt.pitch = Math.max(0.75, Math.min(1.3, state.pitch * (item.pitchScale || 1)));
var chosenUri = voiceSel ? voiceSel.value : "";
var mv = null;
for (var i = 0; i < state.voices.length; i++) { if ((state.voices[i].voiceURI || state.voices[i].name) === chosenUri) { mv = state.voices[i]; break; } }
if (mv) { utt.voice = mv; utt.lang = mv.lang; } else { utt.lang = detectLang() === "en" ? "en-US" : "bn-BD"; }
setHighlight(item.highlightNode || item.node, item.speaker);
var estMs = Math.max(10000, Math.min(45000, (item.text.length / (8 * utt.rate)) * 1000 + 8000));
state.watchdog = setTimeout(function(){
if (myToken !== state.token || !state.playing || state.paused) return;
state.idx++;
if (state.idx < state.chunks.length) speakIdx(); else stopAudio();
}, estMs);
utt.onend = function(){
if (myToken !== state.token || !state.playing || state.paused) return;
clearTimers();
state.idx++;
if (state.idx < state.chunks.length) {
state.pauseTimer = setTimeout(function(){ if (myToken === state.token && state.playing && !state.paused) speakIdx(); }, item.pauseMs || 250);
} else {
stopAudio();
U.toast("সম্পূর্ণ গল্প শোনা শেষ হয়েছে");
}
};
utt.onerror = function(ev){
if (myToken !== state.token) return;
if (ev && (ev.error === "interrupted" || ev.error === "canceled")) return;
clearTimers();
state.playing = false; state.paused = false; clearHighlight(); updateUI();
};
state.playing = true; state.paused = false; updateUI();
window.speechSynthesis.speak(utt);
}
function stopAudio(){
state.token++; clearTimers();
if (supported) window.speechSynthesis.cancel();
state.activeUtt = null; state.playing = false; state.paused = false; state.idx = 0; saveIdx();
clearHighlight(); updateUI();
}
DP.tts = {
toEnDigits: toEnDigits,
normalize: normalizeBanglaText,
splitSentencesBn: function(text){ return normalizeBanglaText(text, true).match(/[^.?!।]+[.?!।]?/g) || []; },
speakSnippet: function(txt){
if (!supported) { U.toast("এই ব্রাউজারে অডিও পাঠ সমর্থিত নয়"); return; }
state.token++; clearTimers(); window.speechSynthesis.cancel();
state.playing = false; state.paused = false; clearHighlight();
var utt = new SpeechSynthesisUtterance(normalizeBanglaText(txt, detectLang() === "bn"));
utt.rate = state.rate; utt.pitch = state.pitch; utt.lang = "bn-BD";
if (!state.voices.length) populateVoices();
var chosenUri = voiceSel ? voiceSel.value : "";
for (var i = 0; i < state.voices.length; i++) { if ((state.voices[i].voiceURI || state.voices[i].name) === chosenUri) { utt.voice = state.voices[i]; break; } }
utt.onend = function(){ state.activeUtt = null; state.playing = false; state.paused = false; updateUI(); };
utt.onerror = function(){ state.activeUtt = null; state.playing = false; state.paused = false; updateUI(); };
state.activeUtt = utt;
window.speechSynthesis.speak(utt);
U.toast("নির্বাচিত অংশটুকু শোনানো হচ্ছে...");
}
};
if (supported) {
populateVoices();
setTimeout(populateVoices, 250);
setTimeout(populateVoices, 1000);
if (window.speechSynthesis.addEventListener) window.speechSynthesis.addEventListener("voiceschanged", populateVoices);
else if (typeof window.speechSynthesis.onvoiceschanged !== "undefined") window.speechSynthesis.onvoiceschanged = populateVoices;
}
listenBtn.addEventListener("click", function(){
var opening = !player.classList.contains("is-open");
player.classList.toggle("is-open", opening);
if (opening) {
state.chunks = []; buildChunks();
if (!supported) { if (noticeEl) noticeEl.textContent = "এই ব্রাউজারে Web Speech API সমর্থিত নয়।"; if (playBtn) playBtn.disabled = true; }
else populateVoices();
updateUI();
} else stopAudio();
});
if (playBtn) playBtn.addEventListener("click", function(){
if (!supported) return;
if (state.playing && !state.paused) {
if (isMobileUa) { state.token++; clearTimers(); window.speechSynthesis.cancel(); }
else window.speechSynthesis.pause();
state.paused = true; updateUI();
} else if (state.playing && state.paused) {
state.paused = false;
if (isMobileUa) speakIdx();
else { window.speechSynthesis.resume(); updateUI(); }
} else speakIdx();
});
if (prevBtn) prevBtn.addEventListener("click", function(){ state.idx = Math.max(0, state.idx - 1); saveIdx(); if (state.playing) speakIdx(); else updateUI(); });
if (nextBtn) nextBtn.addEventListener("click", function(){ buildChunks(); state.idx = Math.min(state.chunks.length - 1, state.idx + 1); saveIdx(); if (state.playing) speakIdx(); else updateUI(); });
if (stopBtn) stopBtn.addEventListener("click", stopAudio);
if (closeBtn) closeBtn.addEventListener("click", function(){ stopAudio(); player.classList.remove("is-open"); syncStickyTts(); updateUI(); });
if (voiceSel) voiceSel.addEventListener("change", function(){ state.voice = voiceSel.value || ""; saveTtsPrefs(); if (state.playing && !state.paused) speakIdx(); });
if (chapSel) chapSel.addEventListener("change", function(){
buildChunks();
var targetIdx = parseInt(chapSel.value, 10);
if (!isNaN(targetIdx) && targetIdx >= 0 && targetIdx < state.chunks.length) {
state.idx = targetIdx; saveIdx();
var chNode = state.chunks[targetIdx] && state.chunks[targetIdx].node;
if (chNode && chNode.scrollIntoView) chNode.scrollIntoView({ behavior: "smooth", block: "center" });
speakIdx();
}
});
if (pitchRange) pitchRange.addEventListener("input", function(){ state.pitch = parseFloat(pitchRange.value) || 1; saveTtsPrefs(); if (state.playing && !state.paused) speakIdx(); });
if (progTrack) progTrack.addEventListener("click", function(ev){
buildChunks(); if (!state.chunks.length) return;
var rect = progTrack.getBoundingClientRect();
var ratio = Math.max(0, Math.min(1, (ev.clientX - rect.left) / rect.width));
state.idx = Math.min(state.chunks.length - 1, Math.floor(ratio * state.chunks.length));
saveIdx();
if (state.playing) speakIdx(); else updateUI();
});
player.querySelectorAll("[data-tts-rate]").forEach(function(b){
b.addEventListener("click", function(){
state.rate = parseFloat(b.getAttribute("data-tts-rate")) || 1; saveTtsPrefs();
player.querySelectorAll("[data-tts-rate]").forEach(function(x){ x.setAttribute("aria-pressed", x === b ? "true" : "false"); });
if (state.playing && !state.paused) speakIdx(); else updateUI();
});
});
window.addEventListener("pagehide", function(){ if (supported) window.speechSynthesis.cancel(); });
}
function initReadingTracker(){
var postBody = document.getElementById("post-body"), rtEl = document.getElementById("dp-reading-time");
var isSingle = document.body.classList.contains("is-single");
var target = document.querySelector("#single-content .post-white-panel, #page-content .post-white-panel, #post-body");
var totalMins = 4, artStart = 0, artRange = 1, lastPct = 0, lastY = 0, lastSavedPct = -10, lastSavedAt = 0;
if (postBody) {
var words = (postBody.textContent || "").trim().split(/\s+/).filter(Boolean).length;
if (words > 20) {
totalMins = Math.max(1, Math.ceil(words / 180));
if (rtEl) { rtEl.textContent = U.toBn(totalMins) + " মিনিটের পড়া · " + U.toBn(words) + " শব্দ"; rtEl.classList.remove("d-none"); }
}
}
var updEl = document.getElementById("dp-post-updated");
if (updEl) {
var pub = updEl.getAttribute("data-published") || "", upd = updEl.getAttribute("data-updated") || "";
if (U.isPostUpdated(pub, upd)) {
var ut = document.getElementById("dp-post-updated-time"); if (ut) ut.textContent = U.relTimeBn(Date.parse(upd)) || U.fmtDate(upd);
updEl.classList.remove("d-none");
}
}
var meta = null;
if (isSingle) {
var h1 = document.getElementById("dp-post-h1"), fImg = postBody && postBody.querySelector("img"), og = document.querySelector("meta[property='og:image']"), fc = document.querySelector(".dp-post-meta-strip .dp-pm-cat");
meta = { url: location.href.split("#")[0], title: (h1 && h1.textContent.trim()) || document.title, img: (fImg && (fImg.currentSrc || fImg.src)) || (og && og.content) || "", cat: (fc && fc.textContent.trim()) || "গল্প", totalMins: totalMins };
var prev = DP.store.getHistory().filter(function(h){ return h.norm === U.normUrl(meta.url); })[0];
if (prev && prev.pct >= 10 && prev.pct < 88 && !prev.completed && prev.scrollY > 200) {
if (location.hash === "#dp-resume") setTimeout(function(){ window.scrollTo({ top: prev.scrollY, behavior: "smooth" }); }, 250);
else {
var rt = document.createElement("div"); rt.className = "dp-resume-toast"; rt.setAttribute("role", "status");
rt.innerHTML = "<span>এই গল্পটা <strong>" + U.toBn(prev.pct) + "%</strong> পড়া হয়েছিল। যেখানে থেমেছিলেন, সেখান থেকে পড়বেন?</span><div class='dp-resume-toast-actions'><button type='button' class='dp-resume-skip-btn'>এড়িয়ে যান</button><button type='button' class='dp-resume-go-btn'>চালিয়ে যান →</button></div>";
document.body.appendChild(rt);
rt.querySelector(".dp-resume-go-btn").addEventListener("click", function(){ window.scrollTo({ top: prev.scrollY, behavior: "smooth" }); rt.remove(); });
rt.querySelector(".dp-resume-skip-btn").addEventListener("click", function(){ rt.remove(); });
}
}
}
function persistHistory(force){
if (!isSingle || !meta || lastY < 80) return;
var now = Date.now();
if (!force && ((now - lastSavedAt) < 3500 || Math.abs(lastPct - lastSavedPct) < 5)) return;
lastSavedAt = now; lastSavedPct = lastPct;
DP.store.upsertHistory({ url: meta.url, title: meta.title, img: meta.img, cat: meta.cat, pct: lastPct, scrollY: lastY, totalMins: totalMins });
}
DP._measureArticle = function(){
if (!target) return;
var winH = window.innerHeight || 700, top = target.getBoundingClientRect().top + (window.pageYOffset || 0);
artStart = Math.max(0, top - 80);
artRange = Math.max(1, (top + target.offsetHeight - winH * 0.65) - artStart);
};
DP._onArticleScroll = function(y, pagePct, progBar){
var artPct = target ? Math.max(0, Math.min(100, ((y - artStart) / artRange) * 100)) : pagePct;
lastPct = artPct; lastY = y;
if (progBar) progBar.style.transform = "scaleX(" + (y <= 2 ? 0 : (artPct / 100)).toFixed(4) + ")";
var railPct = document.getElementById("dp-toc-rail-pct");
if (railPct) railPct.textContent = U.toBn(Math.round(artPct)) + "%";
if (rtEl && isSingle && y > 160 && artPct > 5 && artPct < 96) {
var left = Math.max(1, Math.ceil(((100 - artPct) / 100) * totalMins));
rtEl.textContent = "প্রায় " + U.toBn(left) + " মিনিট বাকি";
}
if (isSingle) persistHistory(false);
};
document.addEventListener("visibilitychange", function(){ if (document.hidden) persistHistory(true); });
window.addEventListener("pagehide", function(){ persistHistory(true); });
}
function initReactions(){
var bar = document.getElementById("dp-reactions-bar");
if (!bar) return;
var cfg = U.getCfg ? U.getCfg() : {};
if (U.isOff(cfg, "reactions_enable")) { bar.remove(); return; }
var pid = (bar.getAttribute("data-post-id") || U.normUrl(location.href)).trim();
var ep = (cfg.reactions_endpoint && /^https:\/\//i.test(cfg.reactions_endpoint)) ? cfg.reactions_endpoint.trim() : "";
var storeKey = "dpReactions_v1";
var counts = { great: 0, informative: 0, thoughtful: 0, keep: 0 };
var mine = {};
try {
var all = JSON.parse(localStorage.getItem(storeKey) || "{}");
if (all && all[pid]) mine = all[pid];
} catch(e){}
function saveMine(){
try {
var all = JSON.parse(localStorage.getItem(storeKey) || "{}");
all[pid] = mine;
localStorage.setItem(storeKey, JSON.stringify(all));
} catch(e){}
}
function paint(){
bar.querySelectorAll("[data-react]").forEach(function(btn){
var k = btn.getAttribute("data-react");
var on = !!mine[k];
btn.setAttribute("aria-pressed", on ? "true" : "false");
var cntEl = btn.querySelector("[data-react-count]");
var val = Math.max(on ? 1 : 0, counts[k] || 0);
if (cntEl) cntEl.textContent = val > 0 ? U.toBn(val) : "";
});
}
bar.hidden = false;
paint();
if (ep && typeof fetch === "function") {
fetch(ep + (ep.indexOf("?") > -1 ? "&" : "?") + "postId=" + encodeURIComponent(pid))
.then(function(r){ return r.ok ? r.json() : null; })
.then(function(d){
if (d && typeof d === "object") {
["great","informative","thoughtful","keep"].forEach(function(k){ if (isFinite(d[k])) counts[k] = Number(d[k]); });
paint();
}
}).catch(function(e){ if (DP.debug) DP.debug(e); });
}
bar.querySelectorAll("[data-react]").forEach(function(btn){
btn.addEventListener("click", function(){
var k = btn.getAttribute("data-react");
var next = !mine[k];
mine[k] = next ? 1 : 0;
counts[k] = Math.max(0, (counts[k] || 0) + (next ? 1 : -1));
saveMine();
paint();
if (ep && typeof fetch === "function") {
fetch(ep, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ postId: pid, reaction: k, delta: next ? 1 : -1 }) })
.then(function(r){ return r.ok ? r.json() : null; })
.then(function(d){ if (d && isFinite(d[k])) { counts[k] = Number(d[k]); paint(); } })
.catch(function(){});
}
});
});
}
var _dpSafe = DP.safe || function(name, fn){ try { return fn(); } catch(e){ return undefined; } }; DP.initArticleAndTTS = function(){ if (DP._articleDone) return; DP._articleDone = true; DP._initArticleBody(); }; DP._initArticleBody = function(){
var isSingle = document.body.classList.contains("is-single");
if (!document.querySelector('[data-dp-no-auto]')) _dpSafe('initAutoAuthoring', initAutoAuthoring);
_dpSafe('initPostComponents', initPostComponents);
if (isSingle) {
_dpSafe('initShareSheet', initShareSheet);
_dpSafe('initReadingTracker', initReadingTracker);
_dpSafe('initReader', initReader);
_dpSafe('initBanglaTTS', initBanglaTTS);
_dpSafe('buildToc', buildToc);
_dpSafe('initDiscoveryAndSchema', initDiscoveryAndSchema);
_dpSafe('initPostNavigation', initPostNavigation);
_dpSafe('initReactions', initReactions);
}
_dpSafe('initStaticPageEnhancements', function(){
if (!document.body.classList.contains('is-page')) return;
var path = window.location.pathname || '';
document.querySelectorAll('.dp-page-crossnav-list a').forEach(function(a){
try {
if (new URL(a.href, window.location.origin).pathname === path) a.setAttribute('aria-current', 'page');
} catch(e){}
});
document.querySelectorAll('.dp-page-prose .dp-stat-card').forEach(function(card){
var st = card.querySelector('strong'), sp = card.querySelector('span');
if (!st || !sp) return;
var sTxt = (sp.textContent || '').trim();
var m = sTxt.match(/^(টি|টা|খানা|জন|বছর)\s+([\s\S]+)$/);
if (m) {
var sep = (m[1] === 'জন' || m[1] === 'বছর') ? ' ' : '';
st.textContent = (st.textContent || '').trim() + sep + m[1];
sp.textContent = m[2].trim();
}
});
var faqDetails = Array.prototype.slice.call(document.querySelectorAll('.dp-faq details, .ekp-faq details'));
if (faqDetails.length && !document.getElementById('dp-faq-ld')) {
var entities = [];
faqDetails.forEach(function(det){
var sum = det.querySelector('summary');
var q = sum ? sum.textContent.replace(/\s+/g, ' ').trim() : '';
var clone = det.cloneNode(true);
var cs = clone.querySelector('summary'); if (cs) cs.remove();
var ans = clone.textContent.replace(/\s+/g, ' ').trim();
if (q && ans) {
entities.push({
'@type': 'Question',
'name': q,
'acceptedAnswer': { '@type': 'Answer', 'text': ans }
});
}
});
if (entities.length) {
var s = document.createElement('script');
s.id = 'dp-faq-ld';
s.type = 'application/ld+json';
s.textContent = JSON.stringify({ '@context': 'https://schema.org', '@type': 'FAQPage', 'mainEntity': entities });
document.head.appendChild(s);
}
}
});
_dpSafe('initPhaseCPostTools', function(){
var pb = document.getElementById("post-body");
if (!pb) return;
var h1t = (document.getElementById("dp-post-h1") && document.getElementById("dp-post-h1").textContent.trim()) || document.title;
pb.querySelectorAll("blockquote").forEach(function(bq){
if (bq.querySelector(".dp-bq-card-btn")) return;
var clone = bq.cloneNode(true);
var citeEl = clone.querySelector("cite");
var citeTxt = citeEl ? citeEl.textContent.trim() : "";
if (citeEl) citeEl.remove();
var qTxt = (clone.textContent || "").replace(/\s+/g, " ").trim();
if (qTxt.length < 20) return;
var btn = document.createElement("button");
btn.type = "button"; btn.className = "dp-bq-card-btn"; btn.textContent = "ছবি কার্ড শেয়ার";
btn.addEventListener("click", function(){ if (DP.openQuoteCardStudio) DP.openQuoteCardStudio(qTxt, citeTxt, h1t); });
bq.appendChild(btn);
});
pb.querySelectorAll(".dp-before-after").forEach(function(el){
if (el.getAttribute("data-dp-ba-ready")) return;
var imgs = el.querySelectorAll("img");
if (imgs.length < 2) return;
el.setAttribute("data-dp-ba-ready", "1");
var beforeLbl = el.getAttribute("data-before") || "আগে", afterLbl = el.getAttribute("data-after") || "পরে";
var wrap = document.createElement("div"); wrap.className = "dp-ba-stage";
var imgA = imgs[0].cloneNode(true), imgB = imgs[1].cloneNode(true);
imgA.className = "dp-ba-img dp-ba-after"; imgB.className = "dp-ba-img dp-ba-before";
var clip = document.createElement("div"); clip.className = "dp-ba-clip"; clip.appendChild(imgB);
var rng = document.createElement("input"); rng.type = "range"; rng.min = "0"; rng.max = "100"; rng.value = "50"; rng.className = "dp-ba-range"; rng.setAttribute("aria-label", beforeLbl + " ও " + afterLbl + " তুলনা");
var line = document.createElement("div"); line.className = "dp-ba-line"; line.setAttribute("aria-hidden", "true");
wrap.appendChild(imgA); wrap.appendChild(clip); wrap.appendChild(line); wrap.appendChild(rng);
wrap.insertAdjacentHTML("beforeend", "<span class='dp-ba-tag dp-ba-tag-l'>" + U.esc(beforeLbl) + "</span><span class='dp-ba-tag dp-ba-tag-r'>" + U.esc(afterLbl) + "</span>");
function sync(v){ clip.style.clipPath = "inset(0 " + (100 - v) + "% 0 0)"; line.style.left = v + "%"; }
sync(50);
rng.addEventListener("input", function(){ sync(Number(rng.value)); });
el.innerHTML = ""; el.appendChild(wrap);
});
var cfg = U.getCfg ? U.getCfg() : {};
if (!U.isOff(cfg, "keyfacts_enable") && !pb.querySelector(".dp-keyfacts")) {
var ms = pb.querySelector("script.dp-meta");
if (ms) {
try {
var meta = JSON.parse(ms.textContent.trim());
var facts = (Array.isArray(meta.keyFacts) && meta.keyFacts.length) ? meta.keyFacts : (Array.isArray(meta.claims) ? meta.claims.map(function(c){ return typeof c === "string" ? c : (c && c.text) || ""; }).filter(Boolean).slice(0, 4) : []);
if (facts.length >= 2) {
var aside = document.createElement("aside");
aside.className = "dp-keyfacts dp-keyfacts-auto"; aside.setAttribute("aria-label", "এক নজরে মূল তথ্য");
aside.innerHTML = "<h2 class='dp-keyfacts-head'>এক নজরে মূল তথ্য</h2><ul class='dp-keyfacts-list'>" + facts.slice(0, 5).map(function(f){ return "<li>" + U.esc(f) + "</li>"; }).join("") + "</ul>";
pb.insertBefore(aside, pb.firstChild);
}
} catch(e){}
}
}
function decEnt(s){
var raw = String(s || "");
if (raw.indexOf("&") < 0) return raw;
var ta = document.createElement("textarea");
ta.innerHTML = raw;
return ta.value;
}
var addaChars = Array.isArray(DP.addaChars) ? DP.addaChars : [];
if (addaChars.length) {
var charByName = {};
addaChars.forEach(function(c){ charByName[c.name] = c; });
var nameRe = new RegExp("^\\s*(" + addaChars.map(function(c){ return c.name; }).join("|") + ")\\s*[:：]\\s*([\\s\\S]+)$");
var castCounts = {}, turns = [];
Array.prototype.slice.call(pb.querySelectorAll(":scope > p")).forEach(function(p){
if (p.closest("blockquote,table,.dp-adda-turn,.dp-keyfacts")) return;
var rawTxt = (p.textContent || "").trim();
var m = rawTxt.match(nameRe);
if (!m) return;
var ch = charByName[m[1]];
if (!ch) return;
castCounts[ch.name] = (castCounts[ch.name] || 0) + 1;
var speechHtml = p.innerHTML.replace(new RegExp("^\\s*(?:<(?:strong|b)[^>]*>\\s*)?" + ch.name + "(?:\\s*<\\/(?:strong|b)>)?\\s*[:：]\\s*(?:<\\/(?:strong|b)>\\s*)?"), "");
var turn = document.createElement("div");
turn.className = "dp-adda-turn";
turn.setAttribute("data-adda-speaker", ch.name);
turn.style.setProperty("--dp-adda-clr-light", ch.color);
if (ch.darkColor) turn.style.setProperty("--dp-adda-clr-dark", ch.darkColor);
var roleSvg = ch.icon ? "<svg aria-hidden='true' class='dp-icon dp-adda-role-ico'><use href='" + U.esc(ch.icon) + "'/></svg>" : "";
turn.innerHTML = "<a class='dp-adda-turn-av' href='/p/addar-bondhura.html' title='" + U.esc(ch.name + " — " + ch.role) + "'><img src='" + U.esc(ch.img) + "' alt='" + U.esc(ch.name) + "' width='40' height='40' loading='eager' decoding='async'/></a>" +
"<div class='dp-adda-turn-body'><div class='dp-adda-turn-head'>" + roleSvg + "<span class='dp-adda-turn-name'>" + U.esc(ch.name) + "</span><span class='dp-adda-turn-role'>" + U.esc(ch.role) + "</span></div><p class='dp-adda-turn-text'>" + speechHtml + "</p></div>";
p.parentNode.replaceChild(turn, p);
turns.push(turn);
});
var castMount = document.getElementById("dp-adda-cast-mount");
var present = addaChars.filter(function(c){ return castCounts[c.name] > 0; });
var briefFacts = [];
pb.querySelectorAll(".dp-keyfacts li").forEach(function(li){ var t = decEnt((li.textContent || "").trim()); if (t && briefFacts.length < 5) briefFacts.push(t); });
if (!briefFacts.length) {
var bMetaEl = pb.querySelector("script.dp-meta");
if (bMetaEl) {
try {
var bMeta = JSON.parse(bMetaEl.textContent.trim());
if (Array.isArray(bMeta.keyFacts)) briefFacts = bMeta.keyFacts.map(decEnt).filter(Boolean).slice(0, 5);
else if (Array.isArray(bMeta.claims)) briefFacts = bMeta.claims.map(function(x){ return x && decEnt(x.verdict || x.claim); }).filter(Boolean).slice(0, 4);
} catch(e){}
}
}
if (!briefFacts.length) {
Array.prototype.slice.call(pb.querySelectorAll("mark.dp-hl")).forEach(function(mk){
var pTxt = decEnt((mk.closest("p") && mk.closest("p").textContent || mk.textContent || "").trim()).slice(0, 180);
if (pTxt.length > 24 && briefFacts.length < 4 && briefFacts.indexOf(pTxt) < 0) briefFacts.push(pTxt);
});
}
function trimClean(s, max){
var t = String(s || "").replace(/\s+/g, " ").trim();
if (t.length <= max) return t;
var cut = t.slice(0, max);
var pIdx = Math.max(cut.lastIndexOf("।"), cut.lastIndexOf("?"), cut.lastIndexOf("!"));
if (pIdx > max * 0.45) return cut.slice(0, pIdx + 1).trim();
var spIdx = cut.lastIndexOf(" ");
return (spIdx > max * 0.5 ? cut.slice(0, spIdx) : cut).trim() + "…";
}
var leadP = Array.prototype.slice.call(pb.querySelectorAll(":scope > p")).filter(function(p){ return (p.textContent || "").trim().length > 60; });
var closingNote = leadP.length > 2 ? trimClean(decEnt(leadP[leadP.length - 1].textContent), 230) : "";
if (!briefFacts.length && leadP.length) briefFacts = leadP.slice(0, 3).map(function(p){ return trimClean(decEnt(p.textContent), 185); });
var briefBtnHtml = briefFacts.length ? "<button type='button' class='dp-brief-toggle-btn' data-dp-brief-btn aria-expanded='false'>১ মিনিটে মূল কথা</button>" : "";
var briefPanelHtml = briefFacts.length ? ("<section class='dp-brief-panel' id='dp-exec-brief' hidden='hidden' aria-label='১ মিনিটের সারমর্ম'>" +
"<div class='dp-brief-head'><h3>১ মিনিটে মূল সারমর্ম</h3><button type='button' class='dp-hp-chip' data-dp-brief-close>বন্ধ করুন ✕</button></div>" +
"<ul class='dp-brief-list'>" + briefFacts.map(function(f){ return "<li>" + U.esc(f) + "</li>"; }).join("") + "</ul>" +
(closingNote ? "<p class='dp-brief-close-line'><strong>শেষ ভাবনা:</strong> " + U.esc(closingNote) + "</p>" : "") +
"</section>") : "";
if (castMount && (present.length >= 2 || briefFacts.length)) {
placeMountAfterHero(castMount);
castMount.innerHTML = (present.length >= 2 ? ("<div class='dp-adda-cast'><span class='dp-adda-cast-lbl'>এই গল্পের আড্ডায়:</span><div class='dp-adda-cast-list' role='group' aria-label='আড্ডার বন্ধু নির্বাচন'>" +
present.map(function(c){
return "<button type='button' class='dp-adda-chip-btn' data-adda-filter='" + U.esc(c.name) + "' aria-pressed='false' style='--dp-adda-clr-light:" + U.esc(c.color) + (c.darkColor ? ";--dp-adda-clr-dark:" + U.esc(c.darkColor) : "") + "'><img src='" + U.esc(c.img) + "' alt='' width='24' height='24' loading='lazy' decoding='async'/><span>" + U.esc(c.name) + "</span></button>";
}).join("") + "</div><span class='dp-adda-pov-status' data-adda-pov-status hidden='hidden'></span>" + briefBtnHtml + "<a class='dp-adda-cast-more' href='/p/addar-bondhura.html'>সাত বন্ধুকে চিনুন &#8594;</a></div>")
: ("<div class='dp-adda-cast'><span class='dp-adda-cast-lbl'>দ্রুত সারসংক্ষেপ:</span>" + briefBtnHtml + "</div>")) + briefPanelHtml;
var activeSpeaker = "", povStat = castMount.querySelector("[data-adda-pov-status]");
castMount.addEventListener("click", function(ev){
var brBtn = ev.target.closest("[data-dp-brief-btn]");
if (brBtn) {
var pan = document.getElementById("dp-exec-brief");
if (pan) {
var open = pan.hidden;
pan.hidden = !open;
brBtn.setAttribute("aria-expanded", open ? "true" : "false");
brBtn.textContent = open ? "সারমর্ম লুকান" : "১ মিনিটে মূল কথা";
}
return;
}
if (ev.target.closest("[data-dp-brief-close]")) {
var pan2 = document.getElementById("dp-exec-brief"), b2 = castMount.querySelector("[data-dp-brief-btn]");
if (pan2) pan2.hidden = true;
if (b2) { b2.setAttribute("aria-expanded", "false"); b2.textContent = "১ মিনিটে মূল কথা"; }
return;
}
var b = ev.target.closest("[data-adda-filter]"); if (!b) return;
var nm = b.getAttribute("data-adda-filter");
activeSpeaker = (activeSpeaker === nm) ? "" : nm;
castMount.querySelectorAll("[data-adda-filter]").forEach(function(x){ x.setAttribute("aria-pressed", x.getAttribute("data-adda-filter") === activeSpeaker ? "true" : "false"); });
var matchCnt = 0;
turns.forEach(function(t){
var match = !activeSpeaker || t.getAttribute("data-adda-speaker") === activeSpeaker;
if (activeSpeaker && match) matchCnt++;
t.classList.toggle("is-dim", !!activeSpeaker && !match);
t.classList.toggle("is-focus", !!activeSpeaker && match);
});
if (povStat) {
if (activeSpeaker) { povStat.textContent = activeSpeaker + "-এর দৃষ্টিভঙ্গি (" + U.toBn(matchCnt) + "টি সংলাপ)"; povStat.hidden = false; }
else povStat.hidden = true;
}
if (activeSpeaker) {
var firstT = turns.filter(function(t){ return t.getAttribute("data-adda-speaker") === activeSpeaker; })[0];
if (firstT && firstT.scrollIntoView) firstT.scrollIntoView({ behavior: "smooth", block: "center" });
}
});
}
}
var mrMount = document.getElementById("dp-myth-reality-mount");
var metaEl = pb.querySelector("script.dp-meta");
if (mrMount && metaEl) {
try {
var metaD = JSON.parse(metaEl.textContent.trim());
var claims = Array.isArray(metaD.claims) ? metaD.claims.filter(function(c){ return c && c.claim && c.verdict; }).map(function(c){ return { claim: decEnt(c.claim), verdict: decEnt(c.verdict) }; }) : [];
if (claims.length) {
mrMount.innerHTML = "<section class='dp-mr-box' aria-label='দাবি ও বাস্তবতা যাচাই'><div class='dp-mr-head'><h3>দাবি ও বাস্তবতা যাচাই</h3><span class='dp-mr-kicker'>" + U.toBn(claims.length) + "টি মূল দাবি</span></div><div class='dp-mr-list'>" +
claims.map(function(c, idx){
return "<div class='dp-mr-item' data-mr-idx='" + idx + "'><span class='dp-mr-tag'>প্রচলিত দাবি #" + U.toBn(idx + 1) + "</span><p class='dp-mr-claim'>" + U.esc(c.claim) + "</p>" +
"<div class='dp-mr-verdict d-none' hidden='hidden'><strong>✓ প্রামাণ্য বাস্তবতা:</strong>" + U.esc(c.verdict) + "</div>" +
"<div class='dp-mr-actions'><button type='button' class='dp-mr-btn is-primary' data-mr-toggle aria-expanded='false'>প্রামাণ্য বাস্তবতা দেখুন</button><button type='button' class='dp-mr-btn' data-mr-card>কার্ড শেয়ার করুন</button></div></div>";
}).join("") + "</div></section>";
mrMount.addEventListener("click", function(ev){
var tog = ev.target.closest("[data-mr-toggle]");
if (tog) {
var item = tog.closest(".dp-mr-item"), vEl = item && item.querySelector(".dp-mr-verdict");
if (!vEl) return;
var show = vEl.hidden || vEl.classList.contains("d-none");
vEl.hidden = !show;
vEl.classList.toggle("d-none", !show);
tog.setAttribute("aria-expanded", show ? "true" : "false");
tog.textContent = show ? "উত্তর লুকান" : "প্রামাণ্য বাস্তবতা দেখুন";
return;
}
var cb = ev.target.closest("[data-mr-card]");
if (cb) {
var it = cb.closest(".dp-mr-item"), idx = parseInt(it && it.getAttribute("data-mr-idx"), 10);
var c = claims[idx];
if (c && DP.openQuoteCardStudio) DP.openQuoteCardStudio(c.claim + " — " + c.verdict, "দাবি ও বাস্তবতা · প্রত্নালাপ", h1t);
}
});
}
} catch(e){}
}
var pcOpen = document.getElementById("dp-postcard-open"), pcModal = document.getElementById("dp-pc-modal"), pcClose = document.getElementById("dp-pc-close"), pcForm = document.getElementById("dp-pc-form"), pcStatus = document.getElementById("dp-pc-status");
if (pcOpen && pcModal) {
var closePc = function(){ pcModal.hidden = true; pcModal.setAttribute("aria-hidden", "true"); };
pcOpen.addEventListener("click", function(){ pcModal.hidden = false; pcModal.setAttribute("aria-hidden", "false"); var m = document.getElementById("dp-pc-msg"); if (m) m.focus(); });
if (pcClose) pcClose.addEventListener("click", closePc);
pcModal.addEventListener("click", function(ev){ if (ev.target === pcModal) closePc(); });
if (pcForm) pcForm.addEventListener("submit", function(ev){
ev.preventDefault();
var msg = (document.getElementById("dp-pc-msg").value || "").trim();
var name = (document.getElementById("dp-pc-name").value || "").trim();
var kind = (document.getElementById("dp-pc-kind").value || "note");
if (msg.length < 5) { if (pcStatus) pcStatus.textContent = "অনুগ্রহ করে অন্তত কয়েকটি শব্দ লিখুন।"; return; }
if (pcStatus) pcStatus.textContent = "পাঠানো হচ্ছে…";
var apiBase = String(getCfg().worker_api_base || "https://pratnalap-api.nsdnirob-93.workers.dev").replace(/\/+$/, "");
fetch(apiBase + "/api/postcard", {
method: "POST",
headers: { "Content-Type": "application/json" },
body: JSON.stringify({ name: name, kind: kind, message: msg, pageUrl: location.href })
}).then(function(r){ return r.ok ? r.json() : Promise.reject(); }).then(function(){
if (pcStatus) pcStatus.textContent = "✓ আপনার পোস্টকার্ড সম্পাদকের দপ্তরে পৌঁছেছে। ধন্যবাদ!";
pcForm.reset();
setTimeout(closePc, 1600);
}).catch(function(){
try { var q = JSON.parse(localStorage.getItem("dpPostcardDrafts_v1") || "[]"); q.push({ name: name, kind: kind, msg: msg, at: Date.now() }); localStorage.setItem("dpPostcardDrafts_v1", JSON.stringify(q.slice(-10))); } catch(e){}
if (pcStatus) pcStatus.textContent = "✓ বার্তাটি স্থানীয়ভাবে সংরক্ষিত হয়েছে — যোগাযোগ পাতা থেকেও পাঠাতে পারবেন।";
});
});
}
pb.querySelectorAll("img[src=''], img:not([src])").forEach(function(im){ if (!im.getAttribute("data-src")) im.remove(); });
var firstPara = Array.prototype.slice.call(pb.querySelectorAll(":scope > p")).find(function(p){
return !p.closest("blockquote,.dp-keyfacts,.dp-adda-turn,.dp-sources-v2,.dp-fact-lens-bar") && (p.textContent || "").trim().length >= 80;
});
if (firstPara && !firstPara.querySelector(".dp-dropcap") && firstPara.firstChild && firstPara.firstChild.nodeType === 3) {
var rawTxt = firstPara.firstChild.nodeValue || "";
var leadWs = (rawTxt.match(/^\s*/) || [""])[0];
var bodyTxt = rawTxt.slice(leadWs.length);
var firstCluster = "";
if (typeof Intl !== "undefined" && Intl.Segmenter) {
var segs = new Intl.Segmenter("bn", { granularity: "grapheme" }).segment(bodyTxt);
var it = segs[Symbol.iterator]().next();
if (it && it.value && it.value.segment) firstCluster = it.value.segment;
} else {
var fm = bodyTxt.match(/^[\u0980-\u09FF][\u09BC\u09CD\u0980-\u09FF]?[\u09BE-\u09CC\u09D7]?|^[^\s]/);
if (fm) firstCluster = fm[0];
}
if (firstCluster && firstCluster.length <= 4 && !/^[“"'(]/.test(firstCluster)) {
var dc = document.createElement("span");
dc.className = "dp-dropcap";
dc.textContent = firstCluster;
firstPara.firstChild.nodeValue = bodyTxt.slice(firstCluster.length);
firstPara.insertBefore(dc, firstPara.firstChild);
}
}
var hdrMini = document.querySelector("#header .dp-special-header-title");
var chHeads = Array.prototype.slice.call(pb.querySelectorAll("h2"));
if (hdrMini && chHeads.length >= 2 && "IntersectionObserver" in window) {
var origTitle = hdrMini.textContent;
var chIo = new IntersectionObserver(function(es){
es.forEach(function(en){
if (!en.isIntersecting) return;
var ci = chHeads.indexOf(en.target);
if (ci >= 0) {
var chT = (en.target.textContent || "").trim().slice(0, 48);
hdrMini.textContent = "অধ্যায় " + U.toBn(ci + 1 < 10 ? "0" + (ci + 1) : ci + 1) + " · " + chT;
}
});
}, { rootMargin: "-72px 0px -65% 0px", threshold: 0 });
chHeads.forEach(function(h){ chIo.observe(h); });
window.addEventListener("scroll", function(){ if ((window.pageYOffset || 0) < 220) hdrMini.textContent = origTitle; }, { passive: true });
}
var snRail = document.getElementById("dp-sidenote-rail");
if (snRail) {
var seenSn = {}, notes = [];
pb.querySelectorAll(".dp-glossary[data-tip], .dp-sidenote[data-tip]").forEach(function(el){
var term = (el.textContent || "").trim(), tip = (el.getAttribute("data-tip") || "").trim();
if (!term || !tip || seenSn[term] || notes.length >= 14) return;
seenSn[term] = true;
var idx = notes.length + 1;
el.setAttribute("data-sn-id", String(idx));
if (!el.querySelector(".dp-sn-sup")) {
var sup = document.createElement("sup");
sup.className = "dp-sn-sup"; sup.textContent = U.toBn(idx);
el.appendChild(sup);
}
notes.push({ idx: idx, term: term, tip: tip, el: el });
});
if (notes.length) {
var chars = Array.isArray(DP.addaChars) ? DP.addaChars : [];
var addaTip = (chars.length >= 4) ? ("<div class='dp-sn-adda-tip'><img src='" + U.esc(chars[3].img) + "' alt='' width='20' height='20' loading='lazy'/><span>ইলিয়াসের টীকা: পরিভাষায় চাপলে মূল স্থানে যাবে</span></div>") : "";
snRail.innerHTML = "<div class='dp-sn-head'>পার্শ্ব-টীকা ও শব্দার্থ (" + U.toBn(notes.length) + ")</div>" + addaTip + "<div class='dp-sn-list'>" +
notes.map(function(n){
return "<div class='dp-sn-card' data-sn-card='" + n.idx + "'><strong><span class='dp-sn-num'>" + U.toBn(n.idx) + "</span>" + U.esc(n.term) + "</strong><span>" + U.esc(n.tip) + "</span></div>";
}).join("") + "</div>";
function hiSn(id, on){
var c = snRail.querySelector("[data-sn-card='" + id + "']");
if (c) c.classList.toggle("is-hi", !!on);
}
notes.forEach(function(n){
n.el.addEventListener("mouseenter", function(){ hiSn(n.idx, true); });
n.el.addEventListener("mouseleave", function(){ hiSn(n.idx, false); });
});
snRail.addEventListener("click", function(ev){
var card = ev.target.closest("[data-sn-card]"); if (!card) return;
var hit = notes[parseInt(card.getAttribute("data-sn-card"), 10) - 1];
if (hit && hit.el && hit.el.scrollIntoView) hit.el.scrollIntoView({ behavior: "smooth", block: "center" });
});
}
}
var lensBtn = document.getElementById("dp-fact-lens-btn");
if (lensBtn && pb) {
var lensMarked = false, hitCount = 0;
var factRe = /(খ্রিস্টপূর্ব\s*[০-৯\d]+(?:\s*(?:সালের|সালে|সালটি|সাল|অব্দে|অব্দের|অব্দ|শতকের|শতকে|শতাব্দীর|শতাব্দীতে|শতাব্দী|শতক))?|(?:[১-২][০-৯]{3}|[1-2]\d{3})(?:\s*(?:সালের|সালে|সালটি|সাল|খ্রিস্টাব্দে|খ্রিস্টাব্দের|খ্রিস্টাব্দ|খ্রি\.?))?|[০-৯\d]+(?:\.[০-৯\d]+)?\s*(?:%|শতাংশে|শতাংশ|কোটির|কোটি|লক্ষের|লক্ষ|হাজারের|হাজার|মিলিয়ন|বিলিয়ন|মিটারের|মিটার|কিলোমিটারের|কিলোমিটার|শতকের|শতকে|শতাব্দীর|শতাব্দীতে|শতাব্দী|শতক)|“[^”]{8,220}”)/g;
function markFactHits(){
if (lensMarked) return;
lensMarked = true;
var walker = document.createTreeWalker(pb, NodeFilter.SHOW_TEXT, null);
var tNodes = [];
while (walker.nextNode()) {
var nd = walker.currentNode;
var par = nd.parentElement;
if (!par || par.closest("script,style,code,pre,mark,a,h1,h2,h3,h4,figcaption,.dp-keyfacts,.dp-sources-v2,.dp-hist-citation,.dp-adda-turn-head")) continue;
if (nd.nodeValue && factRe.test(nd.nodeValue)) tNodes.push(nd);
factRe.lastIndex = 0;
}
tNodes.forEach(function(nd){
var val = nd.nodeValue || "";
factRe.lastIndex = 0;
var frag = document.createDocumentFragment(), lastIdx = 0, m;
while ((m = factRe.exec(val)) !== null) {
if (m.index > lastIdx) frag.appendChild(document.createTextNode(val.slice(lastIdx, m.index)));
var mk = document.createElement("mark");
mk.className = "dp-fact-hit";
mk.textContent = m[0];
frag.appendChild(mk);
hitCount++;
lastIdx = m.index + m[0].length;
}
if (lastIdx < val.length) frag.appendChild(document.createTextNode(val.slice(lastIdx)));
if (nd.parentNode) nd.parentNode.replaceChild(frag, nd);
});
}
function setFactLens(on){
if (on) markFactHits();
document.body.classList.toggle("dp-fact-lens-on", !!on);
lensBtn.setAttribute("aria-pressed", on ? "true" : "false");
lensBtn.classList.toggle("is-active", !!on);
var bar = document.getElementById("dp-fact-lens-bar");
if (on) {
if (!bar) {
var shahin = (Array.isArray(DP.addaChars) && DP.addaChars.filter(function(c){ return c.name === "শাহিন"; })[0]) || { name: "শাহিন", img: "" };
var glossCnt = pb.querySelectorAll(".dp-glossary").length;
var srcCnt = (DP._dpMeta && Array.isArray(DP._dpMeta.sources)) ? DP._dpMeta.sources.length : pb.querySelectorAll(".dp-sources-v2 li, .dp-hist-citation li").length;
bar = document.createElement("div");
bar.className = "dp-fact-lens-bar"; bar.id = "dp-fact-lens-bar"; bar.setAttribute("role", "status");
bar.innerHTML = "<div class='dp-fact-lens-info'>" +
(shahin.img ? "<img src='" + U.esc(shahin.img) + "' alt='শাহিন' width='30' height='30'/>" : "") +
"<span><strong>শাহিনের যাচাই চশমা চালু:</strong> " + U.toBn(hitCount) + "টি সাল/পরিসংখ্যান/উক্তি" +
(glossCnt ? " · " + U.toBn(glossCnt) + "টি পরিভাষা" : "") +
(srcCnt ? " · " + U.toBn(srcCnt) + "টি তথ্যসূত্র" : "") + " হাইলাইট করা হয়েছে।</span></div>" +
"<button type='button' class='dp-hp-chip' data-lens-off>বন্ধ করুন ✕</button>";
pb.insertBefore(bar, pb.firstChild);
bar.querySelector("[data-lens-off]").addEventListener("click", function(){ setFactLens(false); });
}
bar.hidden = false;
} else if (bar) {
bar.hidden = true;
}
}
lensBtn.addEventListener("click", function(){ setFactLens(!document.body.classList.contains("dp-fact-lens-on")); });
}
});
_dpSafe('initComments', initComments);
};
if (DP._coreDone) DP.initArticleAndTTS();
})();