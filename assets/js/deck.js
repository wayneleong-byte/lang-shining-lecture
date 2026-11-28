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
      gsap.set(slide.querySelectorAll(".enter"), { autoAlpha: 1, y: 0, x: 0, scale: 1 });
      var kb = slide.querySelector(".kenburns img");
      if (kb) gsap.set(kb, { scale: 1, x: 0, y: 0 });
      return;
    }

    ctx = gsap.context(function () {
      var enters = slide.querySelectorAll(".enter");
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
        if (deco) gsap.fromTo(deco, { autoAlpha: 0, x: 30, scale: 1.05 }, { autoAlpha: 0.58, x: 0, scale: 1, duration: 1.3, ease: "power2.out", delay: 0.2 });
      }
    }, slide);
  }

  function show(i, s, dir) {
    if (i < 0) i = 0;
    if (i >= total) i = total - 1;
    var max = maxStep(i);
    if (s < 0) {
      if (i > 0) { i -= 1; s = maxStep(i); }
      else s = 0;
    }
    if (s > max) {
      if (i < total - 1) { i += 1; s = 0; }
      else s = max;
    }

    var changed = i !== index;
    if (changed) {
      pauseVideos(slides[index]);
      slides[index].classList.remove("is-active");
      index = i;
      step = s;
      slides[index].classList.add("is-active");
      enterSlide(index);
    } else {
      step = s;
    }
    applyStep(index, step);
    updateChrome();
    try {
      history.replaceState(null, "", "#p" + (index + 1) + (step ? "." + step : ""));
    } catch (e) {}
  }

  function updateChrome() {
    var p = total <= 1 ? 0 : (index + (maxStep(index) ? step / (maxStep(index) + 1) : 0)) / (total - 1);
    if (bar) bar.style.width = (p * 100) + "%";
    if (pageNum) pageNum.textContent = (index + 1) + " / " + total;
  }

  function notesText(i) {
    var el = slides[i].querySelector(".notes-src");
    return el ? el.textContent.replace(/^\s+|\s+$/g, "") : "";
  }

  function formatClock() {
    var ms = clock.elapsed + (clock.running && clock.start ? Date.now() - clock.start : 0);
    var sec = Math.floor(ms / 1000);
    var m = Math.floor(sec / 60);
    var s = sec % 60;
    return (m < 10 ? "0" : "") + m + ":" + (s < 10 ? "0" : "") + s;
  }

  function updateNotes() {
    if (!notesPanel) return;
    notesMeta.textContent = "第 " + (index + 1) + " / " + total + " 頁　建議時長 30 分鐘　已過 " + formatClock();
    notesBody.textContent = notesText(index);
  }

  function toggleClock() {
    if (clock.running) {
      clock.elapsed += Date.now() - clock.start;
      clock.running = false;
      clock.start = null;
      if (clock.id) { clearInterval(clock.id); clock.id = null; }
    } else {
      clock.running = true;
      clock.start = Date.now();
      clock.id = setInterval(function () { updateNotes(); if (presenter && !presenter.closed) syncPresenter(); }, 500);
    }
    updateNotes();
  }

  function resetClock() {
    clock.elapsed = 0;
    clock.start = clock.running ? Date.now() : null;
    updateNotes();
    if (presenter && !presenter.closed) syncPresenter();
  }

  function syncPresenter() {
    if (!presenter || presenter.closed) return;
    presenter.postMessage({
      type: "sync",
      page: index + 1,
      total: total,
      notes: notesText(index),
      clock: formatClock(),
      running: clock.running
    }, "*");
  }

  function openPresenter() {
    if (presenter && !presenter.closed) { presenter.focus(); return; }
    presenter = window.open("", "lang-shining-notes", "width=520,height=640");
    if (!presenter) {
      panelOpen = true;
      notesPanel.hidden = false;
      notesPanel.classList.add("is-open");
      updateNotes();
      return;
    }
    presenter.document.write(
      "<!DOCTYPE html><html lang='zh-Hant'><head><meta charset='utf-8'><title>講者註記</title>" +
      "<style>body{font-family:sans-serif;background:#1b1713;color:#f3ead8;margin:0;padding:1.2rem;}h1{font-size:1rem;color:#d4b36a;letter-spacing:.12em;}#meta{color:#a8987c;margin:.4rem 0 1rem;}#notes{white-space:pre-wrap;line-height:1.65;font-size:1rem;}button{margin-right:.5rem;background:#2a241c;color:#f3ead8;border:1px solid #4a4030;padding:.35rem .7rem;cursor:pointer;}#warn{color:#e07a6a;font-size:.85rem;margin-bottom:.8rem;}</style></head><body>" +
      "<p id='warn'>此視窗不會出現在投屏上。目標時長約 30 分鐘。</p>" +
      "<h1>郎世寧講座 · 講者註記</h1><div id='meta'></div><div id='notes'></div>" +
      "<p style='margin-top:1rem'><button id='tog'>開始／暫停計時</button><button id='reset'>重設計時</button></p>" +
      "<script>(function(){function k(e){if(e.key===\"t\"||e.key===\"T\"){e.preventDefault();if(window.opener)window.opener.postMessage({type:\"timer-toggle\"},\"*\");}if(e.key===\"ArrowRight\"||e.key===\"PageDown\"||e.key===\" \"){e.preventDefault();if(window.opener)window.opener.postMessage({type:\"next\"},\"*\");}if(e.key===\"ArrowLeft\"||e.key===\"PageUp\"){e.preventDefault();if(window.opener)window.opener.postMessage({type:\"prev\"},\"*\");}}document.addEventListener(\"keydown\",k);document.getElementById(\"tog\").onclick=function(){window.opener&&window.opener.postMessage({type:\"timer-toggle\"},\"*\");};document.getElementById(\"reset\").onclick=function(){window.opener&&window.opener.postMessage({type:\"timer-reset\"},\"*\");};window.addEventListener(\"message\",function(e){if(!e.data||e.data.type!==\"sync\")return;document.getElementById(\"meta\").textContent=\"第 \"+e.data.page+\" / \"+e.data.total+\" 頁　已過 \"+e.data.clock+(e.data.running?\"（計時中）\":\"\");document.getElementById(\"notes\").textContent=e.data.notes||\"（本頁無註記）\";});})();<\/script></body></html>"
    );
    presenter.document.close();
    setTimeout(syncPresenter, 80);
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

  function next() { show(index, step + 1, 1); }
  function prev() { show(index, step - 1, -1); }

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
    else if (key === "ArrowLeft" || key === "PageUp") { e.preventDefault(); prev(); }
    else if (key === "Home") { e.preventDefault(); show(0, 0, -1); }
    else if (key === "End") { e.preventDefault(); show(total - 1, 0, 1); }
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
    if (e.target.closest && e.target.closest("button, a, .help, .notes-panel, iframe, .yt-wrap")) return;
    next();
  });

  helpEl.addEventListener("click", function (e) { if (e.target === helpEl) closeHelp(); });

  window.addEventListener("message", function (e) {
    if (!e.data) return;
    if (e.data.type === "next") next();
    if (e.data.type === "prev") prev();
    if (e.data.type === "timer-toggle") toggleClock();
    if (e.data.type === "timer-reset") resetClock();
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
