/* ==========================================================================
 * script.js -- the lesson starts on the board the film stops on
 * --------------------------------------------------------------------------
 * The film (scene.js, main.js) is left exactly as it is. When it comes to
 * rest on its last frame, main.js shows the #board layer laid over the
 * board and sends 'board:ready'. Only then:
 *   1. the board "powers on": the glass, its white rim and halo fade in over
 *      the film's own board;
 *   2. the chimes (and any recorded voice-over) are fetched;
 *   3. the lesson runs from its first scene.
 *
 * The film's keys (Space play/pause, R restart, S skip, E export) would
 * replay or record the film under the lesson, so once the lesson has begun
 * they are kept from main.js: keys pressed inside the board stop at the
 * board, and those four pressed anywhere else stop at the window. F (full
 * screen) still reaches it.
 *
 * Load order: last, after every section file.
 * ========================================================================== */
(function () {
  'use strict';

  var board = document.getElementById('board');
  var lesson = document.getElementById('lesson');
  var begun = false;
  var FILM_KEYS = { ' ': 1, spacebar: 1, r: 1, s: 1, e: 1 };

  function guardKeys() {
    /* bubbling out of the board: the lesson's own controls have had it */
    board.addEventListener('keydown', function (e) { e.stopPropagation(); });
    /* anywhere else: caught on the way down, before main.js hears it */
    window.addEventListener('keydown', function (e) {
      if (!begun || (e.target instanceof Node && board.contains(e.target))) return;
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      if (FILM_KEYS[String(e.key || '').toLowerCase()]) e.stopPropagation();
    }, true);
  }

  function preload() {
    var A = window.GameAudio;
    if (!A) return;
    var urls = (window.Beats ? Beats.sounds() : []).concat(window.I18n && I18n.clips ? I18n.clips() : []);
    urls.forEach(function (u) { A.load(u); });
  }

  /* The board powering on, then the lesson. Plain gsap, not Motion: the
     lesson's first scene resets Motion, which would cut this short. */
  function powerOn(done) {
    var M = window.Motion;
    var secs = M && M.reducedMotion() ? 0 : 0.8;
    gsap.fromTo(lesson, { opacity: 0 }, {
      opacity: 1, duration: secs, ease: 'power2.out',
      onComplete: done
    });
  }

  function begin() {
    if (begun) return;
    begun = true;
    Pages.init();
    preload();
    powerOn(function () { Pages.run(); });
  }

  /* Play again: the whole lesson from its first scene. */
  document.getElementById('replayBtn').addEventListener('click', function () {
    if (window.Beats) Beats.sfx('click');
    Pages.run();
  });

  guardKeys();
  document.addEventListener('board:ready', begin);
  /* in case the film came to rest before this script was read */
  if (!board.hidden) begin();
})();
