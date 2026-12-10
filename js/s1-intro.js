/* ==========================================================================
 * s1-intro.js -- the warm-up (storyboard slide 2)
 * --------------------------------------------------------------------------
 * The title page (slide 1) was dropped: the welcome screen (scene.js) is the
 * title now, so the lesson opens on the warm-up.
 *   warmup  three triangles drawn one after another, their angle marks;
 *           the three names slide up from below and are dragged to them.
 * ========================================================================== */
(function (global) {
  'use strict';

  var K = global.Pages.kit, G = global.Geo, B = global.Beats, M = global.Motion, Flow = global.Flow;
  var P = G.P;
  function T(k, r) { return global.T(k, r); }
  function anim(a) { return Flow.anim(a); }

  var gIntro = null, gWarm = null;

  /* ======================================================================
   * Slide 2 -- the warm-up: a name for each triangle
   * ====================================================================== */
  var WARM = {
    right:  [P(120, 34), P(120, 226), P(300, 226)],
    obtuse: [P(372, 56), P(455, 226), P(615, 226)],
    acute:  [P(790, 42), P(890, 226), P(690, 226)]
  };

  function playWarm() {
    var s = { tri: {}, marks: {}, box: {} };
    var left = 3;
    function open() { return left > 0; }
    function allMarks() { return s.marks.right.concat(s.marks.obtuse, s.marks.acute); }
    function right(key, marks) {
      left--;
      return K.say(key, 'yes', function () { return anim(B.markPulse(marks, 2)); })
        .then(function () { K.remind('w1Drag', open); });
    }
    return K.seq([
      K.wipeBoard,
      function () {
        K.quiet(K.tag('tagWarm'));
        var r = WARM.right, o = WARM.obtuse, a = WARM.acute;
        s.tri.right = G.poly(gWarm, r, { tone: 'is-sky' });
        s.tri.obtuse = G.poly(gWarm, o, { tone: 'is-sun' });
        s.tri.acute = G.poly(gWarm, a, { tone: 'is-pink' });
        s.marks.right = [G.square(gWarm, r[1], r[2], r[0], { size: 20 })];
        s.marks.obtuse = [G.arc(gWarm, o[1], o[0], o[2], { r: 28 })];
        s.marks.acute = [G.arc(gWarm, a[0], a[1], a[2], { r: 28 }),
                         G.arc(gWarm, a[1], a[2], a[0], { r: 28 }),
                         G.arc(gWarm, a[2], a[0], a[1], { r: 28 })];
        s.box.right = G.box(gWarm, P(100, 254), { w: 220 });
        s.box.obtuse = G.box(gWarm, P(384, 254), { w: 220 });
        s.box.acute = G.box(gWarm, P(680, 254), { w: 220 });
        /* "Triangles get their names from their angles." -- drawn one by one */
        return K.say('w1Names', null, function () {
          return K.seq([
            function () { return anim(B.drawPoly(s.tri.right, { time: 0.9 })); },
            function () { return anim(B.squareIn(s.marks.right[0])); },
            function () { return anim(B.drawPoly(s.tri.obtuse, { time: 0.9 })); },
            function () { return anim(B.arcsIn(s.marks.obtuse)); },
            function () { return anim(B.drawPoly(s.tri.acute, { time: 0.9 })); },
            function () { return anim(B.arcsIn(s.marks.acute)); }
          ]);
        });
      },
      /* every angle mark pulses once */
      function () { return anim(B.markPulse(allMarks(), 1)); },
      function () {
        return Promise.all([s.box.right, s.box.obtuse, s.box.acute].map(function (b, i) {
          return Flow.wait(i * 140).then(function () { return anim(B.boxIn(b)); });
        }));
      },
      /* "Drag each name to its triangle." -- the names rise from below */
      function () {
        K.trayAt(500, 366);
        var chips = K.buildChips(['nameObtuse', 'nameAcute', 'nameRight']);
        return K.say('w1Drag', null, function () { return anim(B.trayIn(K.dom().tray, chips)); });
      },
      function () {
        return K.dragMatch({
          targets: [
            { box: s.box.right, name: 'nameRight', onRight: function () { return right('w1RightRight', s.marks.right); } },
            { box: s.box.obtuse, name: 'nameObtuse', onRight: function () { return right('w1RightObtuse', s.marks.obtuse); } },
            { box: s.box.acute, name: 'nameAcute', onRight: function () { return right('w1RightAcute', s.marks.acute); } }
          ],
          onWrong: function () {
            return K.say('w1Wrong', 'no', function () { return anim(B.markPulse(allMarks(), 2)); })
              .then(function () { K.remind('w1Drag', open); });
          },
          group: gWarm
        });
      },
      function () { K.celebrate(); return Flow.wait(K.SHORT); },
      function () { return K.handOver(); }
    ]);
  }

  global.Pages.addSection({
    name: 'intro',
    scenes: [
      { name: 'warmup', play: playWarm }
    ],
    build: function () {
      gIntro = document.getElementById('figIntro');
      gWarm = document.getElementById('figWarm');
    },
    parts: function () { return [gIntro, gWarm].filter(Boolean); },
    reset: function () {
      if (gIntro) gIntro.textContent = '';
      if (gWarm) gWarm.textContent = '';
    }
  });
})(window);
