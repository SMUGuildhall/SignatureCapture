(function () {
  "use strict";

  var cfg = Object.assign({
    mailTo: "",
    subject: "Signature: {name}",
    body: "Signature from {name}.",
    title: "Sign Your Name",
    intro: "",
    pngScale: 4
  }, window.SIGCAP_CONFIG || {});

  // ---------- Page text from config ----------
  document.title = cfg.title;
  document.getElementById("title").textContent = cfg.title;
  document.getElementById("intro").textContent = cfg.intro;

  // ---------- Signature pad ----------
  var canvas = document.getElementById("pad");
  var wrap = canvas.parentElement;
  var ctx = canvas.getContext("2d");
  var strokes = [];      // [{ color, points: [{x, y, w}] }] in CSS pixels
  var current = null;
  var last = null;       // { x, y, t, w } of previous sample
  var cssW = 0, cssH = 0;

  var MIN_W = 1.2, MAX_W = 4.2;

  function inkColor() {
    var el = document.querySelector('input[name="ink"]:checked');
    return el ? el.value : "#111111";
  }

  function resize() {
    var rect = canvas.getBoundingClientRect();
    var dpr = window.devicePixelRatio || 1;
    if (cssW && rect.width && rect.width !== cssW) {
      // Keep existing strokes proportional when the pad changes size (rotation, resize).
      var k = rect.width / cssW;
      strokes.forEach(function (s) {
        s.points.forEach(function (p) { p.x *= k; p.y *= k; p.w *= k; });
      });
    }
    cssW = rect.width;
    cssH = rect.height;
    canvas.width = Math.round(cssW * dpr);
    canvas.height = Math.round(cssH * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    redraw();
  }

  function mid(a, b) { return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }; }

  // Breaks a stroke into quadratic segments with a width each. Shared by canvas, PNG and SVG output.
  function segments(points) {
    var out = [];
    var n = points.length;
    if (n === 1) {
      out.push({ dot: true, x: points[0].x, y: points[0].y, w: points[0].w });
      return out;
    }
    if (n === 2) {
      out.push({ a: points[0], c: null, b: points[1], w: (points[0].w + points[1].w) / 2 });
      return out;
    }
    out.push({ a: points[0], c: null, b: mid(points[0], points[1]), w: points[0].w });
    for (var i = 1; i < n - 1; i++) {
      out.push({ a: mid(points[i - 1], points[i]), c: points[i], b: mid(points[i], points[i + 1]), w: points[i].w });
    }
    out.push({ a: mid(points[n - 2], points[n - 1]), c: null, b: points[n - 1], w: points[n - 1].w });
    return out;
  }

  function paint(c, list, ox, oy, scale) {
    c.lineCap = "round";
    c.lineJoin = "round";
    list.forEach(function (s) {
      c.strokeStyle = s.color;
      c.fillStyle = s.color;
      segments(s.points).forEach(function (g) {
        if (g.dot) {
          c.beginPath();
          c.arc((g.x - ox) * scale, (g.y - oy) * scale, (g.w / 2) * scale, 0, Math.PI * 2);
          c.fill();
          return;
        }
        c.lineWidth = g.w * scale;
        c.beginPath();
        c.moveTo((g.a.x - ox) * scale, (g.a.y - oy) * scale);
        if (g.c) c.quadraticCurveTo((g.c.x - ox) * scale, (g.c.y - oy) * scale, (g.b.x - ox) * scale, (g.b.y - oy) * scale);
        else c.lineTo((g.b.x - ox) * scale, (g.b.y - oy) * scale);
        c.stroke();
      });
    });
  }

  function redraw() {
    ctx.clearRect(0, 0, cssW, cssH);
    paint(ctx, strokes, 0, 0, 1);
    wrap.classList.toggle("has-ink", strokes.length > 0);
  }

  function pos(e) {
    var r = canvas.getBoundingClientRect();
    return { x: e.clientX - r.left, y: e.clientY - r.top, t: e.timeStamp || Date.now() };
  }

  function widthFor(p, e) {
    if (e.pointerType === "pen" && e.pressure > 0) {
      return MIN_W + (MAX_W - MIN_W) * Math.min(1, e.pressure * 1.25);
    }
    if (!last) return (MIN_W + MAX_W) / 2;
    var dt = Math.max(1, p.t - last.t);
    var v = Math.hypot(p.x - last.x, p.y - last.y) / dt; // px per ms
    var target = Math.max(MIN_W, MAX_W - v * 1.6);
    return last.w * 0.65 + target * 0.35; // smooth width changes
  }

  canvas.addEventListener("pointerdown", function (e) {
    if (e.button !== undefined && e.button > 0) return;
    e.preventDefault();
    canvas.setPointerCapture(e.pointerId);
    last = null;
    var p = pos(e);
    p.w = widthFor(p, e);
    last = p;
    current = { color: inkColor(), points: [{ x: p.x, y: p.y, w: p.w }] };
    strokes.push(current);
    redraw();
  });

  canvas.addEventListener("pointermove", function (e) {
    if (!current) return;
    e.preventDefault();
    var events = e.getCoalescedEvents ? e.getCoalescedEvents() : [e];
    if (!events.length) events = [e];
    events.forEach(function (ev) {
      var p = pos(ev);
      if (last && Math.hypot(p.x - last.x, p.y - last.y) < 1.5) return; // drop jitter
      p.w = widthFor(p, ev);
      current.points.push({ x: p.x, y: p.y, w: p.w });
      last = p;
    });
    redraw();
  });

  function endStroke() { current = null; last = null; }
  canvas.addEventListener("pointerup", endStroke);
  canvas.addEventListener("pointercancel", endStroke);

  document.getElementById("undo").addEventListener("click", function () { strokes.pop(); redraw(); });
  document.getElementById("clear").addEventListener("click", function () { strokes = []; redraw(); });

  window.addEventListener("resize", resize);
  resize();

  // ---------- Export ----------
  function bounds() {
    var b = { minX: Infinity, minY: Infinity, maxX: -Infinity, maxY: -Infinity };
    strokes.forEach(function (s) {
      s.points.forEach(function (p) {
        b.minX = Math.min(b.minX, p.x - p.w); b.minY = Math.min(b.minY, p.y - p.w);
        b.maxX = Math.max(b.maxX, p.x + p.w); b.maxY = Math.max(b.maxY, p.y + p.w);
      });
    });
    var pad = 8;
    return { x: b.minX - pad, y: b.minY - pad, w: b.maxX - b.minX + pad * 2, h: b.maxY - b.minY + pad * 2 };
  }

  // Transparent-background PNG cropped tight to the ink.
  function toPNG() {
    var b = bounds();
    var scale = cfg.pngScale;
    var off = document.createElement("canvas");
    off.width = Math.ceil(b.w * scale);
    off.height = Math.ceil(b.h * scale);
    paint(off.getContext("2d"), strokes, b.x, b.y, scale);
    return off.toDataURL("image/png");
  }

  // Vector SVG cropped tight to the ink. Best choice for print vendors (scales without blur).
  function toSVG() {
    var b = bounds();
    var f = function (n) { return (Math.round(n * 100) / 100).toString(); };
    var parts = [];
    strokes.forEach(function (s) {
      segments(s.points).forEach(function (g) {
        if (g.dot) {
          parts.push('<circle cx="' + f(g.x - b.x) + '" cy="' + f(g.y - b.y) + '" r="' + f(g.w / 2) + '" fill="' + s.color + '"/>');
          return;
        }
        var d = "M" + f(g.a.x - b.x) + " " + f(g.a.y - b.y) +
          (g.c ? " Q" + f(g.c.x - b.x) + " " + f(g.c.y - b.y) + " " : " L") +
          f(g.b.x - b.x) + " " + f(g.b.y - b.y);
        parts.push('<path d="' + d + '" stroke="' + s.color + '" stroke-width="' + f(g.w) + '"/>');
      });
    });
    return '<?xml version="1.0" encoding="UTF-8"?>\n' +
      '<svg xmlns="http://www.w3.org/2000/svg" width="' + f(b.w) + '" height="' + f(b.h) + '" viewBox="0 0 ' + f(b.w) + " " + f(b.h) + '">\n' +
      '<g fill="none" stroke-linecap="round" stroke-linejoin="round">\n' + parts.join("\n") + "\n</g>\n</svg>\n";
  }

  function slug(name) {
    return (name || "signature").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 60) || "signature";
  }

  function download(href, filename) {
    var a = document.createElement("a");
    a.href = href; a.download = filename;
    document.body.appendChild(a); a.click(); a.remove();
  }

  function pngBlob() {
    return fetch(toPNG()).then(function (r) { return r.blob(); });
  }

  // ---------- Form ----------
  var form = document.getElementById("sig-form");
  var nameEl = document.getElementById("name");
  var statusEl = document.getElementById("status");
  var helpEl = document.getElementById("paste-help");

  function setStatus(msg, kind) {
    statusEl.textContent = msg;
    statusEl.className = "status" + (kind ? " " + kind : "");
  }

  function validate() {
    if (!nameEl.value.trim()) { nameEl.focus(); return "Please enter your name."; }
    if (!strokes.length) return "Please draw your signature.";
    var b = bounds();
    if (b.w < 40 && b.h < 40) return "That signature looks too small. Please sign larger.";
    return "";
  }

  function fill(t) { return String(t || "").replace(/\{name\}/g, nameEl.value.trim()); }

  function mailtoUrl(withPasteNote) {
    var body = fill(cfg.body) + (withPasteNote ? "\n\n[Paste signature here]\n\n" : "");
    return "mailto:" + encodeURIComponent(cfg.mailTo).replace(/%40/g, "@") +
      "?subject=" + encodeURIComponent(fill(cfg.subject)) +
      "&body=" + encodeURIComponent(body);
  }

  document.getElementById("dl-png").addEventListener("click", function () {
    var err = validate();
    if (err) return setStatus(err, "error");
    download(toPNG(), slug(nameEl.value) + ".png");
  });
  document.getElementById("dl-svg").addEventListener("click", function () {
    var err = validate();
    if (err) return setStatus(err, "error");
    var url = URL.createObjectURL(new Blob([toSVG()], { type: "image/svg+xml" }));
    download(url, slug(nameEl.value) + ".svg");
    setTimeout(function () { URL.revokeObjectURL(url); }, 1000);
  });

  var touchDevice = window.matchMedia("(pointer: coarse)").matches;
  document.getElementById(touchDevice ? "paste-desktop" : "paste-touch").hidden = true;

  function pngFile() {
    return new File([dataUrlToBytes(toPNG())], slug(nameEl.value) + ".png", { type: "image/png" });
  }
  function canShareFile() {
    try { return !!(navigator.share && navigator.canShare && navigator.canShare({ files: [pngFile()] })); }
    catch (_) { return false; }
  }

  // Step 1: copy the image (must happen inside this tap), then show the steps screen.
  form.addEventListener("submit", function (e) {
    e.preventDefault();
    var err = validate();
    if (err) return setStatus(err, "error");
    setStatus("");
    copyImage().then(function (ok) { showSteps(ok); });
  });

  function copyImage() {
    if (!navigator.clipboard || !window.ClipboardItem) return Promise.resolve(false);
    // Passing a promise keeps the copy inside the tap gesture (required by Safari).
    return navigator.clipboard.write([new ClipboardItem({ "image/png": pngBlob() })])
      .then(function () { return true; })
      .catch(function (ex) { console.error(ex); return false; });
  }

  function showSteps(copied) {
    var cs = document.getElementById("copy-status");
    cs.textContent = copied ? "✓ Your signature image is copied." : "This browser couldn't copy the image. Use the share menu or download below.";
    cs.className = copied ? "copied" : "status error";
    document.getElementById("share-alt").hidden = !canShareFile();
    document.getElementById("share-to").textContent = cfg.mailTo ? " Send it to " + cfg.mailTo + "." : "";
    form.hidden = true;
    helpEl.hidden = false;
    helpEl.focus();
    window.scrollTo(0, 0);
  }

  // Step 2: open the prefilled draft.
  document.getElementById("open-mail").addEventListener("click", function () {
    window.location.href = mailtoUrl(true);
  });

  // Alternative: attach through the system share sheet.
  document.getElementById("share").addEventListener("click", function () {
    navigator.share({ files: [pngFile()], title: fill(cfg.subject), text: fill(cfg.body) })
      .catch(function (ex) { if (!ex || ex.name !== "AbortError") console.error(ex); });
  });

  function dataUrlToBytes(dataUrl) {
    var bin = atob(dataUrl.split(",")[1]);
    var bytes = new Uint8Array(bin.length);
    for (var i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
    return bytes;
  }

  if (/Mac|iPhone|iPad/.test(navigator.platform || navigator.userAgent)) {
    document.getElementById("paste-key").textContent = "Cmd";
  }

  document.getElementById("help-png").addEventListener("click", function () {
    download(toPNG(), slug(nameEl.value) + ".png");
  });

  document.getElementById("back").addEventListener("click", function () {
    helpEl.hidden = true;
    form.hidden = false;
    nameEl.focus();
  });
})();
