/* ==========================================================================
 * s2-para.js -- the parallelogram: its sides, its base and its height
 * (storyboard slides 3-7), one scene of five pages on one figure
 *   3  the shape drawn; its opposite sides glow in pairs
 *   4  "This is a parallelogram." -- the parallel marks flash
 *   5  Base and Height dragged to their places
 *   6  the base drawn along the bottom, the height dropped from the top
 *   7  a second height from the other top corner: the same length
 * ========================================================================== */
(function (global) {
  'use strict';

  var K = global.Pages.kit, G = global.Geo, B = global.Beats, Flow = global.Flow;
  var P = G.P;
  function T(k, r) { return global.T(k, r); }
  function anim(a) { return Flow.anim(a); }

  /* the parallelogram, shared with s3-cut.js */
  var PARA = global.PARA = {
    BL: P(230, 315), BR: P(610, 315), TR: P(730, 65), TL: P(350, 65),
    F1: P(350, 315),   /* under TL, on the base      */
    F2: P(610, 65)     /* over BR, on the top side   */
  };

  var g = null;

  /* A dashed leader from a point on the figure to a drop box: a slanted run
     that turns level and meets the box's side (as on the circle game). */
  function leader(host, from, elbow, to) {
    var d = 'M' + G.round2(from.x) + ' ' + G.round2(from.y) +
            ' L' + G.round2(elbow.x) + ' ' + G.round2(elbow.y) +
            ' L' + G.round2(to.x) + ' ' + G.round2(to.y);
    var path = G.el('path', { 'class': 'tg__leader', d: d }, host);
    var dot = G.el('circle', { 'class': 'tg__leader-dot', cx: from.x, cy: from.y, r: 6 }, host);
    return { path: path, dot: dot };
  }

  /* The parallel mark on a side: one chevron (or two) at its middle,
     pointing along it. */
  function chevron(host, a, b, n) {
    var u = G.unit(G.sub(b, a)), v = G.perp(u), m = G.mid(a, b);
    var d = '';
    for (var i = 0; i < n; i++) {
      var c = G.add(m, G.mul(u, (i - (n - 1) / 2) * 11));
      var p1 = G.add(G.sub(c, G.mul(u, 6)), G.mul(v, 8));
      var p2 = G.add(c, G.mul(u, 6));
      var p3 = G.sub(G.sub(c, G.mul(u, 6)), G.mul(v, 8));
      d += 'M' + G.round2(p1.x) + ' ' + G.round2(p1.y) + ' L' + G.round2(p2.x) + ' ' + G.round2(p2.y) +
           ' L' + G.round2(p3.x) + ' ' + G.round2(p3.y) + ' ';
    }
    return G.el('path', { 'class': 'tg__tick', d: d.trim() }, host);
  }

  function playPara() {
    var s = {};
    var BL = PARA.BL, BR = PARA.BR, TR = PARA.TR, TL = PARA.TL, F1 = PARA.F1, F2 = PARA.F2;
    var left = 2;
    function open() { return left > 0; }

    return K.seq([
      K.wipeBoard,

      /* ---- 3: look at the shape ------------------------------------------- */
      function () {
        K.quiet(K.tag('tagPara'));
        s.para = G.poly(g, [BL, BR, TR, TL], { tone: 'is-violet' });
        s.top = G.line(g, TL, TR, { cls: 'is-side-a' });
        s.bottom = G.line(g, BL, BR, { cls: 'is-side-a' });
        s.left = G.line(g, BL, TL, { cls: 'is-side-b' });
        s.right = G.line(g, BR, TR, { cls: 'is-side-b' });
        return K.say('p3Look', null, function () { return anim(B.drawPoly(s.para, { time: 1.3 })); });
      },
      function () {
        return K.say('p3Sides', null, function () {
          return K.seq([
            function () { return anim(B.fadeIn([s.top, s.bottom], 0.3)); },
            function () { return anim(B.partPulse([s.top, s.bottom], 2)); },
            function () { return anim(B.fadeIn([s.left, s.right], 0.3)); },
            function () { return anim(B.partPulse([s.left, s.right], 2)); }
          ]);
        });
      },
      function () { return anim(B.fadeTo([s.top, s.bottom, s.left, s.right], 0, 0.4)); },
      function () { return K.handOver(); },

      /* ---- 4: this is a parallelogram ------------------------------------- */
      function () {
        s.ticks = [chevron(g, TL, TR, 1), chevron(g, BL, BR, 1), chevron(g, BL, TL, 2), chevron(g, BR, TR, 2)];
        return K.say('p4This', null, function () { return anim(B.partPulse([s.para.edge], 1)); });
      },
      function () {
        return K.say('p4Sides', null, function () {
          return K.seq([
            function () { return anim(B.labelsIn([s.ticks[0], s.ticks[1]], 0.12)); },
            function () { return anim(B.partPulse([s.ticks[0], s.ticks[1]], 2)); },
            function () { return anim(B.labelsIn([s.ticks[2], s.ticks[3]], 0.12)); },
            function () { return anim(B.partPulse([s.ticks[2], s.ticks[3]], 2)); }
          ]);
        });
      },
      function () { return K.handOver(); },

      /* ---- 5: drag Base and Height to their places ------------------------ */
      function () { return anim(B.marksOut(s.ticks)); },
      function () {
        s.h1 = G.line(g, TL, F1, { cls: 'is-height' });
        s.sq1 = G.square(g, F1, BR, TL, { size: 18 });
        /* Height box out to the left, Base box out to the right, each
           joined to its part of the figure by a dashed leader */
        s.boxH = G.box(g, P(20, 109), { w: 190 });
        s.ldH = leader(g, P(350, 185), P(292, 131), P(210, 131));
        s.boxB = G.box(g, P(680, 242), { w: 190 });
        s.ldB = leader(g, P(529, 315), P(557, 264), P(680, 264));
        return K.say('p5Has', null, function () {
          return K.seq([
            function () { return anim(B.drawDotted(s.h1, 0.7)); },
            function () { return anim(B.squareIn(s.sq1)); },
            function () { return anim(B.labelsIn([s.ldH.dot])); },
            function () { return anim(B.drawDotted(s.ldH.path, 0.5)); },
            function () { return anim(B.boxIn(s.boxH)); },
            function () { return anim(B.labelsIn([s.ldB.dot])); },
            function () { return anim(B.drawDotted(s.ldB.path, 0.5)); },
            function () { return anim(B.boxIn(s.boxB)); }
          ]);
        });
      },
      function () {
        K.trayAt(500, 408);   /* the names wait in a row under the shape */
        var chips = K.buildChips(['lblBase', 'lblHeight']);
        chips[0].classList.add('chip--mint');
        chips[1].classList.add('chip--pink');
        return K.say('p5Drag', null, function () { return anim(B.trayIn(K.dom().tray, chips)); });
      },
      function () {
        return K.dragMatch({
          targets: [
            { box: s.boxB, name: 'lblBase', onRight: function () {
                left--;
                return K.say('p5RightBase', 'yes', function () {
                  return K.seq([
                    function () { return anim(B.fadeIn([s.bottom], 0.25)); },
                    function () { return anim(B.partPulse([s.bottom], 2)); },
                    function () { return anim(B.fadeTo([s.bottom], 0, 0.3)); }
                  ]);
                }).then(function () { K.remind('p5Drag', open); });
              } },
            { box: s.boxH, name: 'lblHeight', onRight: function () {
                left--;
                return K.say('p5RightHeight', 'yes', function () { return anim(B.partPulse([s.h1], 2)); })
                  .then(function () { K.remind('p5Drag', open); });
              } }
          ],
          onWrong: function () {
            return K.say('p5Wrong', 'no', function () { return anim(B.markPulse([s.sq1], 2)); })
              .then(function () { K.remind('p5Drag', open); });
          },
          group: g
        });
      },
      function () { K.celebrate(); return Flow.wait(K.SHORT); },
      function () { return K.handOver(); },

      /* ---- 6: the base, then the height ------------------------------------ */
      function () {
        return Promise.all([
          anim(B.marksOut([s.boxH.g, s.boxB.g, s.ldH.path, s.ldH.dot, s.ldB.path, s.ldB.dot, s.h1, s.sq1])),
          anim(B.trayOut(K.dom().tray, K.chips()))
        ]);
      },
      function () {
        s.base = G.line(g, BL, BR, { cls: 'is-base' });
        s.baseLbl = G.label(g, T('lblBase'), P(420, 347), { cls: 'is-base' });
        return K.say('p6Base', null, function () {
          return K.seq([
            function () { return anim(B.growLine(s.base, 0.8)); },
            function () { return anim(B.labelsIn([s.baseLbl])); }
          ]);
        });
      },
      function () {
        s.h2 = G.line(g, TL, F1, { cls: 'is-height' });
        s.sq2 = G.square(g, F1, BR, TL, { size: 18 });
        s.hLbl = G.label(g, T('lblHeight'), P(364, 190), { cls: 'is-height', anchor: 'start' });
        return K.say('p6Height', null, function () {
          return K.seq([
            function () { return anim(B.drawDotted(s.h2, 0.9)); },
            function () { return anim(B.squareIn(s.sq2)); },
            function () { return anim(B.labelsIn([s.hLbl])); }
          ]);
        });
      },
      function () { return K.handOver(); },

      /* ---- 7: a height from either top corner ------------------------------ */
      function () {
        s.h3 = G.line(g, F2, BR, { cls: 'is-height' });
        s.sq3 = G.square(g, F2, BR, TL, { size: 18 });
        return K.say('p7Either', null, function () {
          return K.seq([
            function () { return anim(B.fadeTo([s.hLbl], 0, 0.3)); },
            function () { return anim(B.drawDotted(s.h3, 0.9)); },
            function () { return anim(B.squareIn(s.sq3)); }
          ]);
        });
      },
      function () {
        s.mid = G.label(g, T('lblHeight'), P(480, 190), { cls: 'is-height' });
        s.arL = G.arrow(g, P(430, 190), P(360, 190), { cls: 'is-height' });
        s.arR = G.arrow(g, P(530, 190), P(600, 190), { cls: 'is-height' });
        return K.say('p7Same', null, function () {
          return K.seq([
            function () { return anim(B.labelsIn([s.mid])); },
            function () { return Promise.all([anim(B.arrowIn(s.arL)), anim(B.arrowIn(s.arR))]); },
            function () { return anim(B.partPulse([s.h2, s.h3], 2)); }
          ]);
        });
      },
      function () { return K.handOver(); }
    ]);
  }

  global.Pages.addSection({
    name: 'para',
    scenes: [{ name: 'parallelogram', play: playPara }],
    build: function () { g = document.getElementById('figPara'); },
    parts: function () { return g ? [g] : []; },
    reset: function () { if (g) g.textContent = ''; }
  });
})(window);
