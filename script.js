const follower = document.getElementById("follower"),
	coordsEl = document.getElementById("coords"),
	pointerTypeEl = document.getElementById("pointerType"),
	isTrustedEl = document.getElementById("isTrusted"),
	metricsEl = document.getElementById("metrics"),
	scoreEl = document.getElementById("score"),
	visibilityEl = document.getElementById("visibility"),
	stage = document.getElementById("stage"),
	samples = [],
	MAX_SAMPLES = 300;
let lastEventTime = null,
	lastPos = null;
const now = () => performance.now(),
	clamp = (e, t, s) => Math.max(t, Math.min(s, e)),
	fmt = e => Math.round(100 * e) / 100;

function getCanvasFingerprint() {
    const canvas = document.createElement('canvas');
    const gl = canvas.getContext('webgl') || canvas.getContext('experimental-webgl');
    if (!gl) {
        return "";
    }

    const debugInfo = gl.getExtension('WEBGL_debug_renderer_info');
    const vendor = gl.getParameter(debugInfo.UNMASKED_VENDOR_WEBGL);
    const renderer = gl.getParameter(debugInfo.UNMASKED_RENDERER_WEBGL);

    return vendor + "~" + renderer;
}

function updateUI() {
	if (samples.length) {
		const e = samples[samples.length - 1];
		coordsEl.textContent = `client: x:${Math.round(e.clientX)}, y:${Math.round(e.clientY)}  |  page: x:${Math.round(e.pageX)}, y:${Math.round(e.pageY)}  |  screen: x:${Math.round(e.screenX)}, y:${Math.round(e.screenY)}`, pointerTypeEl.textContent = `pointer: ${e.pointerType||"-"}`, isTrustedEl.textContent = "trusted: " + (e.isTrusted ? "yes" : "no")
	}
	if (samples.length < 2) return metricsEl.textContent = "Belum cukup data... Gerakkan kursor.", scoreEl.textContent = "—", void(scoreEl.style.color = "");
	let e = [],
		t = [],
		s = [],
		n = 0;
	for (let n = 1; n < samples.length; n++) {
		const l = samples[n - 1],
			o = samples[n],
			i = o.t - l.t;
		if (i <= 0) continue;
		e.push(i);
		const a = o.clientX - l.clientX,
			r = o.clientY - l.clientY,
			c = Math.hypot(a, r);
		t.push(c / i);
		const d = Math.atan2(r, a);
		s.push(d)
	}
	for (let e = 1; e < s.length; e++) {
		const t = Math.abs(s[e] - s[e - 1]);
		Math.abs((t + Math.PI) % (2 * Math.PI) - Math.PI) > .5 && n++
	}
	const l = e.reduce(((e, t) => e + t), 0) / e.length,
		o = t.reduce(((e, t) => e + t), 0) / t.length,
		i = Math.sqrt(t.reduce(((e, t) => e + (t - o) * (t - o)), 0) / t.length),
		a = Math.sqrt(e.reduce(((e, t) => e + (t - l) * (t - l)), 0) / e.length);
	let r = 50;
	r += 25 * clamp(n / 10, 0, 1), r += 12 * clamp(i / (o + 1e-6), 0, 1), r += 8 * clamp(a / (l + 1e-6), 0, 1);
	const c = samples.slice(-30).filter((e => !e.isTrusted)).length;
	c > 0 && (r -= 6 * c), l < 6 && (r -= 20), o < .01 && samples.length > 40 && (r -= 10), r = Math.round(clamp(r, 0, 100));
	let d = "UNKNOWN",
		p = "warn",
		u = "#fff";
	r >= 65 ? (d = "YES, you are human!", p = "good", u = "var(--good)") : r >= 40 ? (d = "I dont know", p = "warn", u = "var(--warn)") : (d = "NO, You are bot!", p = "bad", u = "var(--bad)"), metricsEl.innerHTML = [`Samples: ${samples.length}`, `Avg interval: ${fmt(l)} ms (std ${fmt(a)})`, `Avg speed: ${fmt(o)} px/ms (std ${fmt(i)})`, `Direction changes (recent): ${n}`, `Synthetic events in recent 30: ${c}`, `Pointer types seen: ${[...new Set(samples.map((e=>e.pointerType||"-")))].join(", ")}`, `Visibility state: ${document.visibilityState}`, "Window focused: " + (document.hasFocus() ? "yes" : "no")].join("\n"), scoreEl.textContent = `${r}`, scoreEl.style.color = u, visibilityEl.textContent = `visibility: ${document.visibilityState}`, scoreEl.setAttribute("aria-label", `${d} (${r})`), isTrustedEl.className = "pill", isTrustedEl.classList.add("status"), r >= 65 ? (isTrustedEl.style.background = "rgba(22,163,74,0.07)", isTrustedEl.style.color = "var(--good)") : r >= 40 ? (isTrustedEl.style.background = "rgba(245,158,11,0.06)", isTrustedEl.style.color = "var(--warn)") : (isTrustedEl.style.background = "rgba(239,68,68,0.06)", isTrustedEl.style.color = "var(--bad)");
	let m = document.getElementById("statusSpan");
	m || (m = document.createElement("span"), m.id = "statusSpan", m.style.marginLeft = "8px", m.style.fontSize = "13px", m.style.fontWeight = "700", m.style.color = u, document.querySelector("#card h2").appendChild(m)), m.textContent = ` ${d}`, m.style.color = u
}

function handlePointer(e) {
	const t = now(),
		s = {
			t: t,
			clientX: e.clientX,
			clientY: e.clientY,
			pageX: void 0 !== e.pageX ? e.pageX : e.clientX + window.scrollX,
			pageY: void 0 !== e.pageY ? e.pageY : e.clientY + window.scrollY,
			screenX: void 0 !== e.screenX ? e.screenX : 0,
			screenY: void 0 !== e.screenY ? e.screenY : 0,
			isTrusted: !!e.isTrusted,
			pointerType: e.pointerType || (e.type && e.type.startsWith("touch") ? "touch" : "mouse")
		};
	samples.push(s), samples.length > 300 && samples.splice(0, samples.length - 300), follower.style.left = `${s.clientX}px`, follower.style.top = `${s.clientY}px`, follower.style.opacity = "1", follower.style.transform = "translate(-50%,-50%) scale(1)", pointerTypeEl.textContent = `pointer: ${s.pointerType}`, isTrustedEl.textContent = "trusted: " + (s.isTrusted ? "yes" : "no"), visibilityEl.textContent = `visibility: ${document.visibilityState}`, "pointerdown" !== e.type && "click" !== e.type || (follower.style.transform = "translate(-50%,-50%) scale(1.6)", setTimeout((() => follower.style.transform = "translate(-50%,-50%) scale(1)"), 140)), lastEventTime = t, scheduleUIUpdate()
}
window.addEventListener("pointermove", handlePointer, {
	passive: !0
}), window.addEventListener("pointerdown", handlePointer, {
	passive: !0
}), window.addEventListener("pointerup", handlePointer, {
	passive: !0
}), window.addEventListener("mousemove", handlePointer, {
	passive: !0
}), window.addEventListener("click", handlePointer, {
	passive: !0
}), window.addEventListener("touchmove", (e => {
	if (!e.touches || !e.touches[0]) return;
	const t = e.touches[0];
	handlePointer(Object.assign({}, t, {
		isTrusted: !!e.isTrusted,
		pointerType: "touch",
		type: "pointermove"
	}))
}), {
	passive: !0
}), document.addEventListener("visibilitychange", (() => {
	visibilityEl.textContent = `visibility: ${document.visibilityState}`, samples.push({
		t: now(),
		clientX: -1,
		clientY: -1,
		pageX: -1,
		pageY: -1,
		screenX: -1,
		screenY: -1,
		isTrusted: !0,
		pointerType: "visibility"
	}), samples.length > 300 && samples.splice(0, samples.length - 300), scheduleUIUpdate()
})), window.addEventListener("blur", (() => scheduleUIUpdate())), window.addEventListener("focus", (() => scheduleUIUpdate())), window.addEventListener("keydown", (e => {
	samples.push({
		t: now(),
		clientX: -1,
		clientY: -1,
		pageX: -1,
		pageY: -1,
		screenX: -1,
		screenY: -1,
		isTrusted: !!e.isTrusted,
		pointerType: "keyboard"
	}), samples.length > 300 && samples.splice(0, samples.length - 300), scheduleUIUpdate()
}), {
	passive: !0
});
let scheduled = !1;

function scheduleUIUpdate() {
	scheduled || (scheduled = !0, requestAnimationFrame((() => {
		updateUI(), scheduled = !1
	})))
}
window.addEventListener("pointerout", (e => {
	e.relatedTarget || (follower.style.opacity = "0.08")
})), visibilityEl.textContent = `visibility: ${document.visibilityState}`, scoreEl.textContent = "—", stage.addEventListener("click", (e => {
	samples.push({
		t: now(),
		clientX: e.clientX,
		clientY: e.clientY,
		pageX: e.pageX,
		pageY: e.pageY,
		screenX: e.screenX,
		screenY: e.screenY,
		isTrusted: !!e.isTrusted,
		pointerType: e.pointerType || "mouse"
	}), samples.length > 300 && samples.splice(0, samples.length - 300), scheduleUIUpdate(), console.log("Snapshot click sample pushed. Recent samples:", samples.slice(-8))
}));
const caps = {
	hasTouch: "ontouchstart" in window || navigator.maxTouchPoints > 0,
	maxTouchPoints: navigator.maxTouchPoints || 0,
	userAgent: navigator.userAgent,
	platform: navigator.platform
};

function headlessSignals() {
    let e = [];

    const botUserAgents = [
        "bot", "spider", "crawl", "headless", "phantomjs", "slimerjs", "webkit_unit_tests", "googlebot"
    ];
    const userAgent = navigator.userAgent.toLowerCase();
    if (botUserAgents.some(bot => userAgent.includes(bot))) {
        e.push("Known bot user-agent");
    }

    if (navigator.webdriver) e.push("navigator.webdriver=true");
    if (!navigator.plugins || navigator.plugins.length === 0) e.push("no plugins");
    if (!navigator.languages || navigator.languages.length === 0) e.push("no languages");
    if (window.chrome && window.chrome.runtime && !navigator.userAgent.includes("Chrome")) e.push("strange Chrome UA");
    
    const canvasFingerprint = getCanvasFingerprint().toLowerCase();
    const suspiciousRenderers = [
        "swiftshader",
        "llvmpipe",
        "mesa",
        "software renderer",
        "angle"
    ];
    
    if (suspiciousRenderers.some(renderer => canvasFingerprint.includes(renderer))) {
        e.push(`Suspicious canvas fingerprint (${canvasFingerprint})`);
    }

    if (!canvasFingerprint || canvasFingerprint === "~") {
        e.push("Empty/null WebGL renderer");
    }
    
    if (window.screen.width < 800 || window.screen.height < 600) {
        e.push("Uncommon screen resolution");
    }

    return e;
}
let lastInteraction = now();

function markInteraction() {
	lastInteraction = now()
} ["mousemove", "keydown", "scroll", "touchstart", "click"].forEach((e => {
	window.addEventListener(e, markInteraction, {
		passive: !0
	})
}));
const origUpdateUI = updateUI;
updateUI = function() {
	origUpdateUI();
	const e = headlessSignals();
	e.length && (scoreEl.textContent += " ⚠", metricsEl.textContent += `\nHeadless flags: ${e.join(", ")}`), metricsEl.textContent += `\nScroll events: ${scrollCount}`;
	const t = Math.round((now() - lastInteraction) / 1e3);
	metricsEl.textContent += `\nIdle: ${t}s`, t > 20 && (scoreEl.textContent = Math.max(0, parseInt(scoreEl.textContent) - 10) + "")
};