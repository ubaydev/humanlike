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

let lastInteraction = performance.now();
let scrollCount = 0;
let scheduled = false;

const fingerprintCache = {
    canvas: null,
    audio: null,
    fonts: null,
    battery: null,
    hardware: [],
    misc: []
};

const now = () => performance.now(),
    clamp = (e, t, s) => Math.max(t, Math.min(s, e)),
    fmt = e => Math.round(100 * e) / 100;


function runCanvasFingerprint() {
    try {
        const canvas = document.createElement('canvas');
        const gl = canvas.getContext('webgl') || canvas.getContext('experimental-webgl');
        if (!gl) return "no_webgl";
        const debugInfo = gl.getExtension('WEBGL_debug_renderer_info');
        if (!debugInfo) return "no_debug_info";
        const vendor = gl.getParameter(debugInfo.UNMASKED_VENDOR_WEBGL);
        const renderer = gl.getParameter(debugInfo.UNMASKED_RENDERER_WEBGL);
        return vendor + "~" + renderer;
    } catch (e) { return "error"; }
}

function runAudioFingerprint() {
    return new Promise((resolve) => {
        try {
            const audioCtx = new (window.AudioContext || window.webkitAudioContext)();
            const oscillator = audioCtx.createOscillator();
            const analyser = audioCtx.createAnalyser();
            const gain = audioCtx.createGain();
            const scriptProcessor = audioCtx.createScriptProcessor(4096, 1, 1);
            gain.gain.value = 0;
            oscillator.type = 'triangle';
            oscillator.connect(analyser);
            analyser.connect(scriptProcessor);
            scriptProcessor.connect(gain);
            gain.connect(audioCtx.destination);
            scriptProcessor.onaudioprocess = function(event) {
                const data = event.inputBuffer.getChannelData(0);
                const fingerprint = data.slice(4000, 4096).reduce((acc, val) => acc + Math.abs(val), 0).toString();
                resolve(fingerprint);
                oscillator.disconnect(); scriptProcessor.disconnect(); gain.disconnect();
                audioCtx.close();
            };
            oscillator.start(0);
            setTimeout(() => { if (audioCtx.state !== 'closed') { audioCtx.close(); resolve('timeout'); } }, 500);
        } catch (e) { resolve('error'); }
    });
}

function runFontCheck() {
    const commonFonts = ["Arial", "Verdana", "Helvetica", "Times New Roman", "Courier New", "Georgia"];
    const testSpan = document.createElement("span");
    testSpan.style.cssText = "position:absolute; top:-9999px; left:-9999px; font-size:72px;";
    testSpan.innerHTML = "mmmmmmmmmmlli";
    document.body.appendChild(testSpan);
    testSpan.style.fontFamily = "monospace";
    const baseWidth = testSpan.offsetWidth;
    let installedCount = commonFonts.filter(font => {
        testSpan.style.fontFamily = font + ", monospace";
        return testSpan.offsetWidth !== baseWidth;
    }).length;
    document.body.removeChild(testSpan);
    return installedCount < 3;
}

async function runBatteryCheck() {
    try {
        if (!navigator.getBattery) return "no_api";
        const battery = await navigator.getBattery();
        return (battery.level === 1 && battery.charging && battery.chargingTime === 0 && battery.dischargingTime === Infinity) ? "suspicious_defaults" : "detected";
    } catch (e) { return "error"; }
}

async function collectStaticSignals() {
    fingerprintCache.canvas = runCanvasFingerprint();
    fingerprintCache.fonts = runFontCheck();
    fingerprintCache.battery = await runBatteryCheck();

    const userAgent = navigator.userAgent.toLowerCase();
    if (["bot", "spider", "crawl", "headless", "phantomjs"].some(bot => userAgent.includes(bot))) fingerprintCache.misc.push("Known bot user-agent");
    if (navigator.webdriver) fingerprintCache.misc.push("navigator.webdriver=true");
    if (!navigator.plugins || navigator.plugins.length === 0) fingerprintCache.misc.push("no plugins");
    if (navigator.hardwareConcurrency && navigator.hardwareConcurrency <= 2) fingerprintCache.hardware.push("Low CPU cores (<=2)");
}

function getHeadlessSignals() {
    let signals = [...fingerprintCache.misc, ...fingerprintCache.hardware];
    const canvasFp = fingerprintCache.canvas.toLowerCase();
    if (["swiftshader", "llvmpipe", "mesa", "software renderer", "no_debug_info", "no_webgl", "~"].some(r => canvasFp.includes(r))) {
        signals.push(`Suspicious canvas: ${canvasFp}`);
    }
    if (fingerprintCache.audio === 'error' || fingerprintCache.audio === 'timeout' || parseFloat(fingerprintCache.audio) === 0) {
        signals.push(`Audio fingerprint failed (${fingerprintCache.audio})`);
    }
    if (fingerprintCache.fonts) signals.push("Few common fonts installed");
    if (fingerprintCache.battery !== "detected") signals.push(`Battery: ${fingerprintCache.battery}`);
    return signals;
}

function updateUI() {
    const signals = getHeadlessSignals();
    visibilityEl.textContent = `visibility: ${document.visibilityState}`;

    if (samples.length) {
        const e = samples[samples.length - 1];
        coordsEl.textContent = `client: x:${Math.round(e.clientX)}, y:${Math.round(e.clientY)} | page: x:${Math.round(e.pageX)}, y:${Math.round(e.pageY)}`;
        pointerTypeEl.textContent = `pointer: ${e.pointerType || "-"}`;
        isTrustedEl.textContent = "trusted: " + (e.isTrusted ? "yes" : "no");
    } else {
        metricsEl.textContent = "Gerakkan kursor untuk mulai..."; scoreEl.textContent = "—"; return;
    }
    if (samples.length < 10) { metricsEl.textContent = `Mengumpulkan data (${samples.length}/10)...`; return; }

    let intervals = [], speeds = [], angles = [], directionChanges = 0;
    for (let i = 1; i < samples.length; i++) {
        const p1 = samples[i-1], p2 = samples[i], dt = p2.t - p1.t;
        if (dt > 0) {
            intervals.push(dt);
            const dx = p2.clientX - p1.clientX, dy = p2.clientY - p1.clientY;
            speeds.push(Math.hypot(dx, dy) / dt);
            angles.push(Math.atan2(dy, dx));
        }
    }
    for (let i = 1; i < angles.length; i++) {
        const da = Math.abs(angles[i] - angles[i-1]);
        if (Math.abs((da + Math.PI) % (2*Math.PI) - Math.PI) > 0.5) directionChanges++;
    }

    const avgInterval = intervals.reduce((s, v) => s + v, 0) / intervals.length,
          avgSpeed = speeds.reduce((s, v) => s + v, 0) / speeds.length,
          stdSpeed = Math.sqrt(speeds.reduce((s, v) => s + (v - avgSpeed)**2, 0) / speeds.length),
          stdInterval = Math.sqrt(intervals.reduce((s, v) => s + (v - avgInterval)**2, 0) / intervals.length);

    let score = 50;
    score += 25 * clamp(directionChanges / 10, 0, 1);
    score += 12 * clamp(stdSpeed / (avgSpeed + 1e-6), 0, 1);
    score += 8 * clamp(stdInterval / (avgInterval + 1e-6), 0, 1);
    const synthetic = samples.slice(-30).filter(ev => !ev.isTrusted).length;
    score -= 10 * synthetic;
    score -= signals.length * 5;
    if ((now() - lastInteraction) > 20000) score -= 10;
    score = Math.round(clamp(score, 0, 100));
    
    let verdict = "I dont know", color = "var(--warn)";
    if (score >= 65) { verdict = "YES, you are human!"; color = "var(--good)"; }
    else if (score < 40) { verdict = "NO, You are bot!"; color = "var(--bad)"; }
    
    metricsEl.innerHTML = [`Samples: ${samples.length}`, `Avg interval: ${fmt(avgInterval)} ms`, `Avg speed: ${fmt(avgSpeed)} px/ms (std ${fmt(stdSpeed)})`, `Direction changes: ${directionChanges}`, `Synthetic events: ${synthetic}`, `Scroll events: ${scrollCount}`, `Idle: ${Math.round((now() - lastInteraction) / 1e3)}s`].join("<br>");
    
    if (signals.length > 0) {
        metricsEl.innerHTML += `<br><br><b>Bot Signals Detected:</b><br>${signals.join("<br>")}`;
        scoreEl.textContent = `${score} ⚠`;
    } else { scoreEl.textContent = score; }
    scoreEl.style.color = color;
    
    let statusSpan = document.getElementById("statusSpan");
    if (!statusSpan) {
        statusSpan = document.createElement("span"); statusSpan.id = "statusSpan";
        statusSpan.style.cssText = "margin-left:8px; font-size:13px; font-weight:700;";
        document.querySelector("#card h2").appendChild(statusSpan);
    }
    statusSpan.textContent = ` ${verdict}`; statusSpan.style.color = color;
}

function handlePointer(e) {
    lastInteraction = now();
    samples.push({ t: now(), clientX: e.clientX, clientY: e.clientY, pageX: e.pageX ?? e.clientX + window.scrollX, pageY: e.pageY ?? e.clientY + window.scrollY, isTrusted: !!e.isTrusted, pointerType: e.pointerType || (e.type?.startsWith("touch") ? "touch" : "mouse") });
    if (samples.length > MAX_SAMPLES) samples.shift();
    
    follower.style.left = `${e.clientX}px`;
    follower.style.top = `${e.clientY}px`;
    follower.style.transform = `translate(-50%, -50%) scale(${e.type === 'pointerdown' ? 1.6 : 1})`;
    follower.style.opacity = "1";
    
    if (!scheduled) {
        requestAnimationFrame(updateUI);
        scheduled = true;
        setTimeout(() => scheduled = false, 100);
    }
}

async function initialize() {
    metricsEl.textContent = `UserAgent: ${navigator.userAgent}\n\nGerakkan kursor untuk mulai...`;
    
    await collectStaticSignals();

    const handleFirstInteraction = async () => {
        fingerprintCache.audio = await runAudioFingerprint();
        window.removeEventListener('pointerdown', handleFirstInteraction);
        window.removeEventListener('keydown', handleFirstInteraction);
    };

    window.addEventListener('pointerdown', handleFirstInteraction, { once: true });
    window.addEventListener('keydown', handleFirstInteraction, { once: true });

    ['pointermove', 'pointerdown'].forEach(evt => window.addEventListener(evt, handlePointer, { passive: true }));
    window.addEventListener("pointerout", e => { if (!e.relatedTarget) follower.style.opacity = "0.08"; });
    window.addEventListener("scroll", () => { scrollCount++; lastInteraction = now(); }, { passive: true });
    ['keydown', 'click', 'touchstart'].forEach(evt => window.addEventListener(evt, () => lastInteraction = now(), { passive: true }));
    setInterval(updateUI, 2000); 
    stage.focus();
}

initialize();