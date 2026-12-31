(function(){
"use strict";
var DP = window.DP = window.DP || {};
window.dataLayer = window.dataLayer || [];
function dpGtag(){ window.dataLayer.push(arguments); }
DP.gtag = dpGtag;
window.gtag = dpGtag;
var CONSENT_TTL_MS = 180 * 86400000;
function readConsent(){
try {
var c = JSON.parse(localStorage.getItem("dpCookieConsent") || "null");
if (!c || typeof c !== "object") return null;
var now = Date.now();
if (c.exp && now > Number(c.exp)) { localStorage.removeItem("dpCookieConsent"); return null; }
if (!c.exp) {
var ts = Number(c.ts) || (c.date ? Date.parse(c.date) : 0);
if (ts && (now - ts) > CONSENT_TTL_MS) { localStorage.removeItem("dpCookieConsent"); return null; }
}
return c;
} catch(e){ return null; }
}
var savedConsent = readConsent();
if (!savedConsent && navigator.globalPrivacyControl) {
savedConsent = { v: 2, ts: Date.now(), exp: Date.now() + CONSENT_TTL_MS, necessary: true, analytics: false, marketing: false, choice: "gpc" };
try { localStorage.setItem("dpCookieConsent", JSON.stringify(savedConsent)); } catch(e){ if (window.DP && DP.debug) DP.debug(e); }
}
var explicitRejectAds = !(savedConsent && savedConsent.marketing === true);
dpGtag("consent", "default", {
analytics_storage: (savedConsent && savedConsent.analytics) ? "granted" : "denied",
ad_storage: (savedConsent && savedConsent.marketing) ? "granted" : "denied",
ad_user_data: (savedConsent && savedConsent.marketing) ? "granted" : "denied",
ad_personalization: (savedConsent && savedConsent.marketing) ? "granted" : "denied",
wait_for_update: 500
});
function getResolvedPubId(clientId){
var raw = String(clientId || (caPubAdsense && caPubAdsense !== "false" ? caPubAdsense : "")).replace(/^\D+/g, "");
if (!raw) {
var ins = document.querySelector("ins.adsbygoogle[data-ad-client]");
if (ins) raw = String(ins.getAttribute("data-ad-client") || "").replace(/^\D+/g, "");
}
return raw;
}
function ensureAdsenseScript(clientId){
var _c = readConsent();
if (String(isPreview) === "true" || !(_c && _c.marketing === true)) return;
var rawPub = getResolvedPubId(clientId);
if (!rawPub) return;
if (document.getElementById("dp-adsense-js") || document.querySelector('script[src*="pagead2.googlesyndication.com/pagead/js/adsbygoogle.js"]')) return;
window.adsbygoogle = window.adsbygoogle || [];
var as = document.createElement("script");
as.id = "dp-adsense-js";
as.async = true;
as.crossOrigin = "anonymous";
as.src = "https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=ca-pub-" + rawPub;
document.head.appendChild(as);
}
DP.ensureAdsenseScript = ensureAdsenseScript;
function ensureClarityScript(id){
if (!id || String(isPreview) === "true" || document.getElementById("dp-clarity-js")) return;
var c = readConsent();
if (!c || c.analytics !== true) return;
var s = document.createElement("script");
s.id = "dp-clarity-js"; s.async = true;
s.textContent = '(function(c,l,a,r,i,t,y){c[a]=c[a]||function(){(c[a].q=c[a].q||[]).push(arguments)};t=l.createElement(r);t.async=1;t.src="https://www.clarity.ms/tag/"+i;y=l.getElementsByTagName(r)[0];y.parentNode.insertBefore(t,y);})(window,document,"clarity","script",' + JSON.stringify(String(id).trim()) + ');';
document.head.appendChild(s);
}
DP.ensureClarity = ensureClarityScript;
function readCfgId(key){
var cfg = (DP._cfg || (typeof getCfg === "function" ? getCfg() : {})) || {};
return cfg[key] ? String(cfg[key]).trim() : "";
}
function loadThirdPartyScripts(){
if (String(isPreview) === "true") return;
var c = readConsent();
var gaId = readCfgId("ga4_id") || (analyticId && analyticId !== "false" ? String(analyticId).trim() : "");
var clarityId = readCfgId("clarity_id");
var pub = getResolvedPubId(readCfgId("adsense_id"));
var allowGa4 = !!(c && c.analytics === true && gaId);
var allowClarity = !!(c && c.analytics === true && clarityId);
var allowAds = !!pub && !!(c && c.marketing === true);
if (!allowGa4 && !allowClarity && !allowAds) return;
function inject(){
var curC = readConsent();
var curGa = readCfgId("ga4_id") || (analyticId && analyticId !== "false" ? String(analyticId).trim() : "");
var curClarity = readCfgId("clarity_id");
var curPub = getResolvedPubId(readCfgId("adsense_id"));
if (curC && curC.analytics === true && curGa && !document.getElementById("dp-ga4-js")) {
var gs = document.createElement("script");
gs.id = "dp-ga4-js";
gs.async = true;
gs.src = "https://www.googletagmanager.com/gtag/js?id=" + encodeURIComponent(curGa);
document.head.appendChild(gs);
dpGtag("js", new Date());
dpGtag("config", curGa);
}
if (curC && curC.analytics === true && curClarity) ensureClarityScript(curClarity);
if (curC && curC.marketing === true && curPub) ensureAdsenseScript(curPub);
}
if (document.prerendering) {
document.addEventListener("prerenderingchange", function(){ setTimeout(inject, 60); }, { once: true });
} else if (document.readyState === "loading") {
document.addEventListener("DOMContentLoaded", function(){ setTimeout(inject, 80); }, { once: true });
} else {
setTimeout(inject, 60);
}
}
DP.loadThirdPartyScripts = loadThirdPartyScripts;
if (document.readyState === "loading") {
document.addEventListener("DOMContentLoaded", function(){ loadThirdPartyScripts(); }, { once: true });
} else {
loadThirdPartyScripts();
}
function esc(s){
return String(s == null ? "" : s).replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;").replace(/"/g,"&quot;").replace(/'/g,"&#39;");
}
function nfc(s){
var str = String(s == null ? "" : s);
return (typeof str.normalize === "function") ? str.normalize("NFC") : str;
}
function safeUrl(u){
var s = String(u || "").replace(/[\u0000-\u0020\u007f]/g, "");
if (/^\/\//.test(s) || /^\\/.test(s)) return "#";
return /^(https?:\/\/|\/(?![\\/])|#)/i.test(s) ? s : "#";
}
function toBn(n){
return String(n).replace(/\d/g,function(d){return "০১২৩৪৫৬৭৮৯"[+d];});
}
function normUrl(u){
return String(u || "").replace(/^https?:\/\/[^/]+/i, "").split("#")[0].split("?")[0].replace(/\/$/, "");
}
function baseOrigin(){
return (window.location.origin && window.location.origin !== "null" && /^https?:/i.test(window.location.origin))
? window.location.origin.replace(/\/$/, "")
: String(siteUrl || "").replace(/\/$/, "");
}
function fmtDate(input){
if (!input) return "";
var dt = (input instanceof Date) ? input : new Date(input);
if (isNaN(dt.getTime())) return "";
var months = ["জানুয়ারি","ফেব্রুয়ারি","মার্চ","এপ্রিল","মে","জুন","জুলাই","আগস্ট","সেপ্টেম্বর","অক্টোবর","নভেম্বর","ডিসেম্বর"];
return toBn(dt.getDate()) + " " + months[dt.getMonth()] + " " + toBn(dt.getFullYear());
}
function decodeCfgEnt(s){
if (!s || s.indexOf("&") < 0) return s;
var out = s
.replace(/&#(\d+);/g, function(m, n){ var cp = parseInt(n, 10); return (cp > 0 && cp <= 1114111) ? (cp < 65536 ? String.fromCharCode(cp) : String.fromCodePoint(cp)) : m; })
.replace(/&#x([0-9a-fA-F]+);/g, function(m, h){ var cp = parseInt(h, 16); return (cp > 0 && cp <= 1114111) ? (cp < 65536 ? String.fromCharCode(cp) : String.fromCodePoint(cp)) : m; })
.replace(/&quot;/g, "\"").replace(/&apos;|&#39;/g, "'").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&amp;/g, "&");
return out;
}
function getCfg(){
if (DP._cfg) return DP._cfg;
var c = {};
var node = document.getElementById("dp-layout-config");
if (node && node.tagName === "SCRIPT") {
try {
var parsed = JSON.parse(node.textContent || "{}");
if (parsed && typeof parsed === "object") {
Object.keys(parsed).forEach(function(k){
var dk = decodeCfgEnt(String(k || "")).trim();
var dv = decodeCfgEnt(String(parsed[k] == null ? "" : parsed[k])).trim();
if (dk) c[dk] = dv;
});
}
} catch(e){ if (window.DP && DP.debug) DP.debug(e); }
} else if (node) {
node.querySelectorAll("[data-key]").forEach(function(el){
var k = decodeCfgEnt((el.getAttribute("data-key") || "")).trim();
var v = decodeCfgEnt((el.getAttribute("data-val") || "")).trim();
if (k) c[k] = v;
});
}
DP._cfg = c;
return c;
}
function isOff(cfg, key){
return !!(cfg && cfg[key] && cfg[key].toLowerCase() === "off");
}
function isPostUpdated(pubIso, updIso){
if (!pubIso || !updIso) return false;
var p = Date.parse(pubIso), u = Date.parse(updIso);
if (isNaN(p) || isNaN(u)) return false;
var mins = Math.max(1, parseInt(getCfg().updated_threshold_mins, 10) || 10080);
return (u - p) > (mins * 60000);
}
function relTimeBn(ts){
if (!ts) return "";
var diff = Math.max(0, Date.now() - Number(ts));
var mins = Math.floor(diff / 60000);
if (mins < 2) return "এইমাত্র";
if (mins < 60) return toBn(mins) + " মিনিট আগে";
var hrs = Math.floor(mins / 60);
if (hrs < 24) return toBn(hrs) + " ঘণ্টা আগে";
var days = Math.floor(hrs / 24);
if (days < 7) return toBn(days) + " দিন আগে";
if (days < 30) return toBn(Math.floor(days / 7)) + " সপ্তাহ আগে";
if (days < 365) return toBn(Math.floor(days / 30)) + " মাস আগে";
return toBn(Math.floor(days / 365)) + " বছর আগে";
}
function toast(msg, kind){
var el = document.getElementById("dp-toast");
if (!el) return;
if (!el._dpDismissBound) {
el._dpDismissBound = true;
el.addEventListener("click", function(){ clearTimeout(DP._toastT); el.classList.remove("is-show"); });
}
var txt = String(msg || "");
var isErr = kind === "err" || kind === "error" || /যায়নি|ব্যর্থ|সমস্যা|ত্রুটি|বন্ধ থাকে/.test(txt);
el.classList.toggle("is-err", isErr);
el.textContent = txt;
el.classList.add("is-show");
clearTimeout(DP._toastT);
DP._toastT = setTimeout(function(){ el.classList.remove("is-show"); }, isErr ? 3600 : 2600);
}
function copyText(text, okMsg){
function fb(t){
try {
var ta = document.createElement("textarea");
ta.value = t; ta.setAttribute("readonly", ""); ta.style.cssText = "position:fixed;opacity:0";
document.body.appendChild(ta); ta.select();
var copied = document.execCommand("copy");
document.body.removeChild(ta);
if (copied) { toast(okMsg || "কপি হয়েছে"); return true; }
} catch(e){ if (window.DP && DP.debug) DP.debug(e); }
toast("কপি করা যায়নি, ম্যানুয়ালি কপি করুন");
return false;
}
if (navigator.clipboard && navigator.clipboard.writeText) {
return navigator.clipboard.writeText(text).then(function(){ toast(okMsg || "কপি হয়েছে"); return true; }).catch(function(){ return fb(text); });
}
return Promise.resolve(fb(text));
}
function optImg(url, w, h){
if (!url || typeof url !== "string") return "";
url = url.trim().replace(/([^:])\/{2,}/g, "$1/");
w = w || 640;
h = (h === undefined || h === null) ? 360 : h;
if (/(bp\.blogspot\.com|blogger\.googleusercontent\.com|lh[0-9]\.googleusercontent\.com)/i.test(url)) {
var sp = h ? ("w" + w + "-h" + h + "-c-rw-nu-e365") : ("w" + w + "-rw-nu-e365");
if (/(\/img\/a\/|\/proxy\/)/i.test(url)) {
var eq = url.lastIndexOf("=");
return eq > -1 ? (url.slice(0, eq + 1) + sp) : (url + "=" + sp);
}
if (/\/[sw][0-9]+(?:-[a-z0-9-]+)*\//i.test(url)) return url.replace(/\/[sw][0-9]+(?:-[a-z0-9-]+)*\//i, "/" + sp + "/");
if (/=[sw][0-9]+(?:-[a-z0-9-]+)?$/i.test(url)) return url.replace(/=[sw][0-9]+(?:-[a-z0-9-]+)?$/i, "=" + sp);
return url;
}
if (/(img\.youtube\.com|i\.ytimg\.com)/i.test(url)) return url.replace(/\/(default|mqdefault|sddefault|maxresdefault)\.jpg/i, "/hqdefault.jpg");
return url;
}
var _scrollLocks = {}, _scrollLockMode = "";
var _lockScrollableSel = ".new-sidebar,.dp-lib-body,.dp-sm-body,.dp-sheet-body,.dp-kbd-modal,.dp-qs-body,.dp-qs-dialog";
function _canElScroll(el, dy){
if (!el || el.scrollHeight <= el.clientHeight + 1) return false;
if (dy < 0 && el.scrollTop <= 0) return false;
if (dy > 0 && (el.scrollTop + el.clientHeight) >= (el.scrollHeight - 1)) return false;
return true;
}
function _onLockedWheelTouch(ev){
if (!Object.keys(_scrollLocks).length || _scrollLockMode !== "events") return;
var t = ev.target && ev.target.nodeType === 1 ? ev.target : null;
var sc = t && t.closest ? t.closest(_lockScrollableSel) : null;
if (!sc) { ev.preventDefault(); return; }
if (ev.type === "wheel" && !_canElScroll(sc, ev.deltaY || 0)) ev.preventDefault();
}
function _onLockedKey(ev){
if (!Object.keys(_scrollLocks).length || _scrollLockMode !== "events") return;
var t = ev.target && ev.target.nodeType === 1 ? ev.target : null;
if (t && (t.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName))) return;
if (/^(ArrowUp|ArrowDown|PageUp|PageDown|Home|End| )$/.test(ev.key || "")) {
var sc = t && t.closest ? t.closest(_lockScrollableSel) : null;
if (!sc || sc.scrollHeight <= sc.clientHeight + 1) ev.preventDefault();
}
}
function lockScroll(on, key){
var k = key || "default", de = document.documentElement;
if (on) {
if (!Object.keys(_scrollLocks).length) {
_scrollLockMode = "events";
window.addEventListener("wheel", _onLockedWheelTouch, { passive: false });
window.addEventListener("touchmove", _onLockedWheelTouch, { passive: false });
window.addEventListener("keydown", _onLockedKey, false);
}
_scrollLocks[k] = 1;
} else {
delete _scrollLocks[k];
if (!Object.keys(_scrollLocks).length) {
if (_scrollLockMode === "events") {
window.removeEventListener("wheel", _onLockedWheelTouch, { passive: false });
window.removeEventListener("touchmove", _onLockedWheelTouch, { passive: false });
window.removeEventListener("keydown", _onLockedKey, false);
}
de.classList.remove("dp-scroll-locked");
_scrollLockMode = "";
}
}
}
function focusSafe(el){
if (!el || typeof el.focus !== "function") return;
try { el.focus({ preventScroll: true }); } catch(e){ try { el.focus(); } catch(e2){ if (window.DP && DP.debug) DP.debug(e2); } }
}
DP.lockScroll = lockScroll;
DP.focusSafe = focusSafe;
function trapFocus(container){
if (!container || container._dpTrapBound) return;
container._dpTrapBound = true;
container.addEventListener("keydown", function(ev){
if (ev.key !== "Tab") return;
var focusables = Array.prototype.slice.call(container.querySelectorAll("a[href],button:not([disabled]),input:not([disabled]),select:not([disabled]),textarea:not([disabled]),[tabindex]:not([tabindex='-1'])")).filter(function(el){ return el.offsetParent !== null; });
if (!focusables.length) return;
var first = focusables[0], last = focusables[focusables.length - 1];
if (ev.shiftKey && document.activeElement === first) { ev.preventDefault(); last.focus(); }
else if (!ev.shiftKey && document.activeElement === last) { ev.preventDefault(); first.focus(); }
});
}
function postImage(data){
if (!data) return "";
var cands = [data.img, data.thumbnail, data.image, data.featuredImage, data.media$thumbnail];
for (var i = 0; i < cands.length; i++) {
var v = cands[i];
if (!v) continue;
if (typeof v === "string" && /^https?:\/\//i.test(v.trim())) return v.trim();
if (typeof v === "object" && v.url) return v.url;
}
return "";
}
function postLabel(data){
if (data && Array.isArray(data.labels) && data.labels.length) return data.labels[0];
var l = data && (data.label || data.category);
if (Array.isArray(l)) {
for (var i = 0; i < l.length; i++) {
var t = typeof l[i] === "string" ? l[i] : (l[i] && l[i].term) || "";
if (t && t.charAt(0) !== "#" && !isMetaLabel(t)) return t;
}
}
return (typeof l === "string" && l.trim()) ? l.trim().replace(/^#+/, "") : "গল্প";
}
function postTitle(data){
var t = data && data.title;
if (typeof t === "string" && t.trim()) return t.trim();
if (t && t.$t) return t.$t.trim();
return "শিরোনামহীন";
}
function imgTag(data, sizeOrCls, eager){
var raw = postImage(data);
if (!raw) return "<span class='thumb-placeholder' aria-hidden='true'></span>";
var w = 640, h = 360, extraCls = "";
if (typeof sizeOrCls === "string" && sizeOrCls.trim()) {
var m = sizeOrCls.match(/\bw(\d+)-h(\d+)(?:-[a-z0-9-]+)?/i);
if (m) { w = +m[1] || 640; h = +m[2] || 360; extraCls = sizeOrCls.replace(m[0], "").trim(); }
else extraCls = sizeOrCls.trim();
}
var src = optImg(raw, w, h);
var srcsetAttr = "";
if (/(bp\.blogspot\.com|blogger\.googleusercontent\.com|lh[0-9]\.googleusercontent\.com)/i.test(raw) && src !== raw) {
var h1 = h ? Math.max(80, Math.round(320 * h / Math.max(1, w))) : 0;
var h2 = h ? Math.max(120, Math.round(480 * h / Math.max(1, w))) : 0;
var h3 = h ? Math.max(160, Math.round(640 * h / Math.max(1, w))) : 0;
var s1 = optImg(raw, 320, h1), s2 = optImg(raw, 480, h2), s3 = optImg(raw, 640, h3);
if (s1 && s2 && s1 !== s2) srcsetAttr = " srcset='" + esc(s1 + " 320w, " + s2 + " 480w" + (w > 480 && s3 ? ", " + s3 + " 640w" : "")) + "' sizes='" + (w <= 400 ? "160px" : "(max-width: 767px) 92vw, " + Math.round(w * 0.62) + "px") + "'";
}
var lazyAttr = (!eager && isOff(getCfg(), "lazy_loading_enable")) ? "eager" : (eager ? "eager" : "lazy");
return "<img alt='" + esc(postTitle(data)) + "' class='object-cover" + (extraCls ? " " + esc(extraCls) : "") + "' src='" + esc(src) + "'" + srcsetAttr + " width='" + w + "' height='" + h + "' loading='" + lazyAttr + "'" + (eager ? " fetchpriority='high'" : "") + " decoding='" + (eager ? "sync" : "async") + "' onerror='this.style.display=\"none\";if(this.parentNode)this.parentNode.classList.add(\"is-no-img\");'/>";
}
function getCategoryData(){
if (window._dpCategoryData) return window._dpCategoryData;
var d = {};
try {
var el = document.getElementById("dp-label-descriptions");
if (el) {
var raw = el.textContent || "";
if (raw.indexOf("&") > -1) { var ta = document.createElement("textarea"); ta.innerHTML = raw; raw = ta.value; }
var parsed = JSON.parse(raw || "{}") || {};
Object.keys(parsed).forEach(function(k){
var v = parsed[k], key = nfc(k).trim();
d[key] = (v && typeof v === "object") ? {
desc: String(v.desc || v.description || "").trim(),
icon: String(v.icon || "").trim(),
title: String(v.title || "").trim(),
seoDesc: String(v.seoDesc || v.seoDescription || "").trim(),
url: String(v.url || "").trim(),
image: String(v.image || "").trim()
} : { desc: String(v || "").trim(), icon: "", title: "", seoDesc: "", url: "", image: "" };
});
}
} catch(e){ d = {}; window._dpCategoryJsonBroken = true; }
window._dpCategoryData = d;
return d;
}
function getLabelDescs(){
if (window._dpLabelDescs) return window._dpLabelDescs;
var d = {}, data = getCategoryData();
Object.keys(data).forEach(function(k){ d[k] = data[k].desc; });
window._dpLabelDescs = d;
return d;
}
function getLabelSeo(){
if (window._dpLabelSeo) return window._dpLabelSeo;
var m = {}, data = getCategoryData();
Object.keys(data).forEach(function(k){
m[k] = { title: data[k].title, description: data[k].seoDesc, meta: "", image: data[k].image, url: data[k].url };
});
window._dpLabelSeo = m;
return m;
}
function trimText(s, max){
var t = String(s || "").replace(/\s+/g, " ").trim();
if (!t) return "";
var dangleRe = /\s+(?:ও|এবং|কিন্তু|আর|যে|যখন|কারণ|তবে|তাই|কিংবা|অথবা|হয়ে|করে|নিয়ে|দিয়ে|থেকে|পর্যন্ত|বলে|ছিল|হয়|এর|যেমন)$/u;
if (!max || t.length <= max) {
if (/[।.!?…]$/.test(t)) return t;
var p0 = Math.max(t.lastIndexOf("।"), t.lastIndexOf("?"), t.lastIndexOf("!"));
if (p0 > t.length * 0.42) return t.slice(0, p0 + 1).trim();
var cleaned0 = t.replace(dangleRe, "").replace(/[,;:\-–—\s]+$/, "").trim();
return cleaned0 !== t ? (cleaned0 + "…") : t;
}
var cut = t.slice(0, max);
var pIdx = Math.max(cut.lastIndexOf("।"), cut.lastIndexOf("?"), cut.lastIndexOf("!"));
if (pIdx > max * 0.42) return cut.slice(0, pIdx + 1).trim();
var spIdx = cut.lastIndexOf(" ");
var res = (spIdx > max * 0.42 ? cut.slice(0, spIdx) : cut).replace(dangleRe, "").replace(/[,;:\-–—\s]+$/, "").trim();
return res ? (res + "…") : cut;
}
DP.u = { esc: esc, nfc: nfc, safeUrl: safeUrl, toBn: toBn, normUrl: normUrl, baseOrigin: baseOrigin, fmtDate: fmtDate, getCfg: getCfg, isOff: isOff, isPostUpdated: isPostUpdated, relTimeBn: relTimeBn, toast: toast, copyText: copyText, optImg: optImg, trapFocus: trapFocus, lockScroll: lockScroll, postImage: postImage, postLabel: postLabel, postTitle: postTitle, imgTag: imgTag, getLabelDescs: getLabelDescs, getLabelSeo: getLabelSeo, trimText: trimText };
var feedCache = {};
function cleanSnippet(raw, maxLen){
var htmlStr = String(raw || "");
if (!htmlStr) return "";
var cleaned = htmlStr
.replace(/<table[^>]*tr-caption[^>]*>[\s\S]*?<\/table>/gi, " ")
.replace(/<figure[\s\S]*?<\/figure>/gi, " ")
.replace(/<figcaption[\s\S]*?<\/figcaption>/gi, " ")
.replace(/<(?:p|div|span|td)[^>]*class=["'][^"']*caption[^"']*["'][^>]*>[\s\S]*?<\/(?:p|div|span|td)>/gi, " ")
.replace(/([^।.!?:;—–\-\s])\s*<\/(?:p|h[1-6]|li|div|blockquote)>/gi, "$1। ")
.replace(/<[^>]+>/g, " ")
.replace(/&nbsp;|&#160;/gi, " ")
.replace(/\s+/g, " ").trim();
cleaned = cleaned.replace(/^https?:\/\/\S+\s*/g, "");
var capMarker = /(?:ছবি|চিত্র|তথ্যচিত্র|আলোকচিত্র|ফটো|Image|Photo|Credit)\s*[:：]|Wikimedia\s+Commons|Public\s+Domain|পাবলিক\s+ডোমেইন|CC\s+BY(?:-SA)?(?:\s*[0-9.]+)?|CC0/i;
var sents = cleaned.match(/(?:[^।.!?\n]|\.(?!\s|$))+(?:[।.!?]+|\n|$)\s*/g);
if (sents && sents.length) {
var limit = Math.min(4, sents.length), lastCapIdx = -1;
for (var si = 0; si < limit; si++) {
if (capMarker.test(sents[si])) lastCapIdx = si;
}
if (lastCapIdx >= 0) cleaned = sents.slice(lastCapIdx + 1).join("").trim();
}
cleaned = decodeCfgEnt(cleaned)
.replace(/^(?:ছবি|চিত্র|তথ্যচিত্র|আলোকচিত্র|ফটো|Photo|Image|Credit)\s*[:：][^।.!?\n]*[।.!?\s]*/i, "")
.replace(/^\s*(?:নিরব|শাহিন|মোহন|ইলিয়াস|ইলিয়াস|জহির|হাসান|জিসান)\s*[:：]\s*/g, "")
.replace(/\s+(?:নিরব|শাহিন|মোহন|ইলিয়াস|ইলিয়াস|জহির|হাসান|জিসান)\s*[:：]\s*/g, " ")
.replace(/\s+/g, " ").trim();
return trimText(cleaned, maxLen || 175);
}
function getLabelIcons(){ if (window._dpLabelIcons) return window._dpLabelIcons; var out = {}, data = getCategoryData(); Object.keys(data).forEach(function(k){ var icon = data[k].icon; if (icon && icon.charAt(0) !== "#") icon = "#" + icon; if (/^#i-[a-z0-9-]+$/i.test(icon)) out[k] = icon; }); window._dpLabelIcons = out; return out; } function autoCatIcon(name){ var n = String(name || ""); if (/বাংলাদেশ/.test(n)) return "#i-cat-bd"; if (/নারী|মহিলা/.test(n)) return "#i-cat-women"; if (/মহাকাশ|স্পেস|চাঁদ|গ্রহ/.test(n)) return "#i-cat-space"; if (/যুদ্ধ|সেনা/.test(n)) return "#i-cat-war"; if (/রহস্য|অমীমাংসিত/.test(n)) return "#i-cat-mystery"; if (/বিজ্ঞান|প্রযুক্তি/.test(n)) return "#i-cat-science"; if (/মানুষ|বিখ্যাত|জীবনী/.test(n)) return "#i-cat-person"; if (/দেশ|বিশ্ব|ভ্রমণ|গল্প/.test(n)) return "#i-cat-world"; if (/ইতিহাস|অধ্যায়|প্রত্ন|সভ্যতা/.test(n)) return "#i-scroll"; return "#i-book"; } function autoCatDesc(name){ return name ? "‘" + name + "’ বিভাগের সব গল্প এক জায়গায়।" : ""; } function getCategoryMeta(name){
var key = nfc(String(name || "")).trim();
var descs = getLabelDescs(), seo = getLabelSeo();
var s = seo[key] || {};
var isMeta = isMetaLabel(key);
var displayName = isMeta ? key.slice(key.indexOf(":") + 1).trim() : key;
return {
name: displayName,
url: s.url || (baseOrigin() + "/search/label/" + encodeURIComponent(key)),
title: s.title || (displayName + (isMeta ? " নিয়ে গল্প" : "") + " | " + (blogTitle || "প্রত্নালাপ")),
desc: descs[key] || s.desc || s.description || (isMeta
? ("‘" + displayName + "’ নিয়ে প্রত্নালাপের গল্পের সংকলন।") : autoCatDesc(key)),
image: s.image || "",
icon: getLabelIcons()[key] || autoCatIcon(key)
};
}
DP.getCategoryMeta = getCategoryMeta;
function entryToPost(entry){
var url = "#", links = entry.link || [];
for (var i = 0; i < links.length; i++) {
if (links[i].rel === "alternate" && links[i].href) { url = links[i].href; break; }
}
var img = (entry.media$thumbnail && entry.media$thumbnail.url) || "";
if (!img) {
var rawHtml = (entry.content && entry.content.$t) || (entry.summary && entry.summary.$t) || "";
var im = rawHtml.match(/<img[^>]+src=["']([^"']+)["']/i);
if (im && im[1]) img = im[1];
}
var rawSummary = cleanSnippet((entry.content && entry.content.$t) || (entry.summary && entry.summary.$t) || "");
var allLabels = (entry.category || []).map(function(c){ return c && c.term ? String(c.term).trim() : ""; }).filter(Boolean);
var labelGroups = splitLabels(allLabels);
var cleanLabels = labelGroups.category;
var pubIso = entry.published && entry.published.$t || "";
var updIso = entry.updated && entry.updated.$t || "";
var pubMs = pubIso ? (Date.parse(pubIso) || 0) : 0;
var updMs = updIso ? (Date.parse(updIso) || 0) : 0;
var updated = isPostUpdated(pubIso, updIso);
var idRaw = (entry.id && entry.id.$t) ? String(entry.id.$t) : "";
var postIdMatch = idRaw.match(/post-(\d+)/);
return {
postId: postIdMatch ? postIdMatch[1] : "",
title: (entry.title && entry.title.$t) ? entry.title.$t.trim() : "শিরোনামহীন",
url: url,
norm: normUrl(url),
img: img,
labels: cleanLabels,
labelGroups: labelGroups,
rawLabels: allLabels,
label: entry.category || [],
summary: rawSummary,
date: relTimeBn(Date.parse(updated ? updIso : pubIso)) || fmtDate(updated ? updIso : pubIso),
publishedIso: pubIso,
updatedIso: updIso,
effectiveTs: updated ? updMs : pubMs,
isUpdated: updated,
isVideo: !!(img && /(img\.youtube\.com|i\.ytimg\.com)/i.test(img))
};
}
function fetchFeed(label, maxResults, opts){
opts = opts || {};
var cleanLabel = (label || "").trim();
var count = Math.max(1, Math.min(150, parseInt(maxResults, 10) || 20));
var startIdx = parseInt(opts.startIndex, 10) || 1;
var query = (opts.query || "").trim();
var orderby = (opts.orderby || "").trim();
var key = [cleanLabel || "__all__", count, startIdx, query, orderby].join("::");
var ssKey = feedCacheKey(cleanLabel, count, 1, "", orderby);
if (!query && feedCache[key]) return feedCache[key];
var staleCache = null;
if (!query && startIdx === 1) {
var ks = Object.keys(feedCache);
for (var i = 0; i < ks.length; i++) {
var ps = ks[i].split("::");
if (ps[0] === (cleanLabel || "__all__") && ps[2] === "1" && !ps[3] && (ps[4] || "") === orderby && (+ps[1]) >= count) return feedCache[ks[i]].then(function(r){ return { posts: (r.posts || []).slice(0, count), entries: (r.entries || []).slice(0, count), totalResults: r.totalResults, categories: r.categories || [], _dpStale: !!r._dpStale }; });
}
try {
var raw = sessionStorage.getItem(ssKey);
if (raw) {
var p = JSON.parse(raw);
if (p && Array.isArray(p.posts) && p.posts.length) staleCache = p;
if (p && p.ts && (Date.now() - p.ts < 300000) && p.count >= count && Array.isArray(p.posts) && p.posts.length) {
var res = Promise.resolve({ posts: p.posts.slice(0, count), entries: (p.entries || []).slice(0, count), totalResults: p.totalResults || p.posts.length, categories: p.categories || [] });
feedCache[key] = res;
return res;
}
}
} catch(e){ if (window.DP && DP.debug) DP.debug(e); }
}
var path = cleanLabel ? ("/-/" + encodeURIComponent(cleanLabel)) : "";
var url = baseOrigin() + "/feeds/posts/summary" + path + "?alt=json&max-results=" + count + (orderby ? "&orderby=" + encodeURIComponent(orderby) : "") + (startIdx > 1 ? "&start-index=" + startIdx : "") + (query ? "&q=" + encodeURIComponent(query) : "");
var _timer = null;
function attemptFeed(n){
var _ctl = (typeof AbortController !== "undefined") ? new AbortController() : null; var _timedOut = false;
_timer = _ctl ? setTimeout(function(){ _timedOut = true; try { _ctl.abort(); } catch(e){ if (window.DP && DP.debug) DP.debug(e); } }, 8000) : null;
var fetchOpts = { credentials: "same-origin" }; if (_ctl) fetchOpts.signal = _ctl.signal;
if (opts.signal) { if (_ctl && opts.signal.addEventListener) opts.signal.addEventListener("abort", function(){ try { _ctl.abort(); } catch(e){ if (window.DP && DP.debug) DP.debug(e); } }, { once: true }); else fetchOpts.signal = opts.signal; }
return fetch(url, fetchOpts).then(function(r){ if (!r.ok) throw new Error("HTTP " + r.status); return r.json(); }).then(function(data){ clearTimeout(_timer);
var feed = (data && data.feed) || {};
var entries = feed.entry || [];
var total = parseInt(feed.openSearch$totalResults && feed.openSearch$totalResults.$t, 10) || entries.length;
var cats = feed.category || [];
var mapped = entries.map(entryToPost);
var lightEntries = entries.map(function(en){ return { id: en.id || null, title: en.title || null, link: en.link || [], category: en.category || [], published: en.published ? { $t: en.published.$t } : null, updated: en.updated ? { $t: en.updated.$t } : null }; });
if (!query && startIdx === 1 && data && data.feed) {
try { sessionStorage.setItem(ssKey, JSON.stringify({ ts: Date.now(), count: count, totalResults: total, posts: mapped, entries: lightEntries, categories: cats })); } catch(e){ if (window.DP && DP.debug) DP.debug(e); }
}
return { posts: mapped, entries: entries, totalResults: total, categories: cats };
}).catch(function(err){
clearTimeout(_timer);
if (err && err.name === "AbortError" && !_timedOut) throw err;
if (n < 1) return new Promise(function(resolve){ setTimeout(resolve, 600); }).then(function(){ return attemptFeed(n + 1); });
if (staleCache) return { posts: staleCache.posts.slice(0, count), entries: (staleCache.entries || []).slice(0, count), totalResults: staleCache.totalResults || staleCache.posts.length, categories: staleCache.categories || [], _dpStale: true };
try { document.dispatchEvent(new CustomEvent('dp-feed-error')); } catch(e){ if (window.DP && DP.debug) DP.debug(e); }
return { posts: [], entries: [], totalResults: 0, categories: [], _dpFailed: true };
});
}
var req = attemptFeed(0);
if (!query) feedCache[key] = req; req.then(function(r){ clearTimeout(_timer); if (r && r._dpFailed && feedCache[key] === req) delete feedCache[key]; }, function(){ clearTimeout(_timer); if (feedCache[key] === req) delete feedCache[key]; });
return req;
}
DP.feeds = { fetch: fetchFeed, entryToPost: entryToPost };
function isOn(cfg, key){ return !!(cfg && String(cfg[key] || "").toLowerCase() === "on"); }
function cfgInt(cfg, key, def, min, max){
var n = parseInt(cfg && cfg[key], 10);
if (isNaN(n)) return def;
return Math.max(min, Math.min(max, n));
}
function cfgList(cfg, key){
return String((cfg && cfg[key]) || "").split(",").map(function(s){ return s.trim(); }).filter(Boolean);
}
function hubGate(mount, cfg, key, minItems, count){
var ok = !!(mount && isOn(cfg, key) && count >= minItems);
if (mount) mount.hidden = !ok;
return ok;
}
var DP_META_PREFIXES = ["যুগ:", "ব্যক্তি:", "স্থান:", "সিরিজ:"];
function isMetaLabel(t){
t = String(t || "").trim();
return DP_META_PREFIXES.some(function(p){ return t.indexOf(p) === 0; });
}
function splitLabels(labels){
var out = { category: [], era: [], people: [], places: [], series: [], internal: [] };
(labels || []).forEach(function(t){
t = String(t || "").trim(); if (!t) return;
if (t.charAt(0) === "#") { out.internal.push(t); return; }
var hit = DP_META_PREFIXES.filter(function(p){ return t.indexOf(p) === 0; })[0];
if (!hit) { out.category.push(t); return; }
var val = t.slice(hit.length).trim(); if (!val) return;
if (hit === "যুগ:") out.era.push(val);
else if (hit === "ব্যক্তি:") out.people.push(val);
else if (hit === "স্থান:") out.places.push(val);
else out.series.push(val);
});
return out;
}
function cleanCategoryLabels(labels){ return splitLabels(labels).category; }
function parseDpMeta(root){
var el = (root || document).querySelector("script.dp-meta[type='application/json']");
if (!el) return null;
try {
var m = JSON.parse(el.textContent || "{}");
if (!m || m.v !== 1) return null;
function decMetaStr(v){
var raw = String(v || "");
if (raw.indexOf("&") < 0) return raw;
var ta = document.createElement("textarea");
ta.innerHTML = raw;
return ta.value;
}
m.people = Array.isArray(m.people) ? m.people.slice(0, 2).map(decMetaStr).filter(Boolean) : [];
m.places = Array.isArray(m.places) ? m.places.filter(function(p){
return p && p.name && (p.lat == null || (isFinite(p.lat) && isFinite(p.lng) &&
Math.abs(p.lat) <= 90 && Math.abs(p.lng) <= 180));
}).map(function(p){
return { name: decMetaStr(p.name), modernName: decMetaStr(p.modernName || ""),
lat: p.lat == null ? null : Number(p.lat), lng: p.lng == null ? null : Number(p.lng),
approxLocation: !!p.approxLocation };
}) : [];
m.sources = Array.isArray(m.sources) ? m.sources.filter(function(s){ return s && s.title; })
.map(function(s){ return { title: decMetaStr(s.title),
type: ["primary", "official", "archive", "secondary", "web"].indexOf(s.type) > -1 ? s.type : "secondary",
url: s.url && safeUrl(s.url) !== "#" ? safeUrl(s.url) : "" }; }) : [];
m.claims = Array.isArray(m.claims) ? m.claims.filter(function(c){ return c && c.claim; })
.map(function(c){ return { claim: decMetaStr(c.claim), verdict: decMetaStr(c.verdict || ""),
storyUrl: c.storyUrl && safeUrl(c.storyUrl) !== "#" ? safeUrl(c.storyUrl) : "" }; }) : [];
["eventStart", "eventEnd"].forEach(function(k){
m[k] = (m[k] != null && isFinite(m[k])) ? Math.trunc(Number(m[k])) : null;
});
if (m.eventStart != null && m.eventEnd != null && m.eventEnd < m.eventStart) m.eventEnd = null;
m.approx = !!m.approx;
m.era = m.era ? String(m.era) : null;
m.series = m.series ? String(m.series) : null;
m.evidenceLevel = m.evidenceLevel ? String(m.evidenceLevel) : null;
return m;
} catch(e){ return null; }
}
function validateDpMeta(m){
var issues = [];
if (!m) return ["dp-meta নেই বা v!==1"];
if (m.eventStart == null) issues.push("eventStart null — টাইমলাইনে যাবে না");
if (!m.era) issues.push("era null");
if (!m.sources.length) issues.push("sources খালি");
m.places.forEach(function(p){ if (p.lat == null) issues.push("স্থানাঙ্ক নেই: " + p.name); });
return issues;
}
var _BN_TRANSLIT = {
"palashi":"পলাশ","plassey":"পলাশ","mughal":"মুঘল","mogul":"মুঘল",
"bangla":"বাংলা","bengal":"বাংলা","bangladesh":"বাংলাদেশ",
"space":"মহাকাশ","apollo":"অ্যাপোলো","moon":"চাঁদ","mars":"মঙ্গল",
"war":"যুদ্ধ","1971":"মুক্তিযুদ্ধ","science":"বিজ্ঞান","mystery":"রহস্য",
"history":"ইতিহাস","women":"নারী","woman":"নারী","sindhu":"সিন্ধু","indus":"সিন্ধু",
"rokeya":"রোকেয়া","einstein":"আইনস্টাইন","tesla":"টেসলা","newton":"নিউটন"
};
function normBn(s){
var v = nfc(String(s || "").toLowerCase()).trim();
if (_BN_TRANSLIT[v]) v = _BN_TRANSLIT[v];
else v = v.replace(/\b[a-z0-9]+\b/g, function(w){ return _BN_TRANSLIT[w] || w; });
return v
.replace(/ঈ/g, "ই").replace(/ী/g, "ি")
.replace(/ঊ/g, "উ").replace(/ূ/g, "ু")
.replace(/য়/g, "য").replace(/ড়|ঢ়/g, "র").replace(/ণ/g, "ন").replace(/ষ|শ/g, "স").replace(/ঙ/g, "ং")
.replace(/ৎ/g, "ত").replace(/ঁ/g, "")
.replace(/[\u200c\u200d]/g, "").replace(/\s+/g, " ").trim();
}
function hlHash(s){
var h = 0; s = normBn(s);
for (var i = 0; i < s.length; i++){ h = ((h << 5) - h + s.charCodeAt(i)) | 0; }
return String(h);
}
var _dpIdxMem = null, _dpIdxReq = null;
function deriveEraBn(explicitEra, eventStart){
if (explicitEra && String(explicitEra).trim()) { var exE = String(explicitEra).trim(); return exE === "উনবিংশ শতক" ? "ঊনবিংশ শতক" : exE; }
if (eventStart == null || !isFinite(Number(eventStart))) return null;
var y = Number(eventStart);
if (y < 500) return "প্রাচীন যুগ";
if (y < 1500) return "মধ্যযুগ";
if (y < 1800) return "ষোড়শ–অষ্টাদশ শতক";
if (y < 1900) return "ঊনবিংশ শতক";
if (y < 2000) return "বিংশ শতক";
return "একবিংশ শতক";
}
function fmtBnYear(y){
if (y == null || !isFinite(Number(y))) return "";
var n = Number(y);
return n < 0 ? "খ্রিস্টপূর্ব " + toBn(-n) : toBn(n);
}
function fmtBnSpan(start, end, approx){
if (start == null || !isFinite(Number(start))) return "";
var s = Number(start), e = (end != null && isFinite(Number(end))) ? Number(end) : null;
var out = "";
if (e != null && e !== s) {
if (s < 0 && e < 0) out = "খ্রিস্টপূর্ব " + toBn(-s) + "–" + toBn(-e);
else out = fmtBnYear(s) + "–" + fmtBnYear(e);
} else {
out = fmtBnYear(s);
}
return (approx ? "আনুমানিক " : "") + out;
}
function normalizeIndexData(d){
if (!d || !Array.isArray(d.posts)) return null;
d.posts = d.posts.filter(function(x){ return x && x.title && x.url && safeUrl(x.url) !== "#"; }).map(function(p){
var ppl = [], seenP = {};
(Array.isArray(p.people) ? p.people : []).forEach(function(item){
var nm = (typeof item === "string") ? item.trim() : (item && typeof item.name === "string" ? item.name.trim() : "");
nm = nm.replace(/^[:;,\-\u2013\u2014\s]+/, "").trim(); if (nm && nm !== "[object Object]" && !seenP[nm]) { seenP[nm] = 1; ppl.push(nm); }
});
var DP_GAZ = {"ঢাকা":[23.8103,90.4125],"আরমানিটোলা":[23.7136,90.4024],"রমনা রেসকোর্স":[23.7330,90.3983],"লালবাগ":[23.7189,90.3881],"সোনারগাঁও":[23.6500,90.6000],"পানাম নগর":[23.6552,90.6012],"নরসিংদী":[23.9229,90.7177],"উয়ারী-বটেশ্বর":[24.0942,90.8225],"পাহাড়পুর":[25.0311,88.9769],"সোমপুর মহাবিহার":[25.0311,88.9769],"মহাস্থানগড়":[24.9612,89.3426],"ষাট গম্বুজ মসজিদ":[22.6744,89.7417],"বাগেরহাট":[22.6516,89.7859],"ময়নামতি":[23.4285,91.1369],"শালবন বিহার":[23.4265,91.1365],"টেংরাটিলা":[25.0558,91.5761],"দোয়ারাবাজার":[25.0500,91.5667],"সিলেট":[24.8949,91.8687],"চট্টগ্রাম":[22.3569,91.7832],"কালুরঘাট":[22.3965,91.8891],"কুষ্টিয়া":[23.9013,89.1205],"জগতি স্টেশন":[23.9050,89.0919],"ধনবাড়ী":[24.6797,89.9497],"রৌমারী":[25.5656,89.8475],"বাংলা প্রদেশ":[23.8103,90.4125],"বাংলা প্রেসিডেন্সি":[22.5726,88.3639],"বঙ্গোপসাগর":[15.0000,88.0000],"কলকাতা":[22.5726,88.3639],"চুরুলিয়া":[23.7819,87.0985],"ভারত":[20.5937,78.9629],"আন্দামান":[11.7401,92.6586],"সেলুলার জেল":[11.6742,92.7481],"আরাকান":[20.1462,92.8984],"মহেঞ্জোদারো":[27.3243,68.1357],"হিরোশিমা":[34.3853,132.4553],"আংকর ওয়াট":[13.4125,103.8670],"আঙ্কর ভাট":[13.4125,103.8670],"রশিদ":[31.4044,30.4164],"টুঙ্গুসকা":[60.8858,101.8940],"রোম":[41.9028,12.4964],"ভ্যাটিকান":[41.9029,12.4534],"পম্পেই":[40.7462,14.4989],"মেসিনা":[38.1938,15.5540],"রেজ্জো ক্যালাব্রিয়া":[38.1113,15.6473],"সিসিলি":[37.5999,14.0154],"অ্যান্টিকিথেরা":[35.8620,23.3075],"প্যারিস":[48.8566,2.3522],"পশ্চিম ফ্রন্ট":[50.0000,2.7500],"কেমব্রিজ":[52.2053,0.1218],"অক্সফোর্ড":[51.7520,-1.2577],"উলসথর্প":[52.8090,-0.6296],"বুদাপেস্ট":[47.4979,19.0402],"আইসল্যান্ড":[64.9631,-19.0208],"ক্রেমলিন":[55.7520,37.6175],"হুয়েলভা":[37.2614,-6.9447],"আজোরস":[37.7412,-25.6756],"হার্ভার্ড":[42.3770,-71.1167],"অরেঞ্জ":[40.7706,-74.2326],"অটোয়া":[41.3456,-88.8426],"মারে হিল":[40.6845,-74.4013],"পিটসবার্গ":[40.4406,-79.9959],"জনস হপকিন্স হাসপাতাল":[39.2969,-76.5924],"ল্যাংলি রিসার্চ সেন্টার":[37.0868,-76.3812],"লঞ্চ কমপ্লেক্স ৩৯এ":[28.6084,-80.6043],"লস আলামোস":[35.8800,-106.3031],"আন্দেস":[-13.1631,-72.5450],"মাচু পিচু":[-13.1631,-72.5450],"সান্তোস":[-23.9608,-46.3336],"অটোয়া (ইলিনয়েস)":[41.3456,-88.8426],"অরেঞ্জ (নিউ জার্সি)":[40.7706,-74.2326],"কেপ কেনেডি":[28.5729,-80.6490],"প্রেসিডেন্ট হাউজ":[23.7261,90.4182],"ব্লেচলি পার্ক":[51.9977,-0.7407],"ভিসুভিয়াস":[40.8224,14.4289],"রমনা রেসকোর্স ময়দান":[23.7330,90.3983],"লালবাগ কেল্লা":[23.7189,90.3881]};
var pls = (Array.isArray(p.places) ? p.places : []).map(function(pl){
var nmPl = (typeof pl === "string") ? pl.trim() : (pl && pl.name ? String(pl.name).trim() : ""); if (!nmPl) return null; var gLat = (pl && pl.lat != null && isFinite(pl.lat)) ? Number(pl.lat) : (DP_GAZ[nmPl] ? DP_GAZ[nmPl][0] : null); var gLng = (pl && pl.lng != null && isFinite(pl.lng)) ? Number(pl.lng) : (DP_GAZ[nmPl] ? DP_GAZ[nmPl][1] : null); return { name: nmPl, modernName: (pl && pl.modernName) || "", lat: gLat, lng: gLng, approxLocation: !!(pl && pl.approxLocation) };
}).filter(function(pl){ return pl && pl.name; });
var cleanCats = (Array.isArray(p.labels) ? p.labels : []).filter(function(l){ return l && l.charAt(0) !== "#" && l.indexOf(":") < 0; });
p.people = ppl;
p.places = pls;
p.labels = cleanCats;
p.era = deriveEraBn(p.era, p.eventStart);
return p;
});
if (!Array.isArray(d.quotes)) d.quotes = [];
if (!Array.isArray(d.glossary)) d.glossary = [];
if (!Array.isArray(d.paths)) d.paths = [];
return d;
}
function loadDpIndex(cfg){
if (_dpIdxMem) return Promise.resolve(_dpIdxMem);
if (_dpIdxReq) return _dpIdxReq;
if (!isOn(cfg, "meta_index_enable") || !cfg.meta_index_url) return Promise.resolve(null);
var url = safeUrl(cfg.meta_index_url);
if (url === "#") return Promise.resolve(null);
try {
var raw = sessionStorage.getItem("dpIndex_v4");
if (raw) {
var p = JSON.parse(raw);
if (p && Date.now() - p.ts < 1800000 && p.data && p.data.v >= 1) {
_dpIdxMem = normalizeIndexData(p.data);
return Promise.resolve(_dpIdxMem);
}
}
} catch(e){ if (window.DP && DP.debug) DP.debug(e); }
_dpIdxReq = fetch(url, { credentials: "same-origin", cache: "no-cache" })
.then(function(r){ if (!r.ok) throw new Error(r.status); return r.json(); })
.then(function(d){
var norm = (d && d.v >= 1) ? normalizeIndexData(d) : null;
if (!norm) return null;
_dpIdxMem = norm;
try { sessionStorage.setItem("dpIndex_v4", JSON.stringify({ ts: Date.now(), data: norm })); } catch(e){ if (window.DP && DP.debug) DP.debug(e); }
return norm;
}).catch(function(){ return null; }).then(function(res){ _dpIdxReq = null; return res; });
return _dpIdxReq;
}
function groupByEntity(posts, field){
var map = {};
(posts || []).forEach(function(p){
var vals = (field === "era" || field === "series")
? (p[field] ? [p[field]] : []) : (p[field] || []);
vals.forEach(function(v){
var name = (typeof v === "string") ? v : (v && v.name);
if (!name) return;
(map[name] = map[name] || []).push(p);
});
});
return Object.keys(map).sort(function(a, b){ return a.localeCompare(b, "bn"); })
.map(function(name){ return { name: name, posts: map[name] }; });
}
function timelineItems(posts){
return (posts || []).filter(function(p){ return p.eventStart != null && isFinite(p.eventStart); })
.sort(function(a, b){ return a.eventStart - b.eventStart; })
.map(function(p){
function yr(y){ return y < 0 ? "খ্রিস্টপূর্ব " + toBn(-y) : toBn(y); }
var span = (p.eventEnd != null && p.eventEnd !== p.eventStart)
? yr(p.eventStart) + "–" + yr(p.eventEnd) : yr(p.eventStart);
return { year: p.eventStart, label: (p.approx ? "আনুমানিক " : "") + span, post: p };
});
}
function mapPins(posts){
var pins = [];
(posts || []).forEach(function(p){
(p.places || []).forEach(function(pl){
if (pl && pl.lat != null && pl.lng != null && isFinite(pl.lat) && isFinite(pl.lng) && Math.abs(pl.lat) <= 90 && Math.abs(pl.lng) <= 180)
pins.push({ name: pl.name, modernName: pl.modernName || "", lat: Number(pl.lat),
lng: Number(pl.lng), approx: !!pl.approxLocation, post: p });
});
});
return pins;
}
function dailyQuestion(pool){
if (!Array.isArray(pool) || !pool.length) return null;
var day = Math.floor(Date.now() / 86400000);
return pool[day % pool.length];
}
function convertDate(date, calendar, locale){
try {
return new Intl.DateTimeFormat(locale + "-u-ca-" + calendar,
{ day: "numeric", month: "long", year: "numeric" }).format(date);
} catch(e){ return null; }
}
function ttsVoiceNotice(){
var voices = (window.speechSynthesis && speechSynthesis.getVoices()) || [];
var hasBn = voices.some(function(v){ return /^bn/i.test(v.lang || ""); });
return hasBn ? "" : "এই ডিভাইসে বাংলা কণ্ঠ পাওয়া যায়নি — ডিফল্ট কণ্ঠে শোনা যাবে, উচ্চারণ ভুল হতে পারে।";
}
function feedCacheKey(label, count, startIdx, query, orderby){
return ["dpFeed_v6", label || "__all__", count, startIdx || 1, query || "", orderby || ""].join("::");
}
function feedErrorBox(mount, retryFn){
if (!mount) return;
mount.innerHTML = "<div class='dp-hub-empty'>গল্প লোড হয়নি। " +
"<button type='button' class='dp-hub-btn' data-dp-retry>আবার চেষ্টা করুন</button></div>";
var b = mount.querySelector("[data-dp-retry]");
if (b) b.addEventListener("click", retryFn);
mount.hidden = false;
}
function bibtexFor(post){
var key = "pratnalap" + (post.year || "") + hlHash(post.url || "").replace("-", "");
return "@misc{" + key + ",\n  title = {" + String(post.title || "").replace(/[{}]/g, "") +
"},\n  howpublished = {\\url{" + String(post.url || "") + "}},\n  year = {" + (post.year || "") + "}\n}";
}
function postCardHtml(p, extra){
var img = p.img ? "<img src='" + esc(optImg(p.img, 480, 270)) + "' alt='' width='480' height='270' loading='lazy' decoding='async'/>" : "";
return "<article class='dp-hub-card'>" + img + "<h3><a href='" + esc(safeUrl(p.url)) + "'>" +
esc(p.title) + "</a></h3>" + (extra || "") + "</article>";
}
function entityCardsHtml(groups, prefix, minPosts){
return groups.filter(function(g){ return g.posts.length >= minPosts; }).map(function(g){
var href = prefix ? "/search/label/" + encodeURIComponent(prefix + g.name)
: (g.posts[0] && g.posts[0].url) || "#";
return "<a class='dp-hub-card dp-entity-card' href='" + esc(safeUrl(href)) + "'>" +
"<span class='dp-entity-name'>" + esc(g.name) + "</span>" +
"<span class='dp-entity-count'>" + toBn(g.posts.length) + "টি গল্প</span></a>";
}).join("");
}
var DP_HUB_DEFS = {
timeline:  { cfg: "timeline_enable",    title: "ঐতিহাসিক টাইমলাইন",    slug: "timeline", alwaysPage: true },
map:       { cfg: "map_enable",         title: "ঐতিহাসিক মানচিত্র",    slug: "atlas",    alwaysPage: true },
eras:      { cfg: "eras_enable",        title: "সভ্যতা ও ঐতিহাসিক যুগ", slug: "eras",     alwaysPage: true },
people:    { cfg: "people_hub_enable",  title: "ঐতিহাসিক ব্যক্তিত্ব",   slug: "figures",  alwaysPage: true },
places:    { cfg: "places_hub_enable",  title: "স্থান হাব",            slug: "places" },
glossary:  { cfg: "glossary_hub_enable",title: "ঐতিহাসিক শব্দকোষ",     slug: "glossary", alwaysPage: true },
sources:   { cfg: "sources_hub_enable", title: "তথ্যসূত্র ও আর্কাইভ",  slug: "sources",  alwaysPage: true },
paths:     { cfg: "paths_enable",       title: "ঐতিহাসিক পাঠক্রম",     slug: "paths",    alwaysPage: true },
quotes:    { cfg: "quotes_hub_enable",  title: "ঐতিহাসিক উক্তি সংগ্রহ", slug: "quotes",   alwaysPage: true },
updates:   { cfg: "updates_hub_enable", title: "সাম্প্রতিক হালনাগাদ",  slug: "updates",  alwaysPage: true },
quiz:      { cfg: "quiz_hub_enable",      title: "ইতিহাস কুইজ",         slug: "quiz",     alwaysPage: true },
onthisday: { cfg: "on_this_day_enable",   title: "ইতিহাসের এই দিনে",    slug: "on-this-day", alwaysPage: true },
compare:   { cfg: "paths_enable",         title: "পাশাপাশি তুলনা",       slug: "compare",  alwaysPage: true },
sitemap:   { cfg: "sitemap_mount_enable", title: "সম্পূর্ণ সাইটম্যাপ", slug: "sitemap",  alwaysPage: true },
collections:{ cfg: "collections_enable",title: "সংগ্রহ",               slug: "collections" },
claims:    { cfg: "claims_enable",      title: "দাবি যাচাই",           slug: "claims" },
series:    { cfg: "series_hub_enable",  title: "সিরিজ",                slug: "series" },
archive:   { cfg: "archive_hub_enable", title: "ছবি আর্কাইভ",          slug: "archive" },
"source-viewer": { cfg: "source_viewer_enable", title: "প্রাথমিক সূত্র পাঠক", slug: "source-viewer" },
teacher:   { cfg: "teacher_pack_enable",title: "শিক্ষক প্যাক",         slug: "teacher" },
listen:    { cfg: "listen_enable",      title: "শুনুন",                slug: "listen" },
calendar:  { cfg: "calendar_tool_enable", title: "পঞ্জিকা সরঞ্জাম",    slug: "calendar" },
corrections:{ cfg: "corrections_enable", title: "সংশোধনী ও স্বচ্ছতা",  slug: "corrections" }
};
var DP_ERA_ORDER = ["প্রাচীন যুগ","মধ্যযুগ","ষোড়শ শতক","ষোড়শ–অষ্টাদশ শতক","ঊনবিংশ শতক","বিংশ শতক","একবিংশ শতক"];
var DP_STATIC_LINKS = [
["টাইমলাইন","/p/timeline.html"],["যুগসমূহ","/p/eras.html"],["ব্যক্তিত্ব","/p/figures.html"],
["মানচিত্র","/p/atlas.html"],["শব্দকোষ","/p/glossary.html"],["তথ্যসূত্র","/p/sources.html"],
["পাঠক্রম","/p/paths.html"],["তুলনা করুন","/p/compare.html"],["উক্তি সংগ্রহ","/p/quotes.html"],["ইতিহাসের এই দিনে","/p/on-this-day_0633465850.html"],["সাম্প্রতিক হালনাগাদ","/p/updates.html"],
["ইতিহাস কুইজ","/p/quiz.html"],["আড্ডার বন্ধুরা","/p/addar-bondhura.html"],["লেখক","/p/author.html"],
["আমাদের সম্পর্কে","/p/about.html"],["যোগাযোগ","/p/contact.html"],["সংশোধনী নীতি","/p/correction-policy.html"],
["গোপনীয়তা নীতি","/p/privacy-policy.html"]
];
function dpFmtDateBn(iso){
if (!iso) return "";
var s = String(iso).slice(0, 10);
if (!/^\d{4}-\d{2}-\d{2}$/.test(s)) return toBn(s);
var parts = s.split("-");
var months = ["জানু","ফেব্রু","মার্চ","এপ্রিল","মে","জুন","জুলাই","আগস্ট","সেপ্টে","অক্টো","নভে","ডিসে"];
var mIdx = parseInt(parts[1], 10) - 1;
return toBn(parseInt(parts[2], 10)) + " " + (months[mIdx] || parts[1]) + " " + toBn(parts[0]);
}
function dpDebounce(fn, ms){
var t = null;
return function(){ var a = arguments, c = this; clearTimeout(t); t = setTimeout(function(){ fn.apply(c, a); }, ms || 120); };
}
function hubShell(name){
var sec = document.createElement("section");
sec.className = "dp-hp-app"; sec.id = "dp-hub-" + name;
sec.setAttribute("data-dp-hub", name);
sec.innerHTML = "<div class='dp-hp-skel-grid' aria-hidden='true'><div class='dp-hp-skel'></div><div class='dp-hp-skel'></div><div class='dp-hp-skel'></div></div>";
return sec;
}
function extractSupplementFromFeed(mode){
return (function fetchPages(st, acc){ return fetch("/feeds/posts/default?alt=json&max-results=150&start-index=" + st).then(function(res){ return res.ok ? res.json() : {}; }).then(function(d){ var es = (d && d.feed && d.feed.entry) || []; var tot = parseInt((d && d.feed && d.feed.openSearch$totalResults && d.feed.openSearch$totalResults.$t) || "0", 10) || 0; acc = acc.concat(es); if (es.length && (!tot || acc.length < tot) && acc.length < 300) return fetchPages(st + es.length, acc); return { entries: acc }; }); })(1, []).then(function(r){
var entries = (r && r.entries) || [];
var quotes = [], qSeen = {}, gloss = [], gSeen = {};
entries.forEach(function(en){
var lk = ((en.link || []).filter(function(l){ return l.rel === "alternate"; })[0] || {}).href || "#";
var title = (en.title && en.title.$t) || "";
var rawHtml = (en.content && en.content.$t) || "";
if (!rawHtml) return;
var doc = new DOMParser().parseFromString(rawHtml, "text/html");
if (mode === "quotes") {
doc.querySelectorAll(".dp-quote-pull, blockquote").forEach(function(q){
var cEl = q.querySelector("cite");
var cite = cEl ? cEl.textContent.trim() : "";
var txt = q.textContent.replace(cite, "").replace(/\s+/g, " ").replace(/^[“"'\s]+|[”"'\s]+$/g, "").trim();
if (txt.length >= 18 && !qSeen[txt.slice(0, 80)]) {
qSeen[txt.slice(0, 80)] = 1;
quotes.push({ text: txt, cite: cite, postTitle: title, postUrl: lk });
}
});
} else if (mode === "glossary") {
doc.querySelectorAll(".dp-glossary").forEach(function(g){
var term = (g.textContent || "").trim(), tip = (g.getAttribute("data-tip") || "").trim();
if (term && tip && !gSeen[term.toLowerCase()]) {
gSeen[term.toLowerCase()] = 1;
gloss.push({ term: term, definition: tip, postTitle: title, url: lk });
}
});
}
});
return { quotes: quotes, glossary: gloss };
}).catch(function(){ return { quotes: [], glossary: [] }; });
}
function renderHub(name, mount, cfg, index){
var def = DP_HUB_DEFS[name];
if (!def || !mount) return false;
var isDedicatedPage = document.body.classList.contains("is-page") && window.location.pathname.indexOf("/p/" + def.slug + ".html") > -1;
if (!isDedicatedPage && !def.alwaysPage && !isOn(cfg, def.cfg)) { mount.hidden = true; return false; }
var posts = (index && Array.isArray(index.posts)) ? index.posts : [];
mount.hidden = false;
mount.classList.add("dp-hp-app");
if (name === "timeline") {
var dated = posts.filter(function(p){ return p.eventStart != null && isFinite(p.eventStart); })
.sort(function(a, b){ return a.eventStart - b.eventStart; });
var undated = posts.filter(function(p){ return p.eventStart == null || !isFinite(p.eventStart); });
var eraCnt = {};
dated.forEach(function(p){ var e = p.era || "অন্যান্য"; eraCnt[e] = (eraCnt[e] || 0) + 1; });
var eras = DP_ERA_ORDER.filter(function(e){ return eraCnt[e]; });
Object.keys(eraCnt).forEach(function(e){ if (eras.indexOf(e) < 0) eras.push(e); });
var BUCKETS = [
{ id: "all", label: "সব সময়কাল", min: -99999, max: 99999 },
{ id: "bce", label: "খ্রিস্টপূর্ব", min: -99999, max: -1 },
{ id: "c1_15", label: "১–১৫০০", min: 0, max: 1500 },
{ id: "c16_18", label: "১৫০১–১৮০০", min: 1501, max: 1800 },
{ id: "c19", label: "১৮০১–১৯০০", min: 1801, max: 1900 },
{ id: "c20a", label: "১৯০১–১৯৫০", min: 1901, max: 1950 },
{ id: "c20b", label: "১৯৫১–২০০০", min: 1951, max: 2000 },
{ id: "c21", label: "২০০১+", min: 2001, max: 99999 }
];
var activeBuckets = BUCKETS.map(function(bk){
var cnt = bk.id === "all" ? dated.length : dated.filter(function(p){ return p.eventStart >= bk.min && p.eventStart <= bk.max; }).length;
return { id: bk.id, label: bk.label, min: bk.min, max: bk.max, count: cnt };
}).filter(function(bk){ return bk.id === "all" || bk.count > 0; });
var maxBucketCnt = 1;
activeBuckets.forEach(function(bk){ if (bk.id !== "all" && bk.count > maxBucketCnt) maxBucketCnt = bk.count; });
var curEra = "", curQ = "", curBucket = "all";
var minY = dated.length ? dated[0].eventStart : -2600;
var maxY = dated.length ? dated[dated.length - 1].eventStart : new Date().getFullYear();
var scrubberHtml = activeBuckets.length > 2 ? (
"<section class='dp-tl-scrubber' aria-label='ইতিহাসের সময়-যন্ত্র'>" +
"<div class='dp-tl-scrub-head'><h2 class='dp-tl-scrub-title'>ইতিহাসের সময়-যন্ত্র</h2><span class='dp-tl-scrub-span' data-tl-span-lbl>" + esc(fmtBnYear(minY) + " → " + fmtBnYear(maxY)) + "</span></div>" +
"<div class='dp-tl-scrub-bars' role='group' aria-label='শতাব্দী নির্বাচন'>" +
activeBuckets.map(function(bk, bi){
var barH = bk.id === "all" ? 26 : Math.max(8, Math.round((bk.count / maxBucketCnt) * 34));
return "<button type='button' class='dp-tl-bucket' data-tl-bucket='" + esc(bk.id) + "' data-tl-bidx='" + bi + "' aria-pressed='" + (bi === 0 ? "true" : "false") + "'>" +
"<span class='dp-tl-bucket-cnt'>" + toBn(bk.count) + "</span>" +
"<span class='dp-tl-bucket-bar' style='height:" + barH + "px' aria-hidden='true'></span>" +
"<span class='dp-tl-bucket-lbl'>" + esc(bk.label) + "</span></button>";
}).join("") +
"</div>" +
"<div class='dp-tl-scrub-range-row'><span>" + esc(fmtBnYear(minY)) + "</span><input type='range' class='dp-tl-scrub-range' data-tl-range min='0' max='" + (activeBuckets.length - 1) + "' value='0' step='1' aria-label='সময়কাল স্লাইডার'/><span>" + esc(fmtBnYear(maxY)) + "</span></div>" +
"</section>"
) : "";
mount.innerHTML = scrubberHtml +
"<div class='dp-hp-toolbar'><div class='dp-hp-search-wrap'><input type='search' class='dp-hp-search' data-hp-q placeholder='সাল, ঘটনা বা শিরোনাম খুঁজুন...' aria-label='টাইমলাইনে খুঁজুন'/></div><span class='dp-hp-stats' data-hp-stat></span></div>" +
(eras.length ? "<div class='dp-hp-chips' role='group' aria-label='যুগ নির্বাচন'>" +
["সব যুগ"].concat(eras).map(function(e, i){
var cnt = i ? eraCnt[e] : dated.length;
return "<button type='button' class='dp-hp-chip' data-hp-era='" + esc(i ? e : "") + "' aria-pressed='" + (i ? "false" : "true") + "'>" + esc(e) + " <span class='dp-hp-chip-cnt'>(" + toBn(cnt) + ")</span></button>";
}).join("") + "</div>" : "") +
"<ol class='dp-tl-ledger' data-hp-out></ol>";
var outEl = mount.querySelector("[data-hp-out]"), statEl = mount.querySelector("[data-hp-stat]");
var rangeEl = mount.querySelector("[data-tl-range]"), spanLbl = mount.querySelector("[data-tl-span-lbl]");
function syncBucketUI(){
var bObj = activeBuckets.filter(function(b){ return b.id === curBucket; })[0] || activeBuckets[0];
var bIdx = activeBuckets.indexOf(bObj);
mount.querySelectorAll("[data-tl-bucket]").forEach(function(x){ x.setAttribute("aria-pressed", x.getAttribute("data-tl-bucket") === curBucket ? "true" : "false"); });
if (rangeEl && bIdx >= 0) rangeEl.value = String(bIdx);
if (spanLbl && bObj) spanLbl.textContent = bObj.id === "all" ? (fmtBnYear(minY) + " → " + fmtBnYear(maxY)) : (bObj.label + " · " + toBn(bObj.count) + "টি ঘটনা");
}
function drawTimeline(){
var q = normBn(curQ);
var bObj = activeBuckets.filter(function(b){ return b.id === curBucket; })[0] || activeBuckets[0];
var list = dated.filter(function(p){
if (bObj && bObj.id !== "all" && (p.eventStart < bObj.min || p.eventStart > bObj.max)) return false;
if (curEra && (p.era || "") !== curEra) return false;
if (!q) return true;
return normBn(p.title + " " + (p.summary || "") + " " + fmtBnSpan(p.eventStart, p.eventEnd, p.approx) + " " + (p.labels || []).join(" ")).indexOf(q) > -1;
});
statEl.textContent = "মোট " + toBn(list.length) + "টি ঐতিহাসিক ঘটনা";
if (!list.length) { outEl.innerHTML = "<li class='dp-hub-empty'>এই ছাঁকনিতে কোনো ঐতিহাসিক ঘটনা পাওয়া যায়নি।</li>"; return; }
var html = list.map(function(p, idx){
var span = fmtBnSpan(p.eventStart, p.eventEnd, p.approx);
var origImg = p.img ? esc(safeUrl(p.img)) : "";
var optU = p.img ? esc(optImg(p.img, 240, 160)) : "";
var img = p.img ? "<div class='dp-tl-thumb'><img src='" + optU + "' data-orig-src='" + origImg + "' alt='" + esc(p.title) + "' width='112' height='74' loading='" + (idx < 3 ? "eager" : "lazy") + "' decoding='async' onerror=\"if(!this.dataset.fb&&this.dataset.origSrc&&this.src!==this.dataset.origSrc){this.dataset.fb='1';this.src=this.dataset.origSrc;}else{if(this.parentNode)this.parentNode.classList.add('is-no-img');this.remove();}\"/></div>" : "";
var cat = (p.labels && p.labels[0]) ? "<span class='dp-hp-badge'>" + esc(p.labels[0]) + "</span>" : "";
return "<li class='dp-tl-row" + (img ? "" : " no-thumb") + "' data-tl-year='" + esc(String(p.eventStart)) + "'><div class='dp-tl-year-col'><time class='dp-tl-year-pill'>" + esc(span) + "</time>" + (p.era ? "<span class='dp-tl-era-tag'>" + esc(p.era) + "</span>" : "") + "</div><div class='dp-tl-body'>" + cat + "<h2 class='dp-tl-title'><a href='" + esc(safeUrl(p.url)) + "'>" + esc(p.title) + "</a></h2>" + (p.summary ? "<p class='dp-tl-summary'>" + esc(p.summary) + "</p>" : "") + "</div>" + img + "</li>";
}).join("");
if (!curEra && !q && curBucket === "all" && undated.length) {
html += "<li class='dp-hp-card'><div class='dp-hp-card-head'><h2 class='dp-hp-card-title'>সাল অনির্দিষ্ট অন্যান্য গল্প</h2><span class='dp-hp-badge'>" + toBn(undated.length) + "টি</span></div><ul class='dp-hp-links'>" + undated.map(function(p){ return "<li><a href='" + esc(safeUrl(p.url)) + "'>" + esc(p.title) + "</a></li>"; }).join("") + "</ul></li>";
}
outEl.innerHTML = html;
}
drawTimeline();
mount.querySelector("[data-hp-q]").addEventListener("input", dpDebounce(function(e){ curQ = e.target.value; drawTimeline(); }, 110));
if (rangeEl) rangeEl.addEventListener("input", function(){
var bi = parseInt(rangeEl.value, 10) || 0;
var bk = activeBuckets[bi];
if (!bk) return;
curBucket = bk.id; curEra = "";
mount.querySelectorAll("[data-hp-era]").forEach(function(x, xi){ x.setAttribute("aria-pressed", xi === 0 ? "true" : "false"); });
syncBucketUI(); drawTimeline();
});
mount.addEventListener("click", function(ev){
var bkBtn = ev.target.closest("[data-tl-bucket]");
if (bkBtn) {
curBucket = bkBtn.getAttribute("data-tl-bucket") || "all";
curEra = "";
mount.querySelectorAll("[data-hp-era]").forEach(function(x, xi){ x.setAttribute("aria-pressed", xi === 0 ? "true" : "false"); });
syncBucketUI(); drawTimeline();
return;
}
var b = ev.target.closest("[data-hp-era]"); if (!b) return;
curEra = b.getAttribute("data-hp-era") || "";
curBucket = "all"; syncBucketUI();
mount.querySelectorAll("[data-hp-era]").forEach(function(x){ x.setAttribute("aria-pressed", x === b ? "true" : "false"); });
drawTimeline();
});
return true;
}
if (name === "eras") {
var byEra = {};
posts.forEach(function(p){
var e = p.era || "সাল অনির্দিষ্ট";
(byEra[e] = byEra[e] || []).push(p);
});
var order = DP_ERA_ORDER.filter(function(e){ return byEra[e] && byEra[e].length; });
Object.keys(byEra).forEach(function(e){ if (order.indexOf(e) < 0) order.push(e); });
var curE = "";
mount.innerHTML = "<div class='dp-hp-toolbar'><div class='dp-hp-chips' role='group' aria-label='যুগ বাছাই'>" +
["সব যুগ"].concat(order).map(function(e, i){
var cnt = i ? byEra[e].length : posts.length;
return "<button type='button' class='dp-hp-chip' data-hp-era='" + esc(i ? e : "") + "' aria-pressed='" + (i ? "false" : "true") + "'>" + esc(e) + " <span class='dp-hp-chip-cnt'>(" + toBn(cnt) + ")</span></button>";
}).join("") + "</div><span class='dp-hp-stats'>" + toBn(order.length) + "টি যুগ · " + toBn(posts.length) + "টি গল্প</span></div><div data-hp-out></div>";
var outEl = mount.querySelector("[data-hp-out]");
function drawEras(){
var target = curE ? [curE] : order;
outEl.innerHTML = target.map(function(e){
var list = (byEra[e] || []).slice().sort(function(a, b){ return (a.eventStart || 99999) - (b.eventStart || 99999); });
return "<section class='dp-era-band'><div class='dp-era-head'><h2>" + esc(e) + "</h2><span class='dp-hp-badge'>" + toBn(list.length) + "টি গল্প</span></div><div class='dp-hp-grid'>" +
list.map(function(p){
var yr = p.eventStart != null ? "<span class='dp-hp-badge'>" + esc(fmtBnSpan(p.eventStart, p.eventEnd, p.approx)) + "</span>" : "";
return "<article class='dp-hp-card'><div class='dp-hp-card-head'><h3 class='dp-hp-card-title'><a href='" + esc(safeUrl(p.url)) + "'>" + esc(p.title) + "</a></h3>" + yr + "</div>" + (p.summary ? "<p class='dp-hp-meta'>" + esc(p.summary.slice(0, 120)) + "</p>" : "") + "</article>";
}).join("") + "</div></section>";
}).join("");
}
drawEras();
mount.addEventListener("click", function(ev){
var b = ev.target.closest("[data-hp-era]"); if (!b) return;
curE = b.getAttribute("data-hp-era") || "";
mount.querySelectorAll("[data-hp-era]").forEach(function(x){ x.setAttribute("aria-pressed", x === b ? "true" : "false"); });
drawEras();
});
return true;
}
if (name === "people") {
var groups = groupByEntity(posts, "people");
var sortBy = "count", curQ = "", curEra = "";
var eraMap = {};
groups.forEach(function(g){
g.posts.forEach(function(p){ if (p.era) eraMap[p.era] = (eraMap[p.era] || 0) + 1; });
});
var eraList = DP_ERA_ORDER.filter(function(e){ return eraMap[e]; });
Object.keys(eraMap).forEach(function(e){ if (eraList.indexOf(e) < 0) eraList.push(e); });
mount.innerHTML = "<div class='dp-hp-toolbar'><div class='dp-hp-search-wrap'><input type='search' class='dp-hp-search' data-hp-q placeholder='ঐতিহাসিক ব্যক্তিত্ব খুঁজুন...' aria-label='ব্যক্তিত্ব খুঁজুন'/></div><div class='dp-hp-chips' role='group' aria-label='সাজানোর ক্রম'><button type='button' class='dp-hp-chip' data-hp-sort='count' aria-pressed='true'>বেশি গল্প</button><button type='button' class='dp-hp-chip' data-hp-sort='alpha' aria-pressed='false'>ক–হ ক্রম</button></div><span class='dp-hp-stats' data-hp-stat></span></div>" +
(eraList.length ? "<div class='dp-hp-chips' role='group' aria-label='যুগ নির্বাচন'>" + ["সব যুগ"].concat(eraList).map(function(e, i){ return "<button type='button' class='dp-hp-chip' data-fig-era='" + esc(i ? e : "") + "' aria-pressed='" + (i ? "false" : "true") + "'>" + esc(e) + "</button>"; }).join("") + "</div>" : "") +
"<div class='dp-hp-grid' data-hp-out></div>";
var outEl = mount.querySelector("[data-hp-out]"), statEl = mount.querySelector("[data-hp-stat]");
function drawPeople(){
var q = normBn(curQ);
var list = groups.filter(function(g){
if (curEra && !g.posts.some(function(p){ return p.era === curEra; })) return false;
return !q || normBn(g.name + " " + g.posts.map(function(p){ return p.title; }).join(" ")).indexOf(q) > -1;
}).slice();
if (sortBy === "count") list.sort(function(a, b){ return b.posts.length - a.posts.length || a.name.localeCompare(b.name, "bn"); });
else list.sort(function(a, b){ return a.name.localeCompare(b.name, "bn"); });
statEl.textContent = "মোট " + toBn(list.length) + " জন ব্যক্তিত্ব";
outEl.innerHTML = list.length ? list.map(function(g, gi){
var firstPost = g.posts[0] || {};
var figImg = "";
for (var pi = 0; pi < g.posts.length; pi++) { var im = postImage(g.posts[pi]); if (im) { figImg = im; break; } }
var figInit = (g.name || "?").trim().charAt(0);
var figEra = firstPost.era ? "<span class='dp-fig-era'>" + esc(firstPost.era) + "</span>" : "";
var origFig = figImg ? esc(safeUrl(figImg)) : "";
var optFig = figImg ? esc(optImg(figImg, 120, 120)) : "";
var medHtml = "<span class='dp-fig-medallion' aria-hidden='true'>" + esc(figInit) + (figImg ? "<img src='" + optFig + "' data-orig-src='" + origFig + "' alt='' width='46' height='46' loading='" + (gi < 12 ? "eager" : "lazy") + "' decoding='async' onerror=\"if(!this.dataset.fb&&this.dataset.origSrc&&this.src!==this.dataset.origSrc){this.dataset.fb='1';this.src=this.dataset.origSrc;}else{this.remove();}\"/>" : "") + "</span>";
var serial = "সূচি নং " + toBn((gi + 1) < 10 ? "0" + (gi + 1) : (gi + 1));
return "<article class='dp-hp-card' data-fig-idx='" + gi + "'><span class='dp-fig-index'>" + serial + "</span><div class='dp-hp-card-head'><div class='dp-fig-person'>" + medHtml + "<div><h2 class='dp-hp-card-title'>" + esc(g.name) + "</h2>" + figEra + "</div></div><span class='dp-hp-badge'>" + toBn(g.posts.length) + "টি গল্প</span></div><ul class='dp-hp-links'>" +
g.posts.map(function(p){ return "<li><a href='" + esc(safeUrl(p.url)) + "'>" + esc(p.title) + "</a></li>"; }).join("") + "</ul><div class='dp-fig-foot'><button type='button' class='dp-atlas-focus-btn' data-fig-graph='" + esc(g.name) + "'>সম্পর্ক মানচিত্র দেখুন</button></div><div class='dp-kg-slot d-none' data-kg-slot></div></article>";
}).join("") : "<p class='dp-hub-empty'>কোনো ব্যক্তিত্ব পাওয়া যায়নি।</p>";
outEl._groups = list;
}
drawPeople();
mount.querySelector("[data-hp-q]").addEventListener("input", dpDebounce(function(e){ curQ = e.target.value; drawPeople(); }, 110));
mount.addEventListener("click", function(ev){
var eb = ev.target.closest("[data-fig-era]");
if (eb) { curEra = eb.getAttribute("data-fig-era") || ""; mount.querySelectorAll("[data-fig-era]").forEach(function(x){ x.setAttribute("aria-pressed", x === eb ? "true" : "false"); }); drawPeople(); return; }
var gb = ev.target.closest("[data-fig-graph]");
if (gb) {
var card = gb.closest(".dp-hp-card"), slot = card && card.querySelector("[data-kg-slot]");
if (!slot) return;
if (!slot.classList.contains("d-none")) { slot.classList.add("d-none"); gb.textContent = "সম্পর্ক মানচিত্র দেখুন"; return; }
var nm = gb.getAttribute("data-fig-graph") || "";
var grp = (outEl._groups || []).find(function(x){ return x.name === nm; });
if (!grp) return;
var eras = [], places = [], coPpl = [];
grp.posts.forEach(function(p){
if (p.era && eras.indexOf(p.era) < 0) eras.push(p.era);
(p.places || []).forEach(function(pl){ var pn = pl && pl.name; if (pn && places.indexOf(pn) < 0) places.push(pn); });
(p.people || []).forEach(function(pe){ if (pe && pe !== nm && coPpl.indexOf(pe) < 0) coPpl.push(pe); });
});
var nodes = [];
eras.slice(0, 2).forEach(function(e){ nodes.push({ kind: "যুগ", label: e, href: "/p/eras.html" }); });
places.slice(0, 3).forEach(function(pl){ nodes.push({ kind: "স্থান", label: pl, href: "/p/atlas.html" }); });
coPpl.slice(0, 3).forEach(function(cp){ nodes.push({ kind: "সমকালীন", label: cp, href: "/p/figures.html" }); });
var W = 440, H = 210, cx = W / 2, cy = H / 2, r = 74;
var edgesSvg = "", nodesHtml = "";
nodes.forEach(function(nd, idx){
var ang = (Math.PI * 2 * idx / Math.max(1, nodes.length)) - Math.PI / 2;
var nx = Math.round(cx + Math.cos(ang) * (r + 45)), ny = Math.round(cy + Math.sin(ang) * (r - 6));
edgesSvg += "<line x1='" + cx + "' y1='" + cy + "' x2='" + nx + "' y2='" + ny + "' stroke='currentColor' stroke-opacity='.28' stroke-width='1.5'/>";
nodesHtml += "<a class='dp-kg-node' href='" + esc(nd.href) + "' style='left:" + Math.round((nx / W) * 100) + "%;top:" + Math.round((ny / H) * 100) + "%'><small>" + esc(nd.kind) + "</small><span>" + esc(nd.label) + "</span></a>";
});
slot.innerHTML = "<div class='dp-kg-stage'><svg class='dp-kg-svg' viewBox='0 0 " + W + " " + H + "' aria-hidden='true'>" + edgesSvg + "</svg><div class='dp-kg-center'>" + esc(nm) + "</div>" + nodesHtml + "</div>";
slot.classList.remove("d-none");
gb.textContent = "সম্পর্ক মানচিত্র লুকান";
return;
}
var b = ev.target.closest("[data-hp-sort]"); if (!b) return;
sortBy = b.getAttribute("data-hp-sort") || "count";
mount.querySelectorAll("[data-hp-sort]").forEach(function(x){ x.setAttribute("aria-pressed", x === b ? "true" : "false"); });
drawPeople();
});
return true;
}
if (name === "map") {
var pins = mapPins(posts);
var byPlace = {}, pOrder = [];
posts.forEach(function(p){
(p.places || []).forEach(function(pl){
if (!pl || !pl.name) return;
if (!byPlace[pl.name]) { byPlace[pl.name] = { name: pl.name, modernName: pl.modernName || "", lat: pl.lat, lng: pl.lng, extraterrestrial: !!pl.extraterrestrial || pl.name === "ভন কারমান গর্ত", eras: [], posts: [] }; pOrder.push(pl.name); }
if (byPlace[pl.name].lat == null && pl.lat != null) { byPlace[pl.name].lat = pl.lat; byPlace[pl.name].lng = pl.lng; }
if (p.era && byPlace[pl.name].eras.indexOf(p.era) < 0) byPlace[pl.name].eras.push(p.era);
if (byPlace[pl.name].posts.indexOf(p) < 0) byPlace[pl.name].posts.push(p);
});
});
var places = pOrder.map(function(k){ return byPlace[k]; }).sort(function(a, b){ return b.posts.length - a.posts.length || a.name.localeCompare(b.name, "bn"); });
var aEraCnt = {};
places.forEach(function(g){ g.eras.forEach(function(e){ aEraCnt[e] = (aEraCnt[e] || 0) + 1; }); });
var aEras = DP_ERA_ORDER.filter(function(e){ return aEraCnt[e]; });
Object.keys(aEraCnt).forEach(function(e){ if (aEras.indexOf(e) < 0) aEras.push(e); });
var mapCtrl = { focus: null, filterEra: null, drawTrail: null }, curQ = "", curAtlasEra = "", curTrail = null, trailStep = 0;
var TRAILS_DEF = [
{ id: "bengal", name: "বাংলার ঐতিহ্য সফর", places: ["মহাস্থানগড়","পাহাড়পুর","সোমপুর মহাবিহার","ময়নামতি","শালবন বিহার","উয়ারী-বটেশ্বর","সোনারগাঁও","পানাম নগর","ষাট গম্বুজ মসজিদ","বাগেরহাট","লালবাগ কেল্লা","ঢাকা"] },
{ id: "science", name: "বিজ্ঞান বিপ্লব রুট", places: ["উলসথর্প","কলকাতা","প্যারিস","ব্লেচলি পার্ক","কেমব্রিজ","অক্সফোর্ড","মারে হিল","ল্যাংলি রিসার্চ সেন্টার","কেপ কেনেডি"] },
{ id: "world", name: "বিশ্ব ইতিহাস অভিযাত্রা", places: ["পম্পেই","রোম","রশিদ","সিসিলি","মেসিনা","আংকর ওয়াট","মাচু পিচু","সান্তোস","হিরোশিমা"] }
];
var placeByName = {};
places.forEach(function(g){ if (g.lat != null && g.lng != null) placeByName[g.name] = g; });
var activeTrails = TRAILS_DEF.map(function(tr){
var stops = [];
tr.places.forEach(function(pn){
var g = placeByName[pn];
if (g && g.posts && g.posts[0]) stops.push({ place: g.name, lat: g.lat, lng: g.lng, title: g.posts[0].title, url: g.posts[0].url });
});
return { id: tr.id, name: tr.name, stops: stops };
}).filter(function(tr){ return tr.stops.length >= 2; });
mount.innerHTML = (activeTrails.length ? ("<div class='dp-trails-bar' role='group' aria-label='ইতিহাসের মানচিত্র-সফর'><span class='dp-trails-lbl'>মানচিত্র-সফর:</span>" +
activeTrails.map(function(tr){ return "<button type='button' class='dp-hp-chip' data-trail-id='" + esc(tr.id) + "' aria-pressed='false'>" + esc(tr.name) + " (" + toBn(tr.stops.length) + " ধাপ)</button>"; }).join("") +
"</div><div class='dp-trail-nav' hidden='hidden' data-dp-trail-nav></div>") : "") +
"<div class='dp-atlas-map' data-dp-map-canvas role='application' aria-label='ঐতিহাসিক মানচিত্র'>মানচিত্র লোড হচ্ছে...</div>" +
"<div class='dp-hp-toolbar'><div class='dp-hp-search-wrap'><input type='search' class='dp-hp-search' data-hp-q placeholder='স্থান বা গল্প খুঁজুন...' aria-label='স্থান খুঁজুন'/></div><span class='dp-hp-stats' data-hp-stat>" + toBn(places.length) + "টি স্থান · " + toBn(pins.length) + "টি পিন</span></div>" +
(aEras.length ? "<div class='dp-hp-chips' role='group' aria-label='যুগ অনুযায়ী স্থান'>" +
["সব যুগ"].concat(aEras).map(function(e, i){ return "<button type='button' class='dp-hp-chip' data-atlas-era='" + esc(i ? e : "") + "' aria-pressed='" + (i ? "false" : "true") + "'>" + esc(e) + (i ? " <span class='dp-hp-chip-cnt'>(" + toBn(aEraCnt[e]) + ")</span>" : "") + "</button>"; }).join("") + "</div>" : "") +
"<div class='dp-hp-grid' data-hp-out></div>";
var outEl = mount.querySelector("[data-hp-out]"), statEl = mount.querySelector("[data-hp-stat]"), trailNav = mount.querySelector("[data-dp-trail-nav]");
function updateTrailUI(){
if (!trailNav) return;
if (!curTrail) { trailNav.hidden = true; if (mapCtrl.drawTrail) mapCtrl.drawTrail(null); return; }
var st = curTrail.stops[trailStep] || curTrail.stops[0];
trailNav.hidden = false;
trailNav.innerHTML = "<div class='dp-trail-step-info'><span class='dp-trail-step-kicker'>" + esc(curTrail.name) + " · ধাপ " + toBn(trailStep + 1) + " / " + toBn(curTrail.stops.length) + " · " + esc(st.place) + "</span>" +
"<a class='dp-trail-step-title' href='" + esc(safeUrl(st.url)) + "'>" + esc(st.title) + " →</a></div>" +
"<div class='dp-trail-nav-acts'><button type='button' class='dp-hp-chip' data-trail-prev " + (trailStep <= 0 ? "disabled" : "") + ">← আগের ধাপ</button>" +
"<button type='button' class='dp-hp-chip' data-trail-next " + (trailStep >= curTrail.stops.length - 1 ? "disabled" : "") + ">পরের ধাপ →</button>" +
"<button type='button' class='dp-hp-chip' data-trail-clear>বন্ধ ✕</button></div>";
if (mapCtrl.focus) mapCtrl.focus(st.lat, st.lng, st.place);
}
function drawPlaces(){
var q = normBn(curQ);
var list = places.filter(function(g){
if (curAtlasEra && g.eras.indexOf(curAtlasEra) < 0) return false;
return !q || normBn(g.name + " " + g.modernName + " " + g.posts.map(function(p){ return p.title; }).join(" ")).indexOf(q) > -1;
});
if (statEl) statEl.textContent = toBn(list.length) + "টি স্থান · " + toBn(list.filter(function(x){ return x.lat != null && x.lng != null; }).length) + "টি পিন";
outEl.innerHTML = list.length ? list.map(function(g){
var hasCoord = g.lat != null && g.lng != null;
var coordBtn = hasCoord ? "<button type='button' class='dp-atlas-focus-btn' data-pan-lat='" + g.lat + "' data-pan-lng='" + g.lng + "' data-pan-name='" + esc(g.name) + "'>মানচিত্রে দেখুন</button>" : (g.extraterrestrial ? "<span class='dp-hp-badge'>চাঁদের দূরপৃষ্ঠ · মহাকাশ</span>" : "<span class='dp-hp-meta'>স্থানাঙ্ক অনির্দিষ্ট</span>");
return "<article class='dp-hp-card'><div class='dp-hp-card-head'><h2 class='dp-hp-card-title'>" + esc(g.name) + (g.modernName ? " <span class='dp-hp-meta'>(" + esc(g.modernName) + ")</span>" : "") + "</h2><span class='dp-hp-badge'>" + toBn(g.posts.length) + "টি গল্প</span></div><ul class='dp-hp-links'>" +
g.posts.map(function(p){ return "<li><a href='" + esc(safeUrl(p.url)) + "'>" + esc(p.title) + "</a></li>"; }).join("") + "</ul><div class='dp-hp-card-head'>" + coordBtn + (hasCoord ? "<span class='dp-hp-meta'>" + toBn(Number(g.lat).toFixed(2)) + "°, " + toBn(Number(g.lng).toFixed(2)) + "°</span>" : "") + "</div></article>";
}).join("") : "<p class='dp-hub-empty'>কোনো স্থান পাওয়া যায়নি।</p>";
}
drawPlaces();
mount.querySelector("[data-hp-q]").addEventListener("input", dpDebounce(function(e){ curQ = e.target.value; drawPlaces(); }, 110));
var canvas = mount.querySelector("[data-dp-map-canvas]");
mount.addEventListener("click", function(ev){
var tb = ev.target.closest("[data-trail-id]");
if (tb) {
var tid = tb.getAttribute("data-trail-id");
var same = curTrail && curTrail.id === tid;
curTrail = same ? null : activeTrails.find(function(x){ return x.id === tid; });
trailStep = 0;
mount.querySelectorAll("[data-trail-id]").forEach(function(x){ x.setAttribute("aria-pressed", (!same && x === tb) ? "true" : "false"); });
if (curTrail && mapCtrl.drawTrail) mapCtrl.drawTrail(curTrail.stops);
updateTrailUI();
canvas.scrollIntoView({ behavior: "smooth", block: "center" });
return;
}
if (ev.target.closest("[data-trail-prev]") && curTrail && trailStep > 0) { trailStep--; updateTrailUI(); return; }
if (ev.target.closest("[data-trail-next]") && curTrail && trailStep < curTrail.stops.length - 1) { trailStep++; updateTrailUI(); return; }
if (ev.target.closest("[data-trail-clear]")) {
curTrail = null;
mount.querySelectorAll("[data-trail-id]").forEach(function(x){ x.setAttribute("aria-pressed", "false"); });
updateTrailUI(); return;
}
var eb = ev.target.closest("[data-atlas-era]");
if (eb) {
curAtlasEra = eb.getAttribute("data-atlas-era") || "";
mount.querySelectorAll("[data-atlas-era]").forEach(function(x){ x.setAttribute("aria-pressed", x === eb ? "true" : "false"); });
if (mapCtrl.filterEra) mapCtrl.filterEra(curAtlasEra);
drawPlaces(); return;
}
var b = ev.target.closest("[data-pan-lat]"); if (!b) return;
if (mapCtrl.focus) mapCtrl.focus(Number(b.getAttribute("data-pan-lat")), Number(b.getAttribute("data-pan-lng")), b.getAttribute("data-pan-name"));
canvas.scrollIntoView({ behavior: "smooth", block: "center" });
});
loadLeafletLazy(cfg, canvas, pins, mapCtrl);
return true;
}
if (name === "glossary") {
function mountGlossary(terms){
var curQ = "", curCh = "";
var letterCnt = {};
terms.forEach(function(t){
var ch = String(t.term || "").trim().charAt(0).toUpperCase();
if (ch) letterCnt[ch] = (letterCnt[ch] || 0) + 1;
});
var letters = Object.keys(letterCnt).sort(function(a, b){ return a.localeCompare(b, "bn"); });
mount.innerHTML = "<div class='dp-hp-toolbar'><div class='dp-hp-search-wrap'><input type='search' class='dp-hp-search' data-hp-q placeholder='ঐতিহাসিক বা বৈজ্ঞানিক পরিভাষা খুঁজুন...' aria-label='শব্দ খুঁজুন'/></div><button type='button' class='dp-hp-chip' data-gloss-rand>✦ র‍্যান্ডম শব্দ</button><span class='dp-hp-stats' data-hp-stat></span></div>" +
(letters.length ? "<div class='dp-hp-chips dp-gloss-alpha' role='group' aria-label='বর্ণমালা ছাঁকনি'>" +
["সব"].concat(letters).map(function(ch, i){
return "<button type='button' class='dp-hp-chip dp-alpha-btn' data-hp-ch='" + esc(i ? ch : "") + "' aria-pressed='" + (i ? "false" : "true") + "'>" + esc(ch) + (i ? " <span class='dp-hp-chip-cnt'>(" + toBn(letterCnt[ch]) + ")</span>" : "") + "</button>";
}).join("") + "</div>" : "") +
"<dl class='dp-gloss-grid' data-hp-out></dl>";
var outEl = mount.querySelector("[data-hp-out]"), statEl = mount.querySelector("[data-hp-stat]");
function drawGloss(){
var q = normBn(curQ);
var list = terms.filter(function(t){
if (curCh && String(t.term || "").trim().charAt(0).toUpperCase() !== curCh) return false;
return !q || normBn(t.term + " " + (t.definition || "")).indexOf(q) > -1;
}).sort(function(a, b){ return String(a.term).localeCompare(String(b.term), "bn"); });
statEl.textContent = "মোট " + toBn(list.length) + "টি পরিভাষা · " + toBn(letters.length) + "টি বর্ণ";
outEl.innerHTML = list.length ? list.map(function(t){
var link = (t.url && safeUrl(t.url) !== "#") ? "<a class='dp-gloss-src' href='" + esc(safeUrl(t.url)) + "'>মূল গল্প: " + esc(t.postTitle || "পড়ুন") + " →</a>" : "";
return "<div class='dp-gloss-item'><dt>" + esc(t.term) + "</dt><dd>" + esc(t.definition || "") + (link ? "<br/>" + link : "") + "</dd></div>";
}).join("") : "<p class='dp-hub-empty'>কোনো পরিভাষা পাওয়া যায়নি।</p>";
}
drawGloss();
mount.querySelector("[data-hp-q]").addEventListener("input", dpDebounce(function(e){ curQ = e.target.value; drawGloss(); }, 110));
mount.addEventListener("click", function(ev){
if (ev.target.closest("[data-gloss-rand]")) {
var pick = terms[Math.floor(Math.random() * terms.length)];
if (pick) { curCh = ""; curQ = pick.term; mount.querySelector("[data-hp-q]").value = pick.term; mount.querySelectorAll("[data-hp-ch]").forEach(function(x, xi){ x.setAttribute("aria-pressed", xi === 0 ? "true" : "false"); }); drawGloss(); }
return;
}
var b = ev.target.closest("[data-hp-ch]"); if (!b) return;
curCh = b.getAttribute("data-hp-ch") || "";
mount.querySelectorAll("[data-hp-ch]").forEach(function(x){ x.setAttribute("aria-pressed", x === b ? "true" : "false"); });
drawGloss();
});
}
var terms = (index && Array.isArray(index.glossary)) ? index.glossary.filter(function(t){ return t && t.term; }) : [];
if (terms.length) { mountGlossary(terms); return true; }
extractSupplementFromFeed("glossary").then(function(res){ mountGlossary(res.glossary); });
return true;
}
if (name === "sources") {
var grouped = posts.filter(function(p){ return Array.isArray(p.sources) && p.sources.length; });
var curType = "", curQ = "";
var totalSrc = 0, cntP = 0, cntA = 0, cntS = 0;
grouped.forEach(function(p){
p.sources.forEach(function(s){
if (!s) return; totalSrc++;
var tp = (typeof s === "object" && s.type) ? s.type : "secondary";
if (tp === "primary") cntP++; else if (tp === "archive") cntA++; else cntS++;
});
});
var pctP = totalSrc ? Math.round((cntP / totalSrc) * 100) : 0;
var pctA = totalSrc ? Math.round((cntA / totalSrc) * 100) : 0;
var pctS = Math.max(0, 100 - pctP - pctA);
var breakdownHtml = totalSrc ? ("<div class='dp-src-breakdown' aria-label='তথ্যসূত্রের শ্রেণিবিভাগ'><div class='dp-src-bar'><span class='dp-src-bar-seg is-primary' style='width:" + pctP + "%'></span><span class='dp-src-bar-seg is-archive' style='width:" + pctA + "%'></span><span class='dp-src-bar-seg is-secondary' style='width:" + pctS + "%'></span></div><div class='dp-src-legend'><span><i style='background:#17324D'></i>প্রাথমিক: " + toBn(cntP) + "টি</span><span><i style='background:#9E472A'></i>আর্কাইভ: " + toBn(cntA) + "টি</span><span><i style='background:#C48B3B'></i>মাধ্যমিক: " + toBn(cntS) + "টি</span></div></div>") : "";
mount.innerHTML = breakdownHtml + "<div class='dp-hp-toolbar'><div class='dp-hp-search-wrap'><input type='search' class='dp-hp-search' data-hp-q placeholder='বই, আর্কাইভ বা নিবন্ধ খুঁজুন...' aria-label='তথ্যসূত্র খুঁজুন'/></div><div class='dp-hp-chips' role='group' aria-label='সূত্রের ধরন'>" +
[["", "সব"], ["primary", "প্রাথমিক"], ["secondary", "মাধ্যমিক"], ["archive", "আর্কাইভ"]].map(function(x, i){
return "<button type='button' class='dp-hp-chip' data-hp-type='" + x[0] + "' aria-pressed='" + (i ? "false" : "true") + "'>" + x[1] + "</button>";
}).join("") + "</div><span class='dp-hp-stats' data-hp-stat>" + toBn(totalSrc) + "টি তথ্যসূত্র</span></div><div class='dp-hp-grid dp-sources-masonry' data-hp-out></div>";
var outEl = mount.querySelector("[data-hp-out]"), statEl = mount.querySelector("[data-hp-stat]");
function drawSrc(){
var q = normBn(curQ), matchedSrc = 0;
var cards = [];
grouped.forEach(function(p){
var srcs = p.sources.filter(function(s){
if (!s) return false;
var st = (typeof s === "string") ? { title: s, type: "secondary", url: "" } : s;
if (curType && (st.type || "secondary") !== curType) return false;
if (q && normBn(p.title + " " + (st.title || st.name || "")).indexOf(q) < 0) return false;
return !!(st.title || st.name);
});
if (!srcs.length) return;
matchedSrc += srcs.length;
cards.push("<article class='dp-hp-card'><div class='dp-hp-card-head'><h2 class='dp-hp-card-title'><a href='" + esc(safeUrl(p.url)) + "'>" + esc(p.title) + "</a></h2><span class='dp-hp-badge'>" + toBn(srcs.length) + "টি সূত্র</span></div><ul class='dp-hp-links'>" +
srcs.slice(0, 10).map(function(s){
var title = typeof s === "string" ? s : (s.title || s.name || "");
var u = (typeof s === "object" && s.url && safeUrl(s.url) !== "#") ? safeUrl(s.url) : "";
var dom = "";
if (u) { try { dom = new URL(u).hostname.replace(/^www\./, ""); } catch(e){} }
return "<li>" + (u ? "<a href='" + esc(u) + "' rel='noopener noreferrer' target='_blank'>" + esc(title) + " ↗</a>" + (dom ? "<span class='dp-src-dom'>" + esc(dom) + "</span>" : "") : "<span>" + esc(title) + "</span>") + "</li>";
}).join("") + "</ul></article>");
});
statEl.textContent = toBn(matchedSrc) + "টি তথ্যসূত্র · " + toBn(cards.length) + "টি নিবন্ধ";
outEl.innerHTML = cards.length ? cards.join("") : "<p class='dp-hub-empty'>এই ছাঁকনিতে কোনো তথ্যসূত্র পাওয়া যায়নি।</p>";
}
drawSrc();
mount.querySelector("[data-hp-q]").addEventListener("input", dpDebounce(function(e){ curQ = e.target.value; drawSrc(); }, 110));
mount.addEventListener("click", function(ev){
var b = ev.target.closest("[data-hp-type]"); if (!b) return;
curType = b.getAttribute("data-hp-type") || "";
mount.querySelectorAll("[data-hp-type]").forEach(function(x){ x.setAttribute("aria-pressed", x === b ? "true" : "false"); });
drawSrc();
});
return true;
}
if (name === "paths") {
var sets = (index && Array.isArray(index.paths) && index.paths.length) ? index.paths : (function(){
var byC = {};
posts.forEach(function(p){ (p.labels || []).forEach(function(c){ (byC[c] = byC[c] || []).push(p); }); });
return Object.keys(byC).filter(function(c){ return byC[c].length >= 2; })
.sort(function(a, b){ return byC[b].length - byC[a].length; })
.map(function(c){
var ordered = byC[c].slice().sort(function(a, b){ return (a.eventStart || 99999) - (b.eventStart || 99999); });
return { id: "cat-" + c, title: c, intro: "‘" + c + "’ বিভাগের নির্বাচিত প্রামাণ্য গল্পগুলো ধারাবাহিক ক্রমে পড়ুন।", items: ordered };
});
})();
var issuesList = (index && Array.isArray(index.issues) && index.issues.length) ? index.issues : buildClientIssues(posts);
var histReadMap = {};
store.getHistory().forEach(function(h){ if (h && h.norm && (h.completed || (h.pct || 0) >= 40)) histReadMap[h.norm] = true; });
var issuesHtml = issuesList.length ? ("<section class='dp-issues-sec' aria-label='প্রত্নালাপ সংখ্যা সমূহ'><div class='dp-hub-head'><h2 class='dp-hub-title'>প্রত্নালাপ সংখ্যা (নির্বাচিত ম্যাগাজিন ডসিয়ার)</h2></div><div class='dp-issues-grid'>" +
issuesList.map(function(iss){
var its = (iss.items || []).slice(0, 5);
var cImgs = (Array.isArray(iss.coverImgs) && iss.coverImgs.length) ? iss.coverImgs.slice(0, 3) : its.map(function(it){
var mp = posts.find(function(x){ return normUrl(x.url) === normUrl(it.url); });
return mp && mp.img ? mp.img : "";
}).filter(Boolean).slice(0, 3);
var colCls = cImgs.length === 1 ? " is-one" : (cImgs.length === 2 ? " is-two" : "");
var numLbl = "সংখ্যা " + toBn(iss.num < 10 ? "0" + iss.num : iss.num);
var collageHtml = cImgs.length ? ("<div class='dp-issue-collage" + colCls + "' aria-hidden='true'>" +
cImgs.map(function(u){ return "<img src='" + esc(optImg(u, 360, 220)) + "' alt='' width='240' height='128' loading='lazy' decoding='async'/>"; }).join("") +
"<span class='dp-issue-seal'>" + esc(numLbl) + "</span><span class='dp-issue-seal-meta'>প্রায় " + toBn(iss.totalMins || 25) + " মিনিট</span></div>") : "";
var readCnt = its.filter(function(it){ return histReadMap[normUrl(it.url)]; }).length;
var issPct = its.length ? Math.round((readCnt / its.length) * 100) : 0;
return "<article class='dp-hp-card' style='padding:0;overflow:hidden'>" + collageHtml +
"<div style='padding:var(--dp-card-pad);display:flex;flex-direction:column;gap:10px;flex:1 1 auto'>" +
(!collageHtml ? "<div class='dp-hp-card-head'><span class='dp-issue-num'>" + esc(numLbl) + "</span><span class='dp-hp-badge'>প্রায় " + toBn(iss.totalMins || 25) + " মিনিট</span></div>" : "") +
"<h3 class='dp-hp-card-title'>" + esc(iss.title) + "</h3>" +
(iss.subtitle ? "<p class='dp-hp-meta'>" + esc(iss.subtitle) + "</p>" : "") +
"<div class='dp-issue-prog-row'><span>" + toBn(its.length) + "টির মধ্যে " + toBn(readCnt) + "টি পড়া হয়েছে</span><span>" + toBn(issPct) + "%</span></div>" +
"<div class='dp-path-prog' aria-label='সংখ্যা পাঠ-অগ্রগতি'><div class='dp-path-prog-bar' style='width:" + issPct + "%'></div></div>" +
"<ul class='dp-hp-links'>" + its.slice(0, 4).map(function(it){ return "<li><a href='" + esc(safeUrl(it.url)) + "'>" + esc(it.title) + "</a></li>"; }).join("") + "</ul></div></article>";
}).join("") + "</div></section>") : "";
var prog = {};
try { prog = JSON.parse(localStorage.getItem("dpPathProgress_v1") || "{}"); } catch(e){}
mount.innerHTML = issuesHtml + "<div class='dp-hp-toolbar'><span class='dp-hp-meta'>যেকোনো গল্পে ক্লিক করলে আপনার পাঠক্রমের অগ্রগতি এই ব্রাউজারে স্বয়ংক্রিয়ভাবে সংরক্ষিত হবে।</span><span class='dp-hp-stats'>" + toBn(sets.length) + "টি পাঠক্রম</span></div><div class='dp-hp-grid' data-hp-out></div>";
var outEl = mount.querySelector("[data-hp-out]");
outEl.innerHTML = sets.length ? sets.map(function(s){
var key = s.id || s.title;
var done = Array.isArray(prog[key]) ? prog[key] : [];
var items = (s.items || []).filter(function(it){ return it && it.title && it.url; });
var doneCnt = items.filter(function(it){ return done.indexOf(normUrl(it.url)) > -1; }).length;
var pct = items.length ? Math.round((doneCnt / items.length) * 100) : 0;
return "<article class='dp-hp-card'><div class='dp-hp-card-head'><h2 class='dp-hp-card-title'>" + esc(s.title) + "</h2><span class='dp-hp-badge'>" + toBn(doneCnt) + "/" + toBn(items.length) + " পঠিত</span></div>" +
(s.intro ? "<p class='dp-hp-meta'>" + esc(s.intro) + "</p>" : "") +
"<div class='dp-path-prog' aria-label='অগ্রগতি'><div class='dp-path-prog-bar' style='width:" + pct + "%'></div></div>" +
"<ol class='dp-path-steps'>" + items.map(function(it, idx){
var isDone = done.indexOf(normUrl(it.url)) > -1;
return "<li class='" + (isDone ? "is-done" : "") + "'><span class='dp-path-num'>" + (isDone ? "✓" : toBn(idx + 1)) + "</span><a href='" + esc(safeUrl(it.url)) + "' data-dp-path-item='" + esc(key) + "'>" + esc(it.title) + "</a></li>";
}).join("") + "</ol></article>";
}).join("") : "<p class='dp-hub-empty'>কোনো পাঠক্রম এখনো যুক্ত হয়নি।</p>";
outEl.addEventListener("click", function(ev){
var a = ev.target.closest("[data-dp-path-item]"); if (!a) return;
try {
var all = JSON.parse(localStorage.getItem("dpPathProgress_v1") || "{}");
var k = a.getAttribute("data-dp-path-item");
all[k] = Array.isArray(all[k]) ? all[k] : [];
var nu = normUrl(a.href);
if (all[k].indexOf(nu) < 0) all[k].push(nu);
localStorage.setItem("dpPathProgress_v1", JSON.stringify(all));
} catch(e){}
});
if (index && Array.isArray(index.compare) && index.compare.length) {
var cmpSec = document.createElement("section");
cmpSec.className = "dp-paths-cmp-sec";
cmpSec.innerHTML = "<h2 class='dp-sm-quick-title'>পাশাপাশি ঐতিহাসিক তুলনা</h2><div data-dp-cmp-inline></div>";
mount.appendChild(cmpSec);
renderHub("compare", cmpSec.querySelector("[data-dp-cmp-inline]"), cfg, index);
}
return true;
}
if (name === "quotes") {
function mountQuotes(list){
var curQ = "", curCite = "";
var citeCnt = {};
list.forEach(function(it){
var c = String(it.cite || "").replace(/^[\s—–-]+/, "").trim();
if (c) citeCnt[c] = (citeCnt[c] || 0) + 1;
});
var topCites = Object.keys(citeCnt).sort(function(a, b){ return citeCnt[b] - citeCnt[a]; }).slice(0, 6);
mount.innerHTML = "<div class='dp-hp-toolbar'><div class='dp-hp-search-wrap'><input type='search' class='dp-hp-search' data-hp-q placeholder='উক্তি, বক্তা বা গল্পের শিরোনাম খুঁজুন...' aria-label='উক্তি খুঁজুন'/></div><span class='dp-hp-stats' data-hp-stat></span></div>" +
(topCites.length > 1 ? "<div class='dp-hp-chips' role='group' aria-label='বক্তা ছাঁকনি'>" + ["সব বক্তা"].concat(topCites).map(function(c, i){ return "<button type='button' class='dp-hp-chip' data-q-cite='" + esc(i ? c : "") + "' aria-pressed='" + (i ? "false" : "true") + "'>" + esc(c) + "</button>"; }).join("") + "</div>" : "") +
"<div class='dp-quote-grid' data-hp-out></div>";
var outEl = mount.querySelector("[data-hp-out]"), statEl = mount.querySelector("[data-hp-stat]");
function drawQuotes(){
var q = normBn(curQ);
var filtered = list.filter(function(item){
var cClean = String(item.cite || "").replace(/^[\s—–-]+/, "").trim();
if (curCite && cClean !== curCite) return false;
return !q || normBn(item.text + " " + cClean + " " + (item.postTitle || "")).indexOf(q) > -1;
});
statEl.textContent = "মোট " + toBn(filtered.length) + "টি উক্তি · ৮টি পোস্টার ডিজাইন";
outEl.innerHTML = filtered.length ? filtered.map(function(item, i){
return "<blockquote class='dp-hp-quote'><p class='dp-hp-quote-txt'>“" + esc(item.text) + "”</p><footer class='dp-hp-quote-foot'><div>" +
(item.cite ? "<cite>— " + esc(String(item.cite).replace(/^[\s—–-]+/, "")) + "</cite>" : "") +
(item.postUrl ? "<a class='dp-hp-quote-src' href='" + esc(safeUrl(item.postUrl)) + "'>" + esc(item.postTitle || "মূল গল্প") + " →</a>" : "") +
"</div><button type='button' class='dp-quote-copy' data-q-copy='" + i + "'>কপি</button><button type='button' class='dp-quote-copy' style='background:var(--dp-accent);border-color:var(--dp-accent);color:#fff' data-q-card='" + i + "'>পোস্টার বানান</button></footer></blockquote>";
}).join("") : "<p class='dp-hub-empty'>কোনো উক্তি পাওয়া যায়নি।</p>";
outEl._items = filtered;
}
drawQuotes();
mount.querySelector("[data-hp-q]").addEventListener("input", dpDebounce(function(e){ curQ = e.target.value; drawQuotes(); }, 110));
mount.addEventListener("click", function(ev){
var cbCite = ev.target.closest("[data-q-cite]");
if (cbCite) { curCite = cbCite.getAttribute("data-q-cite") || ""; mount.querySelectorAll("[data-q-cite]").forEach(function(x){ x.setAttribute("aria-pressed", x === cbCite ? "true" : "false"); }); drawQuotes(); return; }
});
outEl.addEventListener("click", function(ev){
var cb = ev.target.closest("[data-q-card]");
if (cb) {
var qit = (outEl._items || [])[Number(cb.getAttribute("data-q-card"))];
if (qit && DP.openQuoteCardStudio) DP.openQuoteCardStudio(qit.text, qit.cite || "", qit.postTitle || "");
return;
}
var b = ev.target.closest("[data-q-copy]"); if (!b) return;
var it = (outEl._items || [])[Number(b.getAttribute("data-q-copy"))];
if (it) copyText("“" + it.text + "”" + (it.cite ? " — " + it.cite : "") + " (প্রত্নালাপ)", "উক্তিটি কপি হয়েছে");
});
}
var quotes = (index && Array.isArray(index.quotes)) ? index.quotes.filter(function(x){ return x && x.text; }) : [];
if (quotes.length) { mountQuotes(quotes); return true; }
extractSupplementFromFeed("quotes").then(function(res){ mountQuotes(res.quotes); });
return true;
}
if (name === "updates") {
var sorted = posts.slice().sort(function(a, b){
return String(b.updatedIso || b.publishedIso || "").localeCompare(String(a.updatedIso || a.publishedIso || ""));
});
var curMode = "all", curQ = "";
mount.innerHTML = "<div class='dp-hp-toolbar'><div class='dp-hp-search-wrap'><input type='search' class='dp-hp-search' data-hp-q placeholder='হালনাগাদ হওয়া গল্প খুঁজুন...' aria-label='হালনাগাদ খুঁজুন'/></div><div class='dp-hp-chips' role='group' aria-label='ধরন'><button type='button' class='dp-hp-chip' data-hp-mode='all' aria-pressed='true'>সব</button><button type='button' class='dp-hp-chip' data-hp-mode='revised' aria-pressed='false'>পরিমার্জিত</button><button type='button' class='dp-hp-chip' data-hp-mode='new' aria-pressed='false'>নতুন প্রকাশিত</button></div><span class='dp-hp-stats' data-hp-stat></span></div><div class='dp-upd-list' data-hp-out></div>";
var outEl = mount.querySelector("[data-hp-out]"), statEl = mount.querySelector("[data-hp-stat]");
function isRev(p){ return !!(p.updatedIso && p.publishedIso && String(p.updatedIso).slice(0, 10) > String(p.publishedIso).slice(0, 10)); }
function drawUpd(){
var q = normBn(curQ);
var list = sorted.filter(function(p){
if (curMode === "revised" && !isRev(p)) return false;
if (curMode === "new" && isRev(p)) return false;
return !q || normBn(p.title + " " + (p.labels || []).join(" ") + " " + (p.summary || "")).indexOf(q) > -1;
}).slice(0, 50);
statEl.textContent = "মোট " + toBn(list.length) + "টি হালনাগাদ";
outEl.innerHTML = list.length ? list.map(function(p, idx){
var rev = isRev(p);
var dt = p.updatedIso || p.publishedIso || "";
var origImg = p.img ? esc(safeUrl(p.img)) : "";
var img = p.img ? "<div class='dp-tl-thumb'><img src='" + esc(optImg(p.img, 200, 130)) + "' data-orig-src='" + origImg + "' alt='" + esc(p.title) + "' width='96' height='64' loading='" + (idx < 3 ? "eager" : "lazy") + "' decoding='async' onerror=\"if(!this.dataset.fb&&this.dataset.origSrc&&this.src!==this.dataset.origSrc){this.dataset.fb='1';this.src=this.dataset.origSrc;}else{if(this.parentNode)this.parentNode.classList.add('is-no-img');this.remove();}\"/></div>" : "";
return "<article class='dp-upd-row" + (img ? "" : " no-thumb") + "'><div class='dp-upd-date-col'><span class='dp-hp-badge" + (rev ? " is-ok" : "") + "'>" + (rev ? "পরিমার্জিত" : "নতুন") + "</span><time datetime='" + esc(dt.slice(0, 10)) + "'>" + esc(dpFmtDateBn(dt)) + "</time></div><div class='dp-tl-body'>" + ((p.labels && p.labels[0]) ? "<span class='dp-hp-meta'>" + esc(p.labels.join(" · ")) + "</span>" : "") + "<h2 class='dp-tl-title'><a href='" + esc(safeUrl(p.url)) + "'>" + esc(p.title) + "</a></h2>" + (p.summary ? "<p class='dp-tl-summary'>" + esc(p.summary) + "</p>" : "") + "</div>" + img + "</article>";
}).join("") : "<p class='dp-hub-empty'>কোনো হালনাগাদ পাওয়া যায়নি।</p>";
}
drawUpd();
mount.querySelector("[data-hp-q]").addEventListener("input", dpDebounce(function(e){ curQ = e.target.value; drawUpd(); }, 110));
mount.addEventListener("click", function(ev){
var b = ev.target.closest("[data-hp-mode]"); if (!b) return;
curMode = b.getAttribute("data-hp-mode") || "all";
mount.querySelectorAll("[data-hp-mode]").forEach(function(x){ x.setAttribute("aria-pressed", x === b ? "true" : "false"); });
drawUpd();
});
return true;
}
if (name === "sitemap") {
var catMap = {};
posts.forEach(function(p){
var cats = (p.labels && p.labels.length) ? p.labels : ["অন্যান্য"];
cats.forEach(function(c){ (catMap[c] = catMap[c] || []).push(p); });
});
var catNames = Object.keys(catMap).sort(function(a, b){ return catMap[b].length - catMap[a].length; });
var selCat = "", sortMode = "newest", curQ = "";
mount.innerHTML = "<section class='dp-sm-quick' aria-label='গুরুত্বপূর্ণ পাতাসমূহ'><h2 class='dp-sm-quick-title'>আর্কাইভ হাব ও গুরুত্বপূর্ণ পাতা</h2><div class='dp-sm-quick-links'>" +
DP_STATIC_LINKS.map(function(x){ return "<a href='" + x[1] + "'>" + esc(x[0]) + "</a>"; }).join("") + "</div></section>" +
"<div class='dp-hp-toolbar'><div class='dp-hp-search-wrap'><input type='search' class='dp-hp-search' data-hp-q placeholder='প্রবন্ধের শিরোনাম বা বিভাগ খুঁজুন...' aria-label='সাইটম্যাপে অনুসন্ধান'/></div><div class='dp-hp-chips' role='group' aria-label='সাজানোর ক্রম'><button type='button' class='dp-hp-chip' data-hp-sort='newest' aria-pressed='true'>সর্বশেষ</button><button type='button' class='dp-hp-chip' data-hp-sort='oldest' aria-pressed='false'>পুরোনো</button><button type='button' class='dp-hp-chip' data-hp-sort='alpha' aria-pressed='false'>ক–হ ক্রম</button></div><span class='dp-hp-stats' data-hp-stat></span></div>" +
"<div class='dp-hp-chips' role='group' aria-label='বিভাগ ছাঁকনি'>" +
["সকল বিভাগ"].concat(catNames).map(function(c, i){
var cnt = i ? catMap[c].length : posts.length;
return "<button type='button' class='dp-hp-chip' data-hp-cat='" + esc(i ? c : "") + "' aria-pressed='" + (i ? "false" : "true") + "'>" + esc(c) + " <span class='dp-hp-chip-cnt'>(" + toBn(cnt) + ")</span></button>";
}).join("") + "</div><div class='dp-hp-app' data-hp-out></div>";
var outEl = mount.querySelector("[data-hp-out]"), statEl = mount.querySelector("[data-hp-stat]");
function drawSm(){
var q = normBn(curQ);
var filtered = posts.filter(function(p){
var cats = (p.labels && p.labels.length) ? p.labels : ["অন্যান্য"];
if (selCat && cats.indexOf(selCat) < 0) return false;
return !q || normBn(p.title + " " + cats.join(" ")).indexOf(q) > -1;
}).slice();
if (sortMode === "oldest") filtered.sort(function(a, b){ return String(a.publishedIso || "").localeCompare(String(b.publishedIso || "")); });
else if (sortMode === "alpha") filtered.sort(function(a, b){ return a.title.localeCompare(b.title, "bn"); });
else filtered.sort(function(a, b){ return String(b.publishedIso || "").localeCompare(String(a.publishedIso || "")); });
statEl.textContent = "মোট " + toBn(filtered.length) + " / " + toBn(posts.length) + "টি প্রবন্ধ";
var grps = {};
filtered.forEach(function(p){
var cats = selCat ? [selCat] : ((p.labels && p.labels.length) ? p.labels : ["অন্যান্য"]);
cats.forEach(function(k){ (grps[k] = grps[k] || []).push(p); });
});
var keys = Object.keys(grps).sort(function(a, b){ return grps[b].length - grps[a].length; });
outEl.innerHTML = keys.length ? keys.map(function(k){
return "<section class='dp-sm-group-card'><div class='dp-sm-group-head'><h2>" + esc(k) + "</h2><span class='dp-hp-badge'>" + toBn(grps[k].length) + "টি প্রবন্ধ</span></div><ul class='dp-sm-links'>" +
grps[k].map(function(p){
var dt = p.publishedIso ? String(p.publishedIso).slice(0, 10) : "";
return "<li><a href='" + esc(safeUrl(p.url)) + "'><span>" + esc(p.title) + "</span>" + (dt ? "<time datetime='" + esc(dt) + "'>" + esc(dpFmtDateBn(dt)) + "</time>" : "") + "</a></li>";
}).join("") + "</ul></section>";
}).join("") : "<p class='dp-hub-empty'>কোনো প্রবন্ধ পাওয়া যায়নি।</p>";
}
drawSm();
mount.querySelector("[data-hp-q]").addEventListener("input", dpDebounce(function(e){ curQ = e.target.value; drawSm(); }, 110));
mount.addEventListener("click", function(ev){
var sb = ev.target.closest("[data-hp-sort]");
if (sb) {
sortMode = sb.getAttribute("data-hp-sort") || "newest";
mount.querySelectorAll("[data-hp-sort]").forEach(function(x){ x.setAttribute("aria-pressed", x === sb ? "true" : "false"); });
drawSm(); return;
}
var cb = ev.target.closest("[data-hp-cat]");
if (cb) {
selCat = cb.getAttribute("data-hp-cat") || "";
mount.querySelectorAll("[data-hp-cat]").forEach(function(x){ x.setAttribute("aria-pressed", x === cb ? "true" : "false"); });
drawSm();
}
});
return true;
}
if (name === "quiz") {
var bankUrl = (mount.getAttribute("data-bank-url") || "https://easinarafat81.github.io/pratnalap-quiz-bank/questions.json").trim();
var poolUrl = "https://cdn.jsdelivr.net/gh/easinarafat81/pratnalap-assets@main/data/quiz-pool.json";
mount.innerHTML = "<div class='dp-quiz-shell' data-dp-quiz-root><p class='dp-hp-meta'>প্রশ্ন ব্যাংক লোড হচ্ছে…</p></div>";
var root = mount.querySelector("[data-dp-quiz-root]");
function unpackCompactPool(raw){
if (!raw) return [];
if (Array.isArray(raw)) {
return raw.map(function(x){
return x && x.q ? { question: x.q, options: x.opts || x.o, answerIndex: x.ans != null ? x.ans : x.a, explanation: x.explain || x.x || "", category: x.cat || "ইতিহাস", era: x.era || "", sourceTitle: x.postTitle || "", sourceUrl: x.postUrl || "" } : x;
});
}
if (raw.v === 2 && Array.isArray(raw.items) && Array.isArray(raw.posts)) {
return raw.items.map(function(it){
var mp = raw.posts[it.p] || {};
return { question: it.q, options: it.o, answerIndex: it.a, explanation: it.x || "", category: mp.c || "ইতিহাস", era: mp.e || "", sourceTitle: mp.t || "", sourceUrl: mp.u || "" };
});
}
return Array.isArray(raw.questions) ? raw.questions : [];
}
function startQuizEngine(rawBank){
var seenQ = {}, allQ = [];
(Array.isArray(rawBank) ? rawBank : unpackCompactPool(rawBank)).forEach(function(x){
if (!x || !x.question || !Array.isArray(x.options) || x.options.length < 2) return;
var ans = x.answerIndex != null ? x.answerIndex : x.answer;
if (!isFinite(ans)) return;
var k = String(x.question).trim().slice(0, 90);
if (seenQ[k]) return;
seenQ[k] = 1;
allQ.push({ question: x.question, options: x.options, answerIndex: Number(ans), explanation: x.explanation || "", category: x.category || "ইতিহাস", era: x.era || "", difficulty: x.difficulty || "", sourceTitle: x.sourceTitle || "", sourceUrl: x.sourceUrl || "" });
});
if (!allQ.length) { root.innerHTML = "<p class='dp-hub-empty'>কুইজের প্রশ্ন এখনো প্রস্তুত নয়।</p>"; return; }
var cats = [], eras = [];
allQ.forEach(function(q){
if (q.category && cats.indexOf(q.category) < 0) cats.push(q.category);
if (q.era && eras.indexOf(q.era) < 0) eras.push(q.era);
});
var st = { cat: "", era: "", diff: "", count: 10, mode: "practice", deck: [], idx: 0, score: 0, wrong: [], answered: false, timerId: null, left: 30 };
function clearT(){ if (st.timerId) { clearInterval(st.timerId); st.timerId = null; } }
function saveQuizStat(sc, tot){
try {
var prev = JSON.parse(localStorage.getItem("dpQuizStats_v1") || "{}") || {};
var pct = tot ? Math.round((sc / tot) * 100) : 0;
prev.played = (prev.played || 0) + 1;
prev.totalCorrect = (prev.totalCorrect || 0) + sc;
prev.totalAsked = (prev.totalAsked || 0) + tot;
prev.bestPct = Math.max(prev.bestPct || 0, pct);
prev.lastAt = new Date().toISOString();
localStorage.setItem("dpQuizStats_v1", JSON.stringify(prev));
} catch(e){}
}
function shuffle(arr){
var a = arr.slice();
for (var i = a.length - 1; i > 0; i--) { var j = Math.floor(Math.random() * (i + 1)); var tmp = a[i]; a[i] = a[j]; a[j] = tmp; }
return a;
}
function filterDeck(){
return allQ.filter(function(q){
return (!st.cat || q.category === st.cat) && (!st.era || q.era === st.era) && (!st.diff || q.difficulty === st.diff);
});
}
function renderSetup(){
clearT();
var best = {};
try { best = JSON.parse(localStorage.getItem("dpQuizStats_v1") || "{}") || {}; } catch(e){}
var filt = filterDeck();
root.innerHTML = "<div class='dp-qz-setup'>" +
"<div class='dp-qz-head'><div><h2 class='dp-hp-card-title'>প্রত্নালাপ ইতিহাস ও বিজ্ঞান কুইজ</h2><p class='dp-hp-meta'>মোট <strong>" + toBn(allQ.length) + "টি</strong> প্রামাণ্য প্রশ্ন (সব প্রবন্ধ থেকে স্বয়ংক্রিয়ভাবে সংগৃহীত) · প্রতিটি উত্তরের সাথে ব্যাখ্যা ও মূল প্রবন্ধের সূত্র</p></div>" +
(best.played ? "<span class='dp-hp-badge'>সর্বোচ্চ স্কোর: " + toBn(best.bestPct || 0) + "% · খেলা: " + toBn(best.played) + " বার</span>" : "") + "</div>" +
"<div class='dp-qz-controls'>" +
"<label class='dp-qz-field'><span>বিভাগ</span><select data-qz-cat><option value=''>সব বিভাগ (" + toBn(allQ.length) + ")</option>" + cats.map(function(c){ return "<option value='" + esc(c) + "'" + (st.cat === c ? " selected" : "") + ">" + esc(c) + "</option>"; }).join("") + "</select></label>" +
(eras.length ? "<label class='dp-qz-field'><span>ঐতিহাসিক যুগ</span><select data-qz-era><option value=''>সব যুগ</option>" + eras.map(function(er){ return "<option value='" + esc(er) + "'" + (st.era === er ? " selected" : "") + ">" + esc(er) + "</option>"; }).join("") + "</select></label>" : "") +
"<label class='dp-qz-field'><span>প্রশ্নসংখ্যা</span><select data-qz-cnt><option value='5'" + (st.count === 5 ? " selected" : "") + ">৫টি</option><option value='10'" + (st.count === 10 ? " selected" : "") + ">১০টি</option><option value='15'" + (st.count === 15 ? " selected" : "") + ">১৫টি</option><option value='20'" + (st.count === 20 ? " selected" : "") + ">২০টি</option></select></label>" +
"<label class='dp-qz-field'><span>ধরন</span><select data-qz-mode><option value='practice'" + (st.mode === "practice" ? " selected" : "") + ">অনুশীলন (সময়সীমা নেই)</option><option value='timed'" + (st.mode === "timed" ? " selected" : "") + ">সময়বদ্ধ (প্রতি প্রশ্ন ৩০ সেকেন্ড)</option></select></label>" +
"</div>" +
"<div class='dp-qz-exam-grid' role='group' aria-label='এক-ক্লিকে বিভাগভিত্তিক পরীক্ষা-পত্র'>" +
cats.slice(0, 9).map(function(c){
var cn = allQ.filter(function(qq){ return qq.category === c; }).length;
var vig = DP.catVignetteSvg ? DP.catVignetteSvg(c) : "";
return "<button type='button' class='dp-qz-exam-card" + (st.cat === c ? " is-picked" : "") + "' data-qz-quick-cat='" + esc(c) + "'>" + vig + "<strong>" + esc(c) + "</strong><span>" + toBn(cn) + "টি প্রশ্ন · শুরু →</span></button>";
}).join("") +
"</div>" +
"<div class='dp-qz-actions'><button type='button' class='dp-hub-btn dp-hub-btn-primary' data-qz-start " + (!filt.length ? "disabled" : "") + ">কুইজ শুরু করুন (" + toBn(Math.min(st.count, filt.length)) + "টি প্রশ্ন) →</button></div>" +
"</div>";
}
function renderQuestion(){
clearT();
var q = st.deck[st.idx];
if (!q) { renderResult(); return; }
st.answered = false; st.left = 30;
var pct = Math.round(((st.idx) / st.deck.length) * 100);
root.innerHTML = "<div class='dp-qz-card'>" +
"<div class='dp-qz-top'><span class='dp-hp-badge'>" + esc(q.category || "ইতিহাস") + "</span><span class='dp-hp-meta'>প্রশ্ন " + toBn(st.idx + 1) + " / " + toBn(st.deck.length) + " · স্কোর: " + toBn(st.score) + "</span>" + (st.mode === "timed" ? "<span class='dp-qz-timer' data-qz-timer>⏱ " + toBn(st.left) + " সে.</span>" : "") + "</div>" +
"<div class='dp-qz-prog'><span style='width:" + pct + "%'></span></div>" +
"<h2 class='dp-qz-q'>" + esc(q.question) + "</h2>" +
"<div class='dp-qz-opts'>" + q.options.map(function(o, i){
return "<button type='button' class='dp-qz-opt' data-qz-opt='" + i + "'><span class='dp-qz-opt-key'>" + toBn(i + 1) + "</span><span>" + esc(o) + "</span></button>";
}).join("") + "</div>" +
"<div class='dp-qz-feedback d-none' data-qz-fb aria-live='polite'></div>" +
"<div class='dp-qz-foot'><button type='button' class='dp-hp-chip' data-qz-quit>← শুরুতে ফিরুন</button><button type='button' class='dp-hub-btn dp-hub-btn-primary d-none' data-qz-next>" + (st.idx + 1 < st.deck.length ? "পরবর্তী প্রশ্ন →" : "ফলাফল দেখুন →") + "</button></div>" +
"</div>";
if (st.mode === "timed") {
st.timerId = setInterval(function(){
st.left--;
var te = root.querySelector("[data-qz-timer]");
if (te) te.textContent = "⏱ " + toBn(Math.max(0, st.left)) + " সে.";
if (st.left <= 0) { clearT(); pickOption(-1); }
}, 1000);
}
}
function pickOption(chosen){
if (st.answered) return;
st.answered = true; clearT();
var q = st.deck[st.idx];
var ans = Number(q.answerIndex);
var ok = chosen === ans;
if (ok) st.score++; else st.wrong.push(q);
root.querySelectorAll("[data-qz-opt]").forEach(function(b){
var i = Number(b.getAttribute("data-qz-opt"));
b.disabled = true;
if (i === ans) b.classList.add("is-correct");
else if (i === chosen && !ok) b.classList.add("is-wrong");
});
var fb = root.querySelector("[data-qz-fb]");
if (fb) {
fb.classList.remove("d-none");
fb.classList.toggle("is-ok", ok);
fb.classList.toggle("is-bad", !ok);
fb.innerHTML = "<strong>" + (ok ? "সঠিক উত্তর!" : (chosen < 0 ? "সময় শেষ!" : "ভুল উত্তর। সঠিক উত্তর: " + esc(q.options[ans]))) + "</strong>" +
(q.explanation ? "<p>" + esc(q.explanation) + "</p>" : "") +
(q.sourceUrl ? "<a class='dp-gloss-src' href='" + esc(safeUrl(q.sourceUrl)) + "'>মূল প্রবন্ধ পড়ুন: " + esc(q.sourceTitle || "পড়ুন") + " →</a>" : "");
}
var nb = root.querySelector("[data-qz-next]");
if (nb) nb.classList.remove("d-none");
}
function renderResult(){
clearT();
var tot = st.deck.length, pct = tot ? Math.round((st.score / tot) * 100) : 0;
saveQuizStat(st.score, tot);
var verdict = pct >= 80 ? "চমৎকার! আপনি প্রকৃত প্রত্ন-অনুসন্ধানী।" : (pct >= 50 ? "ভালো চেষ্টা! আর একটু পড়লেই পূর্ণ দক্ষতা আসবে।" : "শুরুটা ভালো হয়েছে—মূল গল্পগুলো পড়ে আবার চেষ্টা করুন।");
root.innerHTML = "<div class='dp-qz-result'>" +
"<p class='dp-hp-badge'>কুইজ সমাপ্ত</p>" +
"<h2 class='dp-qz-score'>" + toBn(st.score) + " / " + toBn(tot) + " (" + toBn(pct) + "%)</h2>" +
"<p class='dp-hp-meta'>" + esc(verdict) + "</p>" +
"<div class='dp-qz-actions'>" +
"<button type='button' class='dp-hub-btn dp-hub-btn-primary' data-qz-again>নতুন কুইজ খেলুন</button>" +
(st.wrong.length ? "<button type='button' class='dp-hp-chip' data-qz-retry-wrong>ভুল প্রশ্নগুলো (" + toBn(st.wrong.length) + ") আবার দিন</button>" : "") +
"<button type='button' class='dp-hp-chip' data-qz-copy>ফলাফল কপি করুন</button>" +
"</div>" +
"</div>";
}
root.addEventListener("change", function(ev){
if (ev.target.matches("[data-qz-cat]")) { st.cat = ev.target.value; renderSetup(); }
else if (ev.target.matches("[data-qz-era]")) { st.era = ev.target.value; renderSetup(); }
else if (ev.target.matches("[data-qz-cnt]")) { st.count = Number(ev.target.value) || 10; renderSetup(); }
else if (ev.target.matches("[data-qz-mode]")) { st.mode = ev.target.value || "practice"; }
});
root.addEventListener("click", function(ev){
var qcBtn = ev.target.closest("[data-qz-quick-cat]");
if (qcBtn) {
st.cat = qcBtn.getAttribute("data-qz-quick-cat") || "";
st.deck = shuffle(filterDeck()).slice(0, st.count); st.idx = 0; st.score = 0; st.wrong = [];
renderQuestion(); return;
}
if (ev.target.closest("[data-qz-start]")) {
st.deck = shuffle(filterDeck()).slice(0, st.count); st.idx = 0; st.score = 0; st.wrong = [];
renderQuestion();
} else if (ev.target.closest("[data-qz-opt]")) {
pickOption(Number(ev.target.closest("[data-qz-opt]").getAttribute("data-qz-opt")));
} else if (ev.target.closest("[data-qz-next]")) {
st.idx++; renderQuestion();
} else if (ev.target.closest("[data-qz-quit]") || ev.target.closest("[data-qz-again]")) {
renderSetup();
} else if (ev.target.closest("[data-qz-retry-wrong]")) {
st.deck = st.wrong.slice(); st.idx = 0; st.score = 0; st.wrong = []; renderQuestion();
} else if (ev.target.closest("[data-qz-copy]")) {
copyText("প্রত্নালাপ ইতিহাস কুইজে আমার স্কোর: " + toBn(st.score) + "/" + toBn(st.deck.length) + "! আপনিও যাচাই করুন: https://pratnalap.blogspot.com/p/quiz.html", "কুইজের ফলাফল কপি হয়েছে");
}
});
renderSetup();
}
var fallbackPool = (index && Array.isArray(index.quizPool) && index.quizPool.length) ? unpackCompactPool(index.quizPool) : [];
if (typeof fetch === "function") {
var reqPool = fetch(poolUrl).then(function(r){ return r.ok ? r.json() : null; }).then(unpackCompactPool).catch(function(){ return []; });
var reqBank = /^https?:\/\//i.test(bankUrl) ? fetch(bankUrl).then(function(r){ return r.ok ? r.json() : null; }).then(unpackCompactPool).catch(function(){ return []; }) : Promise.resolve([]);
Promise.all([reqPool, reqBank]).then(function(res){
var merged = (res[0] || []).concat(res[1] || []).concat(fallbackPool);
startQuizEngine(merged);
}).catch(function(){ startQuizEngine(fallbackPool); });
} else { startQuizEngine(fallbackPool); }
return true;
}
if (name === "onthisday") {
var bnMonths = ["জানুয়ারি","ফেব্রুয়ারি","মার্চ","এপ্রিল","মে","জুন","জুলাই","আগস্ট","সেপ্টেম্বর","অক্টোবর","নভেম্বর","ডিসেম্বর"];
var datedMd = posts.filter(function(p){ return p.eventMonthDay && /^\d{2}-\d{2}$/.test(p.eventMonthDay); });
var nowD = new Date(), curM = String(nowD.getMonth() + 1).padStart(2, "0"), curDay = String(nowD.getDate()).padStart(2, "0");
var selMon = curM;
mount.innerHTML = "<div class='dp-hp-toolbar'><span class='dp-hp-meta'>তারিখ অনুযায়ী ঐতিহাসিক ঘটনাপঞ্জি (" + toBn(datedMd.length) + "টি তারিখবদ্ধ গল্প)</span><span class='dp-hp-stats' data-hp-stat></span></div>" +
"<div class='dp-hp-chips' role='group' aria-label='মাস নির্বাচন'>" +
["সব মাস"].concat(bnMonths).map(function(mn, i){
var mv = i ? String(i).padStart(2, "0") : "";
var active = (mv === selMon) || (!datedMd.some(function(p){ return p.eventMonthDay.slice(0,2) === selMon; }) && i === 0);
if (!datedMd.some(function(p){ return p.eventMonthDay.slice(0,2) === selMon; })) selMon = "";
return "<button type='button' class='dp-hp-chip' data-otd-mon='" + mv + "' aria-pressed='" + (mv === selMon ? "true" : "false") + "'>" + esc(mn) + "</button>";
}).join("") + "</div><div class='dp-hp-grid' data-hp-out></div>";
var outEl = mount.querySelector("[data-hp-out]"), statEl = mount.querySelector("[data-hp-stat]");
function drawOtd(){
var list = datedMd.filter(function(p){ return !selMon || p.eventMonthDay.slice(0, 2) === selMon; })
.sort(function(a, b){ return String(a.eventMonthDay).localeCompare(String(b.eventMonthDay)); });
if (statEl) statEl.textContent = "মোট " + toBn(list.length) + "টি ঐতিহাসিক দিন";
outEl.innerHTML = list.length ? list.map(function(p){
var mIdx = Math.max(0, Math.min(11, parseInt(p.eventMonthDay.slice(0, 2), 10) - 1));
var dy = parseInt(p.eventMonthDay.slice(3, 5), 10);
var isToday = p.eventMonthDay === (curM + "-" + curDay);
var yrTag = p.eventStart ? (" · " + fmtBnSpan(p.eventStart, p.eventEnd, p.approx)) : "";
return "<article class='dp-hp-card" + (isToday ? " is-today-otd" : "") + "'><div class='dp-hp-card-head'><span class='dp-hp-badge'>" + toBn(dy) + " " + bnMonths[mIdx] + esc(yrTag) + "</span>" + (isToday ? "<span class='dp-hp-badge'>আজকের দিন</span>" : "") + "</div><h2 class='dp-hp-card-title'><a href='" + esc(safeUrl(p.url)) + "'>" + esc(p.title) + "</a></h2>" + (p.summary ? "<p class='dp-hp-meta'>" + esc(p.summary.slice(0, 140)) + "…</p>" : "") + "</article>";
}).join("") : "<p class='dp-hub-empty'>এই মাসে এখনো কোনো তারিখবদ্ধ ঘটনা যুক্ত হয়নি।</p>";
}
drawOtd();
mount.addEventListener("click", function(ev){
var b = ev.target.closest("[data-otd-mon]"); if (!b) return;
selMon = b.getAttribute("data-otd-mon") || "";
mount.querySelectorAll("[data-otd-mon]").forEach(function(x){ x.setAttribute("aria-pressed", x === b ? "true" : "false"); });
drawOtd();
});
return true;
}
if (name === "compare") {
var pairs = (index && Array.isArray(index.compare)) ? index.compare : [];
var optsHtml = posts.map(function(p, i){ return "<option value='" + i + "'>" + esc(p.title) + "</option>"; }).join("");
mount.innerHTML = (pairs.length ? "<div class='dp-hp-chips' role='group' aria-label='নির্বাচিত ঐতিহাসিক দ্বৈরথ ও তুলনা'>" + pairs.map(function(pr, i){ return "<button type='button' class='dp-hp-chip' data-cmp-pair='" + i + "' aria-pressed='" + (i === 0 ? "true" : "false") + "'>" + esc(pr.title) + "</button>"; }).join("") + "</div>" : "") +
"<div class='dp-cmp-pickers'><label class='dp-qz-field'><span>প্রথম বিষয় / গল্প</span><select data-cmp-a>" + optsHtml + "</select></label><label class='dp-qz-field'><span>দ্বিতীয় বিষয় / গল্প</span><select data-cmp-b>" + optsHtml + "</select></label></div><div class='dp-cmp-board' data-hp-out></div>";
var selA = mount.querySelector("[data-cmp-a]"), selB = mount.querySelector("[data-cmp-b]"), outEl = mount.querySelector("[data-hp-out]");
if (posts.length > 1) selB.selectedIndex = 1;
function buildSideCard(p, isRight){
var imgHtml = p.img ? "<div class='dp-cmp-card-media'><img src='" + esc(optImg(p.img, 640, 360)) + "' data-orig-src='" + esc(safeUrl(p.img)) + "' alt='" + esc(p.title) + "' width='640' height='360' loading='eager' decoding='async' onerror=\"if(!this.dataset.fb&&this.dataset.origSrc&&this.src!==this.dataset.origSrc){this.dataset.fb='1';this.src=this.dataset.origSrc;}else{this.remove();}\"/></div>" : "";
var kfs = (p.keyFacts || []).slice(0, 3);
var cat = (p.labels && p.labels[0]) || "প্রত্নালাপ";
var yr = fmtBnSpan(p.eventStart, p.eventEnd, p.approx);
return "<article class='dp-cmp-card" + (isRight ? " is-right" : "") + "'>" + imgHtml + "<div class='dp-cmp-card-body'>" +
"<div class='dp-hp-card-head'><span class='dp-hp-badge'>" + esc(cat) + "</span>" + (yr ? "<span class='dp-hp-meta'>" + esc(yr) + "</span>" : "") + "</div>" +
"<h3 class='dp-cmp-card-title'><a href='" + esc(safeUrl(p.url)) + "'>" + esc(p.title) + "</a></h3>" +
(kfs.length ? "<ul class='dp-cmp-kf'>" + kfs.map(function(f){ return "<li>" + esc(f) + "</li>"; }).join("") + "</ul>" : (p.summary ? "<p class='dp-hp-meta'>" + esc(p.summary.slice(0, 150)) + "</p>" : "")) +
"<div class='dp-cmp-card-foot'><span class='dp-hp-meta'>" + toBn((p.sources || []).length) + "টি সূত্র · " + esc(p.era || "ইতিহাস") + "</span><a class='dp-hub-btn dp-hub-btn-primary' href='" + esc(safeUrl(p.url)) + "'>সম্পূর্ণ গল্প পড়ুন →</a></div>" +
"</div></article>";
}
function renderCmp(pa, pb, angleTxt){
if (!pa || !pb) return;
function row(lbl, va, vb){ return "<tr><th>" + esc(lbl) + "</th><td>" + va + "</td><td>" + vb + "</td></tr>"; }
var pNames = function(p){ return (p.places || []).map(function(x){ return typeof x === "string" ? x : x.name; }).filter(Boolean).join(", ") || "—"; };
var pplNames = function(p){ return (p.people || []).join(", ") || "—"; };
outEl.innerHTML = (angleTxt ? "<div class='dp-cmp-angle'>তুলনার দৃষ্টিকোণ: " + esc(angleTxt) + "</div>" : "") +
"<div class='dp-cmp-cards'>" + buildSideCard(pa, false) + buildSideCard(pb, true) + "</div>" +
"<div class='dp-cmp-table-wrap'><table class='dp-cmp-table'><thead><tr><th>তুলনার মানদণ্ড</th><th><a href='" + esc(safeUrl(pa.url)) + "'>" + esc(pa.title) + "</a></th><th><a href='" + esc(safeUrl(pb.url)) + "'>" + esc(pb.title) + "</a></th></tr></thead><tbody>" +
row("যুগ", esc(pa.era || "অনির্দিষ্ট"), esc(pb.era || "অনির্দিষ্ট")) +
row("সময়কাল", esc(fmtBnSpan(pa.eventStart, pa.eventEnd, pa.approx) || "—"), esc(fmtBnSpan(pb.eventStart, pb.eventEnd, pb.approx) || "—")) +
row("ঐতিহাসিক স্থান", esc(pNames(pa)), esc(pNames(pb))) +
row("ব্যক্তিত্ব", esc(pplNames(pa)), esc(pplNames(pb))) +
row("তথ্যসূত্র", toBn((pa.sources || []).length) + "টি", toBn((pb.sources || []).length) + "টি") +
row("বিভাগ", esc((pa.labels || []).join(", ") || "—"), esc((pb.labels || []).join(", ") || "—")) +
row("সারাংশ", esc((pa.summary || "").slice(0, 150)), esc((pb.summary || "").slice(0, 150))) +
"</tbody></table></div>";
}
function pickPair(idx){
var pr = pairs[idx];
if (!pr) { renderCmp(posts[selA.value || 0], posts[selB.value || 1], ""); return; }
var ia = posts.findIndex(function(p){ return normUrl(p.url) === normUrl(pr.left && pr.left.url); });
var ib = posts.findIndex(function(p){ return normUrl(p.url) === normUrl(pr.right && pr.right.url); });
if (ia >= 0) selA.value = String(ia);
if (ib >= 0) selB.value = String(ib);
renderCmp(posts[ia >= 0 ? ia : 0], posts[ib >= 0 ? ib : Math.min(1, posts.length - 1)], pr.angle || "");
}
pickPair(0);
selA.addEventListener("change", function(){ renderCmp(posts[selA.value], posts[selB.value], ""); });
selB.addEventListener("change", function(){ renderCmp(posts[selA.value], posts[selB.value], ""); });
mount.addEventListener("click", function(ev){
var b = ev.target.closest("[data-cmp-pair]"); if (!b) return;
mount.querySelectorAll("[data-cmp-pair]").forEach(function(x){ x.setAttribute("aria-pressed", x === b ? "true" : "false"); });
pickPair(Number(b.getAttribute("data-cmp-pair")) || 0);
});
return true;
}
return false;
}
DP.openQuoteCardStudio = function(quoteText, citeText, postTitle){
var text = String(quoteText || "").replace(/\s+/g, " ").trim();
if (!text) return;
var existing = document.getElementById("dp-qcard-modal");
if (existing) existing.remove();
var m = document.createElement("div");
m.id = "dp-qcard-modal"; m.className = "dp-qcard-modal"; m.setAttribute("role", "dialog"); m.setAttribute("aria-modal", "true"); m.setAttribute("aria-label", "উক্তি কার্ড স্টুডিও");
m.innerHTML = "<div class='dp-qcard-backdrop' data-qc-close></div><div class='dp-qcard-dialog'><div class='dp-qcard-head'><h3>প্রত্নালাপ পোস্টার ও কোট স্টুডিও</h3><button type='button' class='dp-lib-close' data-qc-close aria-label='বন্ধ করুন'>✕</button></div>" +
"<div class='dp-qcard-controls'>" +
"<div class='dp-hp-chips' role='group' aria-label='ম্যাগাজিন কার্ড টেমপ্লেট'><span class='dp-qcard-sec-lbl'>কার্ড ডিজাইন:</span>" +
"<button type='button' class='dp-qs-pill' data-qc-theme='broadsheet' aria-pressed='true'><i class='dp-qc-sw' style='background:#F7F2E7'></i>পত্রিকা প্রথম পাতা</button>" +
"<button type='button' class='dp-qs-pill' data-qc-theme='exlibris' aria-pressed='false'><i class='dp-qc-sw' style='background:#EDE3CE'></i>এক্স-লিব্রিস</button>" +
"<button type='button' class='dp-qs-pill' data-qc-theme='dossier' aria-pressed='false'><i class='dp-qc-sw' style='background:#F3ECD8'></i>আর্কাইভ ডসিয়ার</button>" +
"<button type='button' class='dp-qs-pill' data-qc-theme='nocturne' aria-pressed='false'><i class='dp-qc-sw' style='background:#12243B'></i>অ্যাস্ট্রোলেব নাইট</button>" +
"<button type='button' class='dp-qs-pill' data-qc-theme='adda' aria-pressed='false'><i class='dp-qc-sw' style='background:#FFF9F0'></i>আড্ডার টেবিল</button>" +
"<button type='button' class='dp-qs-pill' data-qc-theme='paper' aria-pressed='false'><i class='dp-qc-sw' style='background:#FAF7F2'></i>পেপার</button>" +
"<button type='button' class='dp-qs-pill' data-qc-theme='obsidian' aria-pressed='false'><i class='dp-qc-sw' style='background:#11141B'></i>অবসিডিয়ান</button>" +
"<button type='button' class='dp-qs-pill' data-qc-theme='terracotta' aria-pressed='false'><i class='dp-qc-sw' style='background:#4A2014'></i>টেরাকোটা</button></div>" +
"<div class='dp-hp-chips' role='group' aria-label='আকার'><span class='dp-qcard-sec-lbl'>আকার:</span>" +
"<button type='button' class='dp-qs-pill' data-qc-fmt='portrait' aria-pressed='true'>৪:৫ পোস্টার</button>" +
"<button type='button' class='dp-qs-pill' data-qc-fmt='story' aria-pressed='false'>৯:১৬ স্টোরি</button>" +
"<button type='button' class='dp-qs-pill' data-qc-fmt='square' aria-pressed='false'>১:১ বর্গ</button>" +
"<button type='button' class='dp-qs-pill' data-qc-fmt='wide' aria-pressed='false'>১৬:৯ ব্যানার</button></div></div>" +
"<div class='dp-qcard-preview'><canvas id='dp-qcard-canvas'></canvas></div>" +
"<div class='dp-qcard-foot'><button type='button' class='dp-hub-btn dp-hub-btn-primary' data-qc-dl>PNG ডাউনলোড করুন</button><button type='button' class='dp-hp-chip' data-qc-share>শেয়ার করুন</button></div></div>";
document.body.appendChild(m);
var st = { theme: "broadsheet", fmt: "portrait" };
var canvas = m.querySelector("#dp-qcard-canvas");
function drawCard(){
DP.drawMagazineCard(canvas, { text: text, cite: citeText || "", postTitle: postTitle || "", theme: st.theme, fmt: st.fmt, sizeMult: 1 });
}
if (document.fonts && document.fonts.ready) document.fonts.ready.then(drawCard);
drawCard();
m.addEventListener("click", function(ev){
if (ev.target.closest("[data-qc-close]")) { m.remove(); return; }
var tb = ev.target.closest("[data-qc-theme]");
if (tb) { st.theme = tb.getAttribute("data-qc-theme"); m.querySelectorAll("[data-qc-theme]").forEach(function(x){ x.setAttribute("aria-pressed", x === tb ? "true" : "false"); }); drawCard(); return; }
var fb = ev.target.closest("[data-qc-fmt]");
if (fb) { st.fmt = fb.getAttribute("data-qc-fmt"); m.querySelectorAll("[data-qc-fmt]").forEach(function(x){ x.setAttribute("aria-pressed", x === fb ? "true" : "false"); }); drawCard(); return; }
if (ev.target.closest("[data-qc-dl]")) {
var a = document.createElement("a"); a.download = "pratnalap-" + st.theme + "-card.png"; a.href = canvas.toDataURL("image/png"); a.click();
toast("ম্যাগাজিন পোস্টার PNG ডাউনলোড হয়েছে"); return;
}
if (ev.target.closest("[data-qc-share]")) {
canvas.toBlob(function(blob){
try {
var f = new File([blob], "pratnalap-" + st.theme + "-card.png", { type: "image/png" });
if (navigator.canShare && navigator.canShare({ files: [f] })) { navigator.share({ files: [f], title: "প্রত্নালাপ ম্যাগাজিন কার্ড", text: text.slice(0, 140) }); return; }
} catch(e){}
var a = document.createElement("a"); a.download = "pratnalap-" + st.theme + "-card.png"; a.href = canvas.toDataURL("image/png"); a.click();
toast("শেয়ার সমর্থিত না হওয়ায় PNG ডাউনলোড হয়েছে");
}, "image/png");
}
});
};
DP.drawMagazineCard = function(canvas, opts){
if (!canvas || !opts) return;
var text = String(opts.text || "").replace(/\s+/g, " ").trim();
if (!text) return;
var citeText = String(opts.cite || "").replace(/^[\s—–-]+/, "").trim();
var postTitle = String(opts.postTitle || "").trim();
var theme = opts.theme || "broadsheet";
var fmt = opts.fmt || "portrait";
var sizeMult = Number(opts.sizeMult) || 1;
var isStory = fmt === "story" || fmt === "9:16";
var isWide = fmt === "wide" || fmt === "16:9";
var isSq = fmt === "square" || fmt === "1:1";
var W = isWide ? 1200 : 1080;
var H = isStory ? 1920 : (isWide ? 630 : (isSq ? 1080 : 1350));
canvas.width = W; canvas.height = H;
var ctx = canvas.getContext("2d");
var pals = {
broadsheet: { bg1: "#F8F3E8", bg2: "#EFE6D4", accent: "#9A3422", badge: "#12243B", ink: "#161B22", muted: "#585046", rule: "rgba(22,27,34,.28)" },
exlibris:   { bg1: "#F1E8D6", bg2: "#E5D8BD", accent: "#7C2D12", badge: "#1E3A5F", ink: "#1F1A14", muted: "#5A4D3E", rule: "rgba(124,45,18,.34)" },
dossier:    { bg1: "#F6EFE0", bg2: "#ECE1C8", accent: "#8F2D1E", badge: "#1D3557", ink: "#1A1E24", muted: "#5C5346", rule: "rgba(29,53,87,.24)" },
nocturne:   { bg1: "#0F1D30", bg2: "#1B3252", accent: "#E8BC52", badge: "#93C5FD", ink: "#FAF6EC", muted: "#B7C4D6", rule: "rgba(232,188,82,.34)" },
adda:       { bg1: "#FFFBF4", bg2: "#F6ECE0", accent: "#B24024", badge: "#243B53", ink: "#181C22", muted: "#62564B", rule: "rgba(178,64,36,.28)" },
paper:      { bg1: "#FAF7F2", bg2: "#F1EAE0", accent: "#9E472A", badge: "#17324D", ink: "#141A21", muted: "#555D66", rule: "rgba(23,50,77,.24)" },
obsidian:   { bg1: "#11141B", bg2: "#1B212E", accent: "#E3B341", badge: "#93C5FD", ink: "#F8FAFC", muted: "#94A3B8", rule: "rgba(227,179,65,.30)" },
terracotta: { bg1: "#3A1910", bg2: "#5A2718", accent: "#F5D0A9", badge: "#F29572", ink: "#FDF8F3", muted: "#E6C7B3", rule: "rgba(245,208,169,.32)" }
};
var th = pals[theme] || pals.broadsheet;
var g = ctx.createLinearGradient(0, 0, W, H); g.addColorStop(0, th.bg1); g.addColorStop(1, th.bg2);
ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
ctx.save();
for (var gn = 0; gn < 420; gn++) {
var gx = (gn * 733 + 97) % W, gy = (gn * 419 + 53) % H;
ctx.fillStyle = (theme === "nocturne" || theme === "obsidian" || theme === "terracotta") ? "rgba(255,255,255,0.025)" : "rgba(24,20,16,0.026)";
ctx.fillRect(gx, gy, (gn % 3) + 1, (gn % 2) + 1);
}
ctx.restore();
function drawCropMarks(mx, my, len){
ctx.save(); ctx.strokeStyle = th.accent; ctx.globalAlpha = 0.55; ctx.lineWidth = 2;
[[mx, my, 1, 1], [W - mx, my, -1, 1], [mx, H - my, 1, -1], [W - mx, H - my, -1, -1]].forEach(function(c){
ctx.beginPath(); ctx.moveTo(c[0], c[1] + c[3] * len); ctx.lineTo(c[0], c[1]); ctx.lineTo(c[0] + c[2] * len, c[1]); ctx.stroke();
});
ctx.restore();
}
function drawDiamondRule(yPos, x1, x2){
var mid = (x1 + x2) / 2;
ctx.save(); ctx.strokeStyle = th.rule; ctx.lineWidth = 2;
ctx.beginPath(); ctx.moveTo(x1, yPos); ctx.lineTo(mid - 26, yPos); ctx.moveTo(mid + 26, yPos); ctx.lineTo(x2, yPos); ctx.stroke();
ctx.fillStyle = th.accent;
ctx.beginPath(); ctx.moveTo(mid, yPos - 7); ctx.lineTo(mid + 7, yPos); ctx.lineTo(mid, yPos + 7); ctx.lineTo(mid - 7, yPos); ctx.closePath(); ctx.fill();
ctx.restore();
}
var padX = isWide ? 84 : 96;
var topSafe = isStory ? 120 : (isWide ? 36 : 44);
var botSafe = isStory ? 120 : (isWide ? 36 : 44);
var frameH = H - topSafe - botSafe;
if (theme === "dossier") {
ctx.save(); ctx.strokeStyle = "rgba(29,53,87,.09)"; ctx.lineWidth = 1;
for (var ly = topSafe + 120; ly < H - botSafe - 110; ly += 42) {
ctx.beginPath(); ctx.moveTo(52, ly); ctx.lineTo(W - 52, ly); ctx.stroke();
}
ctx.strokeStyle = "rgba(143,45,30,.24)"; ctx.lineWidth = 2;
ctx.beginPath(); ctx.moveTo(78, topSafe + 42); ctx.lineTo(78, H - botSafe - 24); ctx.stroke();
ctx.restore();
ctx.fillStyle = th.badge; ctx.fillRect(42, topSafe, 260, 44);
ctx.fillStyle = "#FAF6EC"; ctx.font = "800 20px 'Bornomala',sans-serif";
ctx.fillText("নথি নং · আর্কাইভাল ফাইল", 62, topSafe + 29);
ctx.strokeStyle = th.badge; ctx.lineWidth = 2.5;
ctx.strokeRect(42, topSafe + 42, W - 84, frameH - 42);
ctx.save(); ctx.translate(W - 180, topSafe + 98); ctx.rotate(-0.14);
ctx.strokeStyle = th.accent; ctx.globalAlpha = 0.72; ctx.lineWidth = 3;
ctx.strokeRect(-86, -24, 172, 46);
ctx.fillStyle = th.accent; ctx.font = "800 20px 'Bornomala',sans-serif"; ctx.textAlign = "center";
ctx.fillText("প্রামাণ্য সূত্র", 0, 7);
ctx.restore();
} else if (theme === "nocturne") {
ctx.save();
var ax = isWide ? W - 210 : W / 2, ay = isWide ? H / 2 : (isStory ? H * 0.44 : H * 0.46), ar = isWide ? 240 : 310;
ctx.strokeStyle = th.accent; ctx.globalAlpha = 0.14; ctx.lineWidth = 2;
[ar, ar * 0.84, ar * 0.62, ar * 0.36].forEach(function(r, idx){
ctx.beginPath(); if (idx === 1) ctx.setLineDash([8, 10]); else ctx.setLineDash([]);
ctx.arc(ax, ay, r, 0, Math.PI * 2); ctx.stroke();
});
ctx.setLineDash([]);
for (var ag = 0; ag < 12; ag++) {
var ang = ag * Math.PI / 6;
ctx.beginPath(); ctx.moveTo(ax + Math.cos(ang) * ar * 0.25, ay + Math.sin(ang) * ar * 0.25); ctx.lineTo(ax + Math.cos(ang) * ar, ay + Math.sin(ang) * ar); ctx.stroke();
}
ctx.restore();
ctx.strokeStyle = th.rule; ctx.lineWidth = 2;
ctx.strokeRect(42, topSafe, W - 84, frameH);
ctx.strokeRect(56, topSafe + 14, W - 112, frameH - 28);
drawCropMarks(26, Math.max(20, topSafe - 16), 24);
} else if (theme === "exlibris") {
ctx.strokeStyle = th.accent; ctx.lineWidth = 4; ctx.strokeRect(40, topSafe, W - 80, frameH);
ctx.strokeStyle = th.rule; ctx.lineWidth = 1.8; ctx.strokeRect(56, topSafe + 16, W - 112, frameH - 32);
ctx.fillStyle = th.accent;
[[40, topSafe], [W - 40, topSafe], [40, topSafe + frameH], [W - 40, topSafe + frameH]].forEach(function(pt){
ctx.beginPath(); ctx.moveTo(pt[0], pt[1] - 12); ctx.lineTo(pt[0] + 12, pt[1]); ctx.lineTo(pt[0], pt[1] + 12); ctx.lineTo(pt[0] - 12, pt[1]); ctx.closePath(); ctx.fill();
});
ctx.save(); ctx.translate(W / 2, topSafe + (isWide ? 72 : 108));
ctx.strokeStyle = th.accent; ctx.lineWidth = 2.2;
ctx.beginPath(); ctx.arc(0, 0, isWide ? 24 : 32, 0, Math.PI * 2); ctx.stroke();
ctx.beginPath(); ctx.arc(0, 0, isWide ? 18 : 24, 0, Math.PI * 2); ctx.setLineDash([4, 4]); ctx.stroke(); ctx.setLineDash([]);
ctx.fillStyle = th.accent;
ctx.beginPath(); ctx.moveTo(0, isWide ? -16 : -21); ctx.lineTo(6, -5); ctx.lineTo(isWide ? 16 : 21, 0); ctx.lineTo(6, 5); ctx.lineTo(0, isWide ? 16 : 21); ctx.lineTo(-6, 5); ctx.lineTo(isWide ? -16 : -21, 0); ctx.lineTo(-6, -5); ctx.closePath(); ctx.fill();
ctx.restore();
} else if (theme === "adda") {
ctx.save(); ctx.fillStyle = th.accent; ctx.globalAlpha = 0.08;
for (var hx = 0; hx < 10; hx++) for (var hy = 0; hy < 7; hy++) {
ctx.beginPath(); ctx.arc(W - 58 - hx * 18, topSafe + 38 + hy * 18, 2.4, 0, Math.PI * 2); ctx.fill();
}
ctx.restore();
ctx.strokeStyle = th.rule; ctx.lineWidth = 2; ctx.strokeRect(42, topSafe, W - 84, frameH);
ctx.fillStyle = th.accent; ctx.fillRect(padX - 28, topSafe + (isWide ? 128 : 200), 10, isWide ? 280 : (isStory ? 960 : 580));
} else if (theme === "broadsheet") {
ctx.strokeStyle = th.ink; ctx.lineWidth = 3; ctx.strokeRect(40, topSafe, W - 80, frameH);
ctx.strokeStyle = th.rule; ctx.lineWidth = 1.5; ctx.strokeRect(50, topSafe + 10, W - 100, frameH - 20);
ctx.fillStyle = th.badge; ctx.fillRect(50, topSafe + 10, W - 100, isWide ? 56 : 70);
ctx.fillStyle = "#F8F3E8"; ctx.font = "800 " + (isWide ? 24 : 28) + "px 'Noto Serif Bengali','Bornomala',serif";
ctx.fillText("প্রত্নালাপ", padX, topSafe + (isWide ? 47 : 54));
ctx.fillStyle = "#E8BC52"; ctx.font = "700 " + (isWide ? 18 : 21) + "px 'Bornomala',sans-serif";
ctx.textAlign = "right";
ctx.fillText("বিশেষ আর্কাইভাল সংগ্রহ · যাচাইকৃত নথি", W - padX, topSafe + (isWide ? 45 : 53));
ctx.textAlign = "left";
drawCropMarks(24, Math.max(18, topSafe - 16), 22);
} else {
ctx.strokeStyle = th.rule; ctx.lineWidth = 2; ctx.strokeRect(42, topSafe, W - 84, frameH);
ctx.strokeRect(54, topSafe + 12, W - 108, frameH - 24);
ctx.fillStyle = th.accent; ctx.fillRect(42, topSafe, W - 84, 9);
}
ctx.save();
ctx.fillStyle = th.accent;
ctx.font = "800 " + (isStory ? 26 : 22) + "px 'Bornomala',sans-serif";
if (theme === "exlibris") {
ctx.textAlign = "center";
ctx.fillText("এক্স-লিব্রিস · প্রত্নালাপ সংগ্রহশালা", W / 2, topSafe + (isWide ? 124 : 182));
ctx.textAlign = "left";
} else if (theme === "adda") {
ctx.fillText("◆ আড্ডার টেবিল থেকে · প্রত্নালাপ", padX, topSafe + (isWide ? 96 : 126));
} else if (theme === "broadsheet") {
ctx.fillText("◆ সম্পাদকীয় উদ্ধৃতি · সংকলন", padX, topSafe + (isWide ? 106 : 138));
} else if (theme === "dossier") {
ctx.fillText("বিষয়: আর্কাইভাল উদ্ধৃতি ও প্রামাণ্য সূত্র", padX, topSafe + (isWide ? 108 : 134));
} else {
ctx.fillText("✦ প্রত্নালাপ আর্কাইভাল উদ্ধৃতি", padX, topSafe + (isWide ? 72 : 98));
}
ctx.restore();
ctx.fillStyle = th.accent; ctx.globalAlpha = 0.85;
ctx.font = "700 " + (isStory ? 132 : (isWide ? 78 : 108)) + "px Georgia, serif";
var qMarkY = topSafe + (isWide ? 156 : (theme === "exlibris" ? 268 : 222));
if (theme === "exlibris") { ctx.textAlign = "center"; ctx.fillText("“", W / 2, qMarkY); ctx.textAlign = "left"; }
else ctx.fillText("“", padX - (theme === "adda" ? 6 : 10), qMarkY);
ctx.globalAlpha = 1;
var maxW = W - padX * 2 - (theme === "adda" ? 12 : 0);
var baseFs = isStory ? (text.length > 220 ? 44 : 52) : (isWide ? (text.length > 180 ? 29 : 35) : (isSq ? (text.length > 180 ? 34 : 42) : (text.length > 220 ? 38 : 46)));
var fs = Math.round(baseFs * sizeMult), lh = Math.round(fs * 1.56);
ctx.fillStyle = th.ink; ctx.font = "700 " + fs + "px 'Noto Serif Bengali','Bornomala','Noto Sans Bengali',serif";
var words = text.split(/\s+/), lines = [], cur = "";
for (var i = 0; i < words.length; i++) {
var test = cur ? (cur + " " + words[i]) : words[i];
if (ctx.measureText(test).width > maxW && cur) { lines.push(cur); cur = words[i]; } else cur = test;
}
if (cur) lines.push(cur);
var maxLines = isStory ? 14 : (isWide ? 5 : (isSq ? 8 : 11));
if (lines.length > maxLines) { lines = lines.slice(0, maxLines); lines[maxLines - 1] = lines[maxLines - 1].slice(0, -3) + "…"; }
var bodyTop = topSafe + (isWide ? 182 : (theme === "exlibris" ? 314 : 268));
var footY = H - botSafe - (isWide ? 96 : 138);
var blockH = lines.length * lh;
var y = Math.max(bodyTop, Math.round((bodyTop + footY - 40 - blockH) / 2)) + Math.round(fs * 0.4);
if (theme === "exlibris") {
ctx.textAlign = "center";
lines.forEach(function(ln){ ctx.fillText(ln, W / 2, y); y += lh; });
ctx.textAlign = "left";
} else {
lines.forEach(function(ln){ ctx.fillText(ln, padX + (theme === "adda" ? 8 : 0), y); y += lh; });
}
if (citeText) {
ctx.fillStyle = th.accent; ctx.font = "700 " + (isStory ? 34 : (isWide ? 24 : 29)) + "px 'Bornomala',sans-serif";
var citeY = Math.min(footY - 34, y + 26);
if (theme === "exlibris") { ctx.textAlign = "center"; ctx.fillText("— " + citeText.slice(0, 68), W / 2, citeY); ctx.textAlign = "left"; }
else ctx.fillText("— " + citeText.slice(0, 68), padX + (theme === "adda" ? 8 : 0), citeY);
}
drawDiamondRule(footY, padX, W - padX);
ctx.fillStyle = th.ink; ctx.font = "800 " + (isWide ? 26 : 30) + "px 'Noto Serif Bengali','Bornomala',serif";
ctx.fillText("প্রত্নালাপ", padX, footY + (isWide ? 44 : 52));
ctx.fillStyle = th.muted; ctx.font = "600 " + (isWide ? 19 : 21) + "px 'Bornomala',sans-serif";
var footSub = postTitle ? postTitle.slice(0, 48) : "যা লেখা হয়নি, সেই গল্পের আড্ডা · pratnalap.blogspot.com";
ctx.fillText(footSub, padX + (isWide ? 132 : 148), footY + (isWide ? 43 : 51));
};
function loadLeafletLazy(cfg, canvas, pins, mapCtrl){
if (!canvas) return;
var started = false;
function boot(){
if (started) return; started = true;
function draw(){
if (!window.L) return;
try {
canvas.textContent = "";
var map = window.L.map(canvas, { scrollWheelZoom: false }).setView([23.7, 90.4], 6);
var tiles = cfg.map_tiles_url && safeUrl(cfg.map_tiles_url.replace("{z}", "0")) !== "#"
? cfg.map_tiles_url : "https://tile.openstreetmap.org/{z}/{x}/{y}.png";
window.L.tileLayer(tiles, { attribution: "© OpenStreetMap contributors", maxZoom: 18 }).addTo(map);
function makeCompassPin(count, isTrail){
var fill = isTrail ? "#17324D" : "#9E472A";
var inner = count > 1
? ("<span class='dp-map-pin-badge'>" + toBn(count) + "</span>")
: "<circle cx='15' cy='12.5' r='4.2' fill='#FAF7F2'/>";
var svg = "<div class='dp-map-pin'><svg viewBox='0 0 30 36' width='30' height='36' aria-hidden='true'><path d='M15 1C7.8 1 2 6.8 2 14c0 9.4 13 21 13 21s13-11.6 13-21C28 6.8 22.2 1 15 1z' fill='" + fill + "' stroke='#FAF7F2' stroke-width='2'/>" + (count > 1 ? "" : inner) + "</svg>" + (count > 1 ? inner : "") + "</div>";
return window.L.divIcon({ className: "dp-map-pin-icon", html: svg, iconSize: [30, 36], iconAnchor: [15, 35], popupAnchor: [0, -32] });
}
var pinLayer = window.L.layerGroup().addTo(map);
var trailLayer = window.L.layerGroup().addTo(map);
var markers = {};
function plotPins(list){
pinLayer.clearLayers();
markers = {};
var grouped = {};
(list || []).forEach(function(pin){
var k = Number(pin.lat).toFixed(2) + "," + Number(pin.lng).toFixed(2);
if (!grouped[k]) grouped[k] = { lat: pin.lat, lng: pin.lng, name: pin.name, modernName: pin.modernName || "", items: [] };
grouped[k].items.push(pin);
});
var bounds = [];
Object.keys(grouped).forEach(function(k){
var g = grouped[k];
var popHtml = "<strong>" + esc(g.name) + "</strong>" + (g.modernName ? " <span style='opacity:.75'>(" + esc(g.modernName) + ")</span>" : "") +
"<div style='margin-top:6px;display:flex;flex-direction:column;gap:4px'>" +
g.items.slice(0, 6).map(function(it){
return "<a href='" + esc(safeUrl(it.post.url)) + "'>› " + esc(it.post.title) + "</a>";
}).join("") + "</div>";
var mk = window.L.marker([g.lat, g.lng], { icon: makeCompassPin(g.items.length, false) }).addTo(pinLayer).bindPopup(popHtml);
g.items.forEach(function(it){ markers[it.name] = mk; });
bounds.push([g.lat, g.lng]);
});
if (bounds.length === 1) map.setView(bounds[0], 7);
else if (bounds.length > 1) map.fitBounds(bounds, { padding: [30, 30] });
}
plotPins(pins);
if (mapCtrl) {
mapCtrl.focus = function(lat, lng, nm){
map.setView([lat, lng], 8, { animate: true });
if (nm && markers[nm]) markers[nm].openPopup();
};
mapCtrl.filterEra = function(era){
var filt = !era ? pins : pins.filter(function(p){ return p.post && p.post.era === era; });
plotPins(filt.length ? filt : pins);
};
mapCtrl.drawTrail = function(stops){
trailLayer.clearLayers();
if (!stops || !stops.length) { plotPins(pins); return; }
var pts = [];
stops.forEach(function(st, i){
pts.push([st.lat, st.lng]);
var badgeIcon = window.L.divIcon({
className: "dp-map-pin-icon",
html: "<div class='dp-map-pin'><svg viewBox='0 0 30 36' width='30' height='36' aria-hidden='true'><path d='M15 1C7.8 1 2 6.8 2 14c0 9.4 13 21 13 21s13-11.6 13-21C28 6.8 22.2 1 15 1z' fill='#17324D' stroke='#FAF7F2' stroke-width='2'/></svg><span class='dp-map-pin-badge'>" + toBn(i + 1) + "</span></div>",
iconSize: [30, 36], iconAnchor: [15, 35], popupAnchor: [0, -32]
});
window.L.marker([st.lat, st.lng], { icon: badgeIcon }).addTo(trailLayer)
.bindPopup("<strong>ধাপ " + toBn(i + 1) + ": " + esc(st.place) + "</strong><br/><a href='" + esc(safeUrl(st.url)) + "'>" + esc(st.title) + "</a>");
});
if (pts.length > 1) {
window.L.polyline(pts, { color: "#9E472A", weight: 3, dashArray: "7 6", opacity: 0.9 }).addTo(trailLayer);
map.fitBounds(pts, { padding: [36, 36] });
} else if (pts.length === 1) {
map.setView(pts[0], 7, { animate: true });
}
};
}
} catch(e){ canvas.textContent = "মানচিত্র লোড হয়নি — নিচের স্থান তালিকা ব্যবহার করুন।"; }
}
if (window.L) { draw(); return; }
var css = document.createElement("link");
css.rel = "stylesheet";
css.href = "https://cdn.jsdelivr.net/npm/leaflet@1.9.4/dist/leaflet.css";
css.integrity = "sha256-p4NxAoJBhIIN+hmNHrzRCf9tD/miZyoHS5obTRR9BMY=";
css.crossOrigin = "anonymous";
document.head.appendChild(css);
var js = document.createElement("script");
js.src = "https://cdn.jsdelivr.net/npm/leaflet@1.9.4/dist/leaflet.js";
js.integrity = "sha256-20nQCchB9co0qIjJZRGuk2/Z9VM+kNiyxNV1lvTlZBo=";
js.crossOrigin = "anonymous";
js.onload = draw;
js.onerror = function(){ canvas.textContent = "মানচিত্র লোড হয়নি — নিচের স্থান তালিকা ব্যবহার করুন।"; };
document.head.appendChild(js);
}
if ("IntersectionObserver" in window) {
var io = new IntersectionObserver(function(entries){
if (entries.some(function(e){ return e.isIntersecting; })) { io.disconnect(); boot(); }
}, { rootMargin: "200px" });
io.observe(canvas);
} else {
boot();
}
}
var DP_FOLLOW_KEY = "dpCatFollow_v1", DP_MYHL_KEY = "dpMyHighlights_v1";
function getFollowedCats(){
try { var a = JSON.parse(localStorage.getItem(DP_FOLLOW_KEY) || "[]");
return Array.isArray(a) ? a.map(String) : []; } catch(e){ return []; }
}
function setFollowedCats(list){
try { localStorage.setItem(DP_FOLLOW_KEY, JSON.stringify(list)); return true; }
catch(e){ toast("সংরক্ষণ করা যায়নি — ব্রাউজারের স্টোরেজ বন্ধ থাকতে পারে।"); return false; }
}
function saveHighlight(url, text, title){
var all = {};
try { all = JSON.parse(localStorage.getItem(DP_MYHL_KEY) || "{}"); } catch(e){ if (window.DP && DP.debug) DP.debug(e); }
var key = normUrl(url);
var cleanT = String(title || (document.getElementById("dp-post-h1") && document.getElementById("dp-post-h1").textContent) || document.title || "").trim().slice(0, 140);
(all[key] = all[key] || []).push({ h: hlHash(text), text: String(text).slice(0, 500), title: cleanT, url: safeUrl(url), ts: Date.now() });
try { localStorage.setItem(DP_MYHL_KEY, JSON.stringify(all)); return true; }
catch(e){ toast("হাইলাইট সংরক্ষণ করা যায়নি।"); return false; }
}
function getAllHighlights(){
try { var o = JSON.parse(localStorage.getItem(DP_MYHL_KEY) || "{}"); return (o && typeof o === "object") ? o : {}; } catch(e){ return {}; }
}
function removeHighlight(normKey, hashVal){
var all = getAllHighlights();
if (!Array.isArray(all[normKey])) return;
all[normKey] = all[normKey].filter(function(x){ return x && x.h !== hashVal; });
if (!all[normKey].length) delete all[normKey];
try { localStorage.setItem(DP_MYHL_KEY, JSON.stringify(all)); } catch(e){}
}
function clearAllHighlights(){
try { localStorage.removeItem(DP_MYHL_KEY); } catch(e){}
}
function storageOkWrite(key, value){
try { localStorage.setItem(key, value); return true; }
catch(e){ toast("সংরক্ষণ করা যায়নি — ব্রাউজারের স্টোরেজ বন্ধ থাকতে পারে।"); return false; }
}
function labelHref(fullLabel){
return "/search/label/" + encodeURIComponent(fullLabel);
}
var DP_ADDA_CHARS = [
{ name: "নিরব", role: "আড্ডার আয়োজক", color: "#17324D", darkColor: "#93C5FD", icon: "#i-coffee", img: "https://blogger.googleusercontent.com/img/b/R29vZ2xl/AVvXsEgtRKDF4IbB5zE9GVUHCSKo7TBFkeloUn6nGbsf9Li1BLBLMRFlJisvncDeLjRrvKFyMhEoGTJzo_PIOzySoVIdHB22sIc7s6h_o0NISoZTmBXEF3pAs0gpnv3T869PEaS0cXu83UCn17qF2StNLz_Fi3I2izoIt1WVT1sYAZZWvK4sqJu9ZAAUrcWul4M/w64-h64-p-k-no-nu-rw/portrait-nirob.png" },
{ name: "শাহিন", role: "সন্দেহপ্রবণ যাচাইকারী", color: "#9E472A", darkColor: "#F29572", icon: "#i-lens", img: "https://blogger.googleusercontent.com/img/b/R29vZ2xl/AVvXsEilXrUvzCuB52AStMzdjPlEAjwAWTyGfYgdvOJkR-gx091r6S1lr-Lsf2lS69XBL7zaQNcN0YcszDlW9Tj7qXk4zNObxECL8tSoDq4Rwkiu4knzYzihjZoRo3lMWozLvwWmb4HEEfJI_L3rkA_XDlgE-hvJDrCZFgIx-QqArNDVUpWB3KeHN8pmog5rhoY/w64-h64-p-k-no-nu-rw/portrait-shahin.png" },
{ name: "মোহন", role: "গল্পকার", color: "#7C4A15", darkColor: "#F5B971", icon: "#i-edit", img: "https://blogger.googleusercontent.com/img/b/R29vZ2xl/AVvXsEhpzIbJWpXQTU3Z1rdq6wJaX-Hjpba1d5wL-VoFCXCQ-bMQtd8FTkwIIu8zb9V5Z4tB2UwKDPOEVzkaHGToO0eOSuyRTwCiSJLPhOVC0fIiNopgWzt_8PfMIf8xfa2GMBLg1S_6jSOCLXKNjpALzYhG1KpffUB75_V1JS9plrC__saulIb1K79HygmFyuw/w64-h64-p-k-no-nu-rw/portrait-mohon.png" },
{ name: "ইলিয়াস", role: "বইপড়ুয়া", color: "#166534", darkColor: "#86EFAC", icon: "#i-book", img: "https://blogger.googleusercontent.com/img/b/R29vZ2xl/AVvXsEhwqz2UpLKqns2gcPBUrm8J1u0qMk3otaWm6uCpwRpmFsUk7DoO9aZePXgevzwJFkfpvx0cTj9p47RI0dOK4cu8Xo_jI52towsdP91P2LZBpbsjySuwioqd3SFB2Cco_7NryzOf1RVYQbY5r87fd-lRmKMgg9rJo55JbXWAYQOXaQ03LbbBBremtl2Y7eo/w64-h64-p-k-no-nu-rw/portrait-ilias.png" },
{ name: "জহির", role: "হালকা মেজাজের", color: "#9A5B13", darkColor: "#FCD34D", icon: "#i-sparkles", img: "https://blogger.googleusercontent.com/img/b/R29vZ2xl/AVvXsEjq36bvsKh09yleylIhOI0v5aGd9d9EMjzfSnJoiASmR3_8Wa7dGBoFBa4xxRUKIGCtVFzawm66nEezf1qI7ARVx0P0cGE8kO2AgXCBm3YMM68D_pHxGn8OWyW8fmlxax-abIhC688s0cCRfXmfbmcu_4wJr36JOXJTxI4_nyFFnFIeY1RiJ7gLXmB9yWQ/w64-h64-p-k-no-nu-rw/portrait-johir.png" },
{ name: "হাসান", role: "নীরব চিন্তক", color: "#4A5568", darkColor: "#CBD5E1", icon: "#i-bulb", img: "https://blogger.googleusercontent.com/img/b/R29vZ2xl/AVvXsEgAo7DsUX7iBW2_C2NaC_yBfDu-f5nZZeMhsfUzP1eJ2t06gAvJY7J-orH4-gHqs4DfVM7R9jVUPoVcTINb7HdrmvcHH0c2PwKW55wluvtYETMusg5WSKdKHpjMWQ30lwFuqaGhOOhFW0Dc6cH2LyiDB-GYY2JSEhpz4UAHd0Lw5PvuY0qGdcrJEFJ-gUk/w64-h64-p-k-no-nu-rw/portrait-hasan.png" },
{ name: "জিসান", role: "মাঠের মানুষের গল্পকার", color: "#0F766E", darkColor: "#5EEAD4", icon: "#i-pin", img: "https://blogger.googleusercontent.com/img/b/R29vZ2xl/AVvXsEialYOWsrtcrwGJi6S8RcpsxujpI2XxdJEekDzZBdsRP2pt1M22HxMr-vSU8os0EKBXTjoKm0GULmDA5PvKXuy0grt_1z91fYI5qIepcTDhv2ZHlH2-G5GplDQSfMf1tf-wF32-eYTjug4rSoZI3JfjSYSuJygE1Et8xJ_bc29U2tVLanSwfhMu4g-5s6g/w64-h64-p-k-no-nu-rw/portrait-jisan.png" }
];
DP.addaChars = DP_ADDA_CHARS;
var DP_CAT_VIGNETTES = {
"অজানা বাংলাদেশ": "<path d='M5 21h14M7 21v-8a5 5 0 0 1 10 0v8M12 4l4 4H8l4-4zM3 18c2 1.2 4 1.2 6 0s4-1.2 6 0 4 1.2 6 0'/>",
"ইতিহাসের অজানা অধ্যায়": "<path d='M6 4h12v3H6zM7 7v11M12 7v11M17 7v11M5 18h14v3H5zM9 11h6'/>",
"বিজ্ঞানের ইতিহাস": "<path d='M7 20h10M12 20v-4M9 14l7-8 2 2-7 8-2-2zM16 6l2-2M7 11a4 4 0 0 0 6 5'/>",
"ভুলে যাওয়া নারীরা": "<path d='M12 3c2 2.4 2.5 4.4 0 6.5C9.5 7.4 10 5.4 12 3zM6 12h12a6 6 0 0 1-12 0zM9 18h6M10 21h4'/>",
"মহাকাশ ও স্পেস রেস": "<circle cx='12' cy='12' r='6'/><ellipse cx='12' cy='12' rx='10' ry='3.6' transform='rotate(-24 12 12)'/><circle cx='12' cy='12' r='1.6'/>",
"যুদ্ধের নেপথ্য": "<path d='M12 3l7 3v5c0 4.8-3 8.4-7 10-4-1.6-7-5.2-7-10V6l7-3zM12 7v9M8.5 11.5h7'/>",
"বিখ্যাত মানুষের অজানা দিক": "<path d='M7 19c0-4 2-6 5-6s5 2 5 6M12 11a3.2 3.2 0 1 0 0-6.4 3.2 3.2 0 0 0 0 6.4zM5 14c-1.5-2.5-1.5-5.5 0-8M19 14c1.5-2.5 1.5-5.5 0-8'/>",
"এক দেশ এক গল্প": "<circle cx='12' cy='12' r='8'/><path d='M12 6l2.2 5.2L18 12l-3.8 1L12 18l-2.2-5L6 12l3.8-.8z'/>",
"রহস্য ও অমীমাংসিত ঘটনা": "<rect x='4' y='6' width='16' height='12' rx='1'/><path d='M4 7l8 6 8-6'/><circle cx='12' cy='13' r='2.1'/>"
};
DP.catVignetteSvg = function(name, cls){
var key = nfc(String(name || "")).trim();
var p = DP_CAT_VIGNETTES[key] || "<path d='M12 3l2.2 6.8L21 12l-6.8 2.2L12 21l-2.2-6.8L3 12l6.8-2.2z'/>";
return "<svg aria-hidden='true' class='" + (cls || "dp-cl-vignette") + "' viewBox='0 0 24 24' fill='none' stroke='currentColor' stroke-width='1.55' stroke-linecap='round' stroke-linejoin='round'>" + p + "</svg>";
};
function buildClientIssues(posts){
var specs = [
{ num: 1, title: "অজানা বাংলাদেশ ও বিস্মৃত ঐতিহ্য", subtitle: "বাংলার প্রত্নতত্ত্ব, ইতিহাস ও অচেনা অধ্যায়ের প্রামাণ্য ডসিয়ার", cat: "অজানা বাংলাদেশ" },
{ num: 2, title: "বিজ্ঞানের নেপথ্য বিপ্লব", subtitle: "যে আবিষ্কার ও চিন্তাবিদরা আজকের বিশ্ব গড়েছেন", cat: "বিজ্ঞানের ইতিহাস" },
{ num: 3, title: "ভুলে যাওয়া নারীদের গল্প", subtitle: "ইতিহাস বদলে দেওয়া অথচ উপেক্ষিত অসাধারণ নারীরা", cat: "ভুলে যাওয়া নারীরা" },
{ num: 4, title: "মহাকাশ ও স্পেস রেসের অজানা অধ্যায়", subtitle: "পৃথিবীর সীমানা ছাড়িয়ে মানুষের সাহসী অভিযাত্রা", cat: "মহাকাশ ও স্পেস রেস" },
{ num: 5, title: "যুদ্ধের নেপথ্য সিদ্ধান্ত", subtitle: "রক্তক্ষয়ী ময়দানের আড়ালে মানুষ ও কূটনীতির কাহিনি", cat: "যুদ্ধের নেপথ্য" },
{ num: 6, title: "অমীমাংসিত রহস্যের ফাইল", subtitle: "যে ঘটনাগুলোর পূর্ণ উত্তর আজও খুঁজে চলেছে বিজ্ঞান ও ইতিহাস", cat: "রহস্য ও অমীমাংসিত ঘটনা" }
];
return specs.map(function(sp){
var list = (posts || []).filter(function(p){ return (p.labels || []).indexOf(sp.cat) > -1; });
if (list.length < 2) return null;
var words = 0; list.forEach(function(p){ words += (p.wordCount || 1800); });
return { num: sp.num, title: sp.title, subtitle: sp.subtitle, category: sp.cat, totalMins: Math.max(10, Math.round(words / 180)), items: list.slice(0, 6).map(function(p){ return { title: p.title, url: p.url, eventStart: p.eventStart }; }) };
}).filter(Boolean);
}
function renderIssueSpotlight(index){
var mount = document.getElementById("dp-issue-spotlight");
if (!mount || mount.getAttribute("data-issue-ready")) return;
var posts = (index && Array.isArray(index.posts)) ? index.posts : [];
var issues = (index && Array.isArray(index.issues) && index.issues.length) ? index.issues : buildClientIssues(posts);
if (!issues.length) return;
var activeBayCats = {};
document.querySelectorAll("#after-blog [data-label]").forEach(function(el){
var lb = (el.getAttribute("data-label") || "").trim();
if (lb) activeBayCats[lb] = true;
});
var distinctIssues = issues.filter(function(x){ return !activeBayCats[x.category]; });
var pool = distinctIssues.length ? distinctIssues : issues;
var wk = Math.floor(Date.now() / (7 * 86400000));
var iss = pool[wk % pool.length];
mount.setAttribute("data-issue-ready", "1");
var cImgs = (Array.isArray(iss.coverImgs) && iss.coverImgs.length) ? iss.coverImgs.slice(0, 3) : (iss.items || []).map(function(it){
var mp = posts.find(function(x){ return normUrl(x.url) === normUrl(it.url); });
return mp && mp.img ? mp.img : "";
}).filter(Boolean).slice(0, 3);
var colCls = cImgs.length === 1 ? " is-one" : (cImgs.length === 2 ? " is-two" : "");
var numBn = toBn(iss.num < 10 ? "0" + iss.num : iss.num);
var numLbl = "সংখ্যা " + numBn;
var quillSvg = "<svg class='dp-spread-crest' aria-hidden='true' viewBox='0 0 44 44'><path d='M8 34c7-2 13-8 20-18 4-6 8-9 10-9-1 4-4 10-9 16-5 6-11 10-17 11l-4 3v-3z' fill='none' stroke='currentColor' stroke-width='1.7' stroke-linejoin='round'/><path d='M12 31L29 14M6 37h28' fill='none' stroke='currentColor' stroke-width='1.5' stroke-linecap='round'/></svg>";
var mastHtml = "<div class='dp-issue-mast'><div class='dp-issue-folio-box' aria-hidden='true'><span class='dp-issue-folio-lbl'>সংখ্যা</span><span class='dp-issue-folio-num'>" + esc(numBn) + "</span></div><div class='dp-spread-meta-col'><p class='dp-spread-eyebrow'>চলতি প্রত্নালাপ সংখ্যা · মুদ্রিত ডসিয়ার</p><p class='dp-spread-sub'>প্রায় " + toBn(iss.totalMins || 25) + " মিনিট পাঠ · " + toBn((iss.items || []).length) + "টি প্রামাণ্য প্রবন্ধ</p></div>" + quillSvg + "</div>";
var collageHtml = cImgs.length ? ("<div class='dp-issue-collage" + colCls + "' aria-hidden='true'>" +
cImgs.map(function(u){ return "<img src='" + esc(optImg(u, 360, 220)) + "' alt='' width='220' height='152' loading='lazy' decoding='async'/>"; }).join("") +
"<span class='dp-issue-seal'>" + esc(numLbl) + "</span><span class='dp-issue-seal-meta'>সংগ্রহ সংখ্যা · প্রত্নালাপ</span></div>") : "";
mount.innerHTML = mastHtml + collageHtml + "<div class='dp-issue-card-inner'><div>" +
"<h2 class='dp-issue-title'>" + esc(iss.title) + "</h2>" +
(iss.subtitle ? "<p class='dp-issue-desc'>" + esc(iss.subtitle) + "</p>" : "") +
"<div class='dp-spread-list-lbl'>এই সংখ্যার নির্বাচিত সূচী</div>" +
"<ul class='dp-issue-list'>" + (iss.items || []).slice(0, 3).map(function(it, ii){ return "<li><a href='" + esc(safeUrl(it.url)) + "'><span class='dp-toc-folio-idx'>০" + toBn(ii + 1) + "</span><span class='dp-toc-folio-txt'>" + esc(it.title) + "</span><span aria-hidden='true'>&#8594;</span></a></li>"; }).join("") + "</ul></div>" +
"<div class='dp-issue-foot'><span class='dp-hp-meta'>" + toBn((iss.items || []).length) + "টি বাছাইকৃত প্রবন্ধ</span><a class='dp-otd-cta' href='/p/paths.html'>সব প্রত্নালাপ সংখ্যা &#8594;</a></div></div>";
mount.hidden = false;
}
function hydrateCover20(index, fallbackPosts){
if (!document.body.classList.contains("is-home")) return;
var posts = (index && Array.isArray(index.posts) && index.posts.length) ? index.posts : (Array.isArray(fallbackPosts) ? fallbackPosts : []);
var cntEl = document.getElementById("dp-masthead-count");
if (cntEl && posts.length >= 20) cntEl.textContent = toBn(posts.length) + "+ প্রামাণ্য নথি";
var pStatEl = document.getElementById("dp-poster-stats");
if (pStatEl && posts.length >= 20) {
var uPpl = {};
posts.forEach(function(po){ (po.people || []).forEach(function(nm){ if (nm) uPpl[nm] = 1; }); });
var pplN = Object.keys(uPpl).length;
pStatEl.textContent = toBn(posts.length) + "+ প্রামাণ্য নথি" + (pplN ? " · " + toBn(pplN) + " ব্যক্তিত্ব" : "") + " · ৯ বিভাগ";
}
var byNorm = {};
posts.forEach(function(p){ if (p && p.url) byNorm[normUrl(p.url)] = p; });
var charMap = {};
DP_ADDA_CHARS.forEach(function(c){ charMap[c.name] = c; });
var leadCard = document.getElementById("dp-cover-lead-card");
var leadMedia = document.getElementById("dp-cover-lead-media");
if (leadMedia && !leadMedia.getAttribute("data-matte-checked")) {
var lImg = leadMedia.querySelector("img");
var applyMatte = function(){
if (!lImg || leadMedia.classList.contains("is-matte-portrait")) return;
var src = lImg.currentSrc || lImg.getAttribute("src") || "";
var isHintPortrait = /portrait/i.test(src) || (lImg.naturalHeight > 0 && lImg.naturalHeight > lImg.naturalWidth * 0.92);
if (!isHintPortrait) return;
leadMedia.setAttribute("data-matte-checked", "1");
leadMedia.classList.add("is-matte-portrait");
var fr = document.createElement("span");
fr.className = "dp-matte-frame";
lImg.parentNode.insertBefore(fr, lImg);
fr.appendChild(lImg);
};
if (lImg) {
if (lImg.complete && lImg.naturalWidth > 0) applyMatte();
else lImg.addEventListener("load", applyMatte, { once: true });
}
}
var qsTxt = document.getElementById("dp-cqs-text"), qsBy = document.getElementById("dp-cqs-by");
if (qsTxt && index && Array.isArray(index.quotes) && index.quotes.length) {
var dayIdx = Math.floor(Date.now() / 86400000) % index.quotes.length;
var qObj = index.quotes[dayIdx];
if (qObj && (qObj.text || qObj.q)) {
qsTxt.textContent = "“" + trimText(String(qObj.text || qObj.q), 140) + "”";
if (qsBy) qsBy.textContent = "— " + String(qObj.author || qObj.cite || qObj.by || "প্রত্নালাপ আর্কাইভ").replace(/^[\s—–-]+/, "");
}
}
var wtEl = document.getElementById("dp-cws-term"), wdEl = document.getElementById("dp-cws-def");
if (wtEl && index && Array.isArray(index.glossary) && index.glossary.length) {
var gIdx = Math.floor(Date.now() / 86400000) % index.glossary.length;
var gObj = index.glossary[gIdx];
if (gObj && gObj.term) { wtEl.textContent = gObj.term; if (wdEl && gObj.definition) wdEl.textContent = gObj.definition; }
}
var lp = document.getElementById("dp-ld-posts"), lg = document.getElementById("dp-ld-gloss"), lq = document.getElementById("dp-ld-quotes");
if (index) {
if (lp && Array.isArray(index.posts)) lp.textContent = toBn(index.posts.length);
if (lg && Array.isArray(index.glossary)) lg.textContent = toBn(index.glossary.length);
if (lq && Array.isArray(index.quotes)) lq.textContent = toBn(index.quotes.length);
}
var cfgL = getCfg();
if (isOff(cfgL, "cover_quote_slip_enable")) { var _qs = document.getElementById("dp-cover-quote-slip"); if (_qs) _qs.hidden = true; }
if (isOff(cfgL, "cover_word_slip_enable"))  { var _ws = document.getElementById("dp-cover-word-slip"); if (_ws) _ws.hidden = true; }
if (isOff(cfgL, "cover_ledger_enable"))     { var _lg = document.getElementById("dp-cover-ledger"); if (_lg) _lg.hidden = true; }
if (isOff(cfgL, "postcard_enable"))         { var _pb = document.getElementById("dp-postcard-open"); if (_pb) _pb.hidden = true; }
var subWrap = document.getElementById("dp-cover-substrip-wrap"), subStrip = document.getElementById("dp-cover-substrip");
if (subWrap && isOff(cfgL, "cover_substrip_enable")) { subWrap.hidden = true; }
else if (subStrip && posts.length) {
var exist = subStrip.querySelectorAll(".dp-cover-mini").length;
if (exist < 3) {
var usedU = {};
document.querySelectorAll(".dp-cover-spread [data-cover-url]").forEach(function(el){
var u = normUrl(el.getAttribute("data-cover-url") || ""); if (u) usedU[u] = true;
});
var extra = posts.filter(function(p){ return p && p.url && !usedU[normUrl(p.url)]; }).slice(0, 3 - exist);
extra.forEach(function(ep, ei){
var nIdx = exist + ei + 4;
var bnN = "০" + toBn(nIdx);
var eCat = (ep.labels && ep.labels[0]) || "প্রত্নালাপ";
var eImg = postImage(ep);
var a = document.createElement("a");
a.className = "dp-cover-mini";
a.setAttribute("data-cover-url", safeUrl(ep.url));
a.href = safeUrl(ep.url);
a.innerHTML = "<span class='dp-cover-mini-thumb'><span class='dp-cover-mini-idx'>" + esc(bnN) + "</span>" + (eImg ? "<img src='" + esc(optImg(eImg, 160, 120)) + "' alt='' width='64' height='52' loading='lazy' decoding='async'/>" : "<span class='thumb-placeholder d-block w-100 h-100' aria-hidden='true'></span>") + "</span><span class='dp-cover-mini-body'><span class='dp-cover-mini-cat'>" + esc(eCat) + "</span><span class='dp-cover-mini-title'>" + esc(ep.title) + "</span></span>";
subStrip.appendChild(a);
});
}
if (subWrap) subWrap.hidden = !subStrip.querySelectorAll(".dp-cover-mini").length;
}
if (leadCard) {
var lPost = byNorm[normUrl(leadCard.getAttribute("data-cover-url") || "")];
if (lPost) {
var stEl = document.getElementById("dp-cover-lead-stats");
if (stEl) {
var mins = Math.max(2, Math.ceil((lPost.wordCount || 1500) / 180));
var sCnt = (lPost.sources || []).length;
stEl.textContent = "প্রায় " + toBn(mins) + " মিনিট" + (sCnt ? " · " + toBn(sCnt) + "টি সূত্র" : "");
}
var lYr = leadCard.querySelector("[data-cover-year]");
if (lYr && lPost.eventStart != null) lYr.textContent = fmtBnYear(lPost.eventStart);
var dlgEl = document.getElementById("dp-cover-dialogue");
if (dlgEl && Array.isArray(lPost.addaTeaser) && lPost.addaTeaser.length) {
dlgEl.innerHTML = "<span class='dp-cover-dlg-kicker'>আড্ডার টেবিলে এই গল্পের ঝলক</span>" +
lPost.addaTeaser.slice(0, 2).map(function(turn){
var ch = charMap[turn.s] || DP_ADDA_CHARS[0];
return "<div class='dp-cover-dlg-line'><img src='" + esc(ch.img) + "' alt='' width='23' height='23' loading='lazy' decoding='async'/><div><strong>" + esc(turn.s) + ":</strong> “" + esc(turn.t) + "”</div></div>";
}).join("");
}
}
}
document.querySelectorAll(".dp-cover-side[data-cover-url]").forEach(function(sc){
var sp = byNorm[normUrl(sc.getAttribute("data-cover-url") || "")];
var yEl = sc.querySelector("[data-cover-year]");
if (sp && yEl && sp.eventStart != null) yEl.textContent = fmtBnYear(sp.eventStart);
});
var dd = document.getElementById("dp-daily-debate");
if (dd) {
var claimsPool = [];
posts.forEach(function(p){
if (!p || !Array.isArray(p.claims) || !p.claims.length) return;
p.claims.forEach(function(cl){
if (!cl || !cl.claim || !cl.verdict) return;
var dc = decodeCfgEnt(cl.claim).trim(), dv = decodeCfgEnt(cl.verdict).trim();
if (dc.length >= 28 && dv.length >= 28) {
claimsPool.push({ claim: dc, verdict: dv, title: p.title, url: p.url });
}
});
});
if (claimsPool.length) {
dd._claimsPool = claimsPool;
if (typeof dd._ddIdx !== "number") {
var dayNum = Math.floor(Date.now() / 86400000);
dd._ddIdx = dayNum % claimsPool.length;
}
var renderDd = function(){
var cur = dd._claimsPool[dd._ddIdx % dd._claimsPool.length];
if (!cur) return;
var cEl = dd.querySelector("[data-dd-claim]"), vEl = dd.querySelector("[data-dd-verdict]"), lEl = dd.querySelector("[data-dd-link]"), fEl = dd.querySelector("[data-dd-flip]");
if (cEl) cEl.textContent = "“" + trimText(cur.claim, 125) + "”";
if (vEl) { vEl.innerHTML = "<strong>✓ প্রামাণ্য বাস্তবতা:</strong>" + esc(trimText(cur.verdict, 195)); vEl.hidden = true; }
if (lEl) { lEl.setAttribute("href", safeUrl(cur.url)); lEl.setAttribute("aria-label", "মূল গল্প পড়ুন: " + cur.title); }
if (fEl) { fEl.setAttribute("aria-expanded", "false"); fEl.textContent = "শাহিনের প্রমাণ দেখুন ↻"; }
};
dd._renderDd = renderDd;
renderDd();
}
if (!dd._ddBound) {
dd._ddBound = true;
dd.addEventListener("click", function(ev){
var fb = ev.target.closest("[data-dd-flip]");
if (fb) {
var vEl = dd.querySelector("[data-dd-verdict]");
if (!vEl) return;
var open = vEl.hidden;
vEl.hidden = !open;
fb.setAttribute("aria-expanded", open ? "true" : "false");
fb.textContent = open ? "প্রমাণ লুকান" : "শাহিনের প্রমাণ দেখুন ↻";
return;
}
if (ev.target.closest("[data-dd-next]") && dd._claimsPool && dd._claimsPool.length > 1) {
dd._ddIdx = (dd._ddIdx + 1) % dd._claimsPool.length;
if (dd._renderDd) dd._renderDd();
}
});
}
}
}
function initMoodStoryPicker(index, fallbackPosts){
var bar = document.getElementById("dp-mood-picker"), shelf = document.getElementById("dp-mood-shelf");
if (!bar || !shelf) return;
var pool = (index && Array.isArray(index.posts) && index.posts.length) ? index.posts : (Array.isArray(fallbackPosts) ? fallbackPosts : []);
if (!pool.length) return;
bar._pool = pool;
if (bar._moodBound) return;
bar._moodBound = true;
var HOSTS = {
deep: { name: "নিরব", title: "নিরবের টেবিল · গভীর ইতিহাস ও দীর্ঘপাঠ", voice: "“চায়ের কাপটা নিয়ে বসো — ইতিহাসের গভীরে ঢোকার সেরা ৩টি দীর্ঘ প্রবন্ধ।”" },
fact: { name: "শাহিন", title: "শাহিনের টেবিল · ফ্যাক্ট-চেক ও প্রামাণ্য বিতর্ক", voice: "“প্রচলিত গল্পে বিশ্বাস কোরো না — এই ৩টি নথির প্রমাণ নিজের চোখে দেখো।”" },
quick: { name: "মোহন", title: "মোহনের টেবিল · ৫ মিনিটের চমকপ্রদ গল্প", voice: "“হাতে সময় কম? এক কাপ চায়ের ফাঁকেই শেষ হবে এমন ৩টি দারুণ গল্প।”" },
books: { name: "ইলিয়াস", title: "ইলিয়াসের টেবিল · প্রামাণ্য উৎস ও পুঁথি", voice: "“মূল দলিল আর বইয়ের সূত্র ধরে যাচাই করা ৩টি সমৃদ্ধ প্রতিবেদন।”" },
light: { name: "জহির", title: "জহিরের টেবিল · হালকা মেজাজের কৌতূহল", voice: "“কঠিন প্রশ্নটা সহজ করে তুললে ইতিহাস কেমন মজার হয়, দেখো!”" },
bangladesh: { name: "জিসান", title: "জিসানের টেবিল · অজানা বাংলাদেশের অধ্যায়", voice: "“বাংলার মাটি, স্থাপত্য আর মানুষের চাপা পড়া ৩টি অচেনা ইতিহাস।”" },
mystery: { name: "হাসান", title: "হাসানের টেবিল · অমীমাংসিত রহস্যের ফাইল", voice: "“যার পুরো উত্তর আজও মেলেনি — ভাবিয়ে তোলার মতো ৩টি রহস্যময় নথি।”" }
};
var charMap = {};
DP_ADDA_CHARS.forEach(function(c){ charMap[c.name] = c; });
bar.addEventListener("click", function(ev){
var curPool = bar._pool || [];
if (!curPool.length) return;
var btn = ev.target.closest("[data-dp-mood]"); if (!btn) return;
var mood = btn.getAttribute("data-dp-mood");
if (mood === "random") {
var readMap = {};
store.getHistory().forEach(function(h){ if (h && h.norm) readMap[h.norm] = true; });
var fresh = curPool.filter(function(p){ return p && p.url && !readMap[normUrl(p.url)]; });
var pickPool = fresh.length ? fresh : curPool;
var chosen = pickPool[Math.floor(Math.random() * pickPool.length)];
if (chosen && chosen.url) window.location.href = safeUrl(chosen.url);
return;
}
var wasOn = btn.getAttribute("aria-pressed") === "true";
bar.querySelectorAll("[data-dp-mood]").forEach(function(x){ x.setAttribute("aria-pressed", "false"); });
if (wasOn) { shelf.hidden = true; return; }
btn.setAttribute("aria-pressed", "true");
var list = [];
if (mood === "quick") {
list = curPool.filter(function(p){ return (p.wordCount || 1500) >= 400; }).sort(function(a, b){ return (a.wordCount || 1500) - (b.wordCount || 1500); }).slice(0, 3);
} else if (mood === "deep") {
list = curPool.slice().sort(function(a, b){
var sa = (a.wordCount || 0) + ((a.speakers && a.speakers["নিরব"]) ? 400 : 0);
var sb = (b.wordCount || 0) + ((b.speakers && b.speakers["নিরব"]) ? 400 : 0);
return sb - sa;
}).slice(0, 3);
} else if (mood === "fact") {
list = curPool.filter(function(p){ return Array.isArray(p.claims) && p.claims.length > 0; }).sort(function(a, b){ return ((b.sources || []).length + (b.claims || []).length * 2) - ((a.sources || []).length + (a.claims || []).length * 2); }).slice(0, 3);
} else if (mood === "books") {
list = curPool.slice().sort(function(a, b){ return (b.sources || []).length - (a.sources || []).length; }).slice(0, 3);
} else if (mood === "light") {
list = curPool.slice().sort(function(a, b){ return ((b.addaTeaser || []).length * 400 + ((b.speakers && b.speakers["জহির"]) ? 800 : 0) - Math.abs((b.wordCount || 1500) - 1300) * 0.2) - ((a.addaTeaser || []).length * 400 + ((a.speakers && a.speakers["জহির"]) ? 800 : 0) - Math.abs((a.wordCount || 1500) - 1300) * 0.2); }).slice(0, 3);
} else if (mood === "mystery") {
list = curPool.filter(function(p){ return (p.labels || []).indexOf("রহস্য ও অমীমাংসিত ঘটনা") > -1; }).slice(0, 3);
} else if (mood === "bangladesh") {
list = curPool.filter(function(p){ return (p.labels || []).indexOf("অজানা বাংলাদেশ") > -1; }).slice(0, 3);
}
if (!list.length) list = curPool.slice(0, 3);
var host = HOSTS[mood] || HOSTS.deep;
var ch = charMap[host.name] || DP_ADDA_CHARS[0];
shelf.innerHTML = "<div class='dp-mood-shelf-head'><div class='dp-mood-shelf-host'><img src='" + esc(ch.img) + "' alt='' width='34' height='34' loading='lazy'/><div><h3 class='dp-mood-shelf-title'>" + esc(host.title) + "</h3><p class='dp-mood-shelf-voice'>" + esc(host.voice) + "</p></div></div><button type='button' class='dp-hp-chip' data-dp-mood-close>বন্ধ করুন ✕</button></div>" +
"<div class='dp-mood-grid'>" + list.map(function(p){
var mins = Math.max(2, Math.ceil((p.wordCount || 1400) / 180));
var cat = (p.labels && p.labels[0]) || "প্রত্নালাপ";
return "<a class='dp-mood-card' href='" + esc(safeUrl(p.url)) + "'><span class='dp-mood-card-meta'>" + esc(cat) + " · প্রায় " + toBn(mins) + " মিনিট</span><h4 class='dp-mood-card-title'>" + esc(p.title) + "</h4>" + (p.summary ? "<p class='dp-mood-card-sum'>" + esc(trimText(p.summary, 118)) + "</p>" : "") + "</a>";
}).join("") + "</div>";
shelf.hidden = false;
});
shelf.addEventListener("click", function(ev){
if (ev.target.closest("[data-dp-mood-close]")) {
shelf.hidden = true;
bar.querySelectorAll("[data-dp-mood]").forEach(function(x){ x.setAttribute("aria-pressed", "false"); });
}
});
}
function initHomeOffline(cfg, index){
if (!document.body.classList.contains("is-home")) return;
var posts = (index && index.posts) || [];
if (posts.length && DP.hydrateCatStripImages) DP.hydrateCatStripImages(posts, true);
if (posts.length && DP.cleanExcerpts) DP.cleanExcerpts(document, posts);
hydrateCover20(index, posts);
renderIssueSpotlight(index);
initMoodStoryPicker(index, posts);
var minPosts = cfgInt(cfg, "hub_min_posts", 3, 1, 50);
var erasMount = document.getElementById("dp-hub-eras-home");
if (erasMount && isOn(cfg, "home_eras_enable")) {
var groups = groupByEntity(posts, "era").filter(function(g){ return g.posts.length >= minPosts; });
if (hubGate(erasMount, cfg, "home_eras_enable", 1, groups.length)) {
erasMount.querySelector("[data-dp-hub-grid]").innerHTML = entityCardsHtml(groups, "যুগ:", 1);
var strip = document.getElementById("dp-cat-strip");
if (strip && strip.parentNode) strip.parentNode.insertBefore(erasMount, strip.nextSibling);
}
}
var showMount = document.getElementById("dp-hub-showcase");
if (showMount && isOn(cfg, "home_showcase_enable")) {
var series = groupByEntity(posts, "series").filter(function(g){ return g.posts.length >= 1; });
var colls = (index && Array.isArray(index.collections)) ? index.collections : [];
if (hubGate(showMount, cfg, "home_showcase_enable", 1, series.length + colls.length)) {
showMount.querySelector("[data-dp-hub-grid]").innerHTML =
entityCardsHtml(series, "সিরিজ:", 1) + colls.filter(function(c){ return c && c.title; })
.map(function(c){ return "<article class='dp-hub-card'><span class='dp-entity-name'>" + esc(c.title) + "</span></article>"; }).join("");
}
}
var pm = document.getElementById("dp-photo-moment");
if (pm && isOn(cfg, "photo_moment_enable") && cfg.photo_moment_img && cfg.photo_moment_caption &&
safeUrl(cfg.photo_moment_img) !== "#" && safeUrl(cfg.photo_moment_url || "#") !== "#") {
var pmImg = pm.querySelector("[data-dp-pm-img]");
pmImg.src = optImg(cfg.photo_moment_img, 1200, 675);
pmImg.alt = cfg.photo_moment_caption;
pm.querySelector("[data-dp-pm-caption]").textContent = cfg.photo_moment_caption;
pm.querySelector("[data-dp-pm-link]").href = safeUrl(cfg.photo_moment_url);
pm.hidden = false;
}
var picksMount = document.getElementById("dp-picks-home");
if (picksMount && isOn(cfg, "home_picks_enable") && typeof fetch === "function") {
fetchFeed("#picks", cfgInt(cfg, "picks_count", 7, 1, 20)).then(function(r){
var list = (r && r.posts) || [];
if (!list.length) { picksMount.hidden = true; return; }
picksMount.querySelector("[data-dp-hub-title]").textContent = "সম্পাদকের বাছাই";
picksMount.querySelector("[data-dp-hub-grid]").innerHTML = list.map(function(p){ return postCardHtml(p); }).join("");
picksMount.hidden = false;
}).catch(function(){ picksMount.hidden = true; });
}
var contMount = document.getElementById("dp-continue-home");
if (contMount && isOn(cfg, "home_continue_enable")) {
var hist = store.getHistory().filter(function(i){ return i.pct >= 5; }).slice(0, 4);
if (hubGate(contMount, cfg, "home_continue_enable", 1, hist.length)) {
contMount.querySelector("[data-dp-continue-grid]").innerHTML = hist.map(function(i){
var pct = Math.max(0, Math.min(100, Number(i.pct) || 0));
return postCardHtml({ title: i.title, url: i.url, img: i.img },
"<p>" + toBn(pct) + "% পড়া হয়েছে</p>");
}).join("");
}
}
var followMount = document.getElementById("dp-catfollow-home");
if (followMount && isOn(cfg, "cat_follow_enable")) {
var cats = Object.keys(getLabelDescs());
if (hubGate(followMount, cfg, "cat_follow_enable", 1, cats.length)) {
var followed = getFollowedCats();
followMount.querySelector("[data-dp-hub-grid]").innerHTML =
"<div class='dp-catfollow-row'>" + cats.map(function(c){
return "<button type='button' class='dp-meta-chip' data-dp-follow-cat='" + esc(c) +
"' aria-pressed='" + (followed.indexOf(c) > -1 ? "true" : "false") + "'>" + esc(c) + "</button>";
}).join("") + "</div><p class='dp-hub-note'>পছন্দ ডিভাইসেই থাকে।</p>";
followMount.addEventListener("click", function(ev){
var b = ev.target.closest("[data-dp-follow-cat]"); if (!b) return;
var c = b.getAttribute("data-dp-follow-cat"), list = getFollowedCats();
var i = list.indexOf(c);
if (i > -1) list.splice(i, 1); else list.push(c);
if (setFollowedCats(list)) b.setAttribute("aria-pressed", i > -1 ? "false" : "true");
});
}
}
var persMount = document.getElementById("dp-personal-home");
if (persMount && isOn(cfg, "personal_suggest_enable") && typeof fetch === "function") {
var followedCats = getFollowedCats();
var histCats = {};
store.getHistory().forEach(function(i){ if (i.cat) histCats[i.cat] = (histCats[i.cat] || 0) + 1; });
var topCat = followedCats[0] || Object.keys(histCats).sort(function(a, b){ return histCats[b] - histCats[a]; })[0];
if (topCat) fetchFeed(topCat, 6).then(function(r){
var read = {};
store.getHistory().forEach(function(i){ read[i.norm] = true; });
var list = ((r && r.posts) || []).filter(function(p){ return !read[p.norm]; });
if (!hubGate(persMount, cfg, "personal_suggest_enable", 1, list.length)) return;
persMount.querySelector("[data-dp-hub-grid]").innerHTML = list.map(function(p){ return postCardHtml(p); }).join("") +
"<p class='dp-hub-note'>আপনার জন্য — ডিভাইসেই হিসাব হয়, সার্ভারে নয়।</p>";
}).catch(function(){ persMount.hidden = true; });
}
var quizMount = document.getElementById("dp-quiz-daily-home");
if (quizMount && isOn(cfg, "quiz_hub_enable")) renderHub("quiz", quizMount, cfg, index);
var surprise = document.getElementById("dp-surprise-home");
if (surprise && isOn(cfg, "surprise_enable")) {
surprise.hidden = false;
var btn = surprise.querySelector("[data-dp-surprise-go]");
if (btn) btn.addEventListener("click", function(){
var sel = surprise.querySelector("[data-dp-surprise-cat]");
var cat = sel ? sel.value : "";
fetchFeed(cat, 1).then(function(r){
var total = Math.max(1, (r && r.totalResults) || 1);
var start = 1 + Math.floor(Math.random() * total);
return fetchFeed(cat, 1, { startIndex: start });
}).then(function(r){
var p = r && r.posts && r.posts[0];
if (p) window.location.href = safeUrl(p.url);
else toast("গল্প পাওয়া যায়নি — আবার চেষ্টা করুন।");
}).catch(function(){ toast("গল্প লোড হয়নি — আবার চেষ্টা করুন।"); });
});
var selEl = surprise.querySelector("[data-dp-surprise-cat]");
if (selEl) selEl.innerHTML = "<option value=''>সব বিভাগ</option>" +
Object.keys(getLabelDescs()).map(function(c){
return "<option value='" + esc(c) + "'>" + esc(c) + "</option>"; }).join("");
}
var centuryMount = document.getElementById("dp-century-home");
if (centuryMount && isOn(cfg, "century_browse_enable")) {
var dated = posts.filter(function(p){ return p.eventStart != null; });
if (hubGate(centuryMount, cfg, "century_browse_enable", minPosts, dated.length)) {
var byCentury = {};
dated.forEach(function(p){
var c = Math.floor((p.eventStart - 1) / 100) + 1;
(byCentury[c] = byCentury[c] || []).push(p);
});
centuryMount.querySelector("[data-dp-hub-grid]").innerHTML =
Object.keys(byCentury).sort(function(a, b){ return a - b; }).map(function(c){
var label = Number(c) < 1 ? "খ্রিস্টপূর্ব " + toBn(1 - Number(c)) + " শতাব্দী" : toBn(c) + " শতাব্দী";
return "<article class='dp-hub-card'><span class='dp-entity-name'>" + esc(label) + "</span>" +
"<span class='dp-entity-count'>" + toBn(byCentury[c].length) + "টি গল্প</span>" +
byCentury[c].slice(0, 3).map(function(p){
return "<br/><a href='" + esc(safeUrl(p.url)) + "'>" + esc(p.title) + "</a>"; }).join("") + "</article>";
}).join("");
}
}
}
function renderMetaChips(cfg, labels, meta){
var box = document.getElementById("dp-meta-chips");
if (!box || isOff(cfg, "meta_chips_enable")) return;
var s = splitLabels(labels);
var people = s.people.length ? s.people : ((meta && meta.people) || []);
var places = s.places.length ? s.places
: ((meta && meta.places) || []).map(function(p){ return p.name; });
var eras = s.era.length ? s.era : ((meta && meta.era) ? [meta.era] : []);
var chips = eras.map(function(n){ return { n: n, k: "যুগ:" }; })
.concat(people.map(function(n){ return { n: n, k: "ব্যক্তি:" }; }))
.concat(places.map(function(n){ return { n: n, k: "স্থান:" }; }));
if (!chips.length) return;
box.innerHTML = chips.map(function(c){
return "<a class='dp-meta-chip' href='" + esc(safeUrl(labelHref(c.k + c.n))) + "'>" + esc(c.n) + "</a>";
}).join("");
box.hidden = false;
}
DP.getVerifiedSources = function(body, meta){
var root = body || document.getElementById("post-body");
var srcBox = root ? root.querySelector(".dp-sources-v2, .dp-hist-citation") : null;
var domLis = root ? Array.prototype.slice.call(root.querySelectorAll(".dp-sources-v2 li, .dp-hist-citation li")) : [];
var metaSrcs = (meta && Array.isArray(meta.sources)) ? meta.sources : [];
var total = Math.max(domLis.length, metaSrcs.length);
var by = { primary: 0, official: 0, archive: 0, secondary: 0, web: 0 };
metaSrcs.forEach(function(s){
var tp = (s && typeof s === "object" && s.type) ? s.type : "secondary";
if (by.hasOwnProperty(tp)) by[tp]++; else by.secondary++;
});
if (domLis.length > metaSrcs.length) {
by.secondary += (domLis.length - metaSrcs.length);
}
var evLevel = "";
if (meta && meta.evidenceLevel === "primary") evLevel = "প্রাথমিক সূত্র";
else if (meta && meta.evidenceLevel === "secondary") evLevel = "দ্বিতীয়ক প্রামাণ্য সূত্র";
return { total: total, by: by, evLevel: evLevel, srcBox: srcBox };
};
function renderEvidenceBox(cfg, meta, labels){
var box = document.getElementById("dp-evidence-box");
if (!box || isOff(cfg, "evidence_box_enable")) return;
var info = DP.getVerifiedSources(document.getElementById("post-body"), meta);
if (!info.total) return;
var evBody = box.querySelector("[data-dp-ev-body]");
var by = info.by;
var isMystery = (labels || []).some(function(l){ return /রহস্য|অমীমাংসিত/.test(l); });
var hasDebate = (meta && Array.isArray(meta.claims) ? meta.claims : []).some(function(c){ return /মতভেদ|বিতর্ক|তর্ক|অনুমান/.test((c.claim || "") + " " + (c.verdict || "")); });
var tier = isMystery ? "mystery" : (hasDebate ? "debated" : "verified");
var meterEl = box.querySelector("[data-dp-ev-meter]");
if (meterEl) {
meterEl.innerHTML = "<div class='dp-ev-scale' role='list'>" +
"<div class='dp-ev-step" + (tier === "verified" ? " is-active" : "") + "' data-ev-tier='verified' role='listitem'>● প্রামাণ্য নথি ও ঐকমত্য</div>" +
"<div class='dp-ev-step" + (tier === "debated" ? " is-active" : "") + "' data-ev-tier='debated' role='listitem'>◐ তথ্যগত মতভেদ / বিতর্কিত</div>" +
"<div class='dp-ev-step" + (tier === "mystery" ? " is-active" : "") + "' data-ev-tier='mystery' role='listitem'>○ অমীমাংসিত রহস্য</div>" +
"</div>";
}
var pills = [];
if (by.primary + by.official > 0) pills.push("প্রাথমিক / দাপ্তরিক: " + toBn(by.primary + by.official));
if (by.archive > 0) pills.push("আর্কাইভ নথি: " + toBn(by.archive));
if (by.secondary + by.web > 0) pills.push("মাধ্যমিক ও গবেষণা: " + toBn(by.secondary + by.web));
var txtEl = box.querySelector("[data-dp-ev-text]");
if (txtEl) {
txtEl.innerHTML = "মোট <strong>" + toBn(info.total) + "টি</strong> যাচাইকৃত সূত্র ব্যবহৃত হয়েছে।" +
(pills.length ? "<div class='dp-ev-pills'>" + pills.map(function(p){ return "<span class='dp-ev-pill'>" + esc(p) + "</span>"; }).join("") + "</div>" : "");
}
if (evBody) evBody.hidden = false;
box.hidden = false;
}
function initPostMiniAtlas(cfg, index, meta){
var mount = document.getElementById("dp-mini-atlas-mount");
if (!mount || isOff(cfg, "map_enable") || !meta) return;
var here = normUrl(window.location.href);
var idxPost = (index && Array.isArray(index.posts)) ? index.posts.filter(function(p){ return normUrl(p.url) === here; })[0] : null;
var rawPlaces = (idxPost && Array.isArray(idxPost.places) && idxPost.places.length) ? idxPost.places : (meta.places || []);
var mapped = rawPlaces.filter(function(pl){ return pl && pl.lat != null && pl.lng != null && isFinite(pl.lat) && isFinite(pl.lng); });
if (!mapped.length) return;
function toSvgXY(lat, lng){ return [((lng + 180) / 360) * 360, ((90 - lat) / 180) * 180]; }
var dots = mapped.map(function(pl){
var xy = toSvgXY(pl.lat, pl.lng);
return "<circle cx='" + xy[0].toFixed(1) + "' cy='" + xy[1].toFixed(1) + "' r='8' fill='var(--dp-accent)' opacity='.22'/>" +
"<circle cx='" + xy[0].toFixed(1) + "' cy='" + xy[1].toFixed(1) + "' r='4' fill='var(--dp-accent)' stroke='#fff' stroke-width='1.4'/>";
}).join("");
var gridLines = "<g stroke='var(--dp-border)' stroke-width='.5' opacity='.75' fill='none'>" +
"<line x1='0' y1='45' x2='360' y2='45' stroke-dasharray='2 3'/><line x1='0' y1='90' x2='360' y2='90' stroke-dasharray='4 2' stroke-opacity='.9'/>" +
"<line x1='0' y1='135' x2='360' y2='135' stroke-dasharray='2 3'/><line x1='90' y1='0' x2='90' y2='180' stroke-dasharray='2 3'/>" +
"<line x1='180' y1='0' x2='180' y2='180' stroke-dasharray='2 3'/><line x1='270' y1='0' x2='270' y2='180' stroke-dasharray='2 3'/></g>";
var continents = "<g fill='var(--dp-border-strong)' fill-opacity='.34' stroke='var(--dp-muted)' stroke-opacity='.32' stroke-width='.55' stroke-linejoin='round'>" +
"<path d='M16 24 L38 20 L62 24 L82 28 L96 36 L112 36 L118 46 L108 55 L98 62 L94 72 L86 76 L80 71 L74 79 L78 85 L84 89 L76 92 L67 84 L58 76 L54 67 L46 61 L37 52 L28 42 L18 35 Z'/>" +
"<path d='M124 10 L146 9 L152 19 L142 29 L131 31 L123 22 Z'/>" +
"<path d='M99 88 L113 89 L126 97 L142 106 L144 117 L136 128 L127 139 L118 152 L112 162 L106 160 L105 144 L103 128 L96 113 L94 98 Z'/>" +
"<path d='M167 45 L176 41 L182 35 L192 26 L205 24 L216 30 L214 40 L207 47 L200 52 L192 52 L188 57 L180 54 L173 56 L166 53 Z M168 35 L174 34 L175 41 L168 41 Z'/>" +
"<path d='M166 60 L182 57 L197 59 L211 63 L217 72 L226 78 L224 91 L217 104 L212 117 L204 131 L195 135 L188 124 L185 110 L179 97 L169 91 L161 81 L161 69 Z M223 111 L227 112 L226 125 L221 124 Z'/>" +
"<path d='M214 30 L238 23 L268 21 L300 24 L328 29 L336 37 L324 44 L315 52 L310 61 L300 69 L292 73 L286 80 L282 91 L276 88 L275 78 L269 73 L265 69 L258 76 L252 84 L246 76 L243 68 L236 65 L230 72 L222 76 L216 68 L211 60 L217 53 L209 47 Z'/>" +
"<path d='M316 49 L323 47 L325 56 L318 60 Z M282 95 L296 97 L308 100 L304 104 L288 101 Z M308 82 L314 84 L313 92 L307 90 Z'/>" +
"<path d='M292 114 L309 111 L324 114 L334 123 L334 135 L325 144 L314 143 L305 137 L294 137 L289 126 Z M342 141 L347 143 L344 154 L339 152 Z'/>" +
"</g>" +
"<g transform='translate(24,154)' stroke='var(--dp-muted)' stroke-width='.7' fill='none' opacity='.72'>" +
"<circle cx='0' cy='0' r='9'/><path d='M0 -12 L0 12 M-12 0 L12 0'/><polygon points='0,-10 2.4,-2 0,-4 -2.4,-2' fill='var(--dp-accent)' stroke='none'/>" +
"<text x='0' y='-13.5' text-anchor='middle' font-size='6' font-weight='700' fill='var(--dp-muted)' stroke='none'>উ</text>" +
"</g>";
var placeRows = mapped.slice(0, 4).map(function(pl){
var latStr = toBn(Math.abs(pl.lat).toFixed(2)) + "° " + (pl.lat >= 0 ? "উ." : "দ.");
var lngStr = toBn(Math.abs(pl.lng).toFixed(2)) + "° " + (pl.lng >= 0 ? "পূ." : "প.");
return "<div class='dp-mini-place-row'><strong>" + esc(pl.name) + (pl.modernName ? " (" + esc(pl.modernName) + ")" : "") + "</strong><span>স্থানাঙ্ক: " + latStr + ", " + lngStr + "</span></div>";
}).join("");
mount.innerHTML = "<section class='dp-mini-atlas' aria-label='এই গল্পের ভৌগোলিক অবস্থান'>" +
"<div class='dp-mini-atlas-head'><h3>এই গল্পের ভৌগোলিক প্রেক্ষাপট</h3><span class='dp-hp-badge'>" + toBn(mapped.length) + "টি স্থান চিহ্নিত</span></div>" +
"<div class='dp-mini-atlas-grid'><svg class='dp-mini-atlas-svg' viewBox='0 0 360 180' role='img' aria-label='গল্পের ভৌগোলিক অবস্থান'>" + gridLines + continents + dots + "</svg><div class='dp-mini-atlas-places'>" + placeRows + "</div></div>" +
"<div class='dp-mini-atlas-foot'><button type='button' class='dp-hub-btn' data-dp-open-mini-map>ইন্টারেক্টিভ ম্যাপ খুলুন</button><a class='dp-hub-btn dp-hub-btn-primary' href='/p/atlas.html'>পূর্ণ ঐতিহাসিক মানচিত্র &#8594;</a></div>" +
"<div class='dp-mini-atlas-live' hidden='hidden' data-dp-mini-live></div></section>";
var btn = mount.querySelector("[data-dp-open-mini-map]"), liveEl = mount.querySelector("[data-dp-mini-live]");
if (btn && liveEl) {
btn.addEventListener("click", function(){
liveEl.hidden = false;
btn.disabled = true; btn.textContent = "ম্যাপ লোড হয়েছে";
var pins = mapped.map(function(pl){ return { name: pl.name, modernName: pl.modernName || "", lat: pl.lat, lng: pl.lng, post: { title: document.title, url: location.href } }; });
loadLeafletLazy(cfg, liveEl, pins, {});
});
}
}
function initArticleOffline(cfg, index){
if (!document.body.classList.contains("is-single")) return;
var meta = parseDpMeta(document);
DP._dpMeta = meta;
var rawEl = document.getElementById("dp-raw-post-labels");
var labels = rawEl ? rawEl.textContent.split(",").map(function(s){ return s.trim(); }).filter(Boolean) : [];
renderMetaChips(cfg, labels, meta);
renderEvidenceBox(cfg, meta, labels);
initPostMiniAtlas(cfg, index, meta);
var report = document.querySelector(".dp-trust-bar a[href*='/p/contact.html?report=']");
if (report && cfg.corrections_url && safeUrl(cfg.corrections_url) !== "#") {
report.href = safeUrl(cfg.corrections_url);
}
var tc = document.getElementById("dp-time-context");
if (tc && !isOff(cfg, "time_context_enable") && meta && meta.eventStart != null && index) {
var years = cfgInt(cfg, "time_context_years", 60, 10, 500);
var here = normUrl(window.location.href);
var bdRe = /ঢাকা|বাংলা|কলকাতা|সিলেট|চট্টগ্রাম|কুষ্টিয়া|পাহাড়পুর|মহাস্থান|সোনারগাঁ|পানাম|ময়নামতি|বাগেরহাট|নরসিংদী|রৌমারী|ধনবাড়ী|চুরুলিয়া/;
var near = (index.posts || []).filter(function(p){
return p.eventStart != null && Math.abs(p.eventStart - meta.eventStart) <= years && normUrl(p.url) !== here;
}).sort(function(a, b){ return Math.abs(a.eventStart - meta.eventStart) - Math.abs(b.eventStart - meta.eventStart); });
if (near.length >= 2) {
var bdList = [], worldList = [];
near.forEach(function(p){
var isBd = (p.labels || []).indexOf("অজানা বাংলাদেশ") > -1 || (p.places || []).some(function(pl){ return bdRe.test(pl.name || ""); }) || bdRe.test(p.title || "");
if (isBd && bdList.length < 3) bdList.push(p);
else if (!isBd && worldList.length < 3) worldList.push(p);
});
function fmtDelta(y){
var d = y - meta.eventStart;
if (d === 0) return fmtBnYear(y) + " · একই বছরে";
return fmtBnYear(y) + " · " + toBn(Math.abs(d)) + (d > 0 ? " বছর পরে" : " বছর আগে");
}
function renderCol(title, arr){
if (!arr.length) return "";
return "<div class='dp-era-ctx-col'><h3>" + esc(title) + "</h3><ul class='dp-era-ctx-list'>" + arr.map(function(p){
return "<li class='dp-era-ctx-item'><a href='" + esc(safeUrl(p.url)) + "'><span>" + esc(p.title) + "</span><span class='dp-era-delta'>" + esc(fmtDelta(p.eventStart)) + "</span></a></li>";
}).join("") + "</ul></div>";
}
var colsHtml = renderCol("বাংলায় তখন", bdList) + renderCol("বিশ্বে তখন", worldList);
if (colsHtml) {
tc.querySelector("[data-dp-hub-grid]").innerHTML = "<div class='dp-era-ctx-cols'>" + colsHtml + "</div>";
tc.hidden = false;
}
}
}
if (isOn(cfg, "toc_progress_enable")) {
var tocMount = document.getElementById("dp-inline-toc-mount");
var heads = Array.prototype.slice.call(document.querySelectorAll("#post-body h2"));
if (tocMount && heads.length) {
var bar = document.createElement("p");
bar.className = "dp-hub-note"; bar.id = "dp-toc-progress";
bar.setAttribute("aria-live", "polite");
tocMount.appendChild(bar);
var words = (document.getElementById("post-body").textContent || "").trim().split(/\s+/).filter(Boolean).length;
function updToc(){
var current = heads[0], y = window.pageYOffset + 140;
heads.forEach(function(h){ if (h.getBoundingClientRect().top + window.pageYOffset <= y) current = h; });
var idx = heads.indexOf(current);
var remain = Math.max(1, Math.ceil(words * (1 - (idx + 1) / heads.length) / 180));
bar.textContent = "অধ্যায় " + toBn(idx + 1) + "/" + toBn(heads.length) + ": " +
current.textContent.trim() + " · আনুমানিক বাকি ~" + toBn(remain) + " মিনিট";
}
updToc();
var ticking = false;
window.addEventListener("scroll", function(){
if (ticking) return; ticking = true;
requestAnimationFrame(function(){ ticking = false; updToc(); });
}, { passive: true });
}
}
if (!isOff(cfg, "highlights_enable")) {
var pop = document.getElementById("dp-quote-pop");
if (pop && !pop.querySelector("[data-dp-hl-save]")) {
var hb = document.createElement("button");
hb.type = "button"; hb.setAttribute("data-dp-hl-save", "1");
hb.textContent = "নোটবুকে হাইলাইট";
hb.addEventListener("click", function(){
var text = String(window.getSelection() || "").trim();
var h1El = document.getElementById("dp-post-h1");
if (text && saveHighlight(window.location.href.split("#")[0], text, h1El ? h1El.textContent : document.title)) {
toast("নোটবুকে হাইলাইট সংরক্ষিত হয়েছে");
if (pop) pop.classList.remove("is-show");
}
});
pop.appendChild(hb);
}
restoreHighlights();
}
if (isOn(cfg, "glossary_tooltip_enable") && index && Array.isArray(index.glossary)) {
var byTerm = {}, addedGloss = false;
index.glossary.forEach(function(t){ if (t && t.term) byTerm[normBn(t.term)] = t.definition || ""; });
document.querySelectorAll("[data-glossary]").forEach(function(el){
var def = byTerm[normBn(el.getAttribute("data-glossary") || el.textContent)];
if (def && !el.getAttribute("data-tip")) {
el.classList.add("dp-glossary");
el.setAttribute("data-tip", def);
el.setAttribute("tabindex", "0");
addedGloss = true;
}
});
if (addedGloss && typeof DP.rebindGlossary === "function") DP.rebindGlossary();
}
if (isOn(cfg, "bibtex_enable")) {
var citeWait = setInterval(function(){
var box = document.getElementById("dp-cite-box");
if (!box || box.classList.contains("d-none") || !box.innerHTML) return;
clearInterval(citeWait);
if (box.querySelector("[data-dp-bibtex]")) return;
var b = document.createElement("button");
b.type = "button"; b.className = "dp-trust-link"; b.setAttribute("data-dp-bibtex", "1");
b.textContent = "BibTeX কপি";
b.addEventListener("click", function(){
var titleEl = document.querySelector(".dp-post-body-title, h1");
copyText(bibtexFor({ title: titleEl ? titleEl.textContent.trim() : document.title,
url: window.location.href.split("#")[0], year: new Date().getFullYear() }), "BibTeX কপি হয়েছে");
});
box.appendChild(b);
}, 600);
setTimeout(function(){ clearInterval(citeWait); }, 8000);
}
var seriesLabel = splitLabels(labels).series[0] || (meta && meta.series);
var seriesMount = document.getElementById("dp-series-mount");
if (seriesMount && isOn(cfg, "series_box_enable") && seriesLabel && !seriesMount.innerHTML.trim()) {
seriesMount.innerHTML = "<p class='dp-hub-note'>সিরিজ: <a href='" +
esc(safeUrl(labelHref("সিরিজ:" + seriesLabel))) + "'>" + esc(seriesLabel) + "</a></p>";
}
document.querySelectorAll("[data-coauthors]").forEach(function(el){
var names = String(el.getAttribute("data-coauthors") || "").split(",")
.map(function(s){ return s.trim(); }).filter(Boolean);
if (names.length && !el.textContent.trim())
el.textContent = "সহ-লেখক: " + names.join(", ");
});
if (isOn(cfg, "related_reason_enable")) {
var myCats = splitLabels(labels).category;
document.querySelectorAll("#dp-outer-related .post-card, .dp-related-posts .post-card").forEach(function(card){
if (card.querySelector(".dp-reason-badge")) return;
var txt = card.textContent || "";
var reason = "";
if (meta && meta.era && txt.indexOf(meta.era) > -1) reason = "কারণ: একই যুগ";
else if (myCats.some(function(c){ return txt.indexOf(c) > -1; })) reason = "কারণ: একই বিভাগ";
if (!reason) return;
var badge = document.createElement("span");
badge.className = "dp-reason-badge"; badge.textContent = reason;
card.appendChild(badge);
});
}
}
function restoreHighlights(){
var all = {};
try { all = JSON.parse(localStorage.getItem(DP_MYHL_KEY) || "{}"); } catch(e){ if (window.DP && DP.debug) DP.debug(e); }
var list = all[normUrl(window.location.href)] || [];
if (!list.length) return;
var body = document.getElementById("post-body");
if (!body) return;
var text = body.textContent || "";
list.forEach(function(h){
if (text.indexOf(h.text) < 0) {
var note = document.createElement("p");
note.className = "dp-hub-note";
note.textContent = "সংরক্ষিত হাইলাইটের মূল বাক্য বদলেছে: “" + h.text.slice(0, 80) + "”";
body.parentNode.insertBefore(note, body);
}
});
}
function initSearchOffline(cfg, index){
var input = document.getElementById("search-input");
if (!input) return;
if (isOn(cfg, "voice_search_enable")) {
var SR = window.SpeechRecognition || window.webkitSpeechRecognition;
var btn = document.querySelector("[data-dp-voice-btn]");
if (btn && SR) {
btn.hidden = false;
btn.addEventListener("click", function(){
var r = new SR(); r.lang = "bn-BD"; r.interimResults = false;
r.onresult = function(e){
input.value = (e.results[0][0].transcript || "");
input.dispatchEvent(new Event("input", { bubbles: true }));
};
r.onerror = function(){ toast("ভয়েস সার্চ চলেনি — লিখে খুঁজুন।"); };
r.start();
});
}
}
var facetRow = document.querySelector("[data-dp-facets]");
if (facetRow && isOn(cfg, "search_facets_enable") && index) {
var eras = groupByEntity(index.posts, "era").map(function(g){ return g.name; });
var types = [["ব্যক্তি", "people"], ["স্থান", "places"], ["সিরিজ", "series"]];
if (eras.length || index.posts.length) {
facetRow.hidden = false;
facetRow.innerHTML = eras.map(function(e){
return "<button type='button' class='dp-meta-chip' data-dp-facet-era='" + esc(e) +
"' aria-pressed='false'>" + esc(e) + "</button>"; }).join("") +
types.map(function(t){
return "<button type='button' class='dp-meta-chip' data-dp-facet-type='" + t[1] +
"' aria-pressed='false'>" + t[0] + "</button>"; }).join("");
facetRow.addEventListener("click", function(ev){
var b = ev.target.closest("[data-dp-facet-era],[data-dp-facet-type]");
if (!b) return;
var was = b.getAttribute("aria-pressed") === "true";
facetRow.querySelectorAll(".dp-meta-chip").forEach(function(x){ x.setAttribute("aria-pressed", "false"); });
b.setAttribute("aria-pressed", was ? "false" : "true");
var era = b.getAttribute("data-dp-facet-era"), type = b.getAttribute("data-dp-facet-type");
var list = index.posts.filter(function(p){
if (was) return true;
if (era) return p.era === era;
return p[type] && (Array.isArray(p[type]) ? p[type].length : true);
}).slice(0, 8);
var resBox = document.getElementById("dp-recent-posts");
if (resBox) resBox.innerHTML = list.length ? list.map(function(p){
return "<a class='dp-sm-item' href='" + esc(safeUrl(p.url)) + "'><span class='dp-sm-info'>" +
"<span class='dp-sm-title'>" + esc(p.title) + "</span></span></a>"; }).join("")
: "<div class='dp-search-empty'>এই ছাঁকনিতে কোনো গল্প নেই।</div>";
});
}
}
if (isOn(cfg, "search_entity_enable") && index) {
var box = document.getElementById("dp-search-entities");
if (box) {
var timer = null;
input.addEventListener("input", function(){
clearTimeout(timer);
timer = setTimeout(function(){
var q = normBn(input.value);
if (q.length < 2) { box.hidden = true; box.innerHTML = ""; return; }
function matchGroups(field, label){
return groupByEntity(index.posts, field)
.filter(function(g){ return normBn(g.name).indexOf(q) > -1; })
.map(function(g){ return { label: label, name: g.name, count: g.posts.length }; });
}
var groups = matchGroups("people", "ব্যক্তি").concat(matchGroups("places", "স্থান"))
.concat(matchGroups("era", "যুগ"));
var titles = index.posts.filter(function(p){ return normBn(p.title).indexOf(q) > -1; }).slice(0, 5);
if (!groups.length && !titles.length) { box.hidden = true; return; }
box.hidden = false;
box.innerHTML = groups.map(function(g){
return "<span class='dp-meta-chip'>" + esc(g.label) + ": " + esc(g.name) +
" (" + toBn(g.count) + ")</span>"; }).join("") +
titles.map(function(p){
return "<a class='dp-meta-chip' href='" + esc(safeUrl(p.url)) + "'>" + esc(p.title) + "</a>"; }).join("");
}, 200);
});
}
}
}
function initLibraryOffline(cfg){
var drawer = document.getElementById("dp-library-drawer");
if (!drawer) return;
if (isOn(cfg, "library_folders_enable") || isOn(cfg, "highlights_enable")) {
var tools = document.getElementById("dp-lib-offline-tools");
if (tools) {
tools.hidden = false;
var weekAgo = Date.now() - 7 * 86400000;
var weekly = store.getHistory().filter(function(i){
return i.completed && (i.updatedAt || 0) >= weekAgo; }).length;
var lastExport = 0;
try { lastExport = Number(localStorage.getItem("dpLibLastExport_v1")) || 0; } catch(e){ if (window.DP && DP.debug) DP.debug(e); }
var remind = (!lastExport || Date.now() - lastExport > 30 * 86400000) && store.getBookmarks().length;
tools.innerHTML = "<p class='dp-hub-note'>এই সপ্তাহে শেষ করা গল্প: " + toBn(weekly) + "টি।" +
(remind ? " অনেকদিন ব্যাকআপ নেওয়া হয়নি — ব্যাকআপ বোতামে সংরক্ষণ করুন।" : "") +
" সব ডেটা ডিভাইসেই থাকে।</p>" +
"<div class='dp-hub-tools'><button type='button' class='dp-hub-btn' data-dp-lib-readable>পাঠযোগ্য তালিকা কপি</button>" +
"<button type='button' class='dp-hub-btn' data-dp-lib-folders>ফোল্ডার ও নোট</button>" +
(isOn(cfg, "highlights_enable") ? "<button type='button' class='dp-hub-btn' data-dp-lib-highlights>আমার হাইলাইট</button>" : "") +
"</div><div data-dp-lib-offline-out></div>";
var out = tools.querySelector("[data-dp-lib-offline-out]");
tools.addEventListener("click", function(ev){
if (ev.target.closest("[data-dp-lib-readable]")) {
var lines = store.getBookmarks().map(function(b){
return b.title + "\n" + b.url + (b.note ? "\nনোট: " + b.note : "") +
(b.folder ? "\nফোল্ডার: " + b.folder : ""); }).join("\n\n");
if (lines) copyText(lines, "তালিকা কপি হয়েছে");
else toast("সংরক্ষিত গল্প নেই");
}
if (ev.target.closest("[data-dp-lib-folders]")) {
var folders = ["পরে পড়ব", "প্রিয়", "পরীক্ষার জন্য"];
out.innerHTML = store.getBookmarks().map(function(b, i){
return "<div class='dp-hub-tools'><span>" + esc(b.title) + "</span>" +
"<select class='dp-hub-input' data-dp-bm-folder='" + i + "' aria-label='ফোল্ডার'>" +
["",].concat(folders).map(function(f){
return "<option value='" + esc(f) + "'" + (b.folder === f ? " selected" : "") + ">" +
esc(f || "ফোল্ডার নেই") + "</option>"; }).join("") + "</select>" +
"<input class='dp-hub-input' data-dp-bm-note='" + i + "' value='" + esc(b.note || "") +
"' placeholder='এক লাইন নোট' aria-label='নোট'/></div>";
}).join("") || "<p class='dp-hub-empty'>সংরক্ষিত গল্প নেই।</p>";
out.querySelectorAll("[data-dp-bm-folder],[data-dp-bm-note]").forEach(function(el){
el.addEventListener("change", function(){
var list = store.getBookmarks();
var idx = Number(el.getAttribute("data-dp-bm-folder") || el.getAttribute("data-dp-bm-note"));
if (!list[idx]) return;
if (el.hasAttribute("data-dp-bm-folder")) list[idx].folder = el.value;
else list[idx].note = el.value.slice(0, 200);
if (!store.write("dpBookmarks_v1", list)) toast("সংরক্ষণ করা যায়নি।");
});
});
}
if (ev.target.closest("[data-dp-lib-highlights]")) {
var all = {};
try { all = JSON.parse(localStorage.getItem(DP_MYHL_KEY) || "{}"); } catch(e){ if (window.DP && DP.debug) DP.debug(e); }
var items = [];
Object.keys(all).forEach(function(url){
(all[url] || []).forEach(function(h){ items.push({ url: url, text: h.text }); }); });
out.innerHTML = items.length ? "<ul class='dp-hub-list'>" + items.map(function(h){
return "<li>“" + esc(h.text) + "” — <a href='" + esc(safeUrl(h.url)) + "'>গল্প</a></li>"; }).join("") + "</ul>"
: "<p class='dp-hub-empty'>এখনো হাইলাইট নেই।</p>";
}
});
}
}
var exportBtn = document.getElementById("dp-lib-export");
if (exportBtn) exportBtn.addEventListener("click", function(){
try { localStorage.setItem("dpLibLastExport_v1", String(Date.now())); } catch(e){ if (window.DP && DP.debug) DP.debug(e); }
});
}
var DP_CFG_KNOWN = ("editorial_lead lead_title picks_title picks_count latest_title toc_enable toc_title " +
"inpost_related inpost_related_title reading_progress default_post_section default_post_count " +
"outer_related_enable outer_related_title outer_related_count category_fallback card_grid_cols " +
"between_ads_global slider_enable slider_count slider_autoplay slider_interval continue_reading " +
"translate_enable audio_listen prioritize_updated after_blog_layout custom_layout_1 custom_layout_2 " +
"custom_layout_3 custom_layout_4 custom_layout_5 custom_layout_6 custom_layout_6_labels " +
"reading_mode_enable bookmark_enable cookie_consent_enable updated_threshold_mins tts_default_rate " +
"share_buttons_enable print_button_enable author_box_enable up_next_enable comments_enable " +
"mobile_dock_enable back_to_top_enable footer_enable footer_socket_enable lazy_loading_enable " +
"logo_width greeting_enable random_story_enable newsletter_action post_loading_animation " +
"announcement_enable topic_intents_enable clarity_id live_relative_time glossary_index_enable " +
"meta_labels_enable meta_chips_enable meta_index_enable meta_index_url hub_min_posts " +
"home_eras_enable home_showcase_enable home_picks_enable home_continue_enable photo_moment_enable " +
"photo_moment_img photo_moment_caption photo_moment_url evidence_box_enable time_context_enable " +
"time_context_years toc_progress_enable corrections_url corrections_enable search_facets_enable " +
"search_entity_enable voice_search_enable cat_follow_enable personal_suggest_enable surprise_enable " +
"century_browse_enable library_folders_enable highlights_enable timeline_enable map_enable " +
"map_tiles_url eras_enable people_hub_enable places_hub_enable glossary_hub_enable glossary_min_terms " +
"sources_hub_enable collections_enable paths_enable claims_enable series_hub_enable series_box_enable " +
"listen_enable calendar_tool_enable layout_1_label layout_2_label layout_3_label layout_4_label " +
"layout_5_label layout_6_label footer_cat_pins announcement_until greeting_subtitle share_channels " +
"ad_slot_1_enable ad_slot_2_enable ad_slot_3_enable ad_slot_4_enable ad_slot_5_enable ad_slot_6_enable " +
"bibtex_enable related_reason_enable glossary_tooltip_enable tts_chapters_enable " +
"debug_enable logo_sync_enable theme_default dedup_strict_enable cat_count_plus_enable page_links_sync_enable sidebar_pagelist_enable social_sameas_enable footer_about_sync_enable footer_about_text author_fallback_enable author_fallback_name author_fallback_url storage_toast_enable body_img_resize_enable prefetch_mode speculation_eagerness view_transition_enable cookie_focus_enable interval_pause_enable popular_time_range caption_draft_enable privacy_tools_enable contact_fallback_email service_notice_enable ga4_id adsense_id sitemap_mount_enable label_canonical_enable wordcount_schema_enable site_name reading_mode cookie_consent on_this_day_enable keyfacts_enable reactions_enable editorial_serif_enable share_ai_enable newsletter_endpoint search_index_url contact_endpoint turnstile_sitekey reactions_endpoint").split(" ");
function cfgIssues(cfg){
var issues = [];
Object.keys(cfg || {}).forEach(function(k){
if (DP_CFG_KNOWN.indexOf(k) < 0 && k.indexOf("share_") !== 0)
issues.push("অজানা cfg কী (টাইপো?): " + k);
});
if (window._dpCategoryJsonBroken) issues.push("HTML1 বিভাগ JSON ভাঙা — fallback চলছে");
return issues;
}
function initAutomationOffline(cfg){
if (cfg.announcement_until) {
var until = Date.parse(cfg.announcement_until);
var sec = document.getElementById("announcement-section");
if (sec && !isNaN(until) && Date.now() > until) sec.remove();
}
if (cfg.greeting_subtitle) {
var gm = document.getElementById("dp-greeting-mount");
if (gm) gm.setAttribute("data-subtitle", cfg.greeting_subtitle);
}
for (var n = 1; n <= 6; n++) {
var label = cfg["layout_" + n + "_label"];
if (label) {
var mount = document.querySelector("[data-func='dp_layout_" + n + "']");
if (mount) { mount.setAttribute(n === 6 ? "data-labels" : "data-label", label); if (n !== 6) mount.setAttribute("data-title", label); }
}
}
var pins = cfgList(cfg, "footer_cat_pins");
if (pins.length) {
var footerCats = document.querySelectorAll("#LinkList15 .widget-content li, #LinkList15 li");
var parent = footerCats.length ? footerCats[0].parentNode : null;
if (parent) pins.slice().reverse().forEach(function(name){
footerCats.forEach(function(li){
if (li.textContent.trim() === name) parent.insertBefore(li, parent.firstChild);
});
});
}
document.querySelectorAll(".dp-ad-section").forEach(function(sec, i){
var key = "ad_slot_" + (i + 1) + "_enable";
if (cfg[key] != null && !isOn(cfg, key)) { sec.style.display = "none"; sec.innerHTML = ""; }
else sec.classList.add("dp-ad-slot");
});
document.querySelectorAll("a[target='_blank']").forEach(function(a){
var rel = (a.getAttribute("rel") || "").split(/\s+/).filter(Boolean);
if (rel.indexOf("noopener") < 0) { rel.push("noopener"); a.setAttribute("rel", rel.join(" ")); }
});
document.querySelectorAll("h2").forEach(function(h){
if (!h.textContent.trim() && !h.querySelector("img,svg")) h.hidden = true;
});
if (document.body.classList.contains("is-archive") || /\/\d{4}\/\d{2}\/?$/.test(window.location.pathname)) {
document.querySelectorAll("h1").forEach(function(h){
h.textContent = toBn(h.textContent);
});
}
var suggest404 = document.getElementById("dp-404-suggest");
if (suggest404 && typeof fetch === "function") {
fetchFeed("", 4).then(function(r){
var list = (r && r.posts) || [];
if (!list.length) return;
suggest404.querySelector("[data-dp-hub-grid]").innerHTML =
list.map(function(p){ return postCardHtml(p); }).join("");
suggest404.hidden = false;
}).catch(function(e){ if (window.DP && DP.debug) DP.debug(e); });
}
var issues = cfgIssues(cfg);
DP._cfgIssues = issues;
if (issues.length) DP.debug("[dp cfg]", issues);
}
function initHubPages(cfg, index){
var isPage = document.body.classList.contains("is-page");
var pageBody = document.getElementById("page-body");
var activeSlugKey = null;
if (isPage && pageBody) {
Object.keys(DP_HUB_DEFS).forEach(function(name){
var def = DP_HUB_DEFS[name];
if (window.location.pathname.indexOf("/p/" + def.slug + ".html") > -1) activeSlugKey = name;
});
}
if (activeSlugKey && pageBody) {
pageBody.querySelectorAll(".dp-hub-auto, #dp-sitemap-app, [data-func='sitemap_temp']").forEach(function(old){ old.remove(); });
var existing = pageBody.querySelector("[data-dp-hub='" + activeSlugKey + "']");
if (!existing) { existing = hubShell(activeSlugKey); pageBody.appendChild(existing); }
renderHub(activeSlugKey, existing, cfg, index);
}
document.querySelectorAll("[data-dp-hub]").forEach(function(mount){
var name = mount.getAttribute("data-dp-hub");
if (name && name !== activeSlugKey && DP_HUB_DEFS[name]) renderHub(name, mount, cfg, index);
});
document.querySelectorAll("iframe[data-dp-quiz-frame], iframe#ekkap-quiz-frame, .dp-quiz iframe, .dp-quiz-frame-wrap iframe").forEach(function(f){
f.setAttribute("data-dp-quiz-frame", "1");
if (!f.title) f.title = "কুইজ";
});
}
window.addEventListener("message", function(e){
var f = document.querySelector("[data-dp-quiz-frame]");
if (!f || !e.data || e.data.type !== "dp-quiz-height") return;
if (f.contentWindow && e.source !== f.contentWindow) return;
var expectedOrigin = "";
try { expectedOrigin = f.src ? new URL(f.src, window.location.href).origin : ""; } catch(err){ expectedOrigin = ""; }
if (!expectedOrigin || e.origin !== expectedOrigin) return;
var h = parseInt(e.data.height, 10);
if (h >= 320 && h <= 2400) f.style.height = h + "px";
});
function buildRuntimeFallbackIndex(posts){
return normalizeIndexData({
v: 1, posts: (posts || []).filter(function(p){ return p && p.url && p.title; }).map(function(p){
var g = p.labelGroups || splitLabels(p.rawLabels || p.labels || []);
return { title: p.title, url: p.url, labels: g.category || [], era: (g.era && g.era[0]) || null, people: g.people || [], places: (g.places || []).map(function(n){ return { name: n }; }), series: (g.series && g.series[0]) || null, img: postImage(p) || null, summary: p.summary || "", publishedIso: p.publishedIso || "", updatedIso: p.updatedIso || p.publishedIso || "" };
}), quotes: [], glossary: [], collections: [], paths: [], teacherPacks: [], compare: [], quizPool: [], images: [], sourceDocs: [], corrections: []
});
}
function initOfflineFeatures(){
var cfg = getCfg();
DP.safe("automationOffline", function(){ initAutomationOffline(cfg); });
DP.safe("libraryOffline", function(){ initLibraryOffline(cfg); });
var hasCustomIndex = !!(cfg.meta_index_url && safeUrl(cfg.meta_index_url) !== "#");
var activeHubKey = null;
if (document.body.classList.contains("is-page")) {
Object.keys(DP_HUB_DEFS).forEach(function(k){
if (window.location.pathname.indexOf("/p/" + DP_HUB_DEFS[k].slug + ".html") > -1) activeHubKey = k;
});
}
var onHubSlug = !!activeHubKey;
if (onHubSlug) {
var pb = document.getElementById("page-body");
if (pb && !pb.querySelector("[data-dp-hub='" + activeHubKey + "']")) {
pb.querySelectorAll(".dp-hub-auto, #dp-sitemap-app").forEach(function(old){ old.remove(); });
pb.appendChild(hubShell(activeHubKey));
}
}
var run = function(index){
DP._indexData = index;
DP.safe("homeOffline", function(){ initHomeOffline(cfg, index); });
DP.safe("articleOffline", function(){ initArticleOffline(cfg, index); });
DP.safe("searchOffline", function(){ initSearchOffline(cfg, index); });
DP.safe("hubPages", function(){ initHubPages(cfg, index); });
if (document.body.classList.contains("is-page") && index && Array.isArray(index.posts) && index.posts.length) {
DP.safe("staticAutoData", function(){
var pb = document.getElementById("page-body");
if (!pb) return;
var pth = window.location.pathname || "";
var postsN = index.posts.length;
var pplSet = {}, catCnt = {}, srcN = 0;
index.posts.forEach(function(p){
(p.people || []).forEach(function(x){ if (x) pplSet[x] = 1; });
(p.labels || []).forEach(function(c){ if (c) catCnt[c] = (catCnt[c] || 0) + 1; });
if (Array.isArray(p.sources)) srcN += p.sources.length;
});
var pplN = Object.keys(pplSet).length;
var glossN = Array.isArray(index.glossary) ? index.glossary.length : 0;
var qN = Array.isArray(index.quotes) ? index.quotes.length : 0;
var catN = Object.keys(catCnt).length;
if (!pb.querySelector(".dp-sp-auto-ribbon") && !/\/p\/(quiz|privacy|terms|disclaimer)\.html/i.test(pth)) {
var rib = document.createElement("div");
rib.className = "dp-sp-auto-ribbon";
rib.setAttribute("aria-label", "লাইভ আর্কাইভ পরিসংখ্যান");
rib.innerHTML =
"<div class='dp-sp-auto-cell'><strong>" + toBn(postsN) + "</strong><span>প্রামাণ্য নথি</span></div>" +
"<div class='dp-sp-auto-cell'><strong>" + toBn(catN) + "</strong><span>বিভাগ</span></div>" +
"<div class='dp-sp-auto-cell'><strong>" + toBn(pplN) + "</strong><span>ব্যক্তিত্ব</span></div>" +
"<div class='dp-sp-auto-cell'><strong>" + toBn(glossN) + "</strong><span>শব্দার্থ</span></div>" +
"<div class='dp-sp-auto-cell'><strong>" + toBn(qN) + "</strong><span>উদ্ধৃতি</span></div>" +
"<div class='dp-sp-auto-cell'><strong>" + toBn(srcN) + "</strong><span>তথ্যসূত্র</span></div>";
var firstEl = pb.firstElementChild;
var magPlate = pb.querySelector(".dp-mag-plate");
if (magPlate && magPlate.parentNode === pb) {
if (magPlate.nextSibling) pb.insertBefore(rib, magPlate.nextSibling); else pb.appendChild(rib);
} else if (firstEl) pb.insertBefore(rib, firstEl); else pb.appendChild(rib);
}
if (/\/p\/author\.html/i.test(pth) && !pb.querySelector(".dp-author-dossier")) {
var topCats = Object.keys(catCnt).sort(function(a, b){ return catCnt[b] - catCnt[a]; }).slice(0, 5);
var maxC = topCats.length ? catCnt[topCats[0]] : 1;
var recent = index.posts.slice().sort(function(a, b){ return String(b.publishedIso || "").localeCompare(String(a.publishedIso || "")); }).slice(0, 4);
var ds = document.createElement("section");
ds.className = "dp-author-dossier";
ds.innerHTML = "<h2><span>লাইভ সম্পাদনা ও বিভাগীয় খতিয়ান</span><span class='dp-hp-badge'>" + toBn(postsN) + "টি প্রকাশিত</span></h2>" +
"<div class='dp-author-bars'>" + topCats.map(function(c){
var pct = Math.max(8, Math.round((catCnt[c] / maxC) * 100));
return "<div class='dp-author-bar-row'><span>" + esc(c) + "</span><div class='dp-author-bar-track'><div class='dp-author-bar-fill' style='width:" + pct + "%'></div></div><span>" + toBn(catCnt[c]) + "টি</span></div>";
}).join("") + "</div>" +
"<div class='dp-author-recent'>" + recent.map(function(p){
var cl = (p.labels && p.labels[0]) || "প্রত্নালাপ";
return "<a class='dp-author-rc' href='" + esc(safeUrl(p.url)) + "'><small>" + esc(cl) + "</small><strong>" + esc(p.title) + "</strong></a>";
}).join("") + "</div>";
pb.appendChild(ds);
}
if (/\/p\/contact\.html/i.test(pth) && !pb.querySelector(".dp-contact-pc-cta")) {
var pcCta = document.createElement("div");
pcCta.className = "dp-contact-pc-cta";
pcCta.innerHTML = "<div><strong>পাঠকের পোস্টকার্ড পাঠান</strong><p>কোনো অজানা ইতিহাস, তথ্য সংশোধন বা মতামত সরাসরি সম্পাদকের টেবিলে পাঠান।</p></div><button type='button' id='dp-contact-open-pc'>পোস্টকার্ড লিখুন →</button>";
pb.appendChild(pcCta);
var pcBtn = pcCta.querySelector("#dp-contact-open-pc");
if (pcBtn) pcBtn.addEventListener("click", function(){
var orig = document.getElementById("dp-pc-open") || document.querySelector("[data-pc-open]");
if (orig) { orig.click(); return; }
var modal = document.getElementById("dp-pc-modal");
if (modal) { modal.hidden = false; modal.classList.add("is-open"); }
});
}
});
}
if (document.body.classList.contains("is-page") && window.location.pathname.indexOf("/p/addar-bondhura") > -1 && index && Array.isArray(index.posts)) {
DP.safe("addaCharFeed", function(){
var pb = document.getElementById("page-body");
if (!pb || document.getElementById("dp-adda-stories-sec")) return;
var withSpk = index.posts.filter(function(p){ return p && p.speakers && Object.keys(p.speakers).length > 0; });
if (!withSpk.length) return;
var sec = document.createElement("section");
sec.className = "dp-adda-stories-sec"; sec.id = "dp-adda-stories-sec"; sec.setAttribute("aria-label", "আড্ডার বন্ধুদের গল্পসমূহ");
var activeCh = DP_ADDA_CHARS[0].name;
sec.innerHTML = "<h2>কোন বন্ধুর আড্ডায় কোন গল্প?</h2><p class='dp-hp-meta'>যেকোনো বন্ধুর নামে ক্লিক করে দেখুন কোন গল্পগুলোতে তাঁর সংলাপ সবচেয়ে বেশি ছিল:</p><div class='dp-hp-chips' role='group' aria-label='আড্ডার বন্ধু বাছাই'>" +
DP_ADDA_CHARS.map(function(c, i){
return "<button type='button' class='dp-mood-btn' data-adda-feed='" + esc(c.name) + "' aria-pressed='" + (i === 0 ? "true" : "false") + "'><img src='" + esc(c.img) + "' alt='' width='26' height='26' loading='eager' decoding='async'/><span>" + esc(c.name) + "</span></button>";
}).join("") + "</div><div class='dp-adda-stories-list' data-adda-feed-out></div>";
pb.appendChild(sec);
var out = sec.querySelector("[data-adda-feed-out]");
function drawAddaFeed(nm){
var hits = withSpk.filter(function(p){ return (p.speakers[nm] || 0) > 0; }).sort(function(a, b){ return (b.speakers[nm] || 0) - (a.speakers[nm] || 0); }).slice(0, 6);
out.innerHTML = hits.length ? hits.map(function(p){
return "<a class='dp-adda-story-card' href='" + esc(safeUrl(p.url)) + "'><span>" + esc(nm) + " · " + toBn(p.speakers[nm]) + "টি সংলাপ</span><strong>" + esc(p.title) + "</strong></a>";
}).join("") : "<p class='dp-hp-meta'>এই বন্ধুর গল্প এখনো তালিকাভুক্ত হচ্ছে।</p>";
}
drawAddaFeed(activeCh);
sec.addEventListener("click", function(ev){
var b = ev.target.closest("[data-adda-feed]"); if (!b) return;
activeCh = b.getAttribute("data-adda-feed") || activeCh;
sec.querySelectorAll("[data-adda-feed]").forEach(function(x){ x.setAttribute("aria-pressed", x === b ? "true" : "false"); });
drawAddaFeed(activeCh);
});
});
}
if (typeof DP.renderOnThisDay === "function") DP.safe("onThisDay", function(){ DP.renderOnThisDay(cfg, index); });
};
if (hasCustomIndex) {
loadDpIndex(cfg).then(function(idx){
if (idx && Array.isArray(idx.posts) && idx.posts.length) { run(idx); return; }
if (onHubSlug) fetchFeed("", 150).then(function(r){ run(buildRuntimeFallbackIndex(r && r.posts)); }).catch(function(){ run(null); });
else run(null);
}).catch(function(){
if (onHubSlug) fetchFeed("", 150).then(function(r){ run(buildRuntimeFallbackIndex(r && r.posts)); }).catch(function(){ run(null); });
else run(null);
});
} else if (onHubSlug) {
fetchFeed("", 150).then(function(r){ run(buildRuntimeFallbackIndex(r && r.posts)); }).catch(function(){ run(null); });
} else {
run(null);
}
}
DP.hubs = { renderHub: renderHub, fmtBnYear: fmtBnYear, fmtBnSpan: fmtBnSpan, normalizeIndexData: normalizeIndexData };
DP.meta = { isOn: isOn, cfgInt: cfgInt, splitLabels: splitLabels, isMetaLabel: isMetaLabel,
parseDpMeta: parseDpMeta, validateDpMeta: validateDpMeta, loadDpIndex: loadDpIndex,
groupByEntity: groupByEntity, timelineItems: timelineItems, mapPins: mapPins,
dailyQuestion: dailyQuestion, convertDate: convertDate, normBn: normBn,
bibtexFor: bibtexFor, feedCacheKey: feedCacheKey, feedErrorBox: feedErrorBox,
hubGate: hubGate, renderHub: renderHub, cfgIssues: cfgIssues };
if (DP.u) { DP.u.isOn = isOn; DP.u.splitLabels = splitLabels; DP.u.normBn = normBn; }
function dpDebugOn(){
try { return /[?&]debug=1\b/i.test(window.location.search || "") || String(isPreview) === "true"; }
catch(e){ return false; }
}
DP.debug = function(){
if (!dpDebugOn() || !window.console || !console.warn) return;
console.warn.apply(console, ["[dp]"].concat(Array.prototype.slice.call(arguments)));
};
var DP_STORAGE_KEYS = ["dpTheme_v1","dpArchiveView","dpReaderPrefs_v1","dpBookmarks_v1",
"dpReadingHistory_v1","dpCatFollow_v1","dpMyHighlights_v1","dpPathProgress_v1",
"dpQuizHistory_v1","dpRecentSearches","dpTtsPrefs_v1","dpCookieConsent","dpReactions_v1"];
function storageHealth(){
try { var k = "__dp_probe__"; window.localStorage.setItem(k, "1"); window.localStorage.removeItem(k); return true; }
catch(e){ return false; }
}
function wordCountOf(text){
var s = String(text || "").replace(/\s+/g, " ").trim();
return s ? s.split(" ").length : 0;
}
function shouldPrefetch(nav){
var conn = (nav && nav.connection) || {};
if (conn.saveData) return false;
if (/(^|-)2g$/i.test(String(conn.effectiveType || ""))) return false;
return true;
}
function noteBox(text, href, linkText){
var box = document.createElement("div");
box.className = "dp-complete-note";
box.textContent = text;
if (href) {
var a = document.createElement("a");
a.href = href; a.textContent = linkText || "আরও জানুন";
box.appendChild(document.createTextNode(" "));
box.appendChild(a);
}
return box;
}
function initRuntimeGuards(cfg){
if (!DP._feedErrorBound) {
DP._feedErrorBound = true;
document.addEventListener("dp-feed-error", function(){
document.querySelectorAll(".custom-posts:empty, [data-dp-feed-mount]:empty").forEach(function(mount){
if (typeof feedErrorBox === "function") feedErrorBox(mount, function(){ window.location.reload(); });
});
});
}
if (!shouldPrefetch(window.navigator)) {
document.querySelectorAll("script[type='speculationrules']").forEach(function(s){ s.remove(); });
}
if (!DP._intervalPauseBound) {
DP._intervalPauseBound = true;
document.addEventListener("visibilitychange", function(){
(DP._pausableTimers || []).forEach(function(t){
if (document.hidden) { if (t.id) { clearInterval(t.id); t.id = null; } }
else if (!t.id && t.fn) t.id = setInterval(t.fn, t.ms);
});
});
}
document.querySelectorAll("iframe[src*='github.io'], iframe[data-dp-quiz-frame]").forEach(function(f){
f.addEventListener("error", function(){
if (f.parentNode && !f.parentNode.querySelector(".dp-service-notice")) {
var n = document.createElement("div");
n.className = "dp-service-notice";
n.textContent = "কুইজ এখন লোড হচ্ছে না। কিছুক্ষণ পরে আবার চেষ্টা করুন।";
f.parentNode.insertBefore(n, f);
}
});
});
}
function initArticleEnhancements(cfg){
var body = document.getElementById("post-body");
if (!body) return;
body.querySelectorAll("img").forEach(function(img, i){
if (i > 0 && !img.getAttribute("loading")) img.setAttribute("loading", "lazy");
if (i > 0 && !img.getAttribute("decoding")) img.setAttribute("decoding", "async");
function applyDims(){
if (!img.getAttribute("width") && img.naturalWidth) img.setAttribute("width", img.naturalWidth);
if (!img.getAttribute("height") && img.naturalHeight) img.setAttribute("height", img.naturalHeight);
}
if (img.complete && img.naturalWidth) applyDims();
else img.addEventListener("load", applyDims, { once: true });
});
var metaObj = null;
var metaNode = body.querySelector("script.dp-meta");
if (metaNode) { try { metaObj = JSON.parse(metaNode.textContent || "{}"); } catch(e){ DP.debug(e); } }
var vInfo = DP.getVerifiedSources ? DP.getVerifiedSources(body, metaObj) : { total: 0, evLevel: "", srcBox: null };
var srcCount = vInfo.total, evLevel = vInfo.evLevel, srcBox = vInfo.srcBox;
if (srcCount > 0 && !document.querySelector(".dp-pm-verify, .dp-factcheck-badge")) {
var inlineSlot = document.getElementById("dp-factcheck-inline-slot");
var fcBadge = document.createElement(srcBox ? "a" : "span");
fcBadge.className = "dp-pm-verify";
if (srcBox) { if (!srcBox.id) srcBox.id = "dp-sources-anchor"; fcBadge.href = "#" + srcBox.id; }
fcBadge.textContent = "✓ " + toBn(srcCount) + "টি প্রামাণ্য সূত্র" + (evLevel ? (" · " + evLevel) : "");
if (inlineSlot) inlineSlot.appendChild(fcBadge);
else {
var firstImgEl = body.querySelector("img");
var heroBlk = firstImgEl && (firstImgEl.closest("figure, .separator, .tr-caption-container") || firstImgEl.parentElement);
var wrap = document.createElement("div"); wrap.id = "dp-factcheck-inline-slot"; wrap.style.margin = "0 0 12px";
wrap.appendChild(fcBadge);
if (heroBlk && heroBlk.parentElement === body) heroBlk.insertAdjacentElement("afterend", wrap);
else body.insertBefore(wrap, body.firstChild);
}
}
var firstFig = body.querySelector("figure.dp-figure, .separator, .tr-caption-container");
var firstHeroImg = firstFig ? firstFig.querySelector("img") : null;
if (firstFig && firstHeroImg) {
var checkPortrait = function(){
if (firstHeroImg.naturalWidth && firstHeroImg.naturalHeight && (firstHeroImg.naturalHeight / firstHeroImg.naturalWidth) >= 0.82) {
firstFig.classList.add("is-portrait-hero");
}
};
if (firstHeroImg.complete) checkPortrait(); else firstHeroImg.addEventListener("load", checkPortrait, { once: true });
}
if (!isOff(cfg, "keyfacts_enable") && metaObj && Array.isArray(metaObj.keyFacts) && metaObj.keyFacts.length && !body.querySelector(".dp-keyfacts")) {
var kfBox = document.createElement("aside");
kfBox.className = "dp-keyfacts";
kfBox.setAttribute("aria-label", "এক নজরে");
kfBox.innerHTML = "<h2 class='dp-keyfacts-head'><svg aria-hidden='true' class='dp-icon'><use href='#i-sparkles'/></svg><span>এক নজরে</span></h2><ul class='dp-keyfacts-list'>" +
metaObj.keyFacts.slice(0, 6).map(function(f){ return "<li>" + esc(String(f || "").trim()) + "</li>"; }).join("") + "</ul>";
body.insertBefore(kfBox, body.firstChild);
}
body.querySelectorAll(".dp-myth-fact").forEach(function(card){
if (card.getAttribute("data-dp-mf-ready")) return;
var ans = card.querySelector(".dp-myth-fact-ans, .dp-fact");
if (!ans) return;
card.setAttribute("data-dp-mf-ready", "1");
ans.classList.add("dp-myth-fact-ans");
ans.hidden = true;
var btn = document.createElement("button");
btn.type = "button"; btn.className = "dp-myth-fact-btn";
btn.setAttribute("aria-expanded", "false");
btn.textContent = "আসল তথ্য দেখুন";
btn.addEventListener("click", function(){
var show = ans.hidden;
ans.hidden = !show;
btn.setAttribute("aria-expanded", show ? "true" : "false");
btn.textContent = show ? "উত্তর লুকান" : "আসল তথ্য দেখুন";
});
ans.parentNode.insertBefore(btn, ans);
});
var audNode = body.querySelector("[data-dp-audio]");
if (audNode && !body.querySelector(".dp-native-audio-bar")) {
var audUrl = safeUrl(audNode.getAttribute("data-dp-audio") || "");
if (audUrl && audUrl !== "#" && /^https?:\/\//i.test(audUrl)) {
var bar = document.createElement("div");
bar.className = "dp-native-audio-bar";
var lbl = document.createElement("span");
lbl.textContent = "এই গল্পের স্টুডিও অডিও শুনুন";
var aud = document.createElement("audio");
aud.controls = true; aud.preload = "none"; aud.src = audUrl;
bar.appendChild(lbl); bar.appendChild(aud);
body.parentNode.insertBefore(bar, body);
}
}
var postLd = document.getElementById("dp-post-ld");
var wc = wordCountOf(body.textContent || "");
if (postLd && wc > 0) {
try {
var pj = JSON.parse(postLd.textContent || "{}");
var artNode = Array.isArray(pj["@graph"]) ? pj["@graph"].filter(function(n){ return n && n["@type"] === "BlogPosting"; })[0] : pj;
if (artNode) {
artNode.wordCount = wc;
if (metaObj && Array.isArray(metaObj.sources) && metaObj.sources.length) {
var cites = metaObj.sources.map(function(s){ return s && s.title ? (s.url ? s.title + " (" + s.url + ")" : s.title) : ""; }).filter(Boolean);
if (cites.length) artNode.citation = cites;
}
postLd.textContent = JSON.stringify(pj);
}
} catch(e){ DP.debug(e); }
}
var hasManualFaq = false;
document.querySelectorAll("script[type='application/ld+json']").forEach(function(sc){
if ((sc.textContent || "").indexOf("FAQPage") > -1) hasManualFaq = true;
});
if (!hasManualFaq && !document.getElementById("dp-faq-ld")) {
var faqEnts = [];
body.querySelectorAll(".dp-faq-item, .dp-faq details").forEach(function(it){
var qEl = it.querySelector(".dp-faq-q, summary"), aEl = it.querySelector(".dp-faq-a, p");
var qT = qEl ? qEl.textContent.trim() : "", aT = aEl ? aEl.textContent.trim() : "";
if (qT && aT) faqEnts.push({ "@type": "Question", "name": qT, "acceptedAnswer": { "@type": "Answer", "text": aT } });
});
if (faqEnts.length >= 2) {
var fLd = document.createElement("script");
fLd.id = "dp-faq-ld"; fLd.type = "application/ld+json";
fLd.textContent = JSON.stringify({ "@context": "https://schema.org", "@type": "FAQPage", "mainEntity": faqEnts });
document.head.appendChild(fLd);
}
}
}
function initSiteChrome(cfg){
if (!isOff(cfg, "social_sameas_enable")) {
var urls = [];
document.querySelectorAll("#LinkList2 .social-media a[href]").forEach(function(a){
var u = safeUrl(a.href);
if (u && u !== "#" && /^https?:\/\//i.test(u) && urls.indexOf(u) < 0) urls.push(u);
});
["dp-org-ld", "dp-post-ld"].forEach(function(ldId){
var ld = document.getElementById(ldId);
if (!urls.length || !ld) return;
try {
var oj = JSON.parse(ld.textContent || "{}");
if (Array.isArray(oj["@graph"])) {
oj["@graph"].forEach(function(n){
if (n && (n["@type"] === "Organization" || n["@type"] === "NewsMediaOrganization")) n.sameAs = urls;
});
ld.textContent = JSON.stringify(oj);
}
} catch(e){ DP.debug(e); }
});
}
initSitemapGrid();
var contact = document.querySelector(".contact-form-blogger, form[data-dp-contact]");
if (contact && cfg.contact_fallback_email && !contact.querySelector(".dp-complete-note")) {
contact.appendChild(noteBox("ফর্মে সমস্যা হলে ইমেইল করুন: " + cfg.contact_fallback_email, "mailto:" + cfg.contact_fallback_email, "ইমেইল পাঠান"));
}
if (!isOff(cfg, "privacy_tools_enable") && /privacy/.test(window.location.pathname)) {
var host = document.getElementById("page-body") || document.body;
if (host && !host.querySelector(".dp-complete-tools")) {
var tools = document.createElement("div");
tools.className = "dp-complete-tools";
var clear = document.createElement("button");
clear.type = "button"; clear.className = "dp-complete-btn";
clear.textContent = "এই ডিভাইসের পড়ার ইতিহাস ও পছন্দ মুছুন";
clear.addEventListener("click", function(){
DP_STORAGE_KEYS.forEach(function(k){ try { window.localStorage.removeItem(k); } catch(e){} });
toast("ডিভাইসের সব সংরক্ষিত তথ্য মোছা হয়েছে।");
});
tools.appendChild(clear);
host.appendChild(noteBox("এই সাইট শুধুমাত্র আপনার ব্রাউজারেই পছন্দ ও ইতিহাস সংরক্ষণ করে — কোনো ব্যক্তিগত তথ্য সার্ভারে পাঠানো হয় না।"));
host.appendChild(tools);
}
}
}
function initCompleteFeatures(){
var cfg = getCfg();
DP.safe("runtimeGuards", function(){ initRuntimeGuards(cfg); });
DP.safe("articleEnhancements", function(){ initArticleEnhancements(cfg); });
DP.safe("siteChrome", function(){ initSiteChrome(cfg); });
}
DP.renderOnThisDay = function(cfg, index){
var mount = document.getElementById("dp-on-this-day-mount");
if (!mount || isOff(cfg, "on_this_day_enable")) return;
var posts = (index && Array.isArray(index.posts) && index.posts.length) ? index.posts : [];
var isFull = posts.length >= 40;
if (mount.getAttribute("data-otd-ready") === "full" || (!isFull && mount.getAttribute("data-otd-ready"))) return;
var now = new Date(), m = now.getMonth() + 1, d = now.getDate();
var mmdd = (m < 10 ? "0" : "") + m + "-" + (d < 10 ? "0" : "") + d;
var hit = null, isExactDay = false;
var curMonStr = (m < 10 ? "0" : "") + m + "-";
var bestMonthHit = null, bestDiff = 999, monthPeers = [];
for (var i = 0; i < posts.length; i++) {
var p = posts[i];
if (!p || !p.url || !p.title) continue;
if (p.eventMonthDay === mmdd && !hit) { hit = p; isExactDay = true; continue; }
if (!hit && p.publishedIso && p.publishedIso.slice(5, 10) === mmdd && p.publishedIso.slice(0, 4) !== String(now.getFullYear())) { hit = p; isExactDay = true; continue; }
if (p.eventMonthDay && p.eventMonthDay.indexOf(curMonStr) === 0) {
monthPeers.push(p);
var pd = parseInt(p.eventMonthDay.slice(3, 5), 10) || 1;
var diff = Math.abs(pd - d);
if (diff < bestDiff) { bestDiff = diff; bestMonthHit = p; }
}
}
if (!hit) hit = bestMonthHit;
if (!hit) return;
mount.setAttribute("data-otd-ready", isFull ? "full" : "partial");
var bnDay = toBn(d), bnMonth = "";
try { bnMonth = new Intl.DateTimeFormat("bn-BD", { month: "long" }).format(now); } catch(e){ bnMonth = toBn(m); }
var bnDate = bnDay + " " + bnMonth;
var yrSeal = hit.eventStart != null ? (hit.eventStart < 0 ? "খ্রি.পূ. " + toBn(-hit.eventStart) : toBn(hit.eventStart)) : "আর্কাইভ";
var agoTxt = (hit.eventStart != null && hit.eventStart > 0 && hit.eventStart < now.getFullYear()) ? (toBn(now.getFullYear() - hit.eventStart) + " বছর আগে") : "ঐতিহাসিক নথি";
var otdKicker = isExactDay ? "ইতিহাসের এই দিনে · আর্কাইভ পঞ্জিকা" : "এই মাসের ইতিহাসে · আর্কাইভ পঞ্জিকা";
var hgSvg = "<svg class='dp-spread-crest' aria-hidden='true' viewBox='0 0 44 44'><path d='M12 7h20M12 37h20M15 7v5c0 4 7 7 7 10s-7 6-7 10v5M29 7v5c0 4-7 7-7 10s7 6 7 10v5' fill='none' stroke='currentColor' stroke-width='1.7' stroke-linecap='round' stroke-linejoin='round'/><path d='M18 33h8l-4-5z' fill='currentColor' opacity='.55'/></svg>";
var almHead = "<div class='dp-almanac-head'><div class='dp-almanac-stamp' aria-hidden='true'><span class='dp-almanac-stamp-top'>পঞ্জিকা</span><span class='dp-almanac-stamp-day'>" + esc(bnDay) + "</span><span class='dp-almanac-stamp-mon'>" + esc(bnMonth) + "</span></div><div class='dp-spread-meta-col'><p class='dp-spread-eyebrow'>" + esc(otdKicker) + "</p><p class='dp-spread-sub'>" + esc(bnDate) + " · " + esc(agoTxt) + "</p></div>" + hgSvg + "</div>";
var coverImg = postImage(hit);
var coverHtml = coverImg ? ("<div class='dp-otd-cover' aria-hidden='true'><img src='" + esc(optImg(coverImg, 640, 260)) + "' alt='' width='640' height='152' loading='lazy' decoding='async'/><span class='dp-issue-seal'>" + esc(yrSeal) + "</span><span class='dp-issue-seal-meta'>পঞ্জিকা চিত্র · প্রত্নালাপ</span></div>") : "";
var peers = monthPeers.filter(function(x){ return normUrl(x.url) !== normUrl(hit.url); }).slice(0, 2);
var peersHtml = peers.length ? ("<div class='dp-spread-list-lbl'>এই সময়ের আরও নথি</div><ul class='dp-issue-list'>" + peers.map(function(pr){
var pyr = pr.eventStart != null ? toBn(Math.abs(pr.eventStart)) : "নথি";
return "<li><a href='" + esc(safeUrl(pr.url)) + "'><span class='dp-toc-folio-idx'>" + esc(pyr) + "</span><span class='dp-toc-folio-txt'>" + esc(pr.title) + "</span><span aria-hidden='true'>&#8594;</span></a></li>";
}).join("") + "</ul>") : "";
mount.innerHTML = almHead + coverHtml + "<div class='dp-otd-inner'><div><h2 class='dp-otd-title'><a href='" + esc(safeUrl(hit.url)) + "'>" + esc(hit.title) + "</a></h2>" + (hit.summary ? "<p class='dp-otd-meta'>" + esc(trimText(cleanSnippet(hit.summary, 155), 145)) + "</p>" : "") + peersHtml + "</div><div class='dp-otd-foot'><a class='dp-otd-more' href='/p/on-this-day_0633465850.html'>পূর্ণ দিনপঞ্জি দেখুন</a><a class='dp-otd-cta' aria-label='গল্পটি পড়ুন: " + esc(hit.title) + "' href='" + esc(safeUrl(hit.url)) + "'>মূল নথিটি পড়ুন &#8594;</a></div></div>";
mount.hidden = false;
};
function initPwaBanner(){
var banner = document.getElementById("dp-pwa-banner");
var instBtn = document.getElementById("dp-pwa-install-btn");
var disBtn = document.getElementById("dp-pwa-dismiss-btn");
var appLink = document.getElementById("dp-app-download-link");
var deferred = null;
window.addEventListener("beforeinstallprompt", function(ev){
ev.preventDefault();
deferred = ev;
if (appLink) {
appLink.addEventListener("click", function(ce){
if (!deferred) return;
ce.preventDefault(); deferred.prompt();
deferred.userChoice.finally(function(){ deferred = null; });
});
}
try { var exp = Number(localStorage.getItem("dpPwaDismissUntil") || 0); if (exp > Date.now()) return; } catch(e){}
if (banner) { banner.hidden = false; banner.classList.add("is-show"); }
});
if (instBtn) instBtn.addEventListener("click", function(){
if (!deferred) return;
deferred.prompt();
deferred.userChoice.finally(function(){ deferred = null; if (banner) { banner.classList.remove("is-show"); banner.hidden = true; } });
});
if (disBtn) disBtn.addEventListener("click", function(){
if (banner) { banner.classList.remove("is-show"); banner.hidden = true; }
try { localStorage.setItem("dpPwaDismissUntil", String(Date.now() + 30 * 86400000)); } catch(e){}
});
}
function initSitemapGrid(){
var m = document.querySelector('.custom-posts[data-func="sitemap_temp"]');
if (!m || m._dpHydrated) return;
m._dpHydrated = true;
m.classList.remove("custom-posts", "visually-hidden");
m.classList.add("dp-custom-posts-ready");
var cfg = getCfg();
if (DP._indexData && Array.isArray(DP._indexData.posts) && DP._indexData.posts.length) {
renderHub("sitemap", m, cfg, DP._indexData);
return;
}
loadDpIndex(cfg).then(function(idx){
if (idx && Array.isArray(idx.posts) && idx.posts.length) { renderHub("sitemap", m, cfg, idx); return; }
fetchFeed("", 150).then(function(r){ renderHub("sitemap", m, cfg, buildRuntimeFallbackIndex(r && r.posts)); }).catch(function(){});
});
}
if (typeof fetch === "function" && document.body && document.body.classList.contains("is-home")) {
if (window.DP && window.DP._updFeedRaw) {
var _rawP = window.DP._updFeedRaw; window.DP._updFeedRaw = null;
DP._updFeedReq = _rawP.then(function(data) {
var feed = (data && data.feed) || {};
var entries = feed.entry || [];
var total = parseInt(feed.openSearch$totalResults && feed.openSearch$totalResults.$t, 10) || entries.length;
var cats = feed.category || [];
var mapped = entries.map(entryToPost);
var lightEntries = entries.map(function(en) { return { id: en.id || null, title: en.title || null, link: en.link || [], category: en.category || [], published: en.published ? { $t: en.published.$t } : null, updated: en.updated ? { $t: en.updated.$t } : null }; });
try { if (data && data.feed) sessionStorage.setItem(feedCacheKey("", 50, 1, "", "updated"), JSON.stringify({ ts: Date.now(), count: 50, totalResults: total, posts: mapped, entries: lightEntries, categories: cats })); } catch (e) { if (window.DP && DP.debug) DP.debug(e); }
return { posts: mapped, entries: entries, totalResults: total, categories: cats };
}).catch(function(err) {
if (err && err.name === "AbortError" && !(typeof _timedOut !== "undefined" && _timedOut)) throw err;
DP._updFeedReq = null; try { document.dispatchEvent(new CustomEvent('dp-feed-error')); } catch(e){ if (window.DP && DP.debug) DP.debug(e); }
return { posts: [], entries: [], totalResults: 0, categories: [], _dpFailed: true };
});
} else {
DP._updFeedReq = fetchFeed("", 18, { orderby: "updated" });
}
}
var store = {
read: function(k){ try { var v = JSON.parse(localStorage.getItem(k) || "[]"); return Array.isArray(v) ? v : []; } catch(e){ return []; } },
write: function(k, arr){ try { localStorage.setItem(k, JSON.stringify(arr)); return true; } catch(e){ return false; } },
getBookmarks: function(){ return this.read("dpBookmarks_v1"); },
toggleBookmark: function(item){
var n = normUrl(item.url); if (!n) return false;
var list = this.getBookmarks(), idx = -1;
for (var i = 0; i < list.length; i++) { if (list[i].norm === n) { idx = i; break; } }
var saved = false;
if (idx > -1) { list.splice(idx, 1); saved = false; }
else { list.unshift({ norm: n, url: safeUrl(item.url), title: String(item.title || "").slice(0, 140), img: item.img || "", cat: item.cat || "গল্প", savedAt: Date.now() }); saved = true; }
if (!this.write("dpBookmarks_v1", list.slice(0, 100))) { DP.syncBookmarks(); return null; }
DP.syncBookmarks();
return saved;
},
removeBookmark: function(n){ this.write("dpBookmarks_v1", this.getBookmarks().filter(function(i){ return i.norm !== n; })); DP.syncBookmarks(); },
clearBookmarks: function(){ this.write("dpBookmarks_v1", []); DP.syncBookmarks(); },
getHistory: function(){ return this.read("dpReadingHistory_v1"); },
upsertHistory: function(entry){
var n = normUrl(entry.url); if (!n) return;
var list = this.getHistory().filter(function(i){ return i.norm !== n; });
var pct = Math.max(0, Math.min(100, Math.round(entry.pct || 0)));
var mins = Math.max(1, parseInt(entry.totalMins, 10) || 4);
list.unshift({ norm: n, url: safeUrl(entry.url), title: String(entry.title || "").slice(0, 140), img: entry.img || "", cat: entry.cat || "গল্প", pct: pct, scrollY: Math.max(0, Math.round(entry.scrollY || 0)), totalMins: mins, minsLeft: Math.max(1, Math.ceil(((100 - pct) / 100) * mins)), completed: pct >= 95, updatedAt: Date.now() });
this.write("dpReadingHistory_v1", list.slice(0, 50));
},
removeHistory: function(n){ this.write("dpReadingHistory_v1", this.getHistory().filter(function(i){ return i.norm !== n; })); DP.renderContinueReading(); },
clearHistory: function(){ this.write("dpReadingHistory_v1", []); DP.renderContinueReading(); },
clearInProgress: function(){ this.write("dpReadingHistory_v1", this.getHistory().filter(function(i){ return i.completed || i.pct < 5; })); DP.renderContinueReading(); }
};
DP.store = store;
function sanitizeHtml(rawHtml){
var s = String(rawHtml || "");
if (!s) return "";
try {
var doc = new DOMParser().parseFromString("<div>" + s + "</div>", "text/html");
var root = doc.body.firstElementChild || doc.body;
root.querySelectorAll("script,iframe,object,embed,style,link,meta,base,form,svg,math,template,noscript,textarea,title").forEach(function(n){ n.remove(); });
root.querySelectorAll("*").forEach(function(el){
var attrs = Array.prototype.slice.call(el.attributes);
for (var i = 0; i < attrs.length; i++) {
var name = attrs[i].name.toLowerCase();
var val = String(attrs[i].value || "").trim();
var norm = val.replace(/[\u0000-\u0020]+/g, "").toLowerCase();
if (name.indexOf("on") === 0 || name === "srcdoc") {
el.removeAttribute(attrs[i].name);
} else if (name === "style") {
if (/expression|javascript:|vbscript:|url\s*\(|position\s*:\s*fixed|z-index|opacity\s*:\s*0\b/i.test(norm)) el.removeAttribute(attrs[i].name);
} else if (name === "srcset") {
var parts = val.split(",").filter(function(p){
var u = p.trim().split(/\s+/)[0].replace(/[\u0000-\u0020]+/g, "").toLowerCase();
return u && !/^(?:javascript|vbscript|data):/i.test(u);
});
if (parts.length) el.setAttribute(attrs[i].name, parts.join(", "));
else el.removeAttribute(attrs[i].name);
} else if (name === "href" || name === "src" || name === "xlink:href" || name === "action" || name === "formaction" || name === "poster") {
if (/^(?:javascript|vbscript|data:(?:text\/html|image\/svg\+xml|application\/))/i.test(norm) || (/^data:/i.test(norm) && !/^data:image\/(?:png|jpe?g|gif|webp);base64,/i.test(norm))) {
el.removeAttribute(attrs[i].name);
}
}
}
});
return root.innerHTML;
} catch(e) {
return esc(s);
}
}
DP.sanitizeHtml = sanitizeHtml;
if (DP.u) DP.u.sanitizeHtml = sanitizeHtml;
DP.syncBookmarks = function(){
var list = store.getBookmarks();
var inProg = store.getHistory().filter(function(i){ return i.pct >= 5 && !i.completed; });
var set = {}; list.forEach(function(i){ set[i.norm] = true; });
var badge = document.getElementById("dp-library-badge");
if (badge) { badge.textContent = list.length ? toBn(list.length) : ""; badge.setAttribute("data-count", String(list.length)); }
var sbBm = document.getElementById("dp-sb-bm-count"); if (sbBm) sbBm.textContent = toBn(list.length);
var sbProg = document.getElementById("dp-sb-prog-count"); if (sbProg) sbProg.textContent = toBn(inProg.length);
document.querySelectorAll("[data-bm-url]").forEach(function(btn){
var isOn = !!set[normUrl(btn.getAttribute("data-bm-url"))];
btn.setAttribute("aria-pressed", isOn ? "true" : "false");
btn.classList.toggle("is-saved", isOn);
var lbl = btn.querySelector(".dp-bm-label");
if (lbl) lbl.textContent = isOn ? "সংরক্ষিত" : "সংরক্ষণ";
});
var dockBm = document.querySelector("[data-dock='bookmark']");
var rtBm = document.getElementById("dp-rt-bookmark");
if (dockBm && rtBm) dockBm.setAttribute("aria-pressed", rtBm.getAttribute("aria-pressed") || "false");
var drawer = document.getElementById("dp-library-drawer");
if (drawer && drawer.classList.contains("is-open")) DP.renderLibrary();
};
DP.renderContinueReading = function(){
var mount = document.getElementById("dp-continue-reading-mount");
if (!mount) return;
var cfg = getCfg();
if (isOff(cfg, "continue_reading")) { mount.innerHTML = ""; mount.classList.add("d-none"); return; }
var inProg = store.getHistory().filter(function(i){ return i.pct >= 5 && !i.completed; }).slice(0, 4);
if (!inProg.length) { mount.innerHTML = ""; mount.classList.add("d-none"); return; }
var crTitle = mount.getAttribute("data-title") || "পড়া চালিয়ে যান";
var item = inProg[0];
var href = esc(safeUrl(item.url) + "#dp-resume");
var pct = Math.max(0, Math.min(100, Number(item.pct) || 0));
var extraBtn = inProg.length > 1 ? "<button type='button' class='dp-cr-more-btn' id='dp-cr-open-hist'>+আরও " + toBn(inProg.length - 1) + "টি</button>" : "";
mount.classList.remove("d-none");
mount.innerHTML = "<section class='dp-cr-section' aria-label='" + esc(crTitle) + "'><div class='dp-cr-strip'>" +
"<span class='dp-cr-kicker'><span class='dp-cr-dot' aria-hidden='true'></span><span>" + esc(crTitle) + "</span></span>" +
"<div class='dp-cr-main'>" +
"<a class='dp-cr-strip-title' href='" + href + "'>" + esc(item.title) + "</a>" +
"<span class='dp-cr-prog-meta'><span class='dp-cr-bar-track' aria-hidden='true'><span class='dp-cr-bar-fill' style='width:" + pct + "%'></span></span><span>" + toBn(pct) + "% · প্রায় " + toBn(item.minsLeft) + " মিনিট বাকি</span></span>" +
"</div>" +
"<div class='dp-cr-actions'>" +
extraBtn +
"<a class='dp-cr-resume' href='" + href + "'>চালিয়ে যান →</a>" +
"<button type='button' class='dp-cr-dismiss' data-cr-remove='" + esc(item.norm) + "' aria-label='সরান' title='তালিকা থেকে সরান'>✕</button>" +
"</div>" +
"</div></section>";
var moreBtn = document.getElementById("dp-cr-open-hist");
if (moreBtn) moreBtn.addEventListener("click", function(){ if (DP.openLibrary) DP.openLibrary("history"); });
mount.querySelectorAll("[data-cr-remove]").forEach(function(b){ b.addEventListener("click", function(){ store.removeHistory(b.getAttribute("data-cr-remove")); }); });
};
DP._libTab = "bookmarks";
DP.renderLibrary = function(){
var body = document.getElementById("dp-lib-body");
var countEl = document.getElementById("dp-lib-count-text");
var clearBtn = document.getElementById("dp-lib-clear-all");
var statsBar = document.getElementById("dp-lib-stats-bar");
if (!body) return;
var bmsAll = store.getBookmarks(), histAll = store.getHistory();
if (statsBar) {
var doneCnt = histAll.filter(function(h){ return h.completed; }).length;
var inPrgCnt = histAll.filter(function(h){ return !h.completed && h.pct >= 5; }).length;
var readMins = histAll.reduce(function(acc, h){ return acc + Math.round(((h.totalMins || 4) * (h.pct || 0)) / 100); }, 0);
statsBar.textContent = "সমাপ্ত: " + toBn(doneCnt) + " · চলমান: " + toBn(inPrgCnt) + " · সংরক্ষিত: " + toBn(bmsAll.length) + " · মোট পাঠ প্রায় " + toBn(readMins) + " মিনিট";
statsBar.classList.remove("d-none");
}
var tab = DP._libTab || "bookmarks";
document.querySelectorAll("[data-lib-tab]").forEach(function(t){ t.setAttribute("aria-selected", t.getAttribute("data-lib-tab") === tab ? "true" : "false"); });
if (tab === "notebook") {
var allHl = getAllHighlights();
var keys = Object.keys(allHl).filter(function(k){ return Array.isArray(allHl[k]) && allHl[k].length; });
var totalHl = keys.reduce(function(sum, k){ return sum + allHl[k].length; }, 0);
if (countEl) countEl.textContent = "পাঠ-নোটবুক: " + toBn(totalHl) + "টি হাইলাইট · " + toBn(bmsAll.length) + "টি সংরক্ষিত";
if (clearBtn) clearBtn.style.display = totalHl ? "inline-block" : "none";
var idxTitleMap = {};
if (DP._indexData && Array.isArray(DP._indexData.posts)) DP._indexData.posts.forEach(function(p){ if (p && p.url) idxTitleMap[normUrl(p.url)] = p.title; });
bmsAll.concat(histAll).forEach(function(it){ if (it && it.norm && it.title) idxTitleMap[it.norm] = it.title; });
function buildStudyMd(){
var lines = ["# প্রত্নালাপ — আমার পাঠ-নোটবুক ও স্টাডি শিট", "", "তারিখ: " + new Date().toLocaleDateString("bn-BD"), ""];
if (keys.length) {
lines.push("## সংরক্ষিত হাইলাইট ও উদ্ধৃতি (" + totalHl + ")", "");
keys.forEach(function(k){
var arr = allHl[k], first = arr[0] || {};
var t = first.title || idxTitleMap[k] || k;
var u = first.url || k;
lines.push("### " + t, "উৎস: " + u, "");
arr.forEach(function(it){ lines.push("> " + it.text, ""); });
});
}
if (bmsAll.length) {
lines.push("## পড়ার তালিকা / বুকমার্ক (" + bmsAll.length + ")", "");
bmsAll.forEach(function(b){ lines.push("- [" + b.title + "](" + b.url + ")" + (b.cat ? " — " + b.cat : "")); });
}
return lines.join("\n");
}
function openStudyPrint(){
var win = window.open("", "_blank", "width=840,height=900");
if (!win) { toast("পপআপ ব্লক করা আছে — অনুগ্রহ করে অনুমতি দিন", "err"); return; }
var hlSec = keys.map(function(k){
var arr = allHl[k], first = arr[0] || {};
var t = first.title || idxTitleMap[k] || k;
var u = first.url || k;
return "<section style='margin:0 0 22px;padding-bottom:14px;border-bottom:1px solid #dfd8cc'><h2 style='font-size:18px;margin:0 0 4px;color:#141a21'>" + esc(t) + "</h2><p style='font-size:12px;color:#555d66;margin:0 0 10px'>" + esc(u) + "</p>" +
arr.map(function(it){ return "<blockquote style='margin:0 0 8px;padding:8px 12px;border-left:3px solid #9e472a;background:#faf8f4;font-size:14.5px;line-height:1.7'>“" + esc(it.text) + "”</blockquote>"; }).join("") + "</section>";
}).join("");
var bmSec = bmsAll.length ? ("<section style='margin-top:24px'><h2 style='font-size:17px;border-bottom:1px solid #17324d;padding-bottom:6px'>সংরক্ষিত গল্পের তালিকা (" + toBn(bmsAll.length) + ")</h2><ul style='padding-left:18px;line-height:1.8'>" +
bmsAll.map(function(b){ return "<li><strong>" + esc(b.title) + "</strong> — <span style='color:#555'>" + esc(b.url) + "</span></li>"; }).join("") + "</ul></section>") : "";
win.document.write("<!doctype html><html lang='bn'><head><meta charset='utf-8'/><title>প্রত্নালাপ স্টাডি শিট</title><style>body{font-family:'Noto Serif Bengali','Hind Siliguri',Georgia,serif;max-width:740px;margin:28px auto;padding:0 20px;color:#1a1d21;line-height:1.7}header{border-top:3px solid #17324d;border-bottom:2px solid #dfd8cc;padding:12px 0;margin-bottom:24px}h1{margin:0;font-size:24px;color:#17324d}.meta{font-size:13px;color:#555d66;margin-top:4px}@media print{body{margin:0}}</style></head><body><header><h1>প্রত্নালাপ — পাঠ-নোটবুক ও স্টাডি শিট</h1><div class='meta'>প্রস্তুত: " + esc(new Date().toLocaleDateString("bn-BD")) + " · হাইলাইট: " + toBn(totalHl) + " · সংরক্ষিত গল্প: " + toBn(bmsAll.length) + "</div></header>" + (hlSec || "<p>কোনো হাইলাইট সংরক্ষিত নেই।</p>") + bmSec + "</body></html>");
win.document.close();
setTimeout(function(){ try { win.focus(); win.print(); } catch(e){} }, 250);
}
var groupsHtml = keys.map(function(k){
var arr = allHl[k], first = arr[0] || {};
var t = first.title || idxTitleMap[k] || k;
var u = safeUrl(first.url || k);
return "<div class='dp-nb-group'><a class='dp-nb-group-title' href='" + esc(u) + "'>" + esc(t) + "</a>" +
arr.map(function(it){
return "<div class='dp-nb-hl'><span>“" + esc(it.text) + "”</span><button type='button' class='dp-nb-hl-del' data-nb-del-k='" + esc(k) + "' data-nb-del-h='" + esc(it.h) + "' aria-label='হাইলাইট মুছুন'>✕</button></div>";
}).join("") + "</div>";
}).join("");
body.innerHTML = "<div class='dp-nb-bar'><button type='button' class='dp-nb-btn is-primary' id='dp-nb-print'><svg aria-hidden='true' class='dp-icon'><use href='#i-print'/></svg><span>স্টাডি শিট / PDF</span></button><button type='button' class='dp-nb-btn' id='dp-nb-md'><svg aria-hidden='true' class='dp-icon'><use href='#i-download'/></svg><span>Markdown (.md)</span></button></div>" +
(groupsHtml || "<div class='dp-lib-empty'><span class='dp-lib-empty-crest' aria-hidden='true'><svg viewBox='0 0 36 36' fill='none' stroke='currentColor' stroke-width='1.6'><path d='M7 8h15l7 7v14H7V8z'/><path d='M22 8v7h7M12 18h12M12 23h9'/><path d='M12 13h6'/></svg></span><span>এখনো কোনো লাইন হাইলাইট করা হয়নি। যেকোনো প্রবন্ধে প্রিয় লাইন সিলেক্ট করে <strong>“নোটবুকে হাইলাইট”</strong> চাপুন — এখানে জমা হয়ে স্টাডি শিট তৈরি হবে।</span></div>");
var prBtn = document.getElementById("dp-nb-print"), mdBtn = document.getElementById("dp-nb-md");
if (prBtn) prBtn.addEventListener("click", openStudyPrint);
if (mdBtn) mdBtn.addEventListener("click", function(){
var md = buildStudyMd();
var blob = new Blob([md], { type: "text/markdown;charset=utf-8" }), a = document.createElement("a");
a.href = URL.createObjectURL(blob); a.download = "pratnalap-study-notebook.md"; a.click();
setTimeout(function(){ URL.revokeObjectURL(a.href); }, 1000);
toast("স্টাডি নোটবুক (.md) ডাউনলোড হয়েছে");
});
body.querySelectorAll("[data-nb-del-k]").forEach(function(btn){
btn.addEventListener("click", function(){
removeHighlight(btn.getAttribute("data-nb-del-k"), btn.getAttribute("data-nb-del-h"));
DP.renderLibrary();
});
});
return;
}
if (tab === "passport") {
if (countEl) countEl.textContent = "আমার প্রত্নালাপ পাঠ-পাসপোর্ট (স্থানীয়)";
if (clearBtn) clearBtn.style.display = "none";
var doneList = histAll.filter(function(h){ return h.completed || (h.pct || 0) >= 85; });
var qz = {}; try { qz = JSON.parse(localStorage.getItem("dpQuizStats_v1") || "{}") || {}; } catch(e){}
var readNorms = {}; histAll.forEach(function(h){ if (h && h.norm) readNorms[h.norm] = true; });
var erasSeen = {}, placesSeen = {}, idxPosts = (DP._indexData && Array.isArray(DP._indexData.posts)) ? DP._indexData.posts : [];
idxPosts.forEach(function(p){
if (!p || !p.url || !readNorms[normUrl(p.url)]) return;
if (p.era) erasSeen[p.era] = true;
(p.places || []).forEach(function(pl){ if (pl && pl.name && pl.lat != null) placesSeen[pl.name] = true; });
});
var eraCnt = Object.keys(erasSeen).length, pinCnt = Object.keys(placesSeen).length;
var rank = histAll.length >= 20 ? { code: "৪", title: "আড্ডার ইতিহাসবিদ", next: "সর্বোচ্চ পদবি অর্জিত" }
: (histAll.length >= 10 ? { code: "৩", title: "প্রত্ন-গবেষক", next: "আরও " + toBn(20 - histAll.length) + "টি গল্পে পরবর্তী পদবি" }
: (histAll.length >= 4 ? { code: "২", title: "ইতিহাস অভিযাত্রী", next: "আরও " + toBn(10 - histAll.length) + "টি গল্পে পরবর্তী পদবি" }
: { code: "১", title: "আর্কাইভ অনুসন্ধিৎসু", next: "আরও " + toBn(Math.max(1, 4 - histAll.length)) + "টি গল্পে পরবর্তী পদবি" }));
var unseenEra = DP_ERA_ORDER.filter(function(er){ return !erasSeen[er]; })[0] || "";
var recPost = unseenEra ? idxPosts.filter(function(p){ return p.era === unseenEra && !readNorms[normUrl(p.url)]; })[0] : idxPosts.filter(function(p){ return !readNorms[normUrl(p.url)]; })[0];
var badges = [
{ name: "প্রথম পদক্ষেপ", desc: "অন্তত ১টি গল্প পড়া", ok: histAll.length >= 1 },
{ name: "সংগ্রাহক", desc: "৩টি গল্প সংরক্ষণ করা", ok: bmsAll.length >= 3 },
{ name: "মানচিত্র-যাত্রী", desc: "অন্তত ৩টি ঐতিহাসিক স্থান অন্বেষণ", ok: pinCnt >= 3 },
{ name: "যুগ-অন্বেষী", desc: "অন্তত ৩টি ভিন্ন যুগ পাঠ করা", ok: eraCnt >= 3 },
{ name: "কুইজ চ্যাম্পিয়ন", desc: "কুইজে ৮০%+ স্কোর", ok: (qz.bestPct || 0) >= 80 },
{ name: "আড্ডার ইতিহাসবিদ", desc: "১০টি গল্প পাঠ করা", ok: histAll.length >= 10 }
];
var unlocked = badges.filter(function(b){ return b.ok; }).length;
var totalArc = Math.max(20, idxPosts.length || 76);
var pctDone = Math.min(100, Math.round((histAll.length / totalArc) * 100));
var catCountsRead = {};
idxPosts.forEach(function(p){
if (!p || !p.url || !readNorms[normUrl(p.url)]) return;
(p.labels || []).forEach(function(lb){ var k = nfc(lb); if (DP_CAT_VIGNETTES[k]) catCountsRead[k] = (catCountsRead[k] || 0) + 1; });
});
var stampCats = Object.keys(DP_CAT_VIGNETTES);
var stampsHtml = stampCats.map(function(cn){
var rCnt = catCountsRead[cn] || 0, stamped = rCnt >= 1;
return "<div class='dp-pp-stamp" + (stamped ? " is-stamped" : "") + "'>" + DP.catVignetteSvg(cn, "") + "<span>" + esc(cn) + "</span><small>" + toBn(rCnt) + " পঠিত</small></div>";
}).join("");
body.innerHTML = "<div class='dp-passport-box'>" +
"<div class='dp-pp-rank-card'><span class='dp-pp-rank-seal' aria-hidden='true'>" + rank.code + "</span><div class='dp-pp-rank-meta'><strong>" + esc(rank.title) + "</strong><span>" + esc(rank.next) + "</span></div></div>" +
"<div class='dp-pp-metrics'>" +
"<div class='dp-pp-stat'><strong>" + toBn(histAll.length) + "</strong><span>পঠিত গল্প</span></div>" +
"<div class='dp-pp-stat'><strong>" + toBn(eraCnt) + "/" + toBn(DP_ERA_ORDER.length) + "</strong><span>যুগ অন্বেষণ</span></div>" +
"<div class='dp-pp-stat'><strong>" + toBn(pinCnt) + "</strong><span>মানচিত্র-পিন</span></div>" +
"<div class='dp-pp-stat'><strong>" + toBn(qz.bestPct || 0) + "%</strong><span>সেরা কুইজ</span></div>" +
"</div>" +
(recPost ? "<div class='dp-pp-next-card'><small>পরবর্তী অদেখা যুগ · " + esc(unseenEra || recPost.era || "প্রত্নালাপ") + "</small><a href='" + esc(safeUrl(recPost.url)) + "'>" + esc(recPost.title) + " →</a></div>" : "") +
"<div class='dp-pp-prog-wrap'><div class='dp-pp-prog-head'><span>আর্কাইভ অন্বেষণ (" + toBn(histAll.length) + "/" + toBn(totalArc) + ")</span><span>" + toBn(pctDone) + "%</span></div><div class='dp-pp-prog'><span style='width:" + pctDone + "%'></span></div></div>" +
"<h4 class='dp-pp-sub'>বিভাগীয় ভিসা-স্ট্যাম্প (" + toBn(stampCats.filter(function(c){ return (catCountsRead[c] || 0) >= 1; }).length) + "/" + toBn(stampCats.length) + ")</h4>" +
"<div class='dp-pp-stamps'>" + stampsHtml + "</div>" +
"<h4 class='dp-pp-sub'>অর্জিত ব্যাজ (" + toBn(unlocked) + "/" + toBn(badges.length) + ")</h4>" +
"<div class='dp-pp-badges'>" + badges.map(function(b){
return "<div class='dp-pp-badge" + (b.ok ? " is-earned" : "") + "'><strong>" + (b.ok ? "✓ " : "○ ") + esc(b.name) + "</strong><span>" + esc(b.desc) + "</span></div>";
}).join("") + "</div>" +
"<p class='dp-hp-meta'>সব তথ্য কেবল আপনার ব্রাউজারেই সংরক্ষিত থাকে—উপরের ব্যাকআপ বাটনে JSON হিসেবে সংরক্ষণ করতে পারবেন।</p>" +
"</div>";
return;
}
var items = tab === "bookmarks" ? bmsAll : histAll;
if (countEl) countEl.textContent = (tab === "bookmarks" ? "মোট সংরক্ষিত: " : "পড়ার ইতিহাস: ") + toBn(items.length) + "টি";
if (clearBtn) clearBtn.style.display = items.length ? "inline-block" : "none";
if (!items.length) {
var emptySvg = tab === "bookmarks"
? "<svg viewBox='0 0 36 36' fill='none' stroke='currentColor' stroke-width='1.6'><path d='M9 6h18v24l-9-6-9 6V6z'/><path d='M14 13h8M18 9v8'/></svg>"
: "<svg viewBox='0 0 36 36' fill='none' stroke='currentColor' stroke-width='1.6'><circle cx='18' cy='18' r='12' stroke-dasharray='2.5 2.5'/><circle cx='18' cy='18' r='8.5'/><path d='M18 13v5l3.5 2.2'/></svg>";
body.innerHTML = "<div class='dp-lib-empty'><span class='dp-lib-empty-crest' aria-hidden='true'>" + emptySvg + "</span><span>" + (tab === "bookmarks" ? "<strong>সংরক্ষিত তালিকা এখনো ফাঁকা</strong><br/>যেকোনো গল্পের কার্ড বা প্রবন্ধের বুকমার্ক আইকনে চাপলে এখানে ব্যক্তিগত সংগ্রহ তৈরি হবে।" : "<strong>পাঠের কোনো ইতিহাস নেই</strong><br/>প্রত্নালাপের যেকোনো গল্প পড়লেই আপনার অগ্রগতি ও শেষ পঠিত অবস্থান এখানে স্বয়ংক্রিয়ভাবে যুক্ত হবে।") + "</span></div>";
return;
}
body.innerHTML = items.map(function(item){
var href = esc(safeUrl(item.url) + (tab === "history" && !item.completed && item.pct >= 5 ? "#dp-resume" : ""));
var th = item.img ? "<img src='" + esc(optImg(item.img, 140, 100)) + "' alt='' width='72' height='56' loading='lazy'/>" : "<span class='thumb-placeholder d-block w-100 h-100'></span>";
return "<article class='dp-lib-item'><a class='dp-lib-item-thumb' href='" + href + "' tabindex='-1' aria-hidden='true'>" + th + "</a><div class='dp-lib-item-info'><div class='dp-lib-item-meta'><span class='dp-lib-item-cat'>" + esc(item.cat || "গল্প") + "</span><span>·</span><span>" + esc(relTimeBn(item.savedAt || item.updatedAt)) + "</span>" + (tab === "history" ? (item.completed ? "<span class='dp-lib-done-badge'>✓ সম্পূর্ণ</span>" : "<span>" + toBn(item.pct || 0) + "%</span>") : "") + "</div><h3 class='dp-lib-item-title'><a href='" + href + "'>" + esc(item.title) + "</a></h3>" + (tab === "history" ? "<div class='dp-cr-bar-track' style='margin:4px 0'><div class='dp-cr-bar-fill' style='width:" + Math.max(0, Math.min(100, Number(item.pct) || 0)) + "%'></div></div>" : "") + "</div><button type='button' class='dp-lib-del' data-lib-del='" + esc(item.norm) + "' aria-label='মুছুন'>✕</button></article>";
}).join("");
body.querySelectorAll("[data-lib-del]").forEach(function(btn){
btn.addEventListener("click", function(){
var n = btn.getAttribute("data-lib-del");
if (tab === "bookmarks") store.removeBookmark(n); else store.removeHistory(n);
DP.renderLibrary();
});
});
};
DP.openLibrary = function(tabName){
if (tabName) DP._libTab = tabName;
var d = document.getElementById("dp-library-drawer"), b = document.getElementById("dp-library-backdrop"), t = document.getElementById("dp-library-btn");
if (!d) return;
DP._libOpener = document.activeElement;
DP.renderLibrary();
d.inert = false; d.removeAttribute("inert"); d.classList.add("is-open"); d.setAttribute("aria-hidden", "false");
if (b) b.classList.add("is-open"); if (t) t.setAttribute("aria-expanded", "true");
lockScroll(true, "lib");
trapFocus(d);
var c = document.getElementById("dp-lib-close"); if (c) c.focus();
};
DP.closeLibrary = function(){
var d = document.getElementById("dp-library-drawer"), b = document.getElementById("dp-library-backdrop"), t = document.getElementById("dp-library-btn");
if (!d) return;
d.classList.remove("is-open"); d.setAttribute("aria-hidden", "true"); d.inert = true;
if (b) b.classList.remove("is-open"); if (t) t.setAttribute("aria-expanded", "false");
lockScroll(false, "lib");
if (DP._libOpener && DP._libOpener.focus) DP._libOpener.focus();
};
function clHead(title, moreHref){
if (!title) return "";
var vig = DP.catVignetteSvg ? DP.catVignetteSvg(title, "dp-cl-vignette") : "<span class='dp-cl-title-bar'></span>";
return "<div class='dp-cl-head'><h2 class='dp-cl-title'>" + vig + "<span>" + esc(title) + "</span></h2>" + (moreHref ? "<a class='dp-cl-more' aria-label='সব দেখুন: " + esc(title) + "' href='" + esc(moreHref) + "'>সব দেখুন <svg aria-hidden='true' class='dp-icon'><use href='#i-arrow-r'/></svg></a>" : "") + "</div>";
}
function clMeta(item, showCat, compact){
var base = baseOrigin(), cat = postLabel(item), parts = [];
if (item.isUpdated && !compact) parts.push("<span class='dp-updated-pill'>হালনাগাদ</span>");
if (item.date) parts.push("<span>" + esc(item.date) + "</span>");
if (showCat && cat) {
parts.push("<a class='dp-cl-meta-cat' href='" + esc(base + "/search/label/" + encodeURIComponent(cat)) + "'>" + esc(cat) + "</a>");
}
return parts.length ? "<div class='dp-cl-meta'>" + parts.join("") + "</div>" : "";
}
function dp_layout_1(e){
var posts = (e && Array.isArray(e.posts) ? e.posts : []).slice(0, 7); if (!posts.length) return "";
var lead = posts[0], mid = posts[1], subs = posts.slice(2, 4), rail = posts.slice(4, 7), lu = esc(safeUrl(lead.url));
return "<section class='dp-cl-section dp-cl1' aria-label='" + esc(e.title || "নির্বাচিত সংগ্রহ") + "'>" + clHead(e.title, e.moreHref) + "<div class='dp-cl1-grid'><div class='dp-cl1-main'><div class='dp-cl1-top'><article class='dp-cl1-lead'><div class='dp-cl1-lead-body'><h3 class='dp-cl-card-title'><a href='" + lu + "'>" + esc(postTitle(lead)) + "</a></h3>" + clMeta(lead, true, false) + "</div><a class='dp-cl-media dp-cl1-lead-media' href='" + lu + "' rel='bookmark'>" + imgTag(lead, "w800-h514-c", false) + "</a></article>" + (mid ? "<article class='dp-cl1-mid'><a class='dp-cl-media dp-cl1-mid-media' href='" + esc(safeUrl(mid.url)) + "' rel='bookmark'>" + imgTag(mid, "w420-h260-c", false) + "</a><div class='dp-cl1-mid-body'><h3 class='dp-cl-card-title'><a href='" + esc(safeUrl(mid.url)) + "'>" + esc(postTitle(mid)) + "</a></h3>" + clMeta(mid, true, false) + "</div></article>" : "") + "</div>" + (subs.length ? "<div class='dp-cl1-bottom'>" + subs.map(function(p){ var u = esc(safeUrl(p.url)); return "<article class='dp-cl1-sub'><a class='dp-cl-media dp-cl1-sub-media' href='" + u + "' rel='bookmark'>" + imgTag(p, "w320-h210-c", false) + "</a><div class='dp-cl1-sub-body'><h3 class='dp-cl-card-title'><a href='" + u + "'>" + esc(postTitle(p)) + "</a></h3>" + clMeta(p, false, true) + "</div></article>"; }).join("") + "</div>" : "") + "</div>" + (rail.length ? "<div class='dp-cl1-rail'>" + rail.map(function(p){ var u = esc(safeUrl(p.url)); return "<article class='dp-cl1-rail-card'><a class='dp-cl-media dp-cl1-rail-media' href='" + u + "' rel='bookmark'>" + imgTag(p, "w220-h146-c", false) + "</a><div class='dp-cl1-rail-body'><h3 class='dp-cl-card-title'><a href='" + u + "'>" + esc(postTitle(p)) + "</a></h3>" + clMeta(p, true, true) + "</div></article>"; }).join("") + "</div>" : "") + "</div></section>";
}
function dp_layout_2(e){
var posts = (e && Array.isArray(e.posts) ? e.posts : []).slice(0, 8); if (!posts.length) return "";
function mc(p, cls, sz){
var u = esc(safeUrl(p.url)), cat = postLabel(p);
return "<article class='dp-cl2-card " + cls + "'><a class='dp-cl2-media' href='" + u + "' rel='bookmark'>" + imgTag(p, sz, false) + "<span class='dp-cl2-cat-pill'>" + esc(cat) + "</span>" + (p.isVideo ? "<span class='dp-cl2-play' aria-hidden='true'><svg class='dp-icon'><use href='#i-play'/></svg></span>" : "") + "</a><div class='dp-cl2-caption'><h3 class='dp-cl2-caption-title'><a href='" + u + "'>" + esc(postTitle(p)) + "</a></h3><div class='dp-cl2-caption-meta'>" + (p.isUpdated ? "<span class='dp-updated-pill'>হালনাগাদ</span>" : "") + (p.date ? "<span class='dp-cl2-caption-date'>" + esc(p.date) + "</span>" : "") + "</div></div></article>";
}
var hero = posts[0], quad = posts.slice(1, 5), bottom = posts.slice(5, 8);
return "<section class='dp-cl-section dp-cl2' aria-label='" + esc(e.title || "চিত্রশালা") + "'>" + clHead(e.title, e.moreHref) + "<div class='dp-cl2-wrap'><div class='dp-cl2-top'>" + mc(hero, "dp-cl2-hero", "w640-h380-c") + (quad.length ? "<div class='dp-cl2-quad'>" + quad.map(function(p){ return mc(p, "dp-cl2-mini", "w360-h210-c"); }).join("") + "</div>" : "") + "</div>" + (bottom.length ? "<div class='dp-cl2-bottom'>" + bottom.map(function(p){ return mc(p, "dp-cl2-sub", "w420-h245-c"); }).join("") + "</div>" : "") + "</div></section>";
}
function dp_layout_3(e){
var posts = (e && Array.isArray(e.posts) ? e.posts : []).slice(0, 9); if (!posts.length) return "";
var lead = posts[0], subs = posts.slice(1, 4), rail = posts.slice(4, 9), lu = esc(safeUrl(lead.url));
return "<section class='dp-cl-section dp-cl3' aria-label='" + esc(e.title || "সেরা গল্প") + "'>" + clHead(e.title, e.moreHref) + "<div class='dp-cl3-grid'><div class='dp-cl3-left'><article class='dp-cl3-lead'><div class='dp-cl3-lead-body'><h3 class='dp-cl-card-title'><a href='" + lu + "'>" + esc(postTitle(lead)) + "</a></h3>" + (lead.summary ? "<p class='dp-cl3-excerpt'>" + esc(lead.summary) + "</p>" : "") + clMeta(lead, true) + "</div><a class='dp-cl-media dp-cl3-lead-media' href='" + lu + "' rel='bookmark'>" + imgTag(lead, "w800-h507-c", false) + "</a></article>" + (subs.length ? "<div class='dp-cl3-subgrid'>" + subs.map(function(p){ var u = esc(safeUrl(p.url)); return "<article class='dp-cl3-sub'><a class='dp-cl-media dp-cl3-sub-media' href='" + u + "' rel='bookmark'>" + imgTag(p, "w360-h224-c", false) + "</a><div class='dp-cl3-sub-body'><h3 class='dp-cl-card-title'><a href='" + u + "'>" + esc(postTitle(p)) + "</a></h3>" + clMeta(p, false) + "</div></article>"; }).join("") + "</div>" : "") + "</div>" + (rail.length ? "<div class='dp-cl3-rail'>" + rail.map(function(p){ var u = esc(safeUrl(p.url)); return "<article class='dp-cl3-rail-row'><a class='dp-cl-media dp-cl3-rail-media' href='" + u + "' rel='bookmark'>" + imgTag(p, "w200-h132-c", false) + "</a><div class='dp-cl3-rail-body'><h3 class='dp-cl-card-title'><a href='" + u + "'>" + esc(postTitle(p)) + "</a></h3>" + clMeta(p, false) + "</div></article>"; }).join("") + "</div>" : "") + "</div></section>";
}
function dp_layout_4(e){
var posts = (e && Array.isArray(e.posts) ? e.posts : []).slice(0, 7); if (!posts.length) return "";
var hero = posts[0], grid = posts.slice(1, 7), hu = esc(safeUrl(hero.url));
return "<section class='dp-cl-section dp-cl4' aria-label='" + esc(e.title || "বিশেষ ফোকাস") + "'>" + clHead(e.title, e.moreHref) + "<div class='dp-cl4-grid'><article class='dp-cl4-hero'><a class='dp-cl-media dp-cl4-hero-media' href='" + hu + "' rel='bookmark'>" + imgTag(hero, "w800-h525-c", false) + "</a><div class='dp-cl4-hero-body'>" + clMeta(hero, true) + "<h3 class='dp-cl-card-title'><a href='" + hu + "'>" + esc(postTitle(hero)) + "</a></h3></div></article>" + (grid.length ? "<div class='dp-cl4-right'>" + grid.map(function(p){ var u = esc(safeUrl(p.url)); return "<article class='dp-cl4-card'><a class='dp-cl-media dp-cl4-card-media' href='" + u + "' rel='bookmark'>" + imgTag(p, "w320-h205-c", false) + "</a><div class='dp-cl4-card-body'><h3 class='dp-cl-card-title'><a href='" + u + "'>" + esc(postTitle(p)) + "</a></h3>" + clMeta(p, false) + "</div></article>"; }).join("") + "</div>" : "") + "</div></section>";
}
function dp_layout_5(e){
var posts = (e && Array.isArray(e.posts) ? e.posts : []).slice(0, 9); if (!posts.length) return "";
var center = posts[0], left = posts.slice(1, 3), right = posts.slice(3, 9), cu = esc(safeUrl(center.url));
return "<section class='dp-cl-section dp-cl5' aria-label='" + esc(e.title || "আলোকপাত") + "'>" + clHead(e.title, e.moreHref) + "<div class='dp-cl5-grid'><div class='dp-cl5-left'>" + left.map(function(p){ var u = esc(safeUrl(p.url)); return "<article class='dp-cl5-left-card'><a class='dp-cl-media dp-cl5-left-media' href='" + u + "' rel='bookmark'>" + imgTag(p, "w340-h218-c", false) + "</a><div class='dp-cl5-left-body'><h3 class='dp-cl-card-title'><a href='" + u + "'>" + esc(postTitle(p)) + "</a></h3>" + clMeta(p, false) + "</div></article>"; }).join("") + "</div><article class='dp-cl5-center'><a class='dp-cl-media dp-cl5-center-media' href='" + cu + "' rel='bookmark'>" + imgTag(center, "w800-h506-c", false) + "</a><div class='dp-cl5-center-body'>" + clMeta(center, true) + "<h3 class='dp-cl-card-title'><a href='" + cu + "'>" + esc(postTitle(center)) + "</a></h3>" + (center.summary ? "<p class='dp-cl3-excerpt'>" + esc(center.summary) + "</p>" : "") + "</div></article><div class='dp-cl5-right'>" + right.map(function(p){ var u = esc(safeUrl(p.url)); return "<article class='dp-cl5-right-row'><a class='dp-cl-media dp-cl5-right-media' href='" + u + "' rel='bookmark'>" + imgTag(p, "w168-h114-c", false) + "</a><div class='dp-cl5-right-body'><h3 class='dp-cl-card-title'><a href='" + u + "'>" + esc(postTitle(p)) + "</a></h3>" + clMeta(p, false) + "</div></article>"; }).join("") + "</div></div></section>";
}
function dp_layout_6(e){
var cols = (e && Array.isArray(e.columns)) ? e.columns : [];
cols = cols.filter(function(c){ return c && Array.isArray(c.posts) && c.posts.length > 0; }).slice(0, 3);
if (!cols.length) return "";
return "<section class='dp-cl-section dp-cl6' aria-label='" + esc((e && e.title) || "বিভাগ অনুযায়ী গল্প") + "'>" + (e && e.title ? clHead(e.title, "") : "") + "<div class='dp-cl6-grid'>" + cols.map(function(col){
var lead = col.posts[0], rows = col.posts.slice(1, 4), lu = esc(safeUrl(lead.url));
return "<div class='dp-cl6-col' data-cl6-category='" + esc(col.label) + "'><div class='dp-cl6-col-head'><h3 class='dp-cl6-col-title'><a href='" + esc(col.href || "#") + "'>" + esc(col.label) + "</a></h3>" + (col.href ? "<a class='dp-cl6-col-more' href='" + esc(col.href) + "'>আরও →</a>" : "") + "</div><article class='dp-cl6-lead'><a class='dp-cl-media dp-cl6-lead-media' href='" + lu + "' rel='bookmark'>" + imgTag(lead, "w480-h280-c", false) + "</a><div class='dp-cl6-lead-body'><h4 class='dp-cl-card-title'><a href='" + lu + "'>" + esc(postTitle(lead)) + "</a></h4>" + clMeta(lead, false) + "</div></article>" + (rows.length ? "<ul class='dp-cl6-list'>" + rows.map(function(r){ return "<li><a class='dp-cl6-row-link' href='" + esc(safeUrl(r.url)) + "'><span class='dp-cl6-arrow' aria-hidden='true'></span><span class='dp-cl6-row-text'>" + esc(postTitle(r)) + (r.isUpdated ? " <span class='dp-updated-pill'>হালনাগাদ</span>" : "") + "</span></a></li>"; }).join("") + "</ul>" : "") + "</div>";
}).join("") + "</div></section>";
}
function related_temp(e){
var cfg = getCfg(), n = parseInt(e && e.items, 10) || 0, posts = Array.isArray(e && e.posts) ? e.posts : [];
if (n > 0) posts = posts.slice(0, n);
if (!posts.length) return "";
var title = (e && e.title) || cfg.outer_related_title || "সম্পর্কিত লেখা", base = baseOrigin();
return "<section class='dp-cl-section' aria-label='" + esc(title) + "'>" + (title ? clHead(title, e.moreHref) : "") + "<div class='row'>" + posts.map(function(data){
var u = esc(safeUrl(data.url)), t = esc(postTitle(data)), cat = postLabel(data);
return "<div class='col'><article class='h-100'><div class='post-card h-100 overflow-hidden position-relative'><div class='item-thumbnail'><a class='dp-bg-light d-block ratio ratio-16x9' href='" + u + "' rel='bookmark'>" + imgTag(data, "w800-h450-c", false) + "</a></div><div class='item-content'>" + (data.connReason ? "<div class='dp-rel-reason'><span class='dp-rel-dot' aria-hidden='true'></span><span>" + esc(data.connReason) + "</span></div>" : "") + "<div class='dp-card-meta-row'><span class='dp-card-meta-left'><a class='dp-card-cat-link' href='" + esc(base + "/search/label/" + encodeURIComponent(cat)) + "'>" + esc(cat) + "</a>" + (data.isUpdated ? "<span class='dp-updated-pill'>হালনাগাদ</span>" : "") + "</span>" + (data.date ? "<span class='dp-card-date'>" + esc(data.date) + "</span>" : "") + "</div><h3 class='item-title mb-0'><a class='text-reset' href='" + u + "'>" + t + "</a></h3></div></div></article></div>";
}).join("") + "</div></section>";
}
DP.layouts = { related_temp: related_temp, dp_layout_1: dp_layout_1, dp_layout_2: dp_layout_2, dp_layout_3: dp_layout_3, dp_layout_4: dp_layout_4, dp_layout_5: dp_layout_5, dp_layout_6: dp_layout_6 };
DP.shownUrls = new Set();
function pickDeduped(pool, needed, offset, allowRepeat){
var list = Array.isArray(pool) ? pool.slice() : [];
if (!list.length) return [];
if (offset > 0 && list.length > offset) list = list.slice(offset).concat(list.slice(0, offset));
var unseen = [], seenFallback = [], localSet = {};
list.forEach(function(p){
if (!p || !p.norm || localSet[p.norm]) return;
localSet[p.norm] = true;
if (!DP.shownUrls.has(p.norm)) unseen.push(p); else seenFallback.push(p);
});
var chosen = unseen.slice(0, needed);
if (allowRepeat && chosen.length < needed) chosen = chosen.concat(seenFallback.slice(0, needed - chosen.length));
chosen.forEach(function(p){ DP.shownUrls.add(p.norm); });
return chosen;
}
function hydrateCustomNode(node, sharedPosts){
if (!node || node._dpHydrated) return;
node._dpHydrated = true;
var cfg = getCfg(), base = baseOrigin();
var funcName = (node.getAttribute("data-func") || "").trim();
if (funcName === "sitemap_temp") { initSitemapGrid(); return; }
if (node.closest("#HTML2") && cfg.after_blog_layout && /^dp_layout_[1-6]$|^related_temp$/.test(cfg.after_blog_layout)) funcName = cfg.after_blog_layout;
var clMatch = funcName.match(/^dp_layout_([1-6])$/);
if (clMatch && isOff(cfg, "custom_layout_" + clMatch[1])) { node.innerHTML = ""; node.classList.add("d-none"); return; }
var titleText = node.getAttribute("data-title") || "";
var labelAttr = (node.getAttribute("data-label") || "").trim();
var labelsAttr = (node.getAttribute("data-labels") || "").trim();
var curLbl = "";
try { var _m = location.pathname.match(/\/search\/label\/([^/?#]+)/); if (_m) curLbl = decodeURIComponent(_m[1]); } catch(e){ if (window.DP && DP.debug) DP.debug(e); }
if (curLbl && labelAttr === curLbl) { node.innerHTML = ""; node.classList.add("d-none"); return; }
var offsetAttr = parseInt(node.getAttribute("data-offset"), 10) || 0;
var limit = parseInt(node.getAttribute("data-items"), 10) || 8;
node.classList.remove("custom-posts", "visually-hidden");
node.classList.add("dp-custom-posts-ready");
if (funcName === "dp_layout_6") {
var rawCats = (labelsAttr || cfg.custom_layout_6_labels || "").split(",").map(function(s){ return s.trim(); }).filter(Boolean);
if (rawCats.length < 3 && sharedPosts.length) {
var counts = {};
sharedPosts.forEach(function(p){ (p.labels || []).forEach(function(c){ counts[c] = (counts[c] || 0) + 1; }); });
Object.keys(counts).sort(function(a,b){ return counts[b] - counts[a]; }).forEach(function(c){ if (rawCats.indexOf(c) < 0 && rawCats.length < 3) rawCats.push(c); });
}
rawCats = rawCats.slice(0, 3);
if (!rawCats.length) { node.classList.add("d-none"); return; }
Promise.all(rawCats.map(function(catName){
var inMem = sharedPosts.filter(function(p){ return (p.labels || []).indexOf(catName) > -1; });
var href = base + "/search/label/" + encodeURIComponent(catName);
if (inMem.length >= 4) return Promise.resolve({ label: catName, href: href, posts: pickDeduped(inMem, 4, 0) });
return fetchFeed(catName, 8).then(function(r){ return { label: catName, href: href, posts: pickDeduped((r.posts && r.posts.length) ? r.posts : inMem, 4, 0) }; });
})).then(function(columns){
var html = dp_layout_6({ title: titleText, columns: columns });
if (html) node.innerHTML = html; else node.classList.add("d-none");
});
return;
}
var fn = DP.layouts[funcName] || related_temp;
var moreHref = labelAttr ? (base + "/search/label/" + encodeURIComponent(labelAttr)) : "";
if (labelAttr) {
var inMemLbl = sharedPosts.filter(function(p){ return (p.labels || []).indexOf(labelAttr) > -1; });
if (inMemLbl.length >= limit) {
node.innerHTML = fn({ title: titleText, items: limit, posts: pickDeduped(inMemLbl, limit, 0, true), moreHref: moreHref });
} else {
fetchFeed(labelAttr, Math.max(limit, 12)).then(function(r){
var pool = (r.posts && r.posts.length) ? r.posts : inMemLbl;
if (!pool.length) { node.innerHTML = ""; node.classList.add("d-none"); return; }
node.innerHTML = fn({ title: titleText, items: limit, posts: pickDeduped(pool, limit, 0, true), moreHref: moreHref });
});
}
} else if (sharedPosts.length) {
node.innerHTML = fn({ title: titleText, items: limit, posts: pickDeduped(sharedPosts, limit, offsetAttr), moreHref: moreHref });
} else {
node.classList.add("d-none");
}
}
DP.hydrateCustomNode = hydrateCustomNode;
function hlText(text, query){
var raw = String(text || "");
var q = nfc(query || "").trim();
if (!q) return esc(raw);
var normRaw = nfc(raw);
var ql = q.toLowerCase(), rl = normRaw.toLowerCase();
var idx = rl.indexOf(ql);
if (idx < 0) return esc(raw);
var out = "", pos = 0;
while (idx > -1) {
if (idx > pos) out += esc(normRaw.slice(pos, idx));
out += "<mark class='dp-search-hl'>" + esc(normRaw.slice(idx, idx + ql.length)) + "</mark>";
pos = idx + ql.length;
idx = rl.indexOf(ql, pos);
}
if (pos < normRaw.length) out += esc(normRaw.slice(pos));
return out;
}
function initSearchModal(){
var modal = document.getElementById("dp-search-modal");
var trigger = document.getElementById("search-toggler");
var closeBtn = document.getElementById("dp-sm-close");
var clearBtn = document.getElementById("dp-sm-clear");
var clearRecBtn = document.getElementById("dp-sm-clear-recent");
var recLabel = document.getElementById("dp-sm-recent-label");
var form = document.getElementById("dp-header-search-form");
var input = document.getElementById("search-input");
var recentBox = document.getElementById("dp-recent-searches");
var resBox = document.getElementById("dp-recent-posts");
var resHead = document.getElementById("dp-sm-results-heading");
var resCount = document.getElementById("dp-sm-results-count");
var catsBox = document.getElementById("dp-sm-cats");
if (!modal || !input) return;
var activeCat = "", sortMode = "relevance", kbIdx = -1, debounceT = null, abortCtrl = null, cachedAll = [], idxLoaded = false;
var BN_PHONETIC = {
palashi:"পলাশী",plassey:"পলাশী",siraj:"সিরাজ",sirajuddaula:"সিরাজউদ্দৌলা",mirjafar:"মীর জাফর",
sindhu:"সিন্ধু",indus:"সিন্ধু",harappa:"হরপ্পা",mohenjodaro:"মহেঞ্জোদারো",mahakash:"মহাকাশ",space:"মহাকাশ",
chand:"চাঁদ",moon:"চাঁদ",apollo:"অ্যাপোলো",nasa:"নাসা",rocket:"রকেট",mars:"মঙ্গল",voyager:"ভয়েজার",
bangladesh:"বাংলাদেশ",bengal:"বাংলা",bangla:"বাংলা",dhaka:"ঢাকা",sonargaon:"সোনারগাঁও",chittagong:"চট্টগ্রাম",
sylhet:"সিলেট",rajshahi:"রাজশাহী",sundarban:"সুন্দরবন",padma:"পদ্মা",muktijuddho:"মুক্তিযুদ্ধ",liberation:"মুক্তিযুদ্ধ",
bhasha:"ভাষা",ekushey:"একুশে",biggan:"বিজ্ঞান",science:"বিজ্ঞান",itihas:"ইতিহাস",history:"ইতিহাস",
rohossho:"রহস্য",mystery:"রহস্য",nari:"নারী",women:"নারী",rokeya:"রোকেয়া",pritilata:"প্রীতিলতা",
juddho:"যুদ্ধ",war:"যুদ্ধ",ww1:"প্রথম বিশ্বযুদ্ধ",ww2:"দ্বিতীয় বিশ্বযুদ্ধ",hitler:"হিটলার",napoleon:"নেপোলিয়ন",
mughal:"মুঘল",akbar:"আকবর",babur:"বাবর",aurangzeb:"আওরঙ্গজেব",shahjahan:"শাহজাহান",tajmahal:"তাজমহল",
gupta:"গুপ্ত",maurya:"মৌর্য",ashoka:"অশোক",pala:"পাল",sena:"সেন",sultan:"সুলতান",british:"ব্রিটিশ",
eastindia:"ইস্ট ইন্ডিয়া",partition:"দেশভাগ",famine:"দুর্ভিক্ষ",titanic:"টাইটানিক",bermuda:"বারমুডা",
egypt:"মিশর",pyramid:"পিরামিড",cleopatra:"ক্লিওপেট্রা",rome:"রোম",roman:"রোমান",greece:"গ্রিস",
alexander:"আলেকজান্ডার",sparta:"স্পার্টা",maya:"মায়া",inca:"ইনকা",aztec:"আজটেক",china:"চীন",japan:"জাপান",
russia:"রাশিয়া",soviet:"সোভিয়েত",america:"আমেরিকা",einstein:"আইনস্টাইন",newton:"নিউটন",tesla:"টেসলা",
curie:"কুরি",galileo:"গ্যালিলিও",darwin:"ডারউইন",turing:"টিউরিং",bose:"বসু",jagadish:"জগদীশ",satyendra:"সত্যেন্দ্র",
rabindranath:"রবীন্দ্রনাথ",nazrul:"নজরুল",lalon:"লালন",vidyasagar:"বিদ্যাসাগর",raja:"রাজা",empire:"সাম্রাজ্য",
ancient:"প্রাচীন",civilization:"সভ্যতা",discovery:"আবিষ্কার",invention:"উদ্ভাবন",spy:"গুপ্তচর",treasure:"গুপ্তধন"
};
function expandPhonetic(q){
var low = String(q || "").toLowerCase().trim();
if (!low || !/[a-z]/.test(low)) return [];
var out = [];
low.split(/\s+/).forEach(function(tok){
var clean = tok.replace(/[^a-z0-9]/g, "");
if (BN_PHONETIC[clean] && out.indexOf(BN_PHONETIC[clean]) < 0) out.push(BN_PHONETIC[clean]);
else if (clean.length >= 3) {
Object.keys(BN_PHONETIC).forEach(function(k){
if (k.indexOf(clean) === 0 && out.indexOf(BN_PHONETIC[k]) < 0) out.push(BN_PHONETIC[k]);
});
}
});
return out;
}
var suggestedTerms = ["পলাশী", "সিন্ধু সভ্যতা", "মহাকাশ", "বেগম রোকেয়া"];
function readRecent(){ try { var a = JSON.parse(localStorage.getItem("dpRecentSearches") || "[]"); return Array.isArray(a) ? a.filter(Boolean).slice(0, 6) : []; } catch(e){ return []; } }
function saveRecent(term){ term = String(term || "").trim(); if (!term) return; var a = readRecent().filter(function(x){ return x.toLowerCase() !== term.toLowerCase(); }); a.unshift(term); try { localStorage.setItem("dpRecentSearches", JSON.stringify(a.slice(0, 6))); } catch(e){ if (window.DP && DP.debug) DP.debug(e); } }
function removeRecent(term){ var a = readRecent().filter(function(x){ return x.toLowerCase() !== String(term || "").toLowerCase(); }); try { localStorage.setItem("dpRecentSearches", JSON.stringify(a)); } catch(e){ if (window.DP && DP.debug) DP.debug(e); } renderRecent(); }
function syncClearBtn(){ if (clearBtn) clearBtn.classList.toggle("d-none", !String(input.value || "").length); }
function renderRecent(){
if (!recentBox) return;
var items = readRecent();
if (!items.length) {
if (recLabel) recLabel.textContent = "জনপ্রিয় অনুসন্ধান";
if (clearRecBtn) clearRecBtn.classList.add("d-none");
recentBox.innerHTML = suggestedTerms.map(function(t){
return "<span class='dp-recent-chip'><button type='button' class='dp-recent-search' data-sterm='" + esc(t) + "'>" + esc(t) + "</button></span>";
}).join("");
return;
}
if (recLabel) recLabel.textContent = "সাম্প্রতিক অনুসন্ধান";
if (clearRecBtn) clearRecBtn.classList.remove("d-none");
recentBox.innerHTML = items.map(function(t){
return "<span class='dp-recent-chip'><button type='button' class='dp-recent-search' data-sterm='" + esc(t) + "'>" + esc(t) + "</button><button type='button' class='dp-recent-del' data-del-sterm='" + esc(t) + "' aria-label='" + esc(t) + " মুছুন'>×</button></span>";
}).join("");
}
function renderResults(posts, heading, queryStr){
kbIdx = -1;
if (resHead) resHead.textContent = heading || "ফলাফল";
if (resCount) resCount.textContent = posts.length ? (toBn(posts.length) + "টি গল্প") : "";
if (!resBox) return;
if (!posts.length) {
var recover = cachedAll.slice(0, 4);
resBox.innerHTML = "<div class='dp-search-empty'>কোনো ফলাফল পাওয়া যায়নি। কাছাকাছি বানান বা ভিন্ন বিভাগ দিয়ে চেষ্টা করুন।</div>" +
recover.map(function(p){
return "<a class='dp-sm-item' href='" + esc(safeUrl(p.url)) + "'><span class='dp-sm-info'><span class='dp-sm-title'>" + esc(postTitle(p)) + "</span><span class='dp-sm-meta'><span class='dp-sm-cat-tag'>" + esc(postLabel(p)) + "</span></span></span></a>";
}).join("");
return;
}
var glossBanner = ""; if (queryStr && queryStr.length >= 2 && _dpIdxMem && Array.isArray(_dpIdxMem.glossary)) { var gq = normBn(queryStr); var gHit = _dpIdxMem.glossary.find(function(g){ return g && g.term && normBn(g.term).indexOf(gq) > -1; }); if (gHit) glossBanner = "<div class=\"dp-sm-gloss-hit\"><div class=\"dp-sm-gloss-kicker\">শব্দকোষ থেকে তাৎক্ষণিক ব্যাখ্যা</div><strong>" + esc(gHit.term) + "</strong><p>" + esc(gHit.definition || "") + "</p>" + (gHit.url ? "<a href=\"" + esc(safeUrl(gHit.url)) + "\">মূল প্রবন্ধ: " + esc(gHit.postTitle || "পড়ুন") + " →</a>" : "") + "</div>"; } resBox.innerHTML = glossBanner + posts.slice(0, 10).map(function(p){
var th = p.img ? "<img src='" + esc(optImg(p.img, 180, 120)) + "' alt='' width='80' height='54' loading='eager' decoding='async' onerror='this.remove()'/>" : "<span class='thumb-placeholder d-block w-100 h-100'></span>";
var snip = (queryStr && p.summary) ? ("<span class='dp-sm-snippet'>" + hlText(p.summary.slice(0, 110), queryStr) + "</span>") : "";
return "<a class='dp-sm-item' href='" + esc(safeUrl(p.url)) + "'><span class='dp-sm-thumb'>" + th + "</span><span class='dp-sm-info'><span class='dp-sm-title'>" + hlText(postTitle(p), queryStr) + "</span>" + snip + "<span class='dp-sm-meta'><span class='dp-sm-cat-tag'>" + esc(postLabel(p)) + "</span>" + (p.date ? "<span>· " + esc(p.date) + "</span>" : "") + "</span></span><span aria-hidden='true' class='dp-sm-arrow'>→</span></a>";
}).join("");
}
function populateCats(){
if (!catsBox || catsBox._built) return;
catsBox._built = true;
var labels = [];
document.querySelectorAll(".new-sidebar-labels a, #dp-cat-strip a").forEach(function(a){
var name = (a.getAttribute("data-cat") || "").trim();
if (!name) {
var nameEl = a.querySelector(".dp-sb-tile-name, .dp-cat-card-name");
name = nameEl ? nameEl.textContent.trim() : a.textContent.trim();
}
if (name && name.charAt(0) !== "#" && !isMetaLabel(name) && labels.indexOf(name) < 0) labels.push(name);
});
if (!labels.length) {
Object.keys(getLabelDescs()).forEach(function(k){ if (labels.indexOf(k) < 0) labels.push(k); });
}
var chips = ["<button type='button' class='dp-sm-cat-chip' data-sm-cat='' aria-pressed='true'>সব বিভাগ</button>"];
labels.slice(0, 14).forEach(function(l){ chips.push("<button type='button' class='dp-sm-cat-chip' data-sm-cat='" + esc(l) + "' aria-pressed='false'>" + esc(l) + "</button>"); });
catsBox.innerHTML = chips.join("");
}
function sortSearchList(arr, q){
var list = arr.slice();
if (sortMode === "latest") {
list.sort(function(a, b){
var ta = a.effectiveTs || Date.parse(a.publishedIso || "") || 0;
var tb = b.effectiveTs || Date.parse(b.publishedIso || "") || 0;
return tb - ta;
});
} else if (q) {
var ql = q.toLowerCase();
list.sort(function(a, b){
var sa = (nfc(a.title).toLowerCase().indexOf(ql) > -1 ? 10 : 0) + ((a.labels || []).indexOf(activeCat) > -1 ? 3 : 0);
var sb = (nfc(b.title).toLowerCase().indexOf(ql) > -1 ? 10 : 0) + ((b.labels || []).indexOf(activeCat) > -1 ? 3 : 0);
return sb - sa;
});
}
return list;
}
function runSearch(){
syncClearBtn();
var q = nfc(input.value).trim();
if (abortCtrl) { try { abortCtrl.abort(); } catch(e){ if (window.DP && DP.debug) DP.debug(e); } }
if (!q) {
var list = activeCat ? cachedAll.filter(function(p){ return (p.labels || []).indexOf(activeCat) > -1; }) : cachedAll;
renderResults(sortSearchList(list, ""), activeCat ? (activeCat + " — সাম্প্রতিক") : "সাম্প্রতিক গল্প", "");
return;
}
var nq = normBn(q);
var altTerms = expandPhonetic(q).map(normBn);
var queryTerms = [nq].concat(altTerms).filter(Boolean);
var localHits = cachedAll.filter(function(p){
var matchCat = !activeCat || (p.labels || []).indexOf(activeCat) > -1;
if (!matchCat) return false;
var hay = normBn(p.title + " " + (p.summary || "") + " " + (p.era || "") + " " + (p.people || []).join(" ") + " " + (p.places || []).join(" ") + " " + (p.labels || []).join(" ") + " " + (p.rawLabels || []).join(" "));
return queryTerms.some(function(t){ return hay.indexOf(t) > -1; });
});
var feedQ = altTerms.length ? expandPhonetic(q)[0] : q;
if (localHits.length) renderResults(sortSearchList(localHits, q), "তাত্ক্ষণিক ফলাফল", q);
if (typeof fetch !== "function") return;
abortCtrl = typeof AbortController === "function" ? new AbortController() : null;
fetchFeed(activeCat, 8, { query: feedQ, signal: abortCtrl ? abortCtrl.signal : undefined }).then(function(r){
var merged = localHits.slice(), seen = {};
merged.forEach(function(p){ seen[p.norm] = true; });
(r.posts || []).forEach(function(p){ if (!seen[p.norm]) { seen[p.norm] = true; merged.push(p); } });
renderResults(sortSearchList(merged, q), "অনুসন্ধানের ফলাফল", q);
}).catch(function(e){ if (window.DP && DP.debug) DP.debug(e); });
}
function openModal(){
DP._searchOpener = document.activeElement;
modal.inert = false; modal.removeAttribute("inert"); modal.classList.add("is-open"); modal.setAttribute("aria-hidden", "false");
if (trigger) trigger.setAttribute("aria-expanded", "true");
lockScroll(true, "search");
populateCats(); renderRecent(); syncClearBtn(); trapFocus(modal);
setTimeout(function(){ input.focus(); input.select(); }, 40);
function mapSearchRows(list){
return (list || []).map(function(x){
var pls = Array.isArray(x.pl || x.places) ? (x.pl || x.places).map(function(pl){ return typeof pl === "string" ? pl : (pl && pl.name) || ""; }).filter(Boolean) : [];
return { title: x.t || x.title || "", url: x.u || x.url || "#", norm: normUrl(x.u || x.url || ""), img: x.i || x.img || "", labels: x.c || x.labels || [], rawLabels: x.c || x.labels || [], era: x.e || x.era || "", people: x.p || x.people || [], places: pls, summary: x.s || x.summary || "", date: x.d || x.date || "", effectiveTs: x.ts || (x.published ? Date.parse(x.published) : 0) || 0 };
});
}
if (DP._indexData && Array.isArray(DP._indexData.posts) && DP._indexData.posts.length > cachedAll.length) {
cachedAll = mapSearchRows(DP._indexData.posts);
idxLoaded = true;
}
if (!idxLoaded && typeof fetch === "function") {
idxLoaded = true;
var sCfg = getCfg(), sUrl = safeUrl(sCfg.search_index_url || "https://cdn.jsdelivr.net/gh/easinarafat81/pratnalap-assets@main/data/search-index.json");
var mUrl = safeUrl(sCfg.meta_index_url || "https://cdn.jsdelivr.net/gh/easinarafat81/pratnalap-assets@main/data/pratnalap-index.json");
var fetchIdx = function(u){ return fetch(u, { cache: "no-cache" }).then(function(r){ if (!r.ok) throw new Error(r.status); return r.json(); }); };
if (sUrl && sUrl !== "#" && /^https?:\/\//i.test(sUrl)) {
fetchIdx(sUrl).then(function(arr){
var list = Array.isArray(arr) ? arr : (arr && Array.isArray(arr.posts) ? arr.posts : []);
var idxPosts = (DP._indexData && Array.isArray(DP._indexData.posts)) ? DP._indexData.posts : [];
var best = idxPosts.length > list.length ? idxPosts : list;
if (best.length) {
cachedAll = mapSearchRows(best);
runSearch();
return;
}
throw new Error("empty");
}).catch(function(){
(mUrl && mUrl !== "#" && /^https?:\/\//i.test(mUrl) ? fetchIdx(mUrl).then(function(d){ return (d && Array.isArray(d.posts) && d.posts.length) ? mapSearchRows(d.posts) : []; }).catch(function(){ return []; }) : Promise.resolve([])).then(function(rows){
if (rows.length) { cachedAll = rows; runSearch(); return; }
(DP._homeFeedReq || fetchFeed("", 50)).then(function(r){ cachedAll = r.posts || []; runSearch(); });
});
});
} else {
(DP._homeFeedReq || fetchFeed("", 50)).then(function(r){ cachedAll = r.posts || []; runSearch(); });
}
} else runSearch();
}
function closeModal(){
modal.classList.remove("is-open"); modal.setAttribute("aria-hidden", "true"); modal.inert = true;
if (trigger) trigger.setAttribute("aria-expanded", "false");
lockScroll(false, "search");
if (DP._searchOpener && DP._searchOpener.focus) DP._searchOpener.focus();
}
DP.openSearch = openModal;
if (trigger) trigger.addEventListener("click", openModal);
if (closeBtn) closeBtn.addEventListener("click", closeModal);
if (clearBtn) clearBtn.addEventListener("click", function(){ input.value = ""; syncClearBtn(); input.focus(); runSearch(); });
if (clearRecBtn) clearRecBtn.addEventListener("click", function(){ try { localStorage.removeItem("dpRecentSearches"); } catch(e){ if (window.DP && DP.debug) DP.debug(e); } renderRecent(); });
modal.addEventListener("click", function(ev){ if (ev.target === modal) closeModal(); });
input.addEventListener("input", function(){ syncClearBtn(); clearTimeout(debounceT); debounceT = setTimeout(runSearch, 220); });
input.addEventListener("keydown", function(ev){
var links = Array.prototype.slice.call(resBox.querySelectorAll("a.dp-sm-item"));
if (!links.length) return;
if (ev.key === "ArrowDown") { ev.preventDefault(); kbIdx = (kbIdx + 1) % links.length; links.forEach(function(l,i){ l.classList.toggle("is-kb-active", i === kbIdx); }); links[kbIdx].scrollIntoView({ block: "nearest" }); }
else if (ev.key === "ArrowUp") { ev.preventDefault(); kbIdx = (kbIdx - 1 + links.length) % links.length; links.forEach(function(l,i){ l.classList.toggle("is-kb-active", i === kbIdx); }); links[kbIdx].scrollIntoView({ block: "nearest" }); }
else if (ev.key === "Enter" && kbIdx >= 0 && links[kbIdx]) { ev.preventDefault(); saveRecent(input.value); window.location.href = links[kbIdx].href; }
});
if (resBox) resBox.addEventListener("click", function(ev){ if (ev.target.closest("a.dp-sm-item") && String(input.value || "").trim()) saveRecent(input.value); });
if (form) form.addEventListener("submit", function(){ saveRecent(input.value); });
if (recentBox) recentBox.addEventListener("click", function(ev){
var d = ev.target.closest("[data-del-sterm]");
if (d) { removeRecent(d.getAttribute("data-del-sterm")); return; }
var b = ev.target.closest("[data-sterm]");
if (!b) return;
input.value = b.getAttribute("data-sterm") || "";
saveRecent(input.value);
runSearch();
});
if (catsBox) catsBox.addEventListener("click", function(ev){
var b = ev.target.closest("[data-sm-cat]"); if (!b) return;
activeCat = b.getAttribute("data-sm-cat") || "";
catsBox.querySelectorAll("[data-sm-cat]").forEach(function(x){ x.setAttribute("aria-pressed", x === b ? "true" : "false"); });
runSearch();
});
var smSort = document.getElementById("dp-sm-sort");
if (smSort) smSort.addEventListener("click", function(ev){
var sb = ev.target.closest("[data-sm-sort]"); if (!sb) return;
sortMode = sb.getAttribute("data-sm-sort") || "relevance";
smSort.querySelectorAll("[data-sm-sort]").forEach(function(x){ x.setAttribute("aria-pressed", x === sb ? "true" : "false"); });
runSearch();
});
document.addEventListener("keydown", function(ev){
if (ev.key === "Escape" && modal.classList.contains("is-open")) { closeModal(); return; }
var isCmdK = (ev.key.toLowerCase() === "k" && (ev.ctrlKey || ev.metaKey));
var isSlash = (ev.key === "/" && !ev.ctrlKey && !ev.metaKey && !ev.altKey);
if (isCmdK || isSlash) {
var tag = (document.activeElement && document.activeElement.tagName) || "";
if (isSlash && (/^(INPUT|TEXTAREA|SELECT)$/.test(tag) || (document.activeElement && document.activeElement.isContentEditable))) return;
ev.preventDefault();
openModal();
}
});
}
function initPrefetch(){
var conn = navigator.connection || navigator.mozConnection || navigator.webkitConnection;
if (conn && (conn.saveData || /(2g|slow-2g)/i.test(conn.effectiveType || ""))) return;
if (HTMLScriptElement.supports && HTMLScriptElement.supports("speculationrules")) return;
var prefetched = {};
function prefetchUrl(href){
if (!href || prefetched[href]) return;
try {
var u = new URL(href, location.href);
if (u.origin !== location.origin || u.pathname === location.pathname || /\/search\?.*q=|\/b\//i.test(u.pathname + u.search)) return;
prefetched[href] = true;
var l = document.createElement("link");
l.rel = "prefetch"; l.href = u.href; l.as = "document";
document.head.appendChild(l);
} catch(e){ if (window.DP && DP.debug) DP.debug(e); }
}
var hoverT = null;
document.addEventListener("pointerover", function(ev){
var a = ev.target && ev.target.closest ? ev.target.closest("a[href]") : null;
if (!a || a.classList.contains("no-prefetch") || (a.rel || "").indexOf("nofollow") > -1) return;
clearTimeout(hoverT);
hoverT = setTimeout(function(){ prefetchUrl(a.href); }, 65);
}, { passive: true });
document.addEventListener("touchstart", function(ev){
var a = ev.target && ev.target.closest ? ev.target.closest("a[href]") : null;
if (a && !a.classList.contains("no-prefetch")) prefetchUrl(a.href);
}, { passive: true });
}
function isRealSocialHref(h){
if (!h) return false;
var s = h.trim();
if (!/^https?:\/\//i.test(s) || s === "#") return false;
try {
var u = new URL(s);
if (u.pathname === "/" || u.pathname === "") return false;
return true;
} catch(e){ return false; }
}
function initFooter(){
var yr = toBn(String(new Date().getFullYear()));
var ftBrand = document.querySelector(".dp-ft-brand, .dp-co-brand"), ftLogoImg = document.getElementById("dp-footer-logo-img");
if (ftBrand && ftLogoImg) { var sFt = ftLogoImg.getAttribute("src") || ""; if (sFt && sFt.indexOf("data:image/gif") !== 0) ftBrand.classList.add("has-logo-img"); }
document.querySelectorAll(".dp-dyn-year").forEach(function(el){ el.textContent = yr; });
var ftGrid = document.getElementById("footer-widget");
var ftLinks = Array.prototype.slice.call(document.querySelectorAll("#LinkList2 .social-media a[href]")).filter(function(a){ return isRealSocialHref(a.getAttribute("href")); });
var dpMap=[["messenger","messenger"],["m.me","messenger"],["facebook","facebook"],["fb.com","facebook"],["threads","threads"],["instagram","instagram"],["youtube","youtube"],["youtu.be","youtube"],["telegram","telegram"],["t.me","telegram"],["whatsapp","whatsapp"],["wa.me","whatsapp"],["linkedin","linkedin"],["pinterest","pinterest"],["pin.it","pinterest"],["reddit","reddit"],["bluesky","bluesky"],["bsky.app","bluesky"],["mastodon","mastodon"],["tumblr","tumblr"],["twitter","x"],["x.com","x"],["mailto:","mail"],["email","mail"],["mail","mail"],["rss","rss"],["feed","rss"],["website","globe"]];dpMap.push(["ফেসবুক","facebook"],["ইনস্টাগ্রাম","instagram"],["ইউটিউব","youtube"],["টেলিগ্রাম","telegram"],["হোয়াটসঅ্যাপ","whatsapp"],["মেসেন্জার","messenger"],["ইমেইল","mail"],["ফিড","rss"],["ওয়েবসাইট","globe"]);document.querySelectorAll(".social-media a[href]").forEach(function(a){var s=((a.getAttribute("aria-label")||"")+" "+(a.href||"")).toLowerCase(),ic="globe";if((a.getAttribute("aria-label")||"").trim().toLowerCase()==="x")ic="x";for(var i=0;i<dpMap.length;i++){if(s.indexOf(dpMap[i][0])>-1){ic=dpMap[i][1];break;}}var u=a.querySelector("use");if(u)u.setAttribute("href","#i-"+ic);a.classList.add("i-"+ic);});
var sbSec = document.getElementById("new-sidebar-social-section");
var sbBox = document.querySelector("#new-sidebar-social-section .new-sidebar-social");
if (sbSec && sbBox) {
if (ftLinks.length) {
sbBox.innerHTML = ftLinks.map(function(a){
var cl = a.cloneNode(true);
if (!cl.textContent.trim()) {
var sp = document.createElement("span");
var href = (cl.getAttribute("href") || "").toLowerCase();
sp.textContent = (href.indexOf("facebook.") > -1 || cl.classList.contains("i-facebook")) ? "Facebook" : (cl.getAttribute("aria-label") || "Social");
cl.appendChild(sp);
}
return cl.outerHTML;
}).join("");
sbBox.classList.add("has-links");
sbSec.classList.add("has-links");
} else {
var existingValid = Array.prototype.slice.call(sbBox.querySelectorAll("a[href]")).filter(function(a){ return isRealSocialHref(a.getAttribute("href")); });
sbBox.classList.toggle("has-links", existingValid.length > 0);
sbSec.classList.toggle("has-links", existingValid.length > 0);
}
}
}
function buildArchiveCardHtml(p){
var base = baseOrigin(), cat = postLabel(p), uSafe = esc(safeUrl(p.url)), tSafe = esc(postTitle(p));
var cHref = esc(base + "/search/label/" + encodeURIComponent(cat));
return "<div class='post-card h-100 overflow-hidden position-relative' data-post-url='" + uSafe + "'>" +
"<div class='item-thumbnail'>" +
"<a class='dp-bg-light d-block ratio ratio-16x9' href='" + uSafe + "' rel='bookmark'>" + imgTag(p, "w800-h450-c", false) + "</a>" +
"<button type='button' class='dp-card-bm-btn' aria-label='সংরক্ষণ করুন' aria-pressed='false' data-bm-url='" + uSafe + "' data-bm-title='" + tSafe + "' data-bm-img='" + esc(postImage(p)) + "' data-bm-cat='" + esc(cat) + "'><svg aria-hidden='true' class='dp-icon'><use href='#i-bookmark'/></svg></button>" +
"</div>" +
"<div class='item-content'>" +
"<div class='dp-card-meta-row'>" +
"<span class='dp-card-meta-left'><a class='dp-card-cat-link' href='" + cHref + "' rel='tag'>" + esc(cat) + "</a>" + (p.isUpdated ? "<span class='dp-updated-pill'>হালনাগাদ</span>" : "") + "</span>" +
(p.date ? "<time class='dp-card-date' datetime='" + esc(p.isUpdated ? p.updatedIso : p.publishedIso) + "'>" + esc(p.date) + "</time>" : "") +
"</div>" +
"<h3 class='item-title mb-0'><a class='text-reset' href='" + uSafe + "'>" + tSafe + "</a></h3>" +
(p.summary ? "<p class='dp-card-excerpt'>" + esc(p.summary) + "</p>" : "") +
"</div></div>";
}
function initPagination(targetPostCount){
var blogGridEl = document.getElementById("blog-content");
if (!blogGridEl || typeof fetch !== "function") return;
var pagerHook = document.getElementById("dp-archive-pager");
var params = new URLSearchParams(window.location.search);
var isSearchQuery = !!params.get("q");
var isDateArchive = /^\/\d{4}(\/\d{2})?\/?$/.test(window.location.pathname || "");
var isLabel = window.location.pathname.indexOf("/search/label/") === 0;
var labelName = isLabel ? decodeURIComponent(window.location.pathname.replace("/search/label/", "").split("/")[0]) : "";
var perPage = Math.max(4, parseInt(params.get("max-results"), 10) || 12);
function getHookNext(root){
var el = (root || document).getElementById ? (root || document).getElementById("dp-archive-pager") : root.querySelector("#dp-archive-pager");
if (!el) return "";
var a = el.querySelector("a.pager-next");
return (a && a.getAttribute("href")) || el.getAttribute("data-next-url") || "";
}
function collectSeen(){
var seen = {};
blogGridEl.querySelectorAll("[data-post-url], a[href]").forEach(function(n){
var raw = n.getAttribute("data-post-url") || n.getAttribute("href") || "";
if (!raw || raw.indexOf("/search/") > -1 || raw.indexOf("#") === 0) return;
var nu = normUrl(raw);
if (nu) seen[nu] = true;
});
if (!labelName && !isSearchQuery && !isDateArchive && DP.shownUrls && DP.shownUrls.forEach) {
DP.shownUrls.forEach(function(u){ if (u) seen[u] = true; });
}
return seen;
}
function hydrateAppended(){
if (DP.cleanExcerpts) DP.cleanExcerpts(blogGridEl);
DP.syncBookmarks();
if (DP.bindReveals) DP.bindReveals();
blogGridEl.querySelectorAll("time[datetime]").forEach(function(el){
if (el.getAttribute("data-dp-fmt")) return;
el.setAttribute("data-dp-fmt", "1");
var pubIso = el.getAttribute("data-published") || el.getAttribute("datetime") || "", updIso = el.getAttribute("data-updated") || "";
var upd = isPostUpdated(pubIso, updIso), f = relTimeBn(Date.parse(upd ? updIso : pubIso)) || fmtDate(upd ? updIso : pubIso);
if (f) el.textContent = f;
});
}
function mountPagerShell(){
var existing = document.getElementById("dp-load-more-wrap");
if (existing) return existing;
var lmWrap = document.createElement("div");
lmWrap.className = "dp-load-more-wrap"; lmWrap.id = "dp-load-more-wrap";
lmWrap.innerHTML = "<div aria-live='polite' class='dp-inf-status' id='dp-inf-status'><span class='dp-inf-spinner' aria-hidden='true'></span><span class='dp-inf-msg'>আরও গল্প দেখতে বোতামে ক্লিক করুন</span></div><button type='button' class='dp-load-more-btn' id='dp-load-more-btn'>আরও গল্প দেখুন</button>";
var anchorNode = (pagerHook && pagerHook.parentNode === blogGridEl.parentNode) ? pagerHook : blogGridEl.nextSibling;
blogGridEl.parentNode.insertBefore(lmWrap, anchorNode);
if (pagerHook) pagerHook.classList.add("d-none");
return lmWrap;
}
if (!isSearchQuery && !isDateArchive) {
if (!labelName) DP._homeFeedReq = DP._homeFeedReq || fetchFeed("", 50);
var initReq = !labelName ? DP._homeFeedReq : fetchFeed(labelName, Math.max(perPage * 2, 24), { startIndex: 1 });
initReq.then(function(firstRes){
if (!firstRes || firstRes._dpFailed) {
var fbNext = getHookNext(document);
if (fbNext) setupHtmlInfinite(fbNext);
return;
}
var totalKnown = Math.max((firstRes.posts || []).length, firstRes.totalResults || 0);
var pool = (firstRes.posts || []).slice();
var nextStartIdx = pool.length + 1;
var curSeen = collectSeen();
var curCount = Object.keys(curSeen).length;
var unseenInPool = pool.filter(function(p){ return p && p.norm && !curSeen[p.norm]; }).length;
if (unseenInPool === 0 && nextStartIdx > totalKnown) {
if (pagerHook) pagerHook.classList.add("d-none");
return;
}
var lmWrap = mountPagerShell();
var lmBtn = lmWrap.querySelector("#dp-load-more-btn");
var infMsg = lmWrap.querySelector(".dp-inf-msg");
var isLoading = false, finished = false, io = null, hasFailed = false;
function finishAll(){
finished = true;
lmWrap.classList.remove("is-loading");
if (io) { try { io.disconnect(); } catch(e){} io = null; }
lmBtn.textContent = "সব গল্প দেখা হয়ে গেছে";
lmBtn.setAttribute("aria-busy", "false");
lmBtn.disabled = true;
if (infMsg) infMsg.textContent = "সকল প্রবন্ধ প্রদর্শিত হয়েছে";
}
function appendBatchFromPool(){
var seenNow = collectSeen();
var frag = document.createDocumentFragment(), added = 0;
var remaining = [];
for (var i = 0; i < pool.length; i++) {
var p = pool[i];
if (!p || !p.norm || seenNow[p.norm]) continue;
if (added < perPage) {
seenNow[p.norm] = true;
if (DP.shownUrls) DP.shownUrls.add(p.norm);
var art = document.createElement("article");
art.className = "item-post" + (p.isUpdated ? " is-updated-post" : ""); art.setAttribute("data-post-url", p.url || "");
art.innerHTML = buildArchiveCardHtml(p);
frag.appendChild(art);
added++;
} else {
remaining.push(p);
}
}
pool = remaining;
if (added > 0) {
blogGridEl.appendChild(frag);
hydrateAppended();
}
return added;
}
function loadNextPage(){
if (isLoading || finished) return;
isLoading = true; hasFailed = false;
lmWrap.classList.add("is-loading");
lmBtn.disabled = true; lmBtn.setAttribute("aria-busy", "true"); lmBtn.textContent = "লোড হচ্ছে…";
if (infMsg) infMsg.textContent = "আরও গল্প আনা হচ্ছে…";
var fromPool = appendBatchFromPool();
if (fromPool > 0) {
isLoading = false;
lmWrap.classList.remove("is-loading");
if (pool.length === 0 && nextStartIdx > totalKnown) { finishAll(); }
else {
lmBtn.disabled = false; lmBtn.setAttribute("aria-busy", "false"); lmBtn.textContent = "আরও গল্প দেখুন";
if (infMsg) infMsg.textContent = "আরও গল্প দেখতে বোতামে ক্লিক করুন";
}
return;
}
if (nextStartIdx > totalKnown) { isLoading = false; finishAll(); return; }
function fetchSlice(hops){
if (nextStartIdx > totalKnown || hops > 4) { isLoading = false; finishAll(); return; }
var chunkSize = Math.max(perPage * 2, 20);
fetchFeed(labelName, chunkSize, { startIndex: nextStartIdx }).then(function(r){
if (!r || r._dpFailed) throw new Error("feed-error");
var got = r.posts || [];
if (r.totalResults && r.totalResults > totalKnown) totalKnown = r.totalResults;
nextStartIdx += got.length;
if (!got.length) { isLoading = false; finishAll(); return; }
pool = pool.concat(got);
var addedNow = appendBatchFromPool();
if (addedNow === 0 && nextStartIdx <= totalKnown) { fetchSlice(hops + 1); return; }
isLoading = false;
lmWrap.classList.remove("is-loading");
if (addedNow === 0 || (pool.length === 0 && nextStartIdx > totalKnown)) { finishAll(); }
else {
lmBtn.disabled = false; lmBtn.setAttribute("aria-busy", "false"); lmBtn.textContent = "আরও গল্প দেখুন";
if (infMsg) infMsg.textContent = "আরও গল্প দেখতে বোতামে ক্লিক করুন";
}
}).catch(function(){
isLoading = false; hasFailed = true;
lmWrap.classList.remove("is-loading");
lmBtn.disabled = false; lmBtn.setAttribute("aria-busy", "false"); lmBtn.textContent = "আবার চেষ্টা করুন";
if (infMsg) infMsg.textContent = "নেটওয়ার্ক সমস্যা — নিচের বোতামে ক্লিক করুন";
toast("গল্প লোড করা যায়নি, আবার চেষ্টা করুন", "err");
});
}
fetchSlice(0);
}
lmBtn.addEventListener("click", loadNextPage);
});
return;
}
function setupHtmlInfinite(initialNextUrl){
var lmNextUrl = initialNextUrl;
if (!lmNextUrl) return;
var lmWrap = mountPagerShell();
var lmBtn = lmWrap.querySelector("#dp-load-more-btn");
var infMsg = lmWrap.querySelector(".dp-inf-msg");
var isLoading = false, finished = false, io = null, hasFailed = false;
function finishAll(){
finished = true;
lmWrap.classList.remove("is-loading");
if (io) { try { io.disconnect(); } catch(e){} io = null; }
lmBtn.textContent = "সব গল্প দেখা হয়ে গেছে";
lmBtn.setAttribute("aria-busy", "false");
lmBtn.disabled = true;
if (infMsg) infMsg.textContent = "সকল প্রবন্ধ প্রদর্শিত হয়েছে";
}
function loadNextHtml(hops){
if (isLoading || finished || !lmNextUrl) return;
isLoading = true; hasFailed = false;
lmWrap.classList.add("is-loading");
lmBtn.disabled = true; lmBtn.setAttribute("aria-busy", "true"); lmBtn.textContent = "লোড হচ্ছে…";
if (infMsg) infMsg.textContent = "আরও গল্প আনা হচ্ছে…";
fetch(lmNextUrl, { credentials: "same-origin" }).then(function(r){ if (!r.ok) throw new Error("HTTP " + r.status); return r.text(); }).then(function(docHtml){
var doc = new DOMParser().parseFromString(docHtml, "text/html");
var fetchedCards = doc.querySelectorAll("#blog-content > .item-post");
var seenNow = collectSeen();
var frag = document.createDocumentFragment(), added = 0;
fetchedCards.forEach(function(art){
var pu = art.querySelector("[data-post-url]"), nu = pu ? normUrl(pu.getAttribute("data-post-url")) : "";
if (nu && seenNow[nu]) return;
if (nu) seenNow[nu] = true;
frag.appendChild(document.importNode(art, true));
added++;
});
if (added > 0) { blogGridEl.appendChild(frag); hydrateAppended(); }
lmNextUrl = getHookNext(doc);
isLoading = false;
if (added === 0 && lmNextUrl && (hops || 0) < 3) { loadNextHtml((hops || 0) + 1); return; }
lmWrap.classList.remove("is-loading");
if (!lmNextUrl || !added) { finishAll(); }
else {
lmBtn.disabled = false; lmBtn.setAttribute("aria-busy", "false"); lmBtn.textContent = "আরও গল্প দেখুন";
if (infMsg) infMsg.textContent = "আরও গল্প দেখতে বোতামে ক্লিক করুন";
}
}).catch(function(){
isLoading = false; hasFailed = true;
lmWrap.classList.remove("is-loading");
lmBtn.disabled = false; lmBtn.setAttribute("aria-busy", "false"); lmBtn.textContent = "আবার চেষ্টা করুন";
if (infMsg) infMsg.textContent = "নেটওয়ার্ক সমস্যা — নিচের বোতামে ক্লিক করুন";
toast("গল্প লোড করা যায়নি, আবার চেষ্টা করুন", "err");
});
}
lmBtn.addEventListener("click", function(){ loadNextHtml(0); });
}
var initialNext = getHookNext(document);
if (initialNext) setupHtmlInfinite(initialNext);
}
function wireSlider(mount, cfg){
if (!mount || mount._wired) return;
var shell = mount.querySelector(".dp-slider-shell"); if (!shell) return;
var wantCount = Math.max(1, Math.min(10, parseInt(cfg.slider_count, 10) || 5));
function getSlides(){ return Array.prototype.slice.call(mount.querySelectorAll(".dp-slide")); }
function getSegs(){ return Array.prototype.slice.call(mount.querySelectorAll(".dp-slider-seg")); }
function trimSlides(maxN){
var sAll = getSlides(), gAll = getSegs();
sAll.forEach(function(s, i){ if (i >= maxN) s.remove(); });
gAll.forEach(function(g, i){ if (i >= maxN) g.remove(); });
}
trimSlides(wantCount);
var slides = getSlides();
var segs = getSegs(); segs.forEach(function(s, i){ s.setAttribute("aria-label", "স্লাইড " + toBn(i + 1)); });
mount._wired = true;
var autoOn = !isOff(cfg, "slider_autoplay");
var intervalMs = Math.max(2500, Math.min(15000, parseInt(cfg.slider_interval, 10) || 5000));
shell.style.setProperty("--dp-slide-dur", intervalMs + "ms");
if (!autoOn) shell.classList.add("is-static");
var cur = 0, timer = null, hoverPaused = false, kbFocusPaused = false, inView = true;
function isPaused(){ return hoverPaused || kbFocusPaused || !inView || document.hidden; }
function syncPauseClass(){ shell.classList.toggle("is-paused", isPaused()); }
function hydrate(el){
var img = el && el.querySelector("img[data-src]"); if (!img) return;
if (img.getAttribute("data-srcset")) { img.srcset = img.getAttribute("data-srcset"); img.removeAttribute("data-srcset"); }
img.src = img.getAttribute("data-src"); img.removeAttribute("data-src");
}
function stopTimer(){ if (timer) { clearInterval(timer); timer = null; } }
function restart(){
stopTimer();
syncPauseClass();
if (!autoOn || isPaused() || slides.length <= 1) return;
timer = setInterval(function(){ if (!isPaused()) goTo(cur + 1, false); }, intervalMs);
}
function goTo(n, user){
if (!slides.length) return;
cur = (n + slides.length) % slides.length;
hydrate(slides[cur]); hydrate(slides[(cur + 1) % slides.length]);
slides.forEach(function(el, i){ var on = (i === cur); el.classList.toggle("is-active", on); el.setAttribute("aria-hidden", on ? "false" : "true"); el.inert = !on; if (on) el.removeAttribute("inert"); });
segs.forEach(function(el, i){ el.classList.remove("is-active", "is-done"); if (i < cur) el.classList.add("is-done"); el.setAttribute("aria-current", i === cur ? "true" : "false"); });
if (segs[cur]) { void segs[cur].offsetWidth; segs[cur].classList.add("is-active"); }
if (user) restart();
}
function bindSegClicks(){
segs.forEach(function(s){
if (s._bound) return; s._bound = true;
s.addEventListener("click", function(ev){
if (ev && ev.detail > 0) { try { s.blur(); } catch(e){ if (window.DP && DP.debug) DP.debug(e); } kbFocusPaused = false; }
goTo(parseInt(s.getAttribute("data-slide-goto"), 10) || 0, true);
});
});
}
var pB = mount.querySelector("#dp-slider-prev"), nB = mount.querySelector("#dp-slider-next");
if (pB) pB.addEventListener("click", function(ev){ if (ev && ev.detail > 0) { try { pB.blur(); } catch(e){ if (window.DP && DP.debug) DP.debug(e); } kbFocusPaused = false; } goTo(cur - 1, true); });
if (nB) nB.addEventListener("click", function(ev){ if (ev && ev.detail > 0) { try { nB.blur(); } catch(e){ if (window.DP && DP.debug) DP.debug(e); } kbFocusPaused = false; } goTo(cur + 1, true); });
bindSegClicks();
shell.addEventListener("mouseenter", function(){ hoverPaused = true; stopTimer(); syncPauseClass(); });
shell.addEventListener("mouseleave", function(){
hoverPaused = false;
try {
var ae = document.activeElement;
if (!ae || !shell.contains(ae) || !ae.matches || !ae.matches(":focus-visible")) kbFocusPaused = false;
} catch(e){ kbFocusPaused = false; }
restart();
});
shell.addEventListener("focusin", function(ev){
var t = ev && ev.target;
var isKbd = false;
try { isKbd = !!(t && t.matches && t.matches(":focus-visible")); } catch(e){ if (window.DP && DP.debug) DP.debug(e); }
if (isKbd) { kbFocusPaused = true; stopTimer(); syncPauseClass(); }
});
shell.addEventListener("focusout", function(ev){
if (ev.relatedTarget && shell.contains(ev.relatedTarget)) return;
kbFocusPaused = false;
restart();
});
shell.addEventListener("keydown", function(ev){ if (ev.key === "ArrowLeft") { ev.preventDefault(); goTo(cur - 1, true); } else if (ev.key === "ArrowRight") { ev.preventDefault(); goTo(cur + 1, true); } });
var tx = 0;
shell.addEventListener("touchstart", function(ev){ if (ev.touches && ev.touches[0]) tx = ev.touches[0].clientX; }, { passive: true });
shell.addEventListener("touchend", function(ev){ if (!ev.changedTouches || !ev.changedTouches[0]) return; var dx = ev.changedTouches[0].clientX - tx; if (Math.abs(dx) > 40) { hoverPaused = false; kbFocusPaused = false; goTo(dx < 0 ? cur + 1 : cur - 1, true); } }, { passive: true });
document.addEventListener("visibilitychange", function(){ if (document.hidden) { stopTimer(); syncPauseClass(); } else restart(); });
if ("IntersectionObserver" in window) {
new IntersectionObserver(function(entries){
if (!entries[0]) return;
inView = !!entries[0].isIntersecting;
if (!inView) { stopTimer(); syncPauseClass(); } else restart();
}, { threshold: 0.15 }).observe(shell);
}
if (slides.length > 1) restart();
}
function initTranslate(){
var cfg = getCfg(), wrap = document.getElementById("dp-lang-wrap"), btn = document.getElementById("dp-lang-btn"), menu = document.getElementById("dp-lang-menu");
var lw = cfg.logo_width; if (lw && /^\d+px$/.test(lw)) { document.documentElement.style.setProperty("--dp-header-logo-width", lw); }
if (!wrap || !btn || !menu) return;
if (isOff(cfg, "translate_enable")) { wrap.style.display = "none"; return; }
var gtLoaded = false, gtLoading = false, pending = "";
function setCookie(val, expire){
var d = location.hostname;
var sec = (location.protocol === "https:") ? "; Secure" : "";
var tail = expire ? ("; expires=Thu, 01 Jan 1970 00:00:00 GMT; path=/; SameSite=Lax" + sec) : ("; max-age=31536000; path=/; SameSite=Lax" + sec);
document.cookie = "googtrans=" + val + tail;
if (d) {
document.cookie = "googtrans=" + val + "; domain=" + d + tail;
if (d.indexOf(".") > -1) {
document.cookie = "googtrans=" + val + "; domain=." + d + tail;
var parts = d.split(".");
if (parts.length > 2) document.cookie = "googtrans=" + val + "; domain=." + parts.slice(-2).join(".") + tail;
}
}
}
function applyCombo(code, tries){
var c = document.querySelector(".goog-te-combo");
if (c) { c.value = code; c.dispatchEvent(new Event("change")); return; }
if (tries > 0) setTimeout(function(){ applyCombo(code, tries - 1); }, 300);
}
function syncUI(code){
var sp = btn.querySelector(".dp-lang-text"); if (sp) sp.textContent = code === "en" ? "EN" : code.toUpperCase();
menu.querySelectorAll("[data-lang-code]").forEach(function(o){ o.setAttribute("aria-selected", o.getAttribute("data-lang-code") === code ? "true" : "false"); });
}
function loadGT(){
if (gtLoaded || gtLoading) return; gtLoading = true;
var s = document.createElement("script"); s.async = true;
s.src = "https://translate.google.com/translate_a/element.js?cb=__dpGTInit";
s.onerror = function(){ gtLoading = false; };
document.head.appendChild(s);
}
window.__dpGTInit = function(){
gtLoaded = true; gtLoading = false;
try {
if (window.google && google.translate && google.translate.TranslateElement) {
new google.translate.TranslateElement({ pageLanguage: "bn", includedLanguages: "en,bn,hi,ar,ur,es,fr,de,id,ja", autoDisplay: false }, "dp-gt-hidden-el");
if (pending && pending !== "bn") setTimeout(function(){ applyCombo(pending, 10); }, 250);
}
} catch(e){ if (window.DP && DP.debug) DP.debug(e); }
};
var saved = "bn";
try { var o = JSON.parse(localStorage.getItem("dpSelectedLang") || "null"); if (o && o.code) saved = o.code; } catch(e){ if (window.DP && DP.debug) DP.debug(e); }
syncUI(saved);
if (saved !== "bn") { setCookie("/bn/" + saved, false); pending = saved; loadGT(); }
btn.addEventListener("click", function(ev){ ev.stopPropagation(); var open = wrap.classList.toggle("is-open"); btn.setAttribute("aria-expanded", open ? "true" : "false"); });
menu.querySelectorAll("[data-lang-code]").forEach(function(opt){
opt.addEventListener("click", function(){
var code = opt.getAttribute("data-lang-code");
wrap.classList.remove("is-open"); btn.setAttribute("aria-expanded", "false");
if (code === "bn") {
setCookie("", true);
try { localStorage.removeItem("dpSelectedLang"); } catch(e){ if (window.DP && DP.debug) DP.debug(e); }
syncUI("bn");
if (document.documentElement.classList.contains("translated-ltr") || document.documentElement.classList.contains("translated-rtl")) {
window.location.reload();
}
return;
}
try { localStorage.setItem("dpSelectedLang", JSON.stringify({ code: code })); } catch(e){ if (window.DP && DP.debug) DP.debug(e); }
setCookie("/bn/" + code, false); syncUI(code); pending = code;
if (gtLoaded) applyCombo(code, 8); else loadGT();
});
});
document.addEventListener("click", function(ev){ if (wrap.classList.contains("is-open") && !wrap.contains(ev.target)) { wrap.classList.remove("is-open"); btn.setAttribute("aria-expanded", "false"); } });
document.addEventListener("keydown", function(ev){ if (ev.key === "Escape" && wrap.classList.contains("is-open")) { wrap.classList.remove("is-open"); btn.setAttribute("aria-expanded", "false"); btn.focus(); } });
}
function bindNewsletterForm(form, input, btn, st, cfg){
if (!form || form._dpBound) return;
form._dpBound = true;
var apiEp = (cfg && cfg.newsletter_endpoint && /^https:\/\//i.test(cfg.newsletter_endpoint)) ? cfg.newsletter_endpoint.trim() : "";
if (cfg && cfg.newsletter_action && /^https:\/\//i.test(cfg.newsletter_action)) form.setAttribute("action", cfg.newsletter_action);
else if (cfg && cfg.newsletter_action === "") form.removeAttribute("action");
form.addEventListener("submit", function(ev){
var email = input ? input.value.trim() : "";
if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) {
ev.preventDefault();
if (st) { st.textContent = "সঠিক ইমেইল ঠিকানা লিখুন।"; st.className = "dp-nl-status is-err"; }
if (input) input.focus();
return;
}
if (apiEp && typeof fetch === "function") {
ev.preventDefault();
if (btn) { btn.disabled = true; btn.textContent = "সাবস্ক্রাইব হচ্ছে..."; }
if (st) { st.textContent = ""; st.className = "dp-nl-status"; }
fetch(apiEp, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ email: email, source: window.location.href }) })
.then(function(r){ if (!r.ok) throw new Error(r.status); return r.json().catch(function(){ return { ok: true }; }); })
.then(function(){
form.reset();
if (st) { st.textContent = "ধন্যবাদ! আপনার ইমেইলে নিশ্চিতকরণ লিংক পাঠানো হয়েছে।"; st.className = "dp-nl-status is-ok"; }
})
.catch(function(){
if (st) { st.textContent = "দুঃখিত, এই মুহূর্তে সাবস্ক্রাইব করা যায়নি। পরে আবার চেষ্টা করুন।"; st.className = "dp-nl-status is-err"; }
})
.finally(function(){ if (btn) { btn.disabled = false; btn.textContent = "সাবস্ক্রাইব করুন"; } });
return;
}
if (btn) { btn.disabled = true; btn.textContent = "অপেক্ষা করুন..."; setTimeout(function(){ btn.disabled = false; btn.textContent = "সাবস্ক্রাইব করুন"; }, 2200); }
if (st) { st.textContent = "নিশ্চিতকরণের পাতা নতুন ট্যাবে খুলছে।"; st.className = "dp-nl-status is-ok"; }
});
}
function initAllNewsletters(){
var cfg = getCfg();
bindNewsletterForm(document.getElementById("dp-newsletter-form"), document.getElementById("newsletter-email"), document.getElementById("dp-nl-submit"), document.getElementById("dp-nl-status"), cfg);
bindNewsletterForm(document.getElementById("dp-home-newsletter-form"), document.getElementById("dp-home-newsletter-email"), document.getElementById("dp-home-nl-submit"), document.getElementById("dp-home-nl-status"), cfg);
}
function initContactForms(){
var cfg = getCfg();
var params = new URLSearchParams(window.location.search || "");
var repParam = params.get("report");
var repTitle = (params.get("title") || "").trim();
var repUrl = repParam ? safeUrl(repParam) : "";
if (repUrl === "#") repUrl = "";
var apiEp = (cfg.contact_endpoint && /^https:\/\//i.test(cfg.contact_endpoint)) ? cfg.contact_endpoint.trim() : "";
var tsKey = (cfg.turnstile_sitekey || "").trim();
if (apiEp && tsKey && !document.getElementById("dp-turnstile-js")) {
var tsEl = document.getElementById("dp-cf-turnstile");
if (tsEl) {
tsEl.className = "col-12 dp-cf-turnstile cf-turnstile";
tsEl.setAttribute("data-sitekey", tsKey);
var tsScr = document.createElement("script");
tsScr.id = "dp-turnstile-js"; tsScr.async = true; tsScr.defer = true;
tsScr.src = "https://challenges.cloudflare.com/turnstile/v0/api.js";
document.head.appendChild(tsScr);
}
}
document.querySelectorAll(".contact-form-blogger").forEach(function(form){
if (form.getAttribute("data-dp-cf-bound")) return;
form.setAttribute("data-dp-cf-bound", "1");
var cfLoadedAt = Date.now();
if (repUrl || repTitle) {
var ta = form.querySelector("textarea[name='message']");
if (ta && !ta.value.trim()) {
ta.value = "পোস্টে ভুল/সংশোধনী রিপোর্ট:\n" + (repTitle ? ("শিরোনাম: " + repTitle + "\n") : "") + (repUrl ? ("লিংক: " + repUrl + "\n") : "") + "বিবরণ: ";
}
}
var msgEl = form.querySelector(".contact-form-msg");
function showStatus(ok, customMsg){
form.classList.remove("loading");
form.classList.toggle("send-success", !!ok);
form.classList.toggle("send-error", !ok);
if (msgEl) {
msgEl.textContent = customMsg || (ok ? (msgEl.getAttribute("data-success") || "ধন্যবাদ! আপনার বার্তাটি সফলভাবে পাঠানো হয়েছে।") : (msgEl.getAttribute("data-error") || "দুঃখিত, এই মুহূর্তে বার্তা পাঠানো যায়নি। নিচের ফেসবুক পেজ বা ইমেইলে যোগাযোগ করুন।"));
msgEl.classList.remove("d-none");
}
}
form.addEventListener("submit", function(ev){
ev.preventDefault();
var hp = form.querySelector("input[name='website']");
if (hp && hp.value.trim()) { showStatus(true); form.reset(); return; }
if (Date.now() - cfLoadedAt < 2500) { showStatus(false, "দয়া করে বার্তাটি লিখে কয়েক সেকেন্ড পর পাঠান।"); return; }
form.classList.add("loading");
if (msgEl) msgEl.classList.add("d-none");
var fd = new FormData(form);
if (apiEp) {
var payload = { name: String(fd.get("name") || "").trim(), email: String(fd.get("email") || "").trim(), message: String(fd.get("message") || "").trim(), page: window.location.href, turnstileToken: String(fd.get("cf-turnstile-response") || "") };
fetch(apiEp, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(payload) })
.then(function(r){ if (!r.ok) throw new Error(r.status); return r.json().catch(function(){ return { ok: true }; }); })
.then(function(){ form.reset(); showStatus(true); })
.catch(function(){ showStatus(false); });
return;
}
var body = "blogID=" + encodeURIComponent(blogId);
fd.forEach(function(v, k){ body += "&" + encodeURIComponent(k) + "=" + encodeURIComponent(v); });
fetch(baseOrigin() + "/contact-form.do", { method: "POST", credentials: "same-origin", headers: { "Content-Type": "application/x-www-form-urlencoded" }, body: body })
.then(function(r){ return r.text(); })
.then(function(txt){
var ok = false; try { var j = JSON.parse(txt.trim()); ok = j && j.details && String(j.details.emailSentStatus) === "true"; } catch(e){ DP.debug(e); }
if (ok) { form.reset(); showStatus(true); } else { showStatus(false); }
})
.catch(function(){ showStatus(false); });
});
});
}
var CAT_GRADS = [
"linear-gradient(135deg,#1d4ed8 0%,#0b2545 100%)",
"linear-gradient(135deg,#0f766e 0%,#0a2e36 100%)",
"linear-gradient(135deg,#7c2d12 0%,#2d1208 100%)",
"linear-gradient(135deg,#312e81 0%,#0f172a 100%)",
"linear-gradient(135deg,#9a3412 0%,#3b1708 100%)",
"linear-gradient(135deg,#1e40af 0%,#0c1e4a 100%)",
"linear-gradient(135deg,#7f1d1d 0%,#290c0c 100%)",
"linear-gradient(135deg,#4c1d95 0%,#1a0d38 100%)",
"linear-gradient(135deg,#831843 0%,#2f0b1d 100%)"
];
function buildHomeCatStrip(){
var strip = document.getElementById("dp-cat-strip");
var list = document.getElementById("dp-cat-strip-list");
if (!strip || !list) return;
var links = document.querySelectorAll(".new-sidebar-labels a");
var seen = {}, descs = getLabelDescs(), seoMap = getLabelSeo(), cards = [];
links.forEach(function(a){
var href = a.getAttribute("href") || "";
if (href.indexOf("/search/label/") === -1) return;
var sp = a.querySelector(".dp-sb-tile-name") || a.querySelector("span:not(.dp-sb-tile-ico)");
var name = nfc((sp ? sp.textContent : a.textContent) || "").trim();
if (!name || seen[name]) return;
seen[name] = true;
var idx = cards.length;
var bnIdx = toBn(idx + 1 < 10 ? "0" + (idx + 1) : String(idx + 1));
var cntEl = a.querySelector(".label-count");
var rawCnt = cntEl ? cntEl.textContent.replace(/[^\d০-৯]/g, "") : "";
var cntBadge = rawCnt ? ("<span class='dp-cat-card-count'>" + esc(toBn(rawCnt)) + " গল্প</span>") : "";
var descText = descs[name] || (seoMap[name] && seoMap[name].description) || autoCatDesc(name); var desc = descText ? ("<span class='dp-cat-card-desc'>" + esc(descText) + "</span>") : "";
var customImg = (seoMap[name] && seoMap[name].image) ? safeUrl(seoMap[name].image) : "";
var imgHtml = (customImg && customImg !== "#") ? ("<img class='dp-cat-card-img' src='" + esc(optImg(customImg, 480, 300)) + "' alt='" + esc(name) + "' width='480' height='300' loading='lazy' decoding='async'/>") : "";
var grad = CAT_GRADS[idx % CAT_GRADS.length];
cards.push(
"<a class='dp-cat-card' data-cat-name='" + esc(name) + "' href='/search/label/" + encodeURIComponent(name) + "'>" +
"<div class='dp-cat-card-media' style='--dp-cat-grad:" + grad + "'>" + imgHtml + "</div>" +
"<div class='dp-cat-card-scrim'></div>" +
(DP.catVignetteSvg ? DP.catVignetteSvg(name, "dp-cat-vignette") : "") +
"<div class='dp-cat-card-top'><span class='dp-cat-card-idx'>" + esc(bnIdx) + "</span>" + cntBadge + "</div>" +
"<div class='dp-cat-card-body'><span class='dp-cat-card-name'>" + esc(name) + "</span>" + desc + "<span class='dp-cat-card-cta'>গল্প দেখুন &#8594;</span></div>" +
"</a>"
);
});
if (!cards.length) return;
list.innerHTML = cards.join("");
var pv = document.getElementById("dp-cat-strip-prev"), nx = document.getElementById("dp-cat-strip-next");
var dotsBox = document.getElementById("dp-cat-dots"), progFill = document.getElementById("dp-cat-prog-fill");
var totalPages = 3;
function syncCatNav(){
var maxS = Math.max(1, list.scrollWidth - list.clientWidth);
var ratio = Math.max(0, Math.min(1, list.scrollLeft / maxS));
if (progFill) {
var vwRatio = Math.max(0.18, Math.min(1, list.clientWidth / Math.max(1, list.scrollWidth)));
progFill.style.width = (vwRatio * 100).toFixed(1) + "%";
progFill.style.transform = "translateX(" + ((ratio * (1 - vwRatio) / vwRatio) * 100).toFixed(1) + "%)";
}
if (dotsBox) {
var active = Math.round(ratio * (totalPages - 1));
dotsBox.querySelectorAll(".dp-cat-dot").forEach(function(d, di){ d.classList.toggle("is-active", di === active); });
}
if (pv) pv.disabled = list.scrollLeft < 8;
if (nx) nx.disabled = list.scrollLeft >= maxS - 8;
}
if (dotsBox) {
dotsBox.innerHTML = Array.from({ length: totalPages }, function(_, i){ return "<button type='button' class='dp-cat-dot" + (i === 0 ? " is-active" : "") + "' data-cat-page='" + i + "' aria-label='পর্ব " + toBn(i + 1) + "'></button>"; }).join("");
dotsBox.onclick = function(ev){
var db = ev.target.closest("[data-cat-page]"); if (!db) return;
var pg = Number(db.getAttribute("data-cat-page")) || 0;
var maxS = Math.max(0, list.scrollWidth - list.clientWidth);
list.scrollTo({ left: (pg / Math.max(1, totalPages - 1)) * maxS, behavior: "smooth" });
};
}
if (pv) pv.onclick = function(){ list.scrollBy({ left: -Math.max(280, list.clientWidth * 0.85), behavior: "smooth" }); };
if (nx) nx.onclick = function(){ list.scrollBy({ left: Math.max(280, list.clientWidth * 0.85), behavior: "smooth" }); };
list.addEventListener("scroll", syncCatNav, { passive: true });
list.addEventListener("keydown", function(ev){
if (ev.key === "ArrowRight") list.scrollBy({ left: 320, behavior: "smooth" });
else if (ev.key === "ArrowLeft") list.scrollBy({ left: -320, behavior: "smooth" });
});
var dragOn = false, dragX = 0, dragS = 0, dragged = false;
list.addEventListener("pointerdown", function(ev){
if (ev.pointerType !== "mouse" || ev.button !== 0) return;
dragOn = true; dragged = false; dragX = ev.clientX; dragS = list.scrollLeft;
});
window.addEventListener("pointermove", function(ev){
if (!dragOn) return;
var dx = ev.clientX - dragX;
if (Math.abs(dx) > 6) { dragged = true; list.classList.add("is-dragging"); list.scrollLeft = dragS - dx; }
});
window.addEventListener("pointerup", function(){ dragOn = false; list.classList.remove("is-dragging"); });
list.addEventListener("click", function(ev){ if (dragged) { ev.preventDefault(); dragged = false; } }, true);
strip.style.display = "";
setTimeout(syncCatNav, 120);
if (DP._indexData && Array.isArray(DP._indexData.posts) && DP._indexData.posts.length) {
DP.hydrateCatStripImages(DP._indexData.posts, true);
}
}
DP.hydrateCatStripImages = function(posts, isFullIndex){
var list = document.getElementById("dp-cat-strip-list");
if (!list || !posts || !posts.length) return;
var used = {};
var catCounts = {};
posts.forEach(function(p){ (p.labels || []).forEach(function(lb){ var k = nfc(lb); catCounts[k] = (catCounts[k] || 0) + 1; }); });
list.querySelectorAll(".dp-cat-card[data-cat-name]").forEach(function(card){
var cName = nfc(card.getAttribute("data-cat-name") || "");
var topRow = card.querySelector(".dp-cat-card-top");
if (cName && topRow && catCounts[cName]) {
var cb = topRow.querySelector(".dp-cat-card-count");
if (!cb) { cb = document.createElement("span"); cb.className = "dp-cat-card-count"; topRow.appendChild(cb); }
if (isFullIndex || !cb.textContent.trim()) {
cb.textContent = toBn(catCounts[cName]) + (isFullIndex ? " গল্প" : "+ গল্প");
}
}
var media = card.querySelector(".dp-cat-card-media");
if (!media || media.querySelector("img")) return;
if (!cName) return;
var match = null, fallback = null;
for (var i = 0; i < posts.length; i++) {
var p = posts[i], pImg = postImage(p);
if (!pImg) continue;
var hasCat = (p.labels || []).some(function(lb){ return nfc(lb) === cName; });
if (!hasCat) continue;
if (!fallback) fallback = p;
if (!used[pImg]) { match = p; used[pImg] = true; break; }
}
var chosen = match || fallback;
if (chosen) {
var rawUrl = postImage(chosen);
var opt = optImg(rawUrl, 640, 400);
if (opt) {
var im = document.createElement("img");
im.className = "dp-cat-card-img"; im.width = 480; im.height = 300; im.loading = "lazy"; im.decoding = "async";
im.alt = cName; im.src = opt; im.onerror = function(){ im.remove(); };
media.appendChild(im);
}
}
});
};
function initLabelSeo(){
var p = location.pathname, pre = "/search/label/";
if (p.indexOf(pre) !== 0) return;
if (location.search.indexOf("updated-max") === -1) {
["link[rel='canonical']", "meta[property='og:url']", "meta[name='twitter:url']"].forEach(function(sel){
var el = document.querySelector(sel);
if (!el) return;
var attr = el.tagName === "LINK" ? "href" : "content";
var v = el.getAttribute(attr) || "";
if (v.indexOf("max-results=") !== -1) {
el.setAttribute(attr, v.replace(/([?&])max-results=[^&]+&?/g, "$1").replace(/[?&]$/, ""));
}
});
}
var label = "";
try { label = decodeURIComponent(p.slice(pre.length).split("/")[0]); } catch(e){ return; }
if (!label) return;
var seo = getLabelSeo()[label] || {};
var title = seo.title || (label + " | প্রত্নালাপ");
if (title) document.title = title;
var desc = seo.description || getLabelDescs()[label] || "";
if (desc) {
var md = document.querySelector('meta[name="description"]');
if (!md) { md = document.createElement("meta"); md.setAttribute("name", "description"); document.head.appendChild(md); }
md.setAttribute("content", desc);
var og = document.querySelector('meta[property="og:description"]'); if (og) og.setAttribute("content", desc);
var tw = document.querySelector('meta[name="twitter:description"]'); if (tw) tw.setAttribute("content", desc);
}
}
function initLabelHero(){
var p = location.pathname, pre = "/search/label/";
if (p.indexOf(pre) !== 0) return;
var label = "";
try { label = decodeURIComponent(p.slice(pre.length).split("/")[0]); } catch(e){ return; }
var desc = getLabelDescs()[label] || (getLabelSeo()[label] && getLabelSeo()[label].description) || "";
var ssrHero = document.getElementById("dp-label-hero-ssr");
var hero = ssrHero;
if (!hero) {
if (!desc) return;
var grid = document.getElementById("blog-content");
if (!grid) return;
hero = document.createElement("section");
hero.className = "dp-label-hero";
var _h2 = document.querySelector(".gh-editorial-section-title"); if (_h2) _h2.remove();
var _hd = document.getElementById("gh-latest-section-head"); if (_hd) _hd.style.justifyContent = "flex-end";
hero.setAttribute("aria-label", label);
hero.innerHTML = "<div class='dp-label-hero-cover' hidden='hidden' id='dp-label-hero-cover'></div><h1 class='dp-label-hero-title'>" + esc(label) + "</h1><p class='dp-label-hero-desc'>" + esc(desc) + "</p>";
var _bc = document.querySelector(".dp-breadcrumb-box");
var anchor = _bc || grid;
anchor.parentNode.insertBefore(hero, anchor);
} else {
var ssrDesc = hero.querySelector(".dp-label-hero-desc"); if (ssrDesc && desc) ssrDesc.textContent = desc; var _hd2 = document.getElementById("gh-latest-section-head"); if (_hd2) _hd2.style.justifyContent = "flex-end";
}
if (typeof fetch === "function") {
fetchFeed(label, 1).then(function(res){
if (!res) return;
var cover = hero.querySelector("#dp-label-hero-cover") || document.getElementById("dp-label-hero-cover");
var heroImg = res.posts && res.posts[0] ? postImage(res.posts[0]) : "";
if (cover && cover.hidden && heroImg) {
cover.innerHTML = "<img alt='" + esc(label) + "' decoding='async' height='240' loading='eager' src='" + esc(optImg(heroImg, 1200, 400)) + "' width='840' onerror='this.parentNode.hidden=true'/>";
cover.hidden = false;
}
if (res.totalResults && !hero.querySelector(".dp-label-hero-count")) {
var pill = document.createElement("span");
pill.className = "dp-label-hero-count";
pill.textContent = toBn(String(res.totalResults)) + "টি গল্প";
hero.appendChild(pill);
}
});
}
}
function initTableLabels(){
try {
document.querySelectorAll("#post-body table,#page-body table").forEach(function(t){
var h = [];
t.querySelectorAll("thead th").forEach(function(th){ h.push(th.textContent.trim()); });
if (!h.length) {
var firstRow = t.querySelector("tr");
if (firstRow && firstRow.querySelectorAll("th").length) {
firstRow.querySelectorAll("th").forEach(function(th){ h.push(th.textContent.trim()); });
firstRow.classList.add("dp-auto-thead");
}
}
if (!t.parentNode || !t.parentNode.classList.contains("dp-table-scroll")) {
var wrap = document.createElement("div");
wrap.className = "dp-table-scroll" + (h.length ? "" : " is-no-head");
t.parentNode.insertBefore(wrap, t);
wrap.appendChild(t);
} else if (!h.length) {
t.parentNode.classList.add("is-no-head");
}
if (!h.length) { t.classList.add("dp-table-no-head"); return; }
t.querySelectorAll("tbody tr").forEach(function(tr){
if (tr.classList.contains("dp-auto-thead")) return;
tr.querySelectorAll("td").forEach(function(td, i){ if (h[i]) td.setAttribute("data-label", h[i]); });
});
});
} catch(e){ if (window.DP && DP.debug) DP.debug(e); }
}
DP.safe = function(name, fn){ try { return fn(); } catch(e){ if (DP.debug) DP.debug(name, e); return undefined; } }; DP.initCore = function(){ if (DP._coreDone || DP._coreRunning) return; if (!window._dpQuizMsgBound) { window._dpQuizMsgBound = 1; window.addEventListener("message", function(ev){ try { if (ev.data && ev.data.ekkapQuizHeight > 120) { document.querySelectorAll("iframe[src*=\"pratnalap-quiz-bank\"]").forEach(function(f){ f.style.height = Math.min(2600, Number(ev.data.ekkapQuizHeight) + 24) + "px"; }); } } catch(e){} }); } DP._coreRunning = true; try { DP._initCoreBody(); } catch(e){ if (window.console && console.warn) console.warn('[dp] initCore', e); } finally { DP._coreRunning = false; } }; DP._initCoreBody = function(){ if (DP._coreDone) return;
var cfg = getCfg();
DP.safe('flagsAndDates', function(){
document.documentElement.setAttribute("data-header-autohide", "off");
var hdrEl = document.getElementById("header");
if (hdrEl) hdrEl.classList.remove("header-hidden");
var gc = parseInt(cfg.card_grid_cols, 10);
if (gc >= 2 && gc <= 5) document.documentElement.style.setProperty("--dp-home-grid-cols", String(gc));
if (cfg.latest_title) { var lt = document.getElementById("gh-latest-section-title-text"); if (lt && document.body.classList.contains("is-home")) lt.textContent = cfg.latest_title; }
if (isOff(cfg, "default_post_section") && document.body.classList.contains("is-home")) { var lw = document.getElementById("dp-latest-posts-section"); if (lw) lw.style.display = "none"; }
if (isOff(cfg, "reading_progress")) { var rp = document.getElementById("dp-reading-progress-wrap"); if (rp) rp.style.display = "none"; }
if (isOff(cfg, "reading_mode") || isOff(cfg, "reading_mode_enable")) document.documentElement.setAttribute("data-feat-reading-mode", "off");
if (isOff(cfg, "bookmark_enable")) document.documentElement.setAttribute("data-feat-bookmark", "off");
if (isOff(cfg, "cookie_consent") || isOff(cfg, "cookie_consent_enable")) document.documentElement.setAttribute("data-feat-cookie", "off");
if (isOff(cfg, "back_to_top_enable")) { var bttW = document.getElementById("dp-back-to-top"); if (bttW) bttW.remove(); }
if (isOff(cfg, "mobile_dock_enable")) { var mDock = document.getElementById("dp-mobile-dock"); if (mDock) mDock.remove(); }
if (isOff(cfg, "footer_enable")) { var ftEl = document.getElementById("footer"); if (ftEl) ftEl.style.display = "none"; }
if (isOff(cfg, "footer_socket_enable")) { var skEl = document.getElementById("socket"); if (skEl) skEl.style.display = "none"; }
if (isOff(cfg, "share_buttons_enable")) { document.querySelectorAll(".post-share-wrap, #dp-rt-share, [data-dock='share']").forEach(function(n){ n.style.display = "none"; }); }
if (isOff(cfg, "print_button_enable")) { var prB = document.getElementById("dp-print-btn"); if (prB) prB.style.display = "none"; }
if (isOff(cfg, "author_box_enable")) { document.querySelectorAll(".post-author").forEach(function(n){ n.style.display = "none"; }); }
if (isOff(cfg, "up_next_enable")) { var unM = document.getElementById("pager") || document.getElementById("dp-up-next-mount"); if (unM) unM.remove(); }
if (isOff(cfg, "comments_enable")) { var cEl = document.getElementById("comments"); if (cEl) cEl.remove(); }
document.querySelectorAll(".dp-cmt-count-pill, a.dp-rt-btn[href='#comments'], .dp-card-foot-meta span").forEach(function(el){ Array.prototype.forEach.call(el.childNodes, function(n){ if (n.nodeType === 3) n.nodeValue = toBn(n.nodeValue); }); });
document.querySelectorAll("time[datetime]").forEach(function(el){
var pubIso = el.getAttribute("data-published") || el.getAttribute("datetime") || "", updIso = el.getAttribute("data-updated") || "";
var upd = isPostUpdated(pubIso, updIso), tsIso = upd ? updIso : pubIso, tsMs = Date.parse(tsIso);
if (tsMs) el.setAttribute("data-dp-ts", String(tsMs));
var f = relTimeBn(tsMs) || fmtDate(tsIso);
if (f) el.textContent = f;
if (upd) {
var row = el.closest(".dp-card-meta-row") ? el.closest(".dp-card-meta-row").querySelector(".dp-card-meta-left") : el.closest(".dp-fs-kicker-row,.dp-slide-meta-row");
if (row && !row.querySelector(".dp-updated-pill")) { var p = document.createElement("span"); p.className = "dp-updated-pill"; p.textContent = "হালনাগাদ"; row.appendChild(p); }
}
});
if (!isOff(cfg, "live_relative_time") && !DP._liveRelTimer) {
var _liveRelFn = function(){
document.querySelectorAll("time[data-dp-ts]").forEach(function(el){
var ms = Number(el.getAttribute("data-dp-ts"));
if (!ms || (Date.now() - ms) > 86400000) return;
var nf = relTimeBn(ms);
if (nf && el.textContent !== nf) el.textContent = nf;
});
};
DP._liveRelTimer = setInterval(_liveRelFn, 60000);
DP._pausableTimers = DP._pausableTimers || [];
DP._pausableTimers.push({ id: DP._liveRelTimer, fn: _liveRelFn, ms: 60000 });
}
var backBtn = document.getElementById("dp-special-back-btn");
if (backBtn) {
backBtn.addEventListener("click", function(ev){
if (window.history.length > 1 && document.referrer && document.referrer.indexOf(window.location.origin) === 0) { ev.preventDefault(); window.history.back(); }
});
}
});
DP.safe('themeController', function(){
var DARK_SET = { dark: 1 };
var VALID_THEME = { system: 1, light: 1, dark: 1, sepia: 1 };
var CYCLE_ORDER = ["light", "sepia", "dark", "system"];
var MIGRATE_MAP = { parchment: "sepia", copper: "sepia", royal: "dark", emerald: "dark", midnight: "dark" };
var THEME_NAMES = { system: "সিস্টেম", light: "লাইট", dark: "ডার্ক", sepia: "সেপিয়া" };
var darkBtn = document.getElementById("dp-dark-toggler");
var sbLogo = document.getElementById("dp-sidebar-logo-img"), ftLogo = document.getElementById("dp-footer-logo-img");
var osDarkMQ = window.matchMedia ? window.matchMedia("(prefers-color-scheme: dark)") : null;
function resolveStoredTheme(){
var raw = null;
try { raw = localStorage.getItem("dpTheme_v1"); } catch(e){ if (window.DP && DP.debug) DP.debug(e); }
if (raw && MIGRATE_MAP[raw]) { raw = MIGRATE_MAP[raw]; try { localStorage.setItem("dpTheme_v1", raw); } catch(e){} }
var choice = (raw && VALID_THEME[raw]) ? raw : "system";
var osDark = !!(osDarkMQ && osDarkMQ.matches);
var resolved = (choice === "system" ? (osDark ? "dark" : "light") : choice);
return { raw: raw, choice: choice, resolved: resolved, isDark: !!DARK_SET[resolved] };
}
function applyTheme(){
var de = document.documentElement, st = resolveStoredTheme();
if (!de.classList.contains("dp-reading-mode")) {
de.setAttribute("data-theme-choice", st.choice);
de.setAttribute("data-theme", st.resolved);
de.classList.toggle("dark-mode", st.isDark);
}
document.querySelectorAll("#dp-sb-theme-chips [data-sb-theme]").forEach(function(chBtn){
var active = chBtn.getAttribute("data-sb-theme") === st.choice;
chBtn.classList.toggle("is-on", active);
chBtn.setAttribute("aria-pressed", active ? "true" : "false");
});
var isDark = de.classList.contains("dark-mode");
if (darkBtn) darkBtn.setAttribute("aria-pressed", isDark ? "true" : "false");
var activeLogo = document.querySelector(isDark ? "#HTML25 img" : "#HTML10 img") || document.querySelector("#HTML10 img") || document.querySelector(".blog-logo");
var src = (activeLogo && activeLogo.getAttribute("src")) || (isDark ? (dpLogoDark || dpLogoLight) : (dpLogoLight || dpLogoDark)) || "";
if (src && /^https?:\/\//i.test(src) && sbLogo) sbLogo.src = src;
if (src && /^https?:\/\//i.test(src) && ftLogo) ftLogo.src = src;
}
DP.applyTheme = applyTheme; DP.syncDark = applyTheme;
applyTheme();
function switchThemeAnimated(ch, onApply){
var de = document.documentElement;
if (de.classList.contains("dp-reading-mode")) {
toast("পাঠ মোডে আলাদা থিম নির্বাচন বন্ধ থাকে।");
return;
}
var prevDark = de.classList.contains("dark-mode");
try { localStorage.setItem("dpTheme_v1", ch); localStorage.removeItem("theme"); } catch(e){ if (window.DP && DP.debug) DP.debug(e); }
var nextSt = resolveStoredTheme();
var rm = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
var dir = (prevDark && !nextSt.isDark) ? "up" : "down";
var runChange = function(){ if (typeof onApply === "function") onApply(); applyTheme(); };
if (rm) { runChange(); return; }
if (typeof document.startViewTransition !== "function") {
var oldBg = (window.getComputedStyle && document.body) ? window.getComputedStyle(document.body).backgroundColor : "#F8FAFC";
document.querySelectorAll(".dp-theme-curtain").forEach(function(c){ c.remove(); });
var curt = document.createElement("div");
curt.className = "dp-theme-curtain";
curt.setAttribute("aria-hidden", "true");
curt.style.backgroundColor = oldBg || (prevDark ? "#0f172a" : "#f8fafc");
document.body.appendChild(curt);
runChange();
var sweepCls = dir === "up" ? "is-sweep-up" : "is-sweep-down";
requestAnimationFrame(function(){ requestAnimationFrame(function(){ curt.classList.add(sweepCls); }); });
var rmCurt = function(){ if (curt.parentNode) curt.remove(); };
curt.addEventListener("transitionend", rmCurt, { once: true });
setTimeout(rmCurt, 620);
return;
}
if (DP._themeVt && typeof DP._themeVt.skipTransition === "function") {
try { DP._themeVt.skipTransition(); } catch(e){ if (window.DP && DP.debug) DP.debug(e); }
DP._themeVt = null;
de.classList.remove("dp-theme-vt");
de.removeAttribute("data-vt-dir");
}
de.setAttribute("data-vt-dir", dir);
de.classList.add("dp-theme-vt");
var vt = null;
try {
vt = document.startViewTransition(runChange);
} catch(e){
de.classList.remove("dp-theme-vt");
de.removeAttribute("data-vt-dir");
runChange();
return;
}
DP._themeVt = vt;
var done = function(){
if (DP._themeVt === vt) {
DP._themeVt = null;
de.classList.remove("dp-theme-vt");
de.removeAttribute("data-vt-dir");
}
};
if (vt && vt.finished && vt.finished.then) vt.finished.then(done, done);
setTimeout(done, 750);
}
DP.cycleTheme = function(){
var cur = resolveStoredTheme().choice;
var next = CYCLE_ORDER[(CYCLE_ORDER.indexOf(cur) + 1) % CYCLE_ORDER.length];
switchThemeAnimated(next);
toast("থিম: " + (THEME_NAMES[next] || next));
};
if (darkBtn) darkBtn.addEventListener("click", function(){
var isDarkNow = document.documentElement.classList.contains("dark-mode");
switchThemeAnimated(isDarkNow ? "light" : "dark");
});
document.querySelectorAll("#dp-sb-theme-chips [data-sb-theme]").forEach(function(chBtn){
chBtn.addEventListener("click", function(){
var ch = chBtn.getAttribute("data-sb-theme") || "system";
switchThemeAnimated(ch);
});
});
if (osDarkMQ) {
var onOsChange = function(){
var raw = null; try { raw = localStorage.getItem("dpTheme_v1"); } catch(e){ if (window.DP && DP.debug) DP.debug(e); }
if (raw === "system") applyTheme();
};
if (osDarkMQ.addEventListener) osDarkMQ.addEventListener("change", onOsChange);
else if (osDarkMQ.addListener) osDarkMQ.addListener(onOsChange);
}
});
DP.safe('sidebarDrawer', function(){
var drawer = document.getElementById("new-sidebar"), dBtn = document.getElementById("dp-drawer-btn"), dClose = document.querySelector(".new-sidebar-close"), dOv = document.getElementById("dp-drawer-overlay"), sbTheme = document.getElementById("dp-sb-theme-btn");
function setDrawer(open){
document.body.classList.toggle("dp-drawer-open", open);
if (drawer) {
drawer.style.transform = ""; drawer.classList.remove("is-dragging");
drawer.setAttribute("aria-hidden", open ? "false" : "true"); drawer.inert = !open;
if (open) trapFocus(drawer);
}
if (dBtn) dBtn.setAttribute("aria-expanded", open ? "true" : "false");
lockScroll(open, "drawer");
if (DP._drawerSyncTimer) { clearTimeout(DP._drawerSyncTimer); DP._drawerSyncTimer = 0; }
if (open) {
DP._drawerSyncTimer = setTimeout(function(){
DP._drawerSyncTimer = 0;
if (!document.body.classList.contains("dp-drawer-open")) return;
DP.syncBookmarks();
if (dClose) focusSafe(dClose);
}, 290);
} else if (dBtn && drawer && drawer.contains(document.activeElement)) focusSafe(dBtn);
}
DP._setDrawer = setDrawer;
if (dBtn) dBtn.addEventListener("click", function(){ setDrawer(!document.body.classList.contains("dp-drawer-open")); });
if (dClose) dClose.addEventListener("click", function(){ setDrawer(false); });
if (dOv) dOv.addEventListener("click", function(){ setDrawer(false); });
if (drawer) {
var sx = 0, sy = 0, st = 0, curDx = 0, dragging = false, decided = false, rafId = 0;
drawer.addEventListener("touchstart", function(ev){
if (!document.body.classList.contains("dp-drawer-open") || !ev.touches || ev.touches.length !== 1) return;
sx = ev.touches[0].clientX; sy = ev.touches[0].clientY; st = Date.now(); curDx = 0; dragging = false; decided = false;
}, { passive: true });
drawer.addEventListener("touchmove", function(ev){
if (!document.body.classList.contains("dp-drawer-open") || !ev.touches || !ev.touches[0]) return;
var dx = ev.touches[0].clientX - sx, dy = ev.touches[0].clientY - sy;
if (!decided) {
if (Math.abs(dx) < 8 && Math.abs(dy) < 8) return;
decided = true;
if (dx < -4 && Math.abs(dx) > Math.abs(dy) * 1.25) { dragging = true; drawer.classList.add("is-dragging"); }
}
if (!dragging) return;
curDx = Math.min(0, dx);
if (ev.cancelable) ev.preventDefault();
if (!rafId) {
rafId = requestAnimationFrame(function(){ rafId = 0; if (dragging) drawer.style.transform = "translate3d(" + curDx + "px,0,0)"; });
}
}, { passive: false });
var endSwipe = function(){
if (!dragging) return;
dragging = false; drawer.classList.remove("is-dragging");
if (rafId) { cancelAnimationFrame(rafId); rafId = 0; }
var fast = (Date.now() - st) < 260 && curDx < -35;
if (curDx < -72 || fast) setDrawer(false);
else drawer.style.transform = "";
};
drawer.addEventListener("touchend", endSwipe, { passive: true });
drawer.addEventListener("touchcancel", endSwipe, { passive: true });
}
var hCta = document.querySelector(".header-cta-row"), sCta = document.getElementById("new-sidebar-cta");
if (hCta && sCta && hCta.children.length) sCta.innerHTML = hCta.innerHTML;
if (sbTheme) sbTheme.addEventListener("click", function(){ if (DP.cycleTheme) DP.cycleTheme(); });
var sbBmBtn = document.getElementById("dp-sb-stat-bm"), sbPrBtn = document.getElementById("dp-sb-stat-prog");
if (sbBmBtn) sbBmBtn.addEventListener("click", function(){ setDrawer(false); DP.openLibrary("bookmarks"); });
if (sbPrBtn) sbPrBtn.addEventListener("click", function(){ setDrawer(false); DP.openLibrary("history"); });
var randBtn = document.getElementById("dp-random-story-btn");
if (randBtn) {
if (isOff(cfg, "random_story_enable")) { randBtn.style.display = "none"; }
else {
randBtn.addEventListener("click", function(){
if (typeof fetch !== "function") return;
randBtn.disabled = true;
fetchFeed("", 1).then(function(first){
var total = Math.max(1, (first && first.totalResults) || 1);
var start = 1 + Math.floor(Math.random() * total);
return fetchFeed("", 1, { startIndex: start });
}).then(function(res){
var posts = (res && res.posts) ? res.posts : [];
var curN = normUrl(location.href);
var histMap = {};
store.getHistory().forEach(function(h){ if (h.completed) histMap[h.norm] = true; });
var unread = posts.filter(function(p){ return p.norm && p.norm !== curN && !histMap[p.norm]; });
var pool = unread.length ? unread : posts.filter(function(p){ return p.norm && p.norm !== curN; });
if (!pool.length) pool = posts;
if (pool.length) {
var pick = pool[Math.floor(Math.random() * pool.length)];
window.location.href = safeUrl(pick.url);
} else {
randBtn.disabled = false;
toast("কোনো অজানা গল্প পাওয়া যায়নি।");
}
}).catch(function(){ randBtn.disabled = false; toast("গল্প লোড করা যায়নি।"); });
});
}
}
document.querySelectorAll(".new-sidebar-menu li a[data-title^='#'], .new-sidebar-menu li a[data-title^='-']").forEach(function(a){ a.textContent = a.textContent.trim().replace(/^[#-]\s*/, ""); });
document.querySelectorAll(".new-sidebar-labels a").forEach(function(a){
var nameEl = a.querySelector(".dp-sb-tile-name") || a.querySelector("span:not(.dp-sb-tile-ico)");
var name = nfc((a.getAttribute("data-cat") || (nameEl && nameEl.textContent) || "")).trim();
var icoEl = a.querySelector(".dp-sb-tile-ico");
if (icoEl && !icoEl.querySelector("svg")) {
var symId = getCategoryMeta(name).icon;
icoEl.innerHTML = "<svg aria-hidden='true' class='dp-icon'><use href='" + esc(symId) + "'/></svg>";
}
var cntEl = a.querySelector(".label-count");
if (cntEl) {
var num = cntEl.textContent.replace(/[^\d০-৯]/g, "");
if (num) cntEl.textContent = toBn(num) + " গল্প";
}
});
var randIco = document.getElementById("dp-sb-rand-ico");
if (randIco && !randIco.querySelector("svg")) randIco.innerHTML = "<svg aria-hidden='true' class='dp-icon'><use href='#i-dice'/></svg>";
});
DP.safe('libraryControls', function(){
var lBtn = document.getElementById("dp-library-btn"), lClose = document.getElementById("dp-lib-close"), lBack = document.getElementById("dp-library-backdrop"), lClr = document.getElementById("dp-lib-clear-all"), lExp = document.getElementById("dp-lib-export"), lImp = document.getElementById("dp-lib-import");
if (lBtn) lBtn.addEventListener("click", function(){ DP.openLibrary("bookmarks"); });
if (lClose) lClose.addEventListener("click", DP.closeLibrary);
if (lBack) lBack.addEventListener("click", DP.closeLibrary);
if (lClr) lClr.addEventListener("click", function(){
if (DP._libTab === "bookmarks") { store.clearBookmarks(); toast("সংরক্ষিত তালিকা মোছা হয়েছে"); }
else if (DP._libTab === "notebook") { clearAllHighlights(); toast("সব হাইলাইট মুছে ফেলা হয়েছে"); }
else { store.clearHistory(); toast("পড়ার ইতিহাস মোছা হয়েছে"); }
DP.renderLibrary();
});
if (lExp) lExp.addEventListener("click", function(){
var qzStat = null; try { qzStat = JSON.parse(localStorage.getItem("dpQuizStats_v1") || "null"); } catch(e){} var payload = JSON.stringify({ exportedAt: new Date().toISOString(), bookmarks: store.getBookmarks(), history: store.getHistory(), quizStats: qzStat }, null, 2);
var blob = new Blob([payload], { type: "application/json" }), a = document.createElement("a");
a.href = URL.createObjectURL(blob); a.download = "pratnalap-library-backup.json"; a.click();
setTimeout(function(){ URL.revokeObjectURL(a.href); }, 1000);
toast("লাইব্রেরি ব্যাকআপ ডাউনলোড হয়েছে");
});
DP.importLibraryData = function(parsed){
if (!parsed || typeof parsed !== "object" || (!Array.isArray(parsed.bookmarks) && !Array.isArray(parsed.history))) return false;
if (Array.isArray(parsed.bookmarks)) {
var curBm = store.getBookmarks(), seenBm = {};
curBm.forEach(function(b){ if (b && b.norm) seenBm[b.norm] = true; });
parsed.bookmarks.forEach(function(b){
if (!b || !b.url) return;
var nu = normUrl(b.url);
if (!nu || seenBm[nu]) return;
seenBm[nu] = true;
curBm.push({ norm: nu, url: safeUrl(b.url), title: String(b.title || "শিরোনামহীন").slice(0, 140), img: b.img ? safeUrl(b.img) : "", cat: String(b.cat || "গল্প").slice(0, 60), savedAt: Number(b.savedAt) || Date.now() });
});
store.write("dpBookmarks_v1", curBm.slice(0, 100));
}
if (Array.isArray(parsed.history)) {
var curH = store.getHistory(), seenH = {};
curH.forEach(function(h){ if (h && h.norm) seenH[h.norm] = true; });
parsed.history.forEach(function(h){
if (!h || !h.url) return;
var nu = normUrl(h.url);
if (!nu || seenH[nu]) return;
seenH[nu] = true;
var pct = Math.max(0, Math.min(100, Math.round(h.pct || 0)));
var mins = Math.max(1, parseInt(h.totalMins, 10) || 4);
curH.push({ norm: nu, url: safeUrl(h.url), title: String(h.title || "শিরোনামহীন").slice(0, 140), img: h.img ? safeUrl(h.img) : "", cat: String(h.cat || "গল্প").slice(0, 60), pct: pct, scrollY: Math.max(0, Math.round(h.scrollY || 0)), totalMins: mins, minsLeft: Math.max(1, Math.ceil(((100 - pct) / 100) * mins)), completed: pct >= 95, updatedAt: Number(h.updatedAt) || Date.now() });
});
store.write("dpReadingHistory_v1", curH.slice(0, 50));
}
DP.syncBookmarks();
DP.renderContinueReading();
DP.renderLibrary();
return true;
};
if (lImp) lImp.addEventListener("change", function(){
var file = lImp.files && lImp.files[0];
if (!file) return;
var reader = new FileReader();
reader.onload = function(){
try {
var parsed = JSON.parse(String(reader.result || "{}"));
if (DP.importLibraryData(parsed)) toast("লাইব্রেরি ব্যাকআপ সফলভাবে পুনরুদ্ধার করা হয়েছে");
else toast("ভুল ব্যাকআপ ফাইল");
} catch(e){ toast("ব্যাকআপ ফাইল পড়া যায়নি"); }
lImp.value = "";
};
reader.readAsText(file);
});
});
DP.safe('kbdShortcuts', function(){
var kbdMod = document.getElementById("dp-kbd-modal"), kbdClose = document.getElementById("dp-kbd-close");
function setKbdModal(open){
if (!kbdMod) return;
if (open) {
DP._kbdOpener = document.activeElement;
kbdMod.inert = false; kbdMod.removeAttribute("inert"); kbdMod.classList.add("is-open"); kbdMod.setAttribute("aria-hidden", "false");
lockScroll(true, "kbd"); trapFocus(kbdMod);
if (kbdClose) kbdClose.focus();
} else {
kbdMod.classList.remove("is-open"); kbdMod.setAttribute("aria-hidden", "true"); kbdMod.inert = true;
lockScroll(false, "kbd");
if (DP._kbdOpener && DP._kbdOpener.focus) DP._kbdOpener.focus();
}
}
if (kbdClose) kbdClose.addEventListener("click", function(){ setKbdModal(false); });
if (kbdMod) kbdMod.addEventListener("click", function(ev){ if (ev.target === kbdMod) setKbdModal(false); });
document.querySelectorAll("[data-lib-tab]").forEach(function(b){ b.addEventListener("click", function(){ DP._libTab = b.getAttribute("data-lib-tab"); DP.renderLibrary(); }); });
document.addEventListener("keydown", function(ev){
if (ev.key === "Escape") {
if (kbdMod && kbdMod.classList.contains("is-open")) { setKbdModal(false); return; }
if (document.body.classList.contains("dp-drawer-open")) { if (DP._setDrawer) DP._setDrawer(false); return; }
var d = document.getElementById("dp-library-drawer"); if (d && d.classList.contains("is-open")) DP.closeLibrary();
return;
}
if (ev.ctrlKey || ev.metaKey || ev.altKey) return;
var ae = document.activeElement, tag = ae && ae.tagName ? ae.tagName.toLowerCase() : "";
if (tag === "input" || tag === "textarea" || tag === "select" || (ae && ae.isContentEditable)) return;
if (ev.key === "?") { ev.preventDefault(); setKbdModal(!kbdMod || !kbdMod.classList.contains("is-open")); }
else if (ev.key === "t" || ev.key === "T") { ev.preventDefault(); if (DP.cycleTheme) DP.cycleTheme(); }
else if (ev.key === "l" || ev.key === "L") {
ev.preventDefault();
var libD = document.getElementById("dp-library-drawer");
if (libD && libD.classList.contains("is-open")) DP.closeLibrary(); else DP.openLibrary("bookmarks");
}
});
});
DP.safe('routeAndViews', function(){
var navLoader = document.getElementById("dp-nav-loader"), navBar = navLoader && navLoader.querySelector(".dp-nav-loader-bar");
if (navLoader && navBar) {
document.addEventListener("click", function(ev){
if (ev.defaultPrevented || ev.button !== 0 || ev.metaKey || ev.ctrlKey || ev.shiftKey || ev.altKey) return;
var a = ev.target.closest("a[href]");
if (!a || a.hasAttribute("download") || a.getAttribute("target") === "_blank" || a.hasAttribute("data-no-loader")) return;
var href = a.getAttribute("href") || "";
if (!href || href.charAt(0) === "#") return;
try {
var u = new URL(href, window.location.href);
if (u.origin !== window.location.origin) return;
if (u.pathname === window.location.pathname && u.search === window.location.search && u.hash) return;
navLoader.classList.add("is-active"); navBar.style.transform = "scaleX(0.35)";
requestAnimationFrame(function(){ navBar.style.transform = "scaleX(0.82)"; });
} catch(e){ if (window.DP && DP.debug) DP.debug(e); }
});
window.addEventListener("pageshow", function(){ navLoader.classList.remove("is-active"); navBar.style.transform = "scaleX(0)"; });
}
document.addEventListener("click", function(ev){
var bm = ev.target.closest("[data-bm-url]"); if (!bm) return;
ev.preventDefault(); ev.stopPropagation();
var saved = store.toggleBookmark({ url: bm.getAttribute("data-bm-url"), title: bm.getAttribute("data-bm-title") || document.title, img: bm.getAttribute("data-bm-img") || "", cat: bm.getAttribute("data-bm-cat") || "গল্প" });
toast(saved === null ? "সংরক্ষণ করা যায়নি — ব্রাউজারের সংরক্ষণের জায়গা পূর্ণ হতে পারে" : saved ? "পড়ার তালিকায় সংরক্ষণ করা হয়েছে" : "পড়ার তালিকা থেকে সরানো হয়েছে");
});
DP.syncBookmarks();
var curView = document.documentElement.getAttribute("data-archive-view") || "rhythm";
function setView(v){
curView = (v === "grid" || v === "list") ? v : "rhythm";
document.documentElement.setAttribute("data-archive-view", curView);
try { localStorage.setItem("dpArchiveView", curView); } catch(e){ if (window.DP && DP.debug) DP.debug(e); }
document.querySelectorAll("[data-archive-view-btn]").forEach(function(b){ b.setAttribute("aria-pressed", b.getAttribute("data-archive-view-btn") === curView ? "true" : "false"); });
}
setView(curView);
document.querySelectorAll("[data-archive-view-btn]").forEach(function(b){ b.addEventListener("click", function(){ setView(b.getAttribute("data-archive-view-btn")); }); });
var curPath = normUrl(location.href);
document.querySelectorAll(".new-sidebar-menu li a,.new-sidebar-labels a").forEach(function(a){
var h = a.getAttribute("href");
if (h && h !== "#" && normUrl(h) === curPath) { a.classList.add("is-active"); a.setAttribute("aria-current", "page"); }
});
});
DP.safe('initSearchModal', initSearchModal);
if (document.querySelector(".contact-form-blogger")) DP.safe('initContactForms', initContactForms);
var deferIdle = window.requestIdleCallback ? function(fn){ return window.requestIdleCallback(fn, { timeout: 400 }); } : function(fn){ return setTimeout(fn, 120); };
deferIdle(function(){ DP.safe('initFooter', initFooter); DP.safe('initTranslate', initTranslate); DP.safe('initAllNewsletters', initAllNewsletters); DP.safe('initPwaBanner', initPwaBanner); DP.safe('buildHomeCatStrip', buildHomeCatStrip); DP.safe('initLabelHero', initLabelHero); DP.safe('initLabelSeo', initLabelSeo); DP.safe('initTableLabels', initTableLabels); if (!document.querySelector(".contact-form-blogger[data-dp-cf-bound]") && document.querySelector(".contact-form-blogger")) DP.safe('initContactForms', initContactForms); DP.safe('initPrefetch', initPrefetch); });
DP.safe('cookieConsent', function(){
var cBox = document.getElementById("cookie-consent"), cOpts = document.getElementById("cookie-options"), cSave = document.getElementById("cookie-save-btn");
function setCookieVisible(show){
if (!cBox) return;
cBox.classList.toggle("d-none", !show);
document.body.classList.toggle("has-cookie-bar", !!show);
}
if (cBox && !readConsent() && !isOff(cfg, "cookie_consent") && !isOff(cfg, "cookie_consent_enable")) setCookieVisible(true);
var cReopen = document.getElementById("dp-cookie-reopen");
if (cReopen && cBox) {
cReopen.addEventListener("click", function(){
var curC = readConsent();
var aEl = document.getElementById("cookie-analytics"), mEl = document.getElementById("cookie-marketing");
if (aEl && curC) aEl.checked = !!curC.analytics;
if (mEl && curC) mEl.checked = !!curC.marketing;
if (cOpts) cOpts.classList.remove("d-none");
if (cSave) cSave.classList.remove("d-none");
setCookieVisible(true);
var custBtn = cBox.querySelector("[data-cookie-action='customize']");
if (custBtn) custBtn.setAttribute("aria-expanded", "true");
if (cSave) cSave.focus();
});
}
document.querySelectorAll("[data-cookie-action]").forEach(function(btn){
btn.addEventListener("click", function(){
var act = btn.getAttribute("data-cookie-action");
if (act === "customize" && cOpts) {
var open = !cOpts.classList.toggle("d-none");
if (cSave) cSave.classList.toggle("d-none", !open);
btn.setAttribute("aria-expanded", open ? "true" : "false");
return;
}
var aEl = document.getElementById("cookie-analytics"), mEl = document.getElementById("cookie-marketing");
var allowA = act === "accept" ? true : (act === "reject" ? false : !!(aEl && aEl.checked));
var allowM = act === "accept" ? true : (act === "reject" ? false : !!(mEl && mEl.checked));
var nowMs = Date.now();
try { localStorage.setItem("dpCookieConsent", JSON.stringify({ v: 2, ts: nowMs, exp: nowMs + CONSENT_TTL_MS, necessary: true, analytics: allowA, marketing: allowM, choice: act, date: new Date(nowMs).toISOString() })); } catch(e){ if (window.DP && DP.debug) DP.debug(e); }
dpGtag("consent", "update", { analytics_storage: allowA ? "granted" : "denied", ad_storage: allowM ? "granted" : "denied", ad_user_data: allowM ? "granted" : "denied", ad_personalization: allowM ? "granted" : "denied" });
loadThirdPartyScripts();
setCookieVisible(false);
toast("কুকি পছন্দ সংরক্ষিত হয়েছে");
});
});
});
DP.safe('scrollFrame', function(){
var headerEl = document.getElementById("header"), bttWrap = document.getElementById("dp-back-to-top"), bttBtn = document.getElementById("dp-back-to-top-btn"), ftTopBtn = document.getElementById("dp-ft-top-btn"), bttRing = document.getElementById("dp-btt-ring-fg"), progBar = document.getElementById("dp-reading-progress-bar"), dock = document.getElementById("dp-mobile-dock");
if (bttBtn) bttBtn.addEventListener("click", function(){ window.scrollTo({ top: 0, behavior: "smooth" }); });
var pcOpen = document.getElementById("dp-postcard-open"), pcModal = document.getElementById("dp-pc-modal"), pcClose = document.getElementById("dp-pc-close"), pcForm = document.getElementById("dp-pc-form"), pcStatus = document.getElementById("dp-pc-status");
if (pcOpen && pcModal && !pcOpen._dpBound) {
pcOpen._dpBound = true;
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
if (ftTopBtn) ftTopBtn.addEventListener("click", function(ev){ ev.preventDefault(); window.scrollTo({ top: 0, behavior: "smooth" }); });
var ticking = false, prevY = 0, docMax = 1, docMeasured = false, lastScrolled = false, lastBttHidden = true;
if ("IntersectionObserver" in window && !document.body.classList.contains("is-single")) {
var pageH1 = document.querySelector("h1.dp-page-body-title");
if (pageH1) {
new IntersectionObserver(function(entries){
document.body.classList.toggle("dp-title-pinned", !entries[0].isIntersecting);
}, { rootMargin: "-64px 0px 0px 0px", threshold: 0 }).observe(pageH1);
}
}
function measure(){ docMeasured = true; docMax = Math.max(1, (document.documentElement.scrollHeight || 0) - (window.innerHeight || 700)); if (DP._measureArticle) DP._measureArticle(); }
function onFrame(){
ticking = false;
if (!docMeasured) measure();
var y = window.pageYOffset || 0, dY = y - prevY, pct = Math.max(0, Math.min(100, (y / docMax) * 100));
if (headerEl) {
var sc = y > 10;
if (sc !== lastScrolled) { lastScrolled = sc; headerEl.classList.toggle("is-scrolled", sc); }
headerEl.classList.remove("header-hidden");
if (dock) {
if (y > 160 && dY > 10) dock.classList.add("is-hidden");
else if (dY < -8 || y <= 160) dock.classList.remove("is-hidden");
}
}
if (bttWrap) {
var hide = y < 320;
var ftNode = !hide ? (document.getElementById("socket") || document.getElementById("footer")) : null;
var nearFt = !!(ftNode && ftNode.getBoundingClientRect().top < ((window.innerHeight || 700) + 12));
if (hide !== lastBttHidden) { lastBttHidden = hide; bttWrap.classList.toggle("d-none", hide); }
if (!hide) {
bttWrap.classList.toggle("dp-btt-near-footer", nearFt);
var isMob = (window.innerWidth || 1024) <= 767;
if (isMob && y > 400 && dY > 4 && !nearFt) bttWrap.classList.add("is-scroll-down");
else if (dY < -4 || nearFt || !isMob) bttWrap.classList.remove("is-scroll-down");
}
}
prevY = y;
if (bttRing && !lastBttHidden) bttRing.style.strokeDashoffset = (125.66 - (125.66 * pct / 100)).toFixed(2);
if (DP._onArticleScroll) DP._onArticleScroll(y, pct, progBar);
}
window.addEventListener("scroll", function(){ if (!ticking) { ticking = true; requestAnimationFrame(onFrame); } }, { passive: true });
window.addEventListener("resize", function(){ if (docMeasured) requestAnimationFrame(function(){ measure(); onFrame(); }); }, { passive: true });
});
DP.safe('announcementBar', function(){
var sec = document.getElementById("announcement-section");
if (!sec) return;
if (isOff(cfg, "announcement_enable")) { sec.remove(); return; }
var wc = sec.querySelector(".widget-content");
var rawHtml = wc ? (wc.innerHTML || "").trim() : "";
var plain = wc ? (wc.textContent || "").trim() : "";
if (!plain && !rawHtml.replace(/<[^>]+>/g, "").trim()) { sec.classList.remove("is-active"); return; }
var key = "dpAnnDismiss_" + String(plain.length) + "_" + plain.slice(0, 24);
try { if (localStorage.getItem(key) === "1") { sec.classList.remove("is-active"); return; } } catch(e){ if (window.DP && DP.debug) DP.debug(e); }
var bar = document.createElement("div");
bar.className = "dp-announce-bar"; bar.id = "dp-announcement-bar"; bar.setAttribute("role", "region"); bar.setAttribute("aria-label", "গুরুত্বপূর্ণ ঘোষণা");
bar.innerHTML = "<div class='dp-announce-main'><span class='dp-announce-ico' aria-hidden='true'><svg class='dp-icon'><use href='#i-megaphone'/></svg></span><div class='dp-announce-text'>" + sanitizeHtml(rawHtml) + "</div></div><button type='button' class='dp-announce-close' aria-label='ঘোষণা বন্ধ করুন'><svg class='dp-icon' style='width:14px;height:14px'><use href='#i-close'/></svg></button>";
sec.innerHTML = "";
sec.appendChild(bar);
sec.classList.add("is-active");
bar.querySelector(".dp-announce-close").addEventListener("click", function(){
sec.classList.remove("is-active");
try { localStorage.setItem(key, "1"); } catch(e){ if (window.DP && DP.debug) DP.debug(e); }
});
});
DP.safe('initAdSlots', function(){
var secs = Array.prototype.slice.call(document.querySelectorAll(".dp-ad-section"));
if (!secs.length) return;
if (isOff(cfg, "between_ads_global")) {
secs.forEach(function(s){ s.style.display = "none"; s.innerHTML = ""; });
return;
}
function hasRealAdContent(sec){
var inners = sec.querySelectorAll(".dp-ad-inner, .widget-content");
for (var i = 0; i < inners.length; i++) {
var el = inners[i];
if (el.querySelector("ins.adsbygoogle, iframe, img, a, object, embed, script")) return true;
if ((el.textContent || "").trim().length > 0) return true;
}
return false;
}
function moveMidArticleAd(midSec){
var postBody = document.getElementById("post-body");
if (!postBody || midSec._dpMoved) return;
if (midSec.querySelector("iframe[src], ins[data-adsbygoogle-status='done']")) return;
var blocks = Array.prototype.slice.call(postBody.querySelectorAll(":scope > p, :scope > blockquote, :scope > figure, :scope > ul, :scope > ol"));
if (blocks.length < 4) blocks = Array.prototype.slice.call(postBody.querySelectorAll("p, blockquote, figure")).filter(function(el){ return !el.closest(".dp-ad-section, .dp-quiz, .dp-tabs, table"); });
if (blocks.length >= 4) {
var anchor = blocks[Math.min(blocks.length - 1, Math.max(2, Math.floor(blocks.length * 0.45)))];
if (anchor && anchor.parentNode) {
midSec._dpMoved = true;
anchor.insertAdjacentElement("afterend", midSec);
}
}
}
function activateSection(sec){
if (!hasRealAdContent(sec)) { sec.classList.remove("is-active"); return; }
sec.classList.add("is-active");
if (sec.id === "ad-post-mid") moveMidArticleAd(sec);
sec.querySelectorAll("ins.adsbygoogle").forEach(function(ins){
var cid = ins.getAttribute("data-ad-client");
if (cid && DP.ensureAdsenseScript) DP.ensureAdsenseScript(cid);
if (!ins.getAttribute("data-adsbygoogle-status")) {
var tryPush = function(attempt){
if (ins.getAttribute("data-adsbygoogle-status")) return;
if (sec.offsetWidth > 0) {
try { (window.adsbygoogle = window.adsbygoogle || []).push({}); } catch(e){ if (window.DP && DP.debug) DP.debug(e); }
} else if (attempt < 8) {
requestAnimationFrame(function(){ tryPush(attempt + 1); });
}
};
requestAnimationFrame(function(){ tryPush(0); });
}
if ("MutationObserver" in window && !ins._dpObs) {
ins._dpObs = true;
new MutationObserver(function(){
if (ins.getAttribute("data-ad-status") === "unfilled") {
sec.classList.remove("is-active");
sec.style.display = "none";
}
}).observe(ins, { attributes: true, attributeFilter: ["data-ad-status"] });
}
});
}
secs.forEach(activateSection);
});
var isHome = document.body.classList.contains("is-home");
DP.cleanExcerpts = function(root, postList){
var scope = root || document;
var byNorm = {};
if (Array.isArray(postList)) {
postList.forEach(function(p){
var nu = p && (p.norm || (p.url ? normUrl(p.url) : ""));
if (nu && p.summary) byNorm[nu] = cleanSnippet(p.summary);
});
}
var needBackfill = false;
var addaOpenRe = /^\s*(?:নিরব|শাহিন|মোহন|ইলিয়াস|ইলিয়াস|জহির|হাসান|জিসান)\s*[:：]/;
scope.querySelectorAll(".dp-card-excerpt, .dp-fs-excerpt, .dp-slide-excerpt, .gh-lead-cover-excerpt, .dp-cl3-excerpt").forEach(function(el){
var prev = (el.textContent || "").trim();
var hadDialogue = addaOpenRe.test(prev);
var box = el.closest("[data-cover-url], [data-post-url], [data-slide-url], .item-post, .dp-slide, #FeaturedPost1");
var lnk = box && (box.querySelector("[data-post-url]") || box.querySelector("a[rel='bookmark'], h2 a, h3 a"));
var rawU = box && (box.getAttribute("data-cover-url") || box.getAttribute("data-post-url") || box.getAttribute("data-slide-url") || (lnk && (lnk.getAttribute("data-post-url") || lnk.getAttribute("href"))));
var nu = rawU ? normUrl(rawU) : "";
var maxL = el.classList.contains("dp-cover-excerpt") ? 155 : 175;
if (nu && byNorm[nu] && byNorm[nu].length >= 30) {
el.textContent = trimText(byNorm[nu], maxL);
return;
}
var t = cleanSnippet(prev, maxL);
if (t !== prev) el.textContent = t;
if ((!t || t.length < 25 || hadDialogue) && !Array.isArray(postList)) needBackfill = true;
});
if (needBackfill && !isHome && !Array.isArray(postList) && typeof fetch === "function" && !scope._dpExcerptBackfilled) {
scope._dpExcerptBackfilled = true;
fetchFeed("", 50).then(function(res){ if (res && res.posts) DP.cleanExcerpts(scope, res.posts); }).catch(function(e){ if (window.DP && DP.debug) DP.debug(e); });
}
};
DP.safe('cleanSsrExcerpts', function(){ DP.cleanExcerpts(document); });
if (isHome) DP.safe('renderContinueReading', DP.renderContinueReading);
var coverMount = document.getElementById("dp-cover-mount");
if (coverMount) {
coverMount.querySelectorAll("[data-cover-url]").forEach(function(el){
var nu = normUrl(el.getAttribute("data-cover-url"));
if (nu) DP.shownUrls.add(nu);
});
var addaAv = document.getElementById("dp-cover-adda-avatars");
if (addaAv && Array.isArray(DP.addaChars)) {
addaAv.innerHTML = DP.addaChars.map(function(ch){
return "<img src='" + esc(ch.img) + "' alt='" + esc(ch.name) + "' width='30' height='30' loading='lazy' decoding='async'/>";
}).join("");
}
var ddEarly = document.getElementById("dp-daily-debate");
if (ddEarly && !ddEarly._ddBound) {
ddEarly._ddBound = true;
ddEarly.addEventListener("click", function(ev){
var fb = ev.target.closest("[data-dd-flip]");
if (fb) {
var vEl = ddEarly.querySelector("[data-dd-verdict]");
if (!vEl) return;
var open = vEl.hidden;
vEl.hidden = !open;
fb.setAttribute("aria-expanded", open ? "true" : "false");
fb.textContent = open ? "প্রমাণ লুকান" : "শাহিনের প্রমাণ দেখুন ↻";
return;
}
if (ev.target.closest("[data-dd-next]") && ddEarly._claimsPool && ddEarly._claimsPool.length > 1) {
ddEarly._ddIdx = (ddEarly._ddIdx + 1) % ddEarly._claimsPool.length;
if (ddEarly._renderDd) ddEarly._renderDd();
}
});
}
}
var sliderMount = document.getElementById("dp-slider-mount");
if (sliderMount) {
if (isOff(cfg, "slider_enable")) { sliderMount.classList.add("is-empty"); sliderMount.innerHTML = ""; }
else {
DP.safe('wireSlider', function(){ wireSlider(sliderMount, cfg); });
sliderMount.querySelectorAll(".dp-slide[data-slide-url]").forEach(function(el){ DP.shownUrls.add(normUrl(el.getAttribute("data-slide-url"))); });
}
}
if (isHome && typeof fetch === "function") DP.safe('featuredSemiAuto', function(){
var spot = document.querySelector("#FeaturedPost1 .dp-featured-spotlight");
if (!spot) return;
fetchFeed("#featured", 1).then(function(res){
var post = res && res.posts && res.posts[0];
if (!post || !post.url || normUrl(post.url) === normUrl(spot.getAttribute("data-post-url") || "")) return;
spot.setAttribute("data-post-url", safeUrl(post.url));
spot.querySelectorAll("a[href]").forEach(function(a){ if (!a.classList.contains("dp-fs-cat")) a.setAttribute("href", safeUrl(post.url)); });
var titleEl = spot.querySelector(".dp-fs-title a"); if (titleEl) titleEl.textContent = postTitle(post);
var exEl = spot.querySelector(".dp-fs-excerpt"); if (exEl && post.summary) exEl.textContent = post.summary;
var imgEl = spot.querySelector(".dp-fs-media img");
if (imgEl && post.img) { imgEl.removeAttribute("srcset"); imgEl.src = optImg(post.img, 640, 360); imgEl.alt = postTitle(post); }
var catEl = spot.querySelector(".dp-fs-cat");
if (catEl && postLabel(post)) { catEl.textContent = postLabel(post); catEl.setAttribute("href", baseOrigin() + "/search/label/" + encodeURIComponent(postLabel(post))); }
}).catch(function(e){ if (window.DP && DP.debug) DP.debug(e); });
});
var blogGrid = document.getElementById("blog-content");
var existingBlogNorms = {};
var heroFeaturedSet = new Set(Array.from(DP.shownUrls || []));
document.querySelectorAll("#FeaturedPost1 [data-post-url]").forEach(function(el){
var nu = normUrl(el.getAttribute("data-post-url"));
if (nu) { DP.shownUrls.add(nu); heroFeaturedSet.add(nu); }
});
if (isHome && blogGrid) {
var ssrItems = Array.prototype.slice.call(blogGrid.querySelectorAll(":scope > .item-post"));
ssrItems.forEach(function(art){
var card = art.querySelector("[data-post-url]"), nu = normUrl(card && card.getAttribute("data-post-url"));
if (nu && (existingBlogNorms[nu] || heroFeaturedSet.has(nu))) { existingBlogNorms[nu] = true; art.remove(); return; }
if (nu) { existingBlogNorms[nu] = true; }
});
} else {
document.querySelectorAll("#blog-content [data-post-url]").forEach(function(el){
var nu = normUrl(el.getAttribute("data-post-url"));
if (nu) { DP.shownUrls.add(nu); existingBlogNorms[nu] = true; }
});
}
var customNodes = Array.prototype.slice.call(document.querySelectorAll(".custom-posts[data-func]"));
var targetPostCount = Math.max(4, parseInt(cfg.default_post_count, 10) || 12);
if ((isHome || customNodes.length) && typeof fetch === "function") {
var bootHomeFeed = function(){
if (bootHomeFeed._ran) return;
bootHomeFeed._ran = true;
DP._homeFeedReq = DP._homeFeedReq || fetchFeed("", 50);
DP._homeFeedReq.then(function(res){ if (res && res._dpFailed) { DP._homeFeedReq = null; bootHomeFeed._ran = false; bootHomeFeed._retries = (bootHomeFeed._retries || 0) + 1; if (bootHomeFeed._retries <= 2) setTimeout(bootHomeFeed, 3000); return; }
var posts = res.posts || [];
if (isHome && DP.hydrateCatStripImages) DP.hydrateCatStripImages(posts);
if (isHome && typeof DP.renderOnThisDay === "function") DP.safe("onThisDayFeed", function(){ DP.renderOnThisDay(cfg, { posts: posts }); });
if (isHome) DP.safe("moodFallback", function(){ initMoodStoryPicker(null, posts); renderIssueSpotlight({ posts: posts }); });
if (customNodes.length) {
customNodes.forEach(function(n){ hydrateCustomNode(n, posts); });
}
if (isHome && blogGrid && posts.length && !isOff(cfg, "default_post_section")) {
Array.prototype.slice.call(blogGrid.querySelectorAll(":scope > .item-post")).forEach(function(art){
var c = art.querySelector("[data-post-url]"), nu = normUrl(c && c.getAttribute("data-post-url"));
if (nu && DP.shownUrls.has(nu)) { art.remove(); delete existingBlogNorms[nu]; }
else if (nu) { DP.shownUrls.add(nu); }
});
var curCards = blogGrid.querySelectorAll(":scope > .item-post").length;
if (curCards < targetPostCount) {
var frag = document.createDocumentFragment();
var added = 0;
for (var i = 0; i < posts.length && (curCards + added) < targetPostCount; i++) {
var p = posts[i];
if (!p || !p.norm || existingBlogNorms[p.norm] || DP.shownUrls.has(p.norm)) continue;
existingBlogNorms[p.norm] = true;
DP.shownUrls.add(p.norm);
var art = document.createElement("article");
art.className = "item-post" + (p.isUpdated ? " is-updated-post" : "");
art.innerHTML = buildArchiveCardHtml(p);
frag.appendChild(art);
added++;
}
if (added > 0) { blogGrid.appendChild(frag); DP.syncBookmarks(); }
}
}
DP.cleanExcerpts(document, posts);
});
};
if (document.prerendering) { document.addEventListener("prerenderingchange", function(){ deferIdle(bootHomeFeed); }, { once: true }); }
else { deferIdle(bootHomeFeed); window.addEventListener("scroll", bootHomeFeed, { passive: true, once: true }); }
}
deferIdle(function(){ DP.safe('initPagination', function(){ initPagination(targetPostCount); }); });
DP.safe('initOfflineFeatures', initOfflineFeatures);
DP.safe('initCompleteFeatures', initCompleteFeatures);
DP.safe('initWebMcp', initWebMcp);
DP._coreDone = true; if (typeof DP.initArticleAndTTS === "function") DP.safe('initArticleAndTTS', DP.initArticleAndTTS);
};
function initWebMcp(){
var mc = (typeof document !== "undefined" && document.modelContext && typeof document.modelContext.registerTool === "function")
? document.modelContext
: ((typeof navigator !== "undefined" && navigator.modelContext && typeof navigator.modelContext.registerTool === "function") ? navigator.modelContext : null);
if (!mc || DP._webMcpReady) return;
DP._webMcpReady = true;
function reg(tool){ try { mc.registerTool(tool); } catch(e){ DP.debug(e); } }
function loadIdx(){
if (DP._indexData && Array.isArray(DP._indexData.posts)) return Promise.resolve(DP._indexData);
var url = (getCfg().meta_index_url || getCfg().index_json_url || "https://cdn.jsdelivr.net/gh/easinarafat81/pratnalap-assets@main/data/pratnalap-index.json");
return fetch(url).then(function(r){ return r.ok ? r.json() : { posts: [] }; }).then(function(d){ DP._indexData = d; return d; }).catch(function(){ return { posts: [] }; });
}
reg({
name: "search_pratnalap_archive",
title: "Search Pratnalap Archive",
description: "Search Pratnalap's structured Bengali history, archaeology, science, and Unknown Bangladesh article archive by keyword, category, or era.",
inputSchema: {
type: "object",
properties: {
query: { type: "string", description: "Search keyword in Bengali or English (title, person, place, or topic)." },
category: { type: "string", description: "Optional editorial category name to filter by." },
limit: { type: "integer", description: "Maximum number of results to return (1-20)." }
},
required: ["query"],
additionalProperties: false
},
execute: function(input){
var q = String((input && input.query) || "").trim().toLowerCase();
var cat = String((input && input.category) || "").trim().toLowerCase();
var lim = Math.max(1, Math.min(20, parseInt((input && input.limit) || 8, 10) || 8));
return loadIdx().then(function(idx){
var hits = (idx.posts || []).filter(function(p){
var hay = [p.title, p.summary, p.era, (p.labels || []).join(" "), (p.people || []).join(" ")].join(" ").toLowerCase();
if (q && hay.indexOf(q) === -1) return false;
if (cat && (p.labels || []).join(" ").toLowerCase().indexOf(cat) === -1) return false;
return true;
}).slice(0, lim).map(function(p){
return { title: p.title, url: p.url, category: (p.labels || [])[0] || "", era: p.era || "", year: p.eventStart, summary: (p.summary || "").slice(0, 220) };
});
return { content: [{ type: "text", text: JSON.stringify({ count: hits.length, results: hits }) }] };
});
}
});
reg({
name: "list_pratnalap_categories",
title: "List Pratnalap Categories",
description: "Return all editorial categories published on Pratnalap with their URLs and article counts.",
inputSchema: { type: "object", properties: {}, additionalProperties: false },
execute: function(){
return loadIdx().then(function(idx){
var map = {};
(idx.posts || []).forEach(function(p){ (p.labels || []).forEach(function(l){ map[l] = (map[l] || 0) + 1; }); });
var cats = Object.keys(map).sort(function(a, b){ return map[b] - map[a]; }).map(function(k){
return { name: k, count: map[k], url: location.origin + "/search/label/" + encodeURIComponent(k) };
});
return { content: [{ type: "text", text: JSON.stringify({ totalPosts: (idx.posts || []).length, categories: cats }) }] };
});
}
});
reg({
name: "get_pratnalap_timeline",
title: "Get Pratnalap Historical Timeline",
description: "Retrieve chronological historical stories from Pratnalap optionally filtered by startYear and endYear (negative numbers for BCE).",
inputSchema: {
type: "object",
properties: {
startYear: { type: "integer", description: "Optional inclusive start year (e.g. -2600 for 2600 BCE, 1900 for 1900 CE)." },
endYear: { type: "integer", description: "Optional inclusive end year (e.g. 2025)." },
limit: { type: "integer", description: "Maximum number of timeline entries (1-30)." }
},
additionalProperties: false
},
execute: function(input){
var sY = (input && input.startYear != null) ? Number(input.startYear) : -99999;
var eY = (input && input.endYear != null) ? Number(input.endYear) : 99999;
var lim = Math.max(1, Math.min(30, parseInt((input && input.limit) || 15, 10) || 15));
return loadIdx().then(function(idx){
var rows = (idx.posts || []).filter(function(p){ return p.eventStart != null && Number(p.eventStart) >= sY && Number(p.eventStart) <= eY; })
.sort(function(a, b){ return Number(a.eventStart) - Number(b.eventStart); })
.slice(0, lim)
.map(function(p){ return { year: p.eventStart, title: p.title, url: p.url, era: p.era || "", summary: (p.summary || "").slice(0, 180) }; });
return { content: [{ type: "text", text: JSON.stringify({ count: rows.length, timeline: rows }) }] };
});
}
});
if (document.body.classList.contains("is-single")) {
reg({
name: "get_current_article_context",
title: "Get Current Article Context",
description: "Extract structured metadata, chapter headings, key facts, and verified references from the currently open Pratnalap article.",
inputSchema: { type: "object", properties: {}, additionalProperties: false },
execute: function(){
var pb = document.getElementById("post-body");
var h1 = document.getElementById("dp-post-h1");
var lead = document.querySelector(".dp-post-lead-box");
var heads = pb ? Array.prototype.slice.call(pb.querySelectorAll("h2,h3")).map(function(h){ return { level: h.tagName, id: h.id || "", text: h.textContent.trim() }; }) : [];
var srcs = pb ? Array.prototype.slice.call(pb.querySelectorAll(".dp-sources-v2 li")).map(function(li){ return li.textContent.trim(); }).slice(0, 15) : [];
var meta = {};
var mn = pb && pb.querySelector("script.dp-meta");
if (mn) { try { meta = JSON.parse(mn.textContent || "{}"); } catch(e){} }
return { content: [{ type: "text", text: JSON.stringify({ title: h1 ? h1.textContent.trim() : document.title, url: location.href, lead: lead ? lead.textContent.trim() : "", chapters: heads, keyFacts: meta.keyFacts || [], evidenceLevel: meta.evidenceLevel || "", sources: srcs }) }] };
}
});
reg({
name: "toggle_fact_check_lens",
title: "Toggle Shahin Fact-Check Lens",
description: "Enable or disable Shahin's Fact-Check Lens on the current article to highlight verified dates, statistics, glossary terms, and source citations.",
inputSchema: {
type: "object",
properties: {
enabled: { type: "boolean", description: "True to turn Fact-Check Lens on, false to turn it off." }
},
required: ["enabled"],
additionalProperties: false
},
execute: function(input){
var btn = document.getElementById("dp-fact-lens-btn");
if (!btn) return { content: [{ type: "text", text: JSON.stringify({ ok: false, reason: "Not available on this page" }) }] };
var want = !!(input && input.enabled);
var isOn = btn.getAttribute("aria-pressed") === "true";
if (want !== isOn) btn.click();
var bar = document.getElementById("dp-fact-lens-bar");
return { content: [{ type: "text", text: JSON.stringify({ ok: true, enabled: want, summary: bar ? bar.textContent.trim() : "" }) }] };
}
});
}
}
function bindReveals(){
if (!("IntersectionObserver" in window)) return;
if (window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
var els = document.querySelectorAll(".custom-posts:not([data-dp-rev]), .dp-newsletter-card:not([data-dp-rev]), #footer-widget>.widget:not([data-dp-rev]), .dp-up-next:not([data-dp-rev]), .dp-share-card:not([data-dp-rev]), .post-author:not([data-dp-rev]), .dp-series-box:not([data-dp-rev]), .entry-tag:not([data-dp-rev]), .post-card:not([data-dp-rev]), .focus-main:not([data-dp-rev]), .focus-item:not([data-dp-rev]), .newswall-item:not([data-dp-rev]), .gh-lead-cover:not([data-dp-rev]), .gh-lead-subcard:not([data-dp-rev]), .gh-editorial-lead-section:not([data-dp-rev]), .dp-related-posts article > div:not([data-dp-rev]), .related-posts article > div:not([data-dp-rev])");
if (!els.length) return;
var io = new IntersectionObserver(function(entries){
for (var i = 0; i < entries.length; i++) {
var en = entries[i], el = en.target;
if (en.isIntersecting) {
if (el.classList.contains("dp-reveal")) el.classList.add("is-in");
io.unobserve(el);
} else if (!el.classList.contains("dp-reveal")) {
el.classList.add("dp-reveal");
}
}
}, { rootMargin: "160px 0px", threshold: 0 });
for (var ri = 0; ri < els.length; ri++) {
els[ri].setAttribute("data-dp-rev", "1");
io.observe(els[ri]);
}
}
DP.bindReveals = bindReveals;
bindReveals();
setTimeout(bindReveals, 1500);
window.addEventListener("load", function(){
bindReveals();
requestAnimationFrame(function(){ document.documentElement.classList.add("dp-loaded"); });
});
if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", DP.initCore);
else DP.initCore();
})();