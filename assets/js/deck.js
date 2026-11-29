(function () {
  "use strict";

  var slides = Array.prototype.slice.call(document.querySelectorAll(".slide"));
  var total = slides.length;
  var index = 0;
  var step = 0;
  var helpOpen = false;
  var panelOpen = false;
  var presenter = null;
  var clock = { start: null, elapsed: 0, running: false, id: null };
  var slideTimer = { start: null, elapsed: 0 };
  var lastThumbAt = 0;
  var lastThumbIndex = -1;
  var lastThumbStep = -1;
  var captureBusy = false;
  var thumbCache = {};
  var captureQueued = false;
  var captureFails = {};
  var bar = document.getElementById("bar");
  var pageNum = document.getElementById("pageNum");
  var notesPanel = document.getElementById("notesPanel");
  var notesMeta = document.getElementById("notesMeta");
  var notesBody = document.getElementById("notesBody");
  var helpEl = document.getElementById("help");
  var reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  var ctx = null;
  var scrollTween = null;

  function maxStep(i) {
    var n = parseInt(slides[i].getAttribute("data-steps") || "0", 10);
    return isNaN(n) ? 0 : n;
  }

  function pauseVideos(root) {
    (root || document).querySelectorAll("iframe[data-yt]").forEach(function (frame) {
      try {
        frame.contentWindow && frame.contentWindow.postMessage(
          JSON.stringify({ event: "command", func: "pauseVideo", args: [] }),
          "*"
        );
      } catch (e) {}
    });
    (root || document).querySelectorAll("video").forEach(function (v) {
      try { v.pause(); } catch (e) {}
    });
  }

  function applyStep(i, s) {
    var slide = slides[i];
    slide.querySelectorAll("[data-from]").forEach(function (el) {
      var from = parseInt(el.getAttribute("data-from"), 10) || 0;
      var on = s >= from;
      el.classList.toggle("is-in", on);
      if (reduce) {
        gsap.set(el, { autoAlpha: on ? 1 : 0, y: 0, x: 0, scale: 1 });
      } else if (on && el.getAttribute("data-shown") !== String(s) && !el.classList.contains("was-shown")) {
        gsap.fromTo(el, { autoAlpha: 0, y: 18 }, { autoAlpha: 1, y: 0, duration: 0.55, ease: "power3.out", overwrite: "auto" });
        el.classList.add("was-shown");
      } else if (!on) {
        gsap.set(el, { autoAlpha: 0, y: 12 });
        el.classList.remove("was-shown");
      } else {
        gsap.set(el, { autoAlpha: 1, y: 0 });
      }
    });

    if (slide.getAttribute("data-anim") === "timeline") {
      var nodes = slide.querySelectorAll(".tl-node");
      var fill = slide.querySelector(".tl-line i");
      var cards = slide.querySelectorAll(".tl-card");
      nodes.forEach(function (n, k) {
        n.classList.toggle("is-on", k === s);
        n.classList.toggle("is-past", k < s);
      });
      cards.forEach(function (c, k) {
        var on = k === s;
        c.style.display = on ? "block" : "none";
        if (on && !reduce) {
          gsap.fromTo(c, { autoAlpha: 0, y: 16 }, { autoAlpha: 1, y: 0, duration: 0.5, ease: "power3.out" });
        } else if (on) {
          gsap.set(c, { autoAlpha: 1, y: 0 });
        }
      });
      if (fill) {
        var pct = nodes.length > 1 ? (s / (nodes.length - 1)) * 100 : 0;
        if (reduce) fill.style.height = pct + "%";
        else gsap.to(fill, { height: pct + "%", duration: 0.45, ease: "power2.out" });
      }
    }

    if (slide.getAttribute("data-anim") === "route") {
      var groups = slide.querySelectorAll("[data-stop]");
      groups.forEach(function (g) {
        var need = parseInt(g.getAttribute("data-stop"), 10);
        var on = s >= need;
        if (reduce) gsap.set(g, { autoAlpha: on ? 1 : 0 });
        else gsap.to(g, { autoAlpha: on ? 1 : 0, duration: 0.4, ease: "power2.out" });
      });
      var path = slide.querySelector(".route-draw");
      if (path && path.getTotalLength) {
        var len = path.getTotalLength();
        var segs = [0, 0.08, 0.38, 0.78, 1];
        var t = segs[Math.min(s, segs.length - 1)] || 0;
        if (s === 0) t = 0;
        var offset = len * (1 - t);
        if (reduce) {
          path.style.strokeDasharray = String(len);
          path.style.strokeDashoffset = String(offset);
        } else {
          gsap.to(path, { strokeDashoffset: offset, duration: 0.7, ease: "power2.inOut" });
        }
      }
    }

    updateNotes();
    if (presenter && !presenter.closed) syncPresenter();
  }

  function killSlideAnim() {
    if (ctx) { ctx.revert(); ctx = null; }
    if (scrollTween) { scrollTween.kill(); scrollTween = null; }
  }

  function enterSlide(i) {
    var slide = slides[i];
    killSlideAnim();
    slide.querySelectorAll(".was-shown").forEach(function (el) { el.classList.remove("was-shown"); });

    var anim = slide.getAttribute("data-anim") || "enter";
    var path = slide.querySelector(".route-draw");
    if (path && path.getTotalLength) {
      var len = path.getTotalLength();
      path.style.strokeDasharray = String(len);
      path.style.strokeDashoffset = String(len);
    }

    if (reduce) {
      gsap.set(slide.querySelectorAll(".enter:not([data-from])"), { autoAlpha: 1, y: 0, x: 0, scale: 1 });
      var kb = slide.querySelector(".kenburns img");
      if (kb) gsap.set(kb, { scale: 1, x: 0, y: 0 });
      return;
    }

    ctx = gsap.context(function () {
      // [data-from] 由 applyStep 負責逐步揭示；不可在進頁時把尚未到步的 .enter 一併淡入
      var enters = slide.querySelectorAll(".enter:not([data-from])");
      if (enters.length) {
        gsap.fromTo(enters, { autoAlpha: 0, y: 22 }, {
          autoAlpha: 1, y: 0, duration: 0.7, ease: "power3.out", stagger: 0.08
        });
      }
      var kb = slide.querySelector(".kenburns img");
      if (kb) {
        gsap.fromTo(kb, { scale: 1.08, y: 8 }, { scale: 1, y: 0, duration: 8, ease: "sine.inOut" });
      }
      if (anim === "scroll-pan") {
        var img = slide.querySelector(".scroll-view img");
        if (img) {
          gsap.set(img, { x: 0 });
          var run = function () {
            var parent = img.parentElement;
            var dist = Math.max(0, img.scrollWidth - parent.clientWidth);
            if (dist > 20) {
              scrollTween = gsap.to(img, { x: -dist, duration: Math.min(28, 10 + dist / 180), ease: "none", delay: 0.6 });
            }
          };
          if (img.complete) run();
          else img.addEventListener("load", run, { once: true });
        }
      }
      if (anim === "cover") {
        gsap.fromTo(slide.querySelector(".cover-name"), { autoAlpha: 0, y: 28, letterSpacing: "0.22em" }, { autoAlpha: 1, y: 0, letterSpacing: "0.14em", duration: 1.05, ease: "power3.out" });
        gsap.fromTo(slide.querySelector(".cover-latin"), { autoAlpha: 0, y: 16 }, { autoAlpha: 1, y: 0, duration: 0.8, ease: "power3.out", delay: 0.25 });
        gsap.fromTo(slide.querySelector(".cover-years"), { autoAlpha: 0 }, { autoAlpha: 1, duration: 0.8, delay: 0.4 });
        gsap.fromTo(slide.querySelector(".rule"), { scaleX: 0, autoAlpha: 0, transformOrigin: "left center" }, { scaleX: 1, autoAlpha: 1, duration: 0.7, ease: "power2.out", delay: 0.45 });
        gsap.fromTo(slide.querySelector(".cover-tag"), { autoAlpha: 0, y: 18 }, { autoAlpha: 1, y: 0, duration: 0.85, ease: "power3.out", delay: 0.55 });
        gsap.fromTo(slide.querySelector(".cover-meta"), { autoAlpha: 0 }, { autoAlpha: 1, duration: 0.8, delay: 0.75 });
        var deco = slide.querySelector(".cover-deco");
        if (deco) gsap.fromTo(deco, { autoAlpha: 0, x: 30, scale: 1.05 }, { autoAlpha: 0.2, x: 0, scale: 1, duration: 1.3, ease: "power2.out", delay: 0.2 });
        var mosaic = slide.querySelector(".cover-mosaic");
        if (mosaic) gsap.fromTo(mosaic, { autoAlpha: 0, x: 24 }, { autoAlpha: 1, x: 0, duration: 1.1, ease: "power2.out", delay: 0.25 });
      }
    }, slide);
  }


  function allotted(i) {
    var n = parseInt(slides[i].getAttribute("data-duration") || "0", 10);
    return isNaN(n) ? 0 : n;
  }
  function totalAllotted() {
    var sum = 0;
    for (var i = 0; i < total; i++) sum += allotted(i);
    return sum || 5400;
  }

  function show(i, s) {
    if (i < 0) { i = 0; s = 0; }
    if (i >= total) { i = total - 1; s = maxStep(i); }

    if (s < 0) {
      if (i > 0) {
        i -= 1;
        s = maxStep(i);
      } else {
        s = 0;
      }
    } else if (s > maxStep(i)) {
      if (i < total - 1) {
        i += 1;
        s = 0;
      } else {
        s = maxStep(i);
      }
    }

    var changed = i !== index;
    if (changed) {
      pauseVideos(slides[index]);
      slides[index].classList.remove("is-active");
      index = i;
      step = s;
      slides[index].classList.add("is-active");
      enterSlide(index);
      resetSlideTimer(false);
    } else {
      step = s;
    }
    applyStep(index, step);
    updateChrome();
    try {
      history.replaceState(null, "", "#p" + (index + 1) + (step ? "." + step : ""));
    } catch (e) {}
    updateNotes();
    syncPresenter(changed || lastThumbStep !== step);
  }

  function updateChrome() {
    var p = total <= 1 ? 0 : (index + (maxStep(index) ? step / (maxStep(index) + 1) : 0)) / (total - 1);
    if (bar) bar.style.width = (p * 100) + "%";
    if (pageNum) pageNum.textContent = (index + 1) + " / " + total;
  }

  function isShownOnSlide(el) {
    var n = el;
    while (n && n.nodeType === 1 && !n.classList.contains("slide")) {
      if (n.classList.contains("notes-src") ||
          n.classList.contains("hint-bar") ||
          n.classList.contains("notes-panel") ||
          n.id === "help") return false;
      if (n.hasAttribute("data-from") && !n.classList.contains("is-in")) return false;
      if (n.hasAttribute("data-stop")) {
        var need = parseInt(n.getAttribute("data-stop"), 10);
        if (!isNaN(need) && step < need) return false;
      }
      var cs = window.getComputedStyle(n);
      if (cs.display === "none") return false;
      n = n.parentElement;
    }
    return true;
  }

  function blockText(el) {
    var clone = el.cloneNode(true);
    Array.prototype.forEach.call(clone.querySelectorAll("br"), function (br) {
      br.parentNode.replaceChild(document.createTextNode("\n"), br);
    });
    return (clone.textContent || "").replace(/\u00a0/g, " ").replace(/[ \t]+/g, " ").trim();
  }

  function visibleSlideText(slide) {
    var nodes = slide.querySelectorAll(
      "h1, h2, h3, h4, p, li, figcaption, dt, dd, blockquote, text.city-label, text.city-sub"
    );
    var list = [];
    Array.prototype.forEach.call(nodes, function (el) {
      if (isShownOnSlide(el)) list.push(el);
    });
    var lines = [];
    list.forEach(function (el) {
      var hasChild = list.some(function (other) { return other !== el && el.contains(other); });
      if (hasChild) return;
      var t = blockText(el);
      if (!t) return;
      t.split(/\n+/).forEach(function (line) {
        line = line.replace(/\s+/g, " ").trim();
        if (line && lines[lines.length - 1] !== line) lines.push(line);
      });
    });
    return lines.join("\n");
  }

  function notesText(i) {
    // 第 50 頁起保留原稿講者註記；第 1–49 頁只用投影片上已顯示的文字
    if (i >= 49) {
      var el = slides[i].querySelector(".notes-src");
      return el ? el.textContent.replace(/^\s+|\s+$/g, "") : "";
    }
    return visibleSlideText(slides[i]);
  }

  function formatClock() {
    var sec = Math.floor(clockMs() / 1000);
    var m = Math.floor(sec / 60);
    var s = sec % 60;
    return (m < 10 ? "0" : "") + m + ":" + (s < 10 ? "0" : "") + s;
  }

  function clockMs() {
    return clock.elapsed + (clock.running && clock.start ? Date.now() - clock.start : 0);
  }
  function slideMs() {
    return slideTimer.elapsed + (slideTimer.start ? Date.now() - slideTimer.start : 0);
  }
  function fmtRemain(remainMs) {
    var over = remainMs < 0;
    var sec = Math.floor(Math.abs(remainMs) / 1000);
    var m = Math.floor(sec / 60);
    var s = sec % 60;
    var t = (m < 10 ? "0" : "") + m + ":" + (s < 10 ? "0" : "") + s;
    return { text: (over ? "+" : "") + t, over: over };
  }

  function updateNotes() {
    if (!notesPanel) return;
    notesMeta.textContent = "第 " + (index + 1) + " / " + total + " 頁　已過 " + formatClock();
    notesBody.textContent = notesText(index);
  }

  function resetSlideTimer(andSync) {
    slideTimer.elapsed = 0;
    slideTimer.start = clock.running ? Date.now() : null;
    if (andSync && presenter && !presenter.closed) syncPresenter(false);
  }

  function toggleClock() {
    if (clock.running) {
      clock.elapsed += Date.now() - clock.start;
      clock.running = false;
      clock.start = null;
      if (slideTimer.start) {
        slideTimer.elapsed += Date.now() - slideTimer.start;
        slideTimer.start = null;
      }
      if (clock.id) { clearInterval(clock.id); clock.id = null; }
    } else {
      clock.running = true;
      clock.start = Date.now();
      slideTimer.start = Date.now();
      clock.id = setInterval(function () {
        updateNotes();
        if (presenter && !presenter.closed) syncPresenter(false);
      }, 400);
    }
    updateNotes();
    if (presenter && !presenter.closed) syncPresenter(false);
  }

  function resetClock() {
    clock.elapsed = 0;
    clock.start = clock.running ? Date.now() : null;
    resetSlideTimer(false);
    updateNotes();
    if (presenter && !presenter.closed) syncPresenter(false);
  }

  function thumbKey(i, s) {
    return String(i) + ":" + String(s);
  }

  function canvasLooksBlank(canvas) {
    if (!canvas || canvas.width < 2 || canvas.height < 2) return true;
    try {
      var ctx = canvas.getContext("2d");
      var w = canvas.width, h = canvas.height;
      var data = ctx.getImageData(0, 0, w, h).data;
      var hits = 0, samples = 0;
      var xs = Math.max(1, Math.floor(w / 16));
      var ys = Math.max(1, Math.floor(h / 12));
      for (var y = 0; y < h; y += ys) {
        for (var x = 0; x < w; x += xs) {
          var p = (y * w + x) * 4;
          samples++;
          var a = data[p + 3], r = data[p], g = data[p + 1], b = data[p + 2];
          if (a > 20 && (Math.abs(r - 16) > 22 || Math.abs(g - 14) > 22 || Math.abs(b - 12) > 22)) hits++;
        }
      }
      return hits < Math.max(3, samples * 0.004);
    } catch (e) {
      return false;
    }
  }

  function whenSlideReady(slide, done) {
    var imgs = Array.prototype.slice.call(slide.querySelectorAll("img"));
    var pending = imgs.filter(function (img) { return !img.complete || img.naturalWidth === 0; });
    if (!pending.length) { done(); return; }
    var left = pending.length;
    var finished = false;
    var finish = function () {
      if (finished) return;
      finished = true;
      done();
    };
    var t = setTimeout(finish, 800);
    pending.forEach(function (img) {
      var tick = function () {
        left -= 1;
        if (left <= 0) { clearTimeout(t); finish(); }
      };
      img.addEventListener("load", tick, { once: true });
      img.addEventListener("error", tick, { once: true });
    });
  }

  function captureThumb(cb) {
    if (typeof html2canvas !== "function") { if (cb) cb(null); return; }
    if (captureBusy) {
      captureQueued = true;
      return;
    }
    var i = index;
    var s = step;
    var key = thumbKey(i, s);
    var slide = slides[i];
    if (!slide) { if (cb) cb(null); return; }
    captureBusy = true;
    var finishCapture = function (url, stale) {
      captureBusy = false;
      if (url && !stale) {
        thumbCache[key] = url;
        lastThumbAt = Date.now();
        lastThumbIndex = i;
        lastThumbStep = s;
        captureFails[key] = 0;
      } else if (!url && !stale) {
        captureFails[key] = (captureFails[key] || 0) + 1;
      }
      if (cb) cb(stale ? null : url);
      drainThumbQueue();
    };
    var run = function () {
      if (index !== i || step !== s) {
        finishCapture(null, true);
        return;
      }
      var rect = slide.getBoundingClientRect();
      if (rect.width < 8 || rect.height < 8) {
        finishCapture(null, false);
        return;
      }
      var w = Math.max(1, Math.round(rect.width));
      var h = Math.max(1, Math.round(rect.height));
      var opts = {
        scale: 0.35,
        backgroundColor: "#100e0c",
        logging: false,
        useCORS: true,
        allowTaint: false,
        imageTimeout: 2000,
        width: w,
        height: h,
        windowWidth: document.documentElement.clientWidth,
        windowHeight: document.documentElement.clientHeight,
        ignoreElements: function (el) {
          if (!el || !el.classList) return false;
          return el.classList.contains("notes-src") ||
            el.classList.contains("notes-panel") ||
            el.classList.contains("hint-bar") ||
            el.id === "help" ||
            el.tagName === "IFRAME";
        },
        onclone: function (doc, el) {
          if (!el) return;
          el.classList.add("is-active");
          el.style.visibility = "visible";
          el.style.opacity = "1";
          el.style.position = "relative";
          el.style.inset = "auto";
          el.style.left = "0";
          el.style.top = "0";
          el.style.width = w + "px";
          el.style.height = h + "px";
          el.querySelectorAll("*").forEach(function (node) {
            var fromAttr = node.getAttribute("data-from");
            if (fromAttr !== null && !node.classList.contains("is-in")) {
              node.style.visibility = "hidden";
              node.style.opacity = "0";
              return;
            }
            if (node.hasAttribute("data-stop")) {
              var need = parseInt(node.getAttribute("data-stop"), 10);
              if (isNaN(need)) need = 0;
              if (s < need) {
                node.style.visibility = "hidden";
                node.style.opacity = "0";
                return;
              }
            }
            if (node.style && node.style.display === "none") return;
            // Mid-GSAP enter / reveal: force the already-due content visible in the clone.
            if (fromAttr !== null && node.classList.contains("is-in")) {
              node.style.visibility = "visible";
              node.style.opacity = "1";
              node.style.transform = "none";
              return;
            }
            var op = node.style && node.style.opacity;
            var vis = node.style && node.style.visibility;
            if (vis === "hidden" || op === "0" || (op && parseFloat(op) < 1 && !isNaN(parseFloat(op)))) {
              node.style.visibility = "visible";
              node.style.opacity = "1";
              node.style.transform = "none";
            }
          });
        }
      };
      html2canvas(slide, opts).then(function (canvas) {
        var url = null;
        var blank = canvasLooksBlank(canvas);
        if (!blank) {
          try { url = canvas.toDataURL("image/jpeg", 0.72); } catch (e) { url = null; }
        }
        var stale = (index !== i || step !== s);
        finishCapture(url, stale);
      }).catch(function () {
        finishCapture(null, index !== i || step !== s);
      });
    };
    whenSlideReady(slide, function () {
      requestAnimationFrame(function () {
        requestAnimationFrame(function () {
          setTimeout(run, 180);
        });
      });
    });
  }

  function drainThumbQueue() {
    if (!captureQueued) return;
    captureQueued = false;
    var key = thumbKey(index, step);
    if (thumbCache[key]) {
      if (presenter && !presenter.closed) {
        try { presenter.postMessage(presenterPayload(thumbCache[key]), "*"); } catch (e) {}
      }
      return;
    }
    if ((captureFails[key] || 0) >= 3) return;
    captureThumb(function (url) {
      if (!presenter || presenter.closed || !url) return;
      try { presenter.postMessage(presenterPayload(url), "*"); } catch (e) {}
    });
  }

  function presenterPayload(thumb) {
    var tAll = fmtRemain(totalAllotted() * 1000 - clockMs());
    var tPage = fmtRemain(allotted(index) * 1000 - slideMs());
    var sec = allotted(index);
    var pm = Math.floor(sec / 60);
    var ps = sec % 60;
    return {
      type: "sync",
      page: index + 1,
      step: step,
      total: total,
      notes: notesText(index),
      clock: formatClock(),
      running: clock.running,
      totalCd: tAll.text,
      totalOver: tAll.over,
      pageCd: tPage.text,
      pageOver: tPage.over,
      pageAllotted: (pm ? pm + " 分 " : "") + (ps ? ps + " 秒" : (pm ? "" : "0 秒")),
      totalTarget: Math.round(totalAllotted() / 60),
      thumb: thumb || undefined
    };
  }

  function syncPresenter(needThumb) {
    if (!presenter || presenter.closed) return;
    var cached = needThumb ? thumbCache[thumbKey(index, step)] : null;
    try {
      presenter.postMessage(presenterPayload(needThumb ? (cached || undefined) : undefined), "*");
    } catch (e) {}
    if (!needThumb) return;
    if (cached) return;
    captureThumb(function (url) {
      if (!presenter || presenter.closed) return;
      if (!url) return;
      try { presenter.postMessage(presenterPayload(url), "*"); } catch (e) {}
    });
  }

  function openPresenter() {
    if (presenter && !presenter.closed) { presenter.focus(); syncPresenter(true); return; }
    presenter = window.open("assets/presenter.html", "lang-shining-notes", "width=560,height=800,resizable=yes,scrollbars=yes");
    if (!presenter) {
      var toast = document.getElementById("popupToast");
      if (toast) {
        toast.hidden = false;
        setTimeout(function () { toast.hidden = true; }, 4000);
      }
      return;
    }
    setTimeout(function () { syncPresenter(true); }, 160);
    if (!clock.running) toggleClock();
  }

  function closePanel() {
    panelOpen = false;
    if (notesPanel) {
      notesPanel.hidden = true;
      notesPanel.classList.remove("is-open");
    }
  }

  function openHelp() {
    helpOpen = true;
    helpEl.hidden = false;
    helpEl.classList.add("is-open");
  }
  function closeHelp() {
    helpOpen = false;
    helpEl.hidden = true;
    helpEl.classList.remove("is-open");
  }

  function next() { show(index, step + 1); }
  function prev() { show(index, step - 1); }

  function parseHash() {
    var h = (location.hash || "").replace(/^#/, "");
    var m = h.match(/^p?(\d+)(?:\.(\d+))?$/);
    if (!m) return { i: 0, s: 0 };
    return { i: Math.max(0, parseInt(m[1], 10) - 1), s: parseInt(m[2] || "0", 10) };
  }

  document.addEventListener("keydown", function (e) {
    if (e.metaKey || e.ctrlKey || e.altKey) return;
    var key = e.key;
    var tag = (e.target && e.target.tagName) || "";
    if (tag === "INPUT" || tag === "TEXTAREA") return;

    if (helpOpen && (key === "Escape" || key === "?" || key === "h" || key === "H")) {
      e.preventDefault(); closeHelp(); return;
    }
    if (panelOpen && key === "Escape") { e.preventDefault(); closePanel(); return; }
    if (helpOpen && (key === " " || key === "Spacebar" || key === "Enter" || key === "ArrowRight" || key === "ArrowLeft")) return;

    if (key === "ArrowRight" || key === "PageDown" || key === " " || key === "Spacebar") { e.preventDefault(); next(); }
    else if (key === "ArrowLeft" || key === "PageUp" || key === "Backspace") { e.preventDefault(); prev(); }
    else if (key === "Home") { e.preventDefault(); show(0, 0); }
    else if (key === "End") { e.preventDefault(); show(total - 1, maxStep(total - 1)); }
    else if (key === "f" || key === "F") {
      e.preventDefault();
      if (!document.fullscreenElement) document.documentElement.requestFullscreen && document.documentElement.requestFullscreen();
      else document.exitFullscreen && document.exitFullscreen();
    } else if (key === "?" || key === "h" || key === "H") { e.preventDefault(); helpOpen ? closeHelp() : openHelp(); }
    else if (key === "n" || key === "N" || key === "p" || key === "P") { e.preventDefault(); openPresenter(); }
    else if (key === "t" || key === "T") { e.preventDefault(); toggleClock(); }
    else if (key === "Escape") { closeHelp(); closePanel(); }
  });

  document.addEventListener("click", function (e) {
    if (helpOpen) return;
    if (e.target.closest && e.target.closest("button, a, .help, .notes-panel, iframe, .yt-wrap, video, .video-wrap")) return;
    next();
  });

  if (helpEl) helpEl.addEventListener("click", function (e) { if (e.target === helpEl) closeHelp(); });

  window.addEventListener("message", function (e) {
    if (!e.data) return;
    if (e.data.type === "next") next();
    if (e.data.type === "prev") prev();
    if (e.data.type === "timer-toggle") toggleClock();
    if (e.data.type === "timer-reset") resetClock();
    if (e.data.type === "timer-reset-page") resetSlideTimer(true);
    if (e.data.type === "presenter-ready") syncPresenter(true);
  });

  window.addEventListener("resize", function () {
    if (slides[index] && slides[index].getAttribute("data-anim") === "scroll-pan") {
      /* keep current; no restart */
    }
  });

  var start = parseHash();
  slides.forEach(function (sl, i) { sl.classList.toggle("is-active", i === start.i); });
  index = start.i;
  step = start.s;
  enterSlide(index);
  applyStep(index, step);
  updateChrome();
  updateNotes();
})();
