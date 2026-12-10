/* main.js -- boot, full-window playback, keyboard controls and WebM export.
 * The film plays once and stops on its last frame, the board. Then the empty
 * #board layer, laid exactly over the board, is shown and a 'board:ready'
 * event fires on document (detail.element is that layer): the teaching
 * content goes there.
 * The canvas takes the window's landscape shape, so the picture fills it
 * with no black bars (see Scene.viewFor); the export is always 1920x1080.
 * It opens on the welcome screen (crafts crossing on a loop); a click, tap,
 * Enter or Space fades it into the film.
 * No visible controls. Keys: Space play/pause, R restart, S skip to the board,
 * E export WebM, F (or double-click) toggles full screen.
 * Text comes from locales/locales.json by key (T('key')). Sprites load from
 * assets/images/sprites/ over http; from file:// they come from
 * js/sprites-data.js instead, because file:// images would taint the canvas
 * and block the export.
 */
(function () {
  'use strict';

  var canvas = document.getElementById('film');
  var ctx = canvas.getContext('2d', { alpha: false });
  var statusEl = document.getElementById('status');
  var boardEl = document.getElementById('board');
  var skinEl = document.getElementById('boardSkin');
  var skinFit = null;      /* the board's final rect in CSS px, from fit() */
  var startEl = document.getElementById('btnStart');
  var welcome = true;      /* on the welcome screen */
  var welcomeT0 = 0;       /* clock time the welcome loop started */
  var fadeStart = 0;       /* clock time the fade into the film started */
  var WELCOME_FADE = 0.7;  /* s */
  var WELCOME_STILL = 3;   /* the welcome frame shown when motion is reduced */
  var reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  var scene = null;
  var playing = false;
  var offset = 0;        /* film time when paused, or when play last started */
  var startedAt = 0;     /* clock time when play last started */
  var rafId = 0;
  var exporting = false;
  var EXPORT_NAME = 'portal-city-parallax.webm';
  /* Draw at most ~60 times a second. On a 120 Hz screen that is every other
     refresh, an even cadence instead of a mix of 120 and 60 that judders. */
  var MIN_FRAME_MS = 1000 / 60 - 3;
  var lastDraw = 0;
  /* film times drawn once before playback, so every sprite is on the GPU
     before it first appears and nothing stalls mid-loop */
  var WARM_TIMES = [0, 0.5, 1, 1.5, 2, 2.5, 3, 3.3, 3.6, 4, 4.5, 5, 6, 7, 8, 8.5];
  var boardShown = false;

  function setStatus(key, repl) { statusEl.textContent = key ? T(key, repl) : ''; }
  function clock() { return performance.now() / 1000; }
  function filmTime(now) {
    if (!playing) return offset;
    return Math.min(scene.duration, offset + (now === undefined ? clock() : now) - startedAt);
  }

  /* ---------- fitting the window ---------- */
  /* Give the canvas the window's shape, then lay the board layer exactly
     over where the board ends up. The canvas is shown whole (contain), so
     only a window outside 4:3..2.2:1 shows any black edge. */
  function fit() {
    if (!scene || exporting) return;
    var vw = window.innerWidth, vh = window.innerHeight;
    var v = scene.viewFor(vw / vh);
    if (canvas.width !== v.w || canvas.height !== v.h) {
      canvas.width = v.w;
      canvas.height = v.h;
      if (welcome) drawWelcome(clock());
      else if (!playing) scene.render(ctx, offset);
    }
    var k = Math.min(vw / v.w, vh / v.h);
    var left = (vw - v.w * k) / 2 + (v.w - scene.width) / 2 * k;
    var top = (vh - v.h * k) / 2 + (v.h - scene.height) / 2 * k;
    var b = scene.board;
    boardEl.style.left = (left + b.x * k) + 'px';
    boardEl.style.top = (top + b.y * k) + 'px';
    boardEl.style.width = (b.w * k) + 'px';
    boardEl.style.height = (b.h * k) + 'px';
    boardEl.style.borderRadius = (b.radius * k) + 'px';
    /* the board's skin (rim + art) has the same final rect; while the film
       runs it is moved and scaled with the board (syncSkin) */
    skinEl.style.left = boardEl.style.left;
    skinEl.style.top = boardEl.style.top;
    skinEl.style.width = boardEl.style.width;
    skinEl.style.height = boardEl.style.height;
    skinEl.style.borderRadius = boardEl.style.borderRadius;
    skinFit = { k: k, b: b };
    syncSkin();
    var sb = scene.startButton;
    startEl.style.left = (left + sb.x * k) + 'px';
    startEl.style.top = (top + sb.y * k) + 'px';
    startEl.style.width = (sb.w * k) + 'px';
    startEl.style.height = (sb.h * k) + 'px';
  }

  /* ---------- the board's skin ---------- */
  /* One board from the moment it switches on to the end of the lesson: the
     canvas paints its glass, and #boardSkin lays the same crisp rim and faint
     art over it at every frame, following it with transform + opacity only. */
  function syncSkin() {
    if (!skinFit || !scene) return;
    var lb = (welcome && !fadeStart) || exporting ? null : scene.boardNow();
    if (!lb) { skinEl.style.opacity = 0; return; }
    var k = skinFit.k, b = skinFit.b;
    var sc = lb.w / b.w;
    skinEl.style.transform = 'translate(' + ((lb.x - b.x) * k) + 'px,' + ((lb.y - b.y) * k) + 'px) scale(' + sc + ')';
    skinEl.style.opacity = lb.a;
  }

  /* ---------- welcome screen ---------- */
  function drawWelcome(now) {
    var t = reduce ? WELCOME_STILL : now - welcomeT0;
    if (!fadeStart) { scene.renderWelcome(ctx, t, 1); return false; }
    var p = Math.min(1, (now - fadeStart) / WELCOME_FADE);
    p = 1 - (1 - p) * (1 - p);              /* ease out */
    scene.render(ctx, 0);
    scene.renderWelcome(ctx, t, 1 - p);
    return p >= 1;
  }

  function welcomeTick(now) {
    rafId = requestAnimationFrame(welcomeTick);
    if (lastDraw && now - lastDraw < MIN_FRAME_MS) return;
    lastDraw = now;
    if (drawWelcome(now / 1000)) {
      cancelAnimationFrame(rafId);
      welcome = false;
      play();
    }
  }

  function showWelcome() {
    welcome = true;
    fadeStart = 0;
    startEl.hidden = false;
    if (reduce) { drawWelcome(clock()); return; }
    welcomeT0 = clock();
    lastDraw = 0;
    drawWelcome(welcomeT0);
    rafId = requestAnimationFrame(welcomeTick);
  }

  /* leave the welcome screen: fade into the film (or, with reduced motion,
     go straight to the board) */
  function begin() {
    if (!welcome || fadeStart || exporting) return;
    startEl.hidden = true;
    if (reduce) { welcome = false; end('statusReducedMotion'); return; }
    fadeStart = clock();
  }

  /* the board layer: shown only while the film rests on its last frame */
  function showBoard(on) {
    if (on === boardShown) return;
    boardShown = on;
    boardEl.hidden = !on;
    if (on) document.dispatchEvent(new CustomEvent('board:ready', { detail: { element: boardEl } }));
  }

  /* stop on the last frame, the board, and hold it */
  function end(statusKey) {
    cancelAnimationFrame(rafId);
    playing = false;
    offset = scene.duration;
    scene.render(ctx, offset);
    showBoard(true);
    setStatus(statusKey || 'statusBoardReady');
  }

  /* ---------- playback ---------- */
  /* Time comes from the refresh timestamp rAF passes in, not from when the
     callback happened to run, so motion advances evenly from frame to frame. */
  function tick(now) {
    rafId = requestAnimationFrame(tick);
    if (lastDraw && now - lastDraw < MIN_FRAME_MS) return;
    lastDraw = now;
    var t = filmTime(now / 1000);
    if (t >= scene.duration) { end(); return; }
    scene.render(ctx, t);
  }
  function play() {
    if (playing || exporting) return;
    if (offset >= scene.duration) offset = 0;   /* at the end: play again from the start */
    showBoard(false);
    playing = true;
    startedAt = clock();
    setStatus('statusReady');
    cancelAnimationFrame(rafId);
    lastDraw = 0;
    scene.render(ctx, filmTime());
    rafId = requestAnimationFrame(tick);
  }
  function pause(quiet) {
    if (!playing) return;
    offset = filmTime();
    playing = false;
    cancelAnimationFrame(rafId);
    if (!quiet) setStatus('statusPaused');
    scene.render(ctx, offset);
  }
  function restart() {
    if (exporting) return;
    offset = 0;
    startedAt = clock();
    if (!playing) play();
  }

  function skip() {
    if (exporting) return;
    if (welcome) { welcome = false; fadeStart = 0; startEl.hidden = true; }
    end();
  }
  /* for the dev bar's Skip: jump the zoom-in film straight to the board */
  window.Film = { skip: skip };

  /* ---------- WebM export ---------- */
  function pickMime() {
    if (!window.MediaRecorder || !canvas.captureStream) return '';
    var types = ['video/webm;codecs=vp9', 'video/webm;codecs=vp8', 'video/webm'];
    for (var i = 0; i < types.length; i++) {
      if (MediaRecorder.isTypeSupported(types[i])) return types[i];
    }
    return '';
  }

  function setBusy(busy) {
    exporting = busy;
    scene.setHtmlRim(!busy);   /* the video carries its own rim */
    syncSkin();
  }

  function save(blob) {
    var url = URL.createObjectURL(blob);
    var a = document.createElement('a');
    a.href = url;
    a.download = EXPORT_NAME;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(function () { URL.revokeObjectURL(url); }, 4000);
  }

  function progress(p) { setStatus('statusRecording', { pct: Math.round(100 * p) }); }

  /* Preferred: WebCodecs, every frame encoded at exactly n / 30 s
     (js/webm-export.js). The file has a duration and a seek index. */
  function exportFrameExact() {
    return WebmExport.record({
      canvas: canvas, fps: scene.fps, frames: scene.frames, onProgress: progress,
      render: function (t) { scene.render(ctx, t); }
    });
  }

  /* Fallback: MediaRecorder, one pass in real time; each frame is drawn at
     n / 30 s and handed over with requestFrame(). */
  function exportRealTime() {
    return new Promise(function (resolve, reject) {
      var mime = pickMime();
      if (!mime) return reject(new Error('no MediaRecorder WebM'));
      var stream = canvas.captureStream(0);
      var track = stream.getVideoTracks()[0];
      var rec = new MediaRecorder(stream, { mimeType: mime, videoBitsPerSecond: 16000000 });
      var chunks = [];
      rec.ondataavailable = function (e) { if (e.data && e.data.size) chunks.push(e.data); };
      rec.onstop = function () {
        track.stop();
        resolve(new Blob(chunks, { type: 'video/webm' }));
      };
      scene.render(ctx, 0);
      rec.start();
      var t0 = performance.now(), last = -1;
      (function step() {
        var n = Math.floor((performance.now() - t0) / 1000 * scene.fps);
        if (n >= scene.frames) { rec.stop(); return; }
        if (n !== last) {
          scene.render(ctx, n / scene.fps);
          if (track.requestFrame) track.requestFrame();
          last = n;
          progress((n + 1) / scene.frames);
        }
        requestAnimationFrame(step);
      })();
    });
  }

  function exportWebM() {
    if (exporting || !scene || welcome) return;
    var wasPlaying = playing;
    pause(true);
    setBusy(true);
    /* the file is the plain 1920x1080 film, whatever the window's shape */
    canvas.width = scene.width;
    canvas.height = scene.height;
    progress(0);
    WebmExport.supported()
      .then(function (ok) { return ok ? exportFrameExact() : exportRealTime(); })
      .then(function (blob) {
        save(blob);
        finish('statusSaved');
      }, function () {
        finish('statusNoExport');
      });
    function finish(key) {
      setBusy(false);
      fit();
      if (wasPlaying) play(); else scene.render(ctx, offset);
      setStatus(key);
    }
  }

  /* ---------- keyboard and full screen ---------- */
  function toggleFullscreen() {
    var el = document.documentElement;
    if (document.fullscreenElement) { if (document.exitFullscreen) document.exitFullscreen(); }
    else if (el.requestFullscreen) el.requestFullscreen().catch(function () {});
  }

  function onKey(e) {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    if (welcome) {
      var k = e.key.toLowerCase();
      if (k === ' ' || k === 'enter') begin();
      else if (k === 'f') toggleFullscreen();
      else return;
      e.preventDefault();
      return;
    }
    switch (e.key.toLowerCase()) {
      case ' ': if (playing) pause(); else play(); break;
      case 'r': restart(); break;
      case 's': skip(); break;
      case 'e': exportWebM(); break;
      case 'f': toggleFullscreen(); break;
      default: return;
    }
    e.preventDefault();
  }

  /* ---------- loading ---------- */
  function loadSprites(done) {
    var local = window.location.protocol === 'file:';
    function go() {
      var names = Object.keys(window.SPRITES), left = names.length, failed = 0, imgs = {};
      names.forEach(function (name) {
        var img = new Image();
        img.onload = function () {
          /* Decode now into a GPU-ready bitmap; a plain <img> is decoded
             lazily on first draw, which stalls that frame. */
          var ready = window.createImageBitmap ? createImageBitmap(img) : img.decode ? img.decode().then(function () { return img; }) : Promise.resolve(img);
          ready.then(function (bmp) { imgs[name] = bmp; }, function () {})
            .then(function () { if (--left === 0) done(imgs, failed); });
        };
        img.onerror = function () { failed++; if (--left === 0) done(imgs, failed); };
        img.src = (local && window.SPRITE_DATA && window.SPRITE_DATA[name]) || window.SPRITES[name].file;
        imgs[name] = img;
      });
    }
    if (!local) return go();
    var s = document.createElement('script');
    s.src = 'js/sprites-data.js';
    s.onload = go;
    s.onerror = go;
    document.head.appendChild(s);
  }

  function start(imgs, failed) {
    scene = Scene.build(imgs);
    /* every frame drawn moves the board's skin with it */
    var drawFrame = scene.render;
    scene.render = function (c, t) { drawFrame(c, t); syncSkin(); };
    if (failed) { setStatus('statusLoadError'); return; }
    fit();
    window.addEventListener('resize', fit);
    WARM_TIMES.forEach(function (t) { scene.render(ctx, t); });
    syncSkin();

    document.addEventListener('keydown', onKey);
    canvas.addEventListener('dblclick', toggleFullscreen);
    window.addEventListener('pagehide', function () {
      cancelAnimationFrame(rafId);
      if (scene) scene.destroy();
    });

    window.addEventListener('pointerdown', begin);
    startEl.addEventListener('click', begin);
    scene.renderWelcome(ctx, 0, 1);   /* warm the welcome art too */
    setStatus('statusWelcome');
    /* start the loop two refreshes later, once the warm-up has reached the
       screen, so any start-up stall happens before the motion begins */
    requestAnimationFrame(function () { requestAnimationFrame(showWelcome); });
  }

  I18n.load(function () {
    I18n.applyStatic();
    setStatus('statusLoading');
    loadSprites(start);
  });
})();
