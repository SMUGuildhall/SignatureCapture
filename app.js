(function () {
  "use strict";

  var cfg = Object.assign({
    submitUrl: "",
    title: "Sign Your Name",
    intro: "",
    collectEmail: true,
    consentText: "I agree that my signature may be reproduced and printed.",
    pngScale: 4,
    requestMode: "cors"
  }, window.SIGCAP_CONFIG || {});

  // ---------- Page text from config ----------
  document.title = cfg.title;
  document.getElementById("title").textContent = cfg.title;
  document.getElementById("intro").textContent = cfg.intro;
  document.getElementById("consent-label").textContent = cfg.consentText;
  if (!cfg.collectEmail) document.getElementById("email-field").hidden = true;
  if (!cfg.submitUrl) document.getElementById("demo-tools").hidden = false;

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

  document.getElementById("dl-png").addEventListener("click", function () {
    if (!strokes.length) return setStatus("Draw a signature first.", "error");
    download(toPNG(), slug(nameEl.value) + ".png");
  });
  document.getElementById("dl-svg").addEventListener("click", function () {
    if (!strokes.length) return setStatus("Draw a signature first.", "error");
    var url = URL.createObjectURL(new Blob([toSVG()], { type: "image/svg+xml" }));
    download(url, slug(nameEl.value) + ".svg");
    setTimeout(function () { URL.revokeObjectURL(url); }, 1000);
  });

  // ---------- Submit ----------
  var form = document.getElementById("sig-form");
  var nameEl = document.getElementById("name");
  var emailEl = document.getElementById("email");
  var consentEl = document.getElementById("consent");
  var statusEl = document.getElementById("status");
  var submitBtn = document.getElementById("submit");
  var doneEl = document.getElementById("done");

  function setStatus(msg, kind) {
    statusEl.textContent = msg;
    statusEl.className = "status" + (kind ? " " + kind : "");
  }

  function validate() {
    if (!nameEl.value.trim()) { nameEl.focus(); return "Please enter your name."; }
    if (cfg.collectEmail && emailEl.value && !emailEl.checkValidity()) { emailEl.focus(); return "Please enter a valid email address, or leave it blank."; }
    if (!strokes.length) return "Please draw your signature.";
    var b = bounds();
    if (b.w < 40 && b.h < 40) return "That signature looks too small. Please sign larger.";
    if (!consentEl.checked) { consentEl.focus(); return "Please check the consent box."; }
    return "";
  }

  form.addEventListener("submit", function (e) {
    e.preventDefault();
    var err = validate();
    if (err) return setStatus(err, "error");

    // Bots tend to fill the hidden field. Pretend success and send nothing.
    if (document.getElementById("website").value) return showDone(toPNG());

    var png = toPNG();
    if (!cfg.submitUrl) {
      setStatus("Demo mode: nothing was sent. Use the download buttons below to check the output.", "error");
      document.getElementById("demo-tools").open = true;
      return;
    }

    var name = nameEl.value.trim();
    var payload = {
      name: name,
      email: cfg.collectEmail ? emailEl.value.trim() : "",
      consent: true,
      consentText: cfg.consentText,
      submittedAt: new Date().toISOString(),
      page: location.href,
      fileBase: slug(name) + "-" + Date.now(),
      pngBase64: png.split(",")[1],
      svg: toSVG()
    };

    submitBtn.disabled = true;
    setStatus("Sending…");

    // text/plain keeps this a "simple" CORS request (no preflight), which both relays accept.
    fetch(cfg.submitUrl, {
      method: "POST",
      mode: cfg.requestMode,
      headers: { "Content-Type": "text/plain;charset=utf-8" },
      body: JSON.stringify(payload)
    }).then(function (res) {
      if (res.type === "opaque") return showDone(png); // no-cors mode: reply is unreadable
      if (!res.ok) throw new Error("Server responded " + res.status);
      return res.text().then(function (text) {
        var data = null;
        try { data = JSON.parse(text); } catch (_) { /* non-JSON reply counts as success */ }
        if (data && data.ok === false) throw new Error(data.message || "Relay rejected the submission");
        showDone(png);
      });
    }).catch(function (ex) {
      console.error(ex);
      setStatus("Sorry, your signature could not be sent. Check your connection and try again.", "error");
    }).finally(function () {
      submitBtn.disabled = false;
    });
  });

  function showDone(png) {
    setStatus("");
    form.hidden = true;
    document.getElementById("demo-tools").hidden = true;
    document.getElementById("done-preview").src = png;
    doneEl.hidden = false;
    doneEl.focus();
  }

  document.getElementById("again").addEventListener("click", function () {
    strokes = [];
    form.reset();
    doneEl.hidden = true;
    form.hidden = false;
    if (!cfg.submitUrl) document.getElementById("demo-tools").hidden = false;
    resize();
    nameEl.focus();
  });
})();
