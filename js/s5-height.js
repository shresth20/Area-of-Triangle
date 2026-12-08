/* ==========================================================================
 * s5-height.js -- a base and a height in every triangle (slides 18-24)
 *   18  an obtuse-angled triangle: one wide angle
 *   19  its height falls outside: the base is extended, the height dropped
 *   20  the dotted line is the height, at a right angle to the extended base
 *   21  the base is still the triangle's own side, not the dashed part
 *   22  a right-angled triangle: one square corner
 *   23  its two sides at the right angle are the base and the height
 *   24  acute, right, obtuse: every triangle has a base and a height
 * ========================================================================== */
(function (global) {
  'use strict';

  var K = global.Pages.kit, G = global.Geo, B = global.Beats, Flow = global.Flow;
  var P = G.P;
  function T(k, r) { return global.T(k, r); }
  function anim(a) { return Flow.anim(a); }

  var g = null;

  /* the obtuse-angled triangle of slides 18-21 */
  var OB = { A: P(270, 80), B1: P(420, 300), B2: P(760, 300), F: P(270, 300), END: P(246, 300) };
  /* the right-angled triangle of slides 22-23 */
  var RT = { A: P(330, 65), R: P(330, 315), C: P(730, 315) };

  function playHeight() {
    var s = {};
    return K.seq([
      K.wipeBoard,

      /* ---- 18: an obtuse-angled triangle ------------------------------------ */
      function () {
        K.quiet(K.tag('tagAny'));
        s.tri = G.poly(g, [OB.A, OB.B1, OB.B2], { tone: 'is-sun' });
        s.arc = G.arc(g, OB.B1, OB.A, OB.B2, { r: 30 });
        return K.say('h18Another', null, function () { return anim(B.drawPoly(s.tri, { time: 1.2 })); });
      },
      function () {
        return K.say('h18Wide', null, function () {
          return K.seq([
            function () { return anim(B.arcsIn([s.arc])); },
            function () { return anim(B.markPulse([s.arc], 2)); }
          ]);
        });
      },
      function () { return K.handOver(); },

      /* ---- 19: the height falls outside ------------------------------------- */
      function () {
        s.ext = G.line(g, OB.B1, OB.END, { cls: 'is-ext' });
        s.h = G.line(g, OB.A, OB.F, { cls: 'is-height' });
        s.sq = G.square(g, OB.F, OB.B1, OB.A, { size: 18 });
        return K.say('h19Outside', null, function () { return anim(B.partPulse([s.tri.edge], 1)); });
      },
      function () {
        var ext = K.onPhrase('h19Extend', 'dashed line', function () { return anim(B.drawDotted(s.ext, 0.8)); });
        var drop = K.onPhrase('h19Extend', 'drop the height', function () {
          return anim(B.drawDotted(s.h, 0.8)).then(function () { return anim(B.squareIn(s.sq)); });
        });
        return K.say('h19Extend').then(function () { return Promise.all([ext, drop]); });
      },
      function () { return K.handOver(); },

      /* ---- 20: this dotted line is the height ------------------------------- */
      function () {
        s.hLbl = G.label(g, T('lblHeight'), P(232, 190), { cls: 'is-height', anchor: 'end' });
        s.hAr = G.arrow(g, P(238, 190), P(262, 190), { cls: 'is-height' });
        return K.say('h20Dotted', null, function () {
          return K.seq([
            function () { return anim(B.tagLabel(s.hLbl, s.hAr, { x: -26, y: 0 })); },
            function () { return anim(B.partPulse([s.h], 1)); }
          ]);
        });
      },
      function () { return K.say('h20Right', null, function () { return anim(B.markPulse([s.sq], 2)); }); },
      function () { return K.handOver(); },

      /* ---- 21: the base is the triangle's own side -------------------------- */
      function () {
        s.base = G.line(g, OB.B1, OB.B2, { cls: 'is-base' });
        s.bLbl = G.label(g, T('lblBase'), P(590, 334), { cls: 'is-base' });
        return K.say('h21Side', null, function () {
          return K.seq([
            function () { return anim(B.growLine(s.base, 0.8)); },
            function () { return anim(B.labelsIn([s.bLbl])); }
          ]);
        });
      },
      function () { return K.say('h21Dashed', null, function () { return anim(B.partPulse([s.ext], 2)); }); },
      function () { return K.handOver(); },

      /* ---- 22: a right-angled triangle -------------------------------------- */
      function () { return K.clearStage(g); },
      function () {
        s.rt = G.poly(g, [RT.A, RT.R, RT.C], { tone: 'is-sky' });
        s.rsq = G.square(g, RT.R, RT.C, RT.A, { size: 22 });
        return K.say('h22Another', null, function () {
          return K.seq([
            function () { return anim(B.drawPoly(s.rt, { time: 1.1 })); },
            function () { return anim(B.squareIn(s.rsq)); }
          ]);
        });
      },
      function () { return K.say('h22Square', null, function () { return anim(B.markPulse([s.rsq], 2)); }); },
      function () { return K.handOver(); },

      /* ---- 23: the two sides at the right angle ----------------------------- */
      function () {
        s.rBase = G.line(g, RT.R, RT.C, { cls: 'is-base' });
        s.rH = G.line(g, RT.R, RT.A, { cls: 'is-height-solid' });
        s.rBL = G.label(g, T('lblBase'), P(530, 347), { cls: 'is-base' });
        s.rHL = G.label(g, T('lblHeight'), P(314, 190), { cls: 'is-height', anchor: 'end' });
        var corner = K.onPhrase('h23Sides', 'meet at the right angle', function () { return anim(B.markPulse([s.rsq], 1)); });
        var base = K.onPhrase('h23Sides', 'the base', function () {
          return anim(B.growLine(s.rBase, 0.7)).then(function () { return anim(B.labelsIn([s.rBL])); });
        });
        var height = K.onPhrase('h23Sides', 'the height', function () {
          return anim(B.growLine(s.rH, 0.7)).then(function () { return anim(B.labelsIn([s.rHL])); });
        });
        return K.say('h23Sides').then(function () { return Promise.all([corner, base, height]); });
      },
      function () { return K.handOver(); },

      /* ---- 24: every triangle has a base and a height ----------------------- */
      function () { return K.clearStage(g); },
      function () {
        var acute = triWith({
          pts: [P(175, 60), P(60, 280), P(300, 280)], tone: 'is-violet',
          base: [P(60, 280), P(300, 280)], top: P(175, 60), foot: P(175, 280),
          baseAt: P(180, 310), hAt: P(167, 238), hAnchor: 'end'
        });
        var right = triWith({
          pts: [P(390, 60), P(390, 280), P(610, 280)], tone: 'is-sky',
          base: [P(390, 280), P(610, 280)], top: P(390, 60), foot: P(390, 280), solid: true,
          baseAt: P(500, 310), hAt: P(378, 170), hAnchor: 'end'
        });
        var obtuse = triWith({
          pts: [P(680, 60), P(760, 280), P(930, 280)], tone: 'is-sun',
          base: [P(760, 280), P(930, 280)], top: P(680, 60), foot: P(680, 280), ext: [P(760, 280), P(664, 280)],
          baseAt: P(845, 310), hAt: P(668, 170), hAnchor: 'end'
        });
        s.squares = [acute.sq, right.sq, obtuse.sq];
        return K.say('h24Every', null, function () {
          return K.seq([acute.show, right.show, obtuse.show]);
        });
      },
      function () { return K.say('h24Always', null, function () { return anim(B.markPulse(s.squares, 2)); }); },
      function () { return K.handOver(); }
    ]);
  }

  /* One of the three triangles of slide 24, with its base, its height (and
     the dashed extension, for the obtuse one) and their words. */
  function triWith(o) {
    var t = {};
    t.poly = G.poly(g, o.pts, { tone: o.tone });
    if (o.ext) t.ext = G.line(g, o.ext[0], o.ext[1], { cls: 'is-ext' });
    t.base = G.line(g, o.base[0], o.base[1], { cls: 'is-base' });
    t.h = o.solid ? G.line(g, o.foot, o.top, { cls: 'is-height-solid' }) : G.line(g, o.top, o.foot, { cls: 'is-height' });
    t.sq = G.square(g, o.foot, o.base[1], o.top, { size: 16 });
    t.bl = G.label(g, T('lblBase'), o.baseAt, { cls: 'is-base is-small' });
    t.hl = G.label(g, T('lblHeight'), o.hAt, { cls: 'is-height is-small', anchor: o.hAnchor });
    t.show = function () {
      return K.seq([
        function () { return anim(B.drawPoly(t.poly, { time: 0.7 })); },
        function () { return t.ext ? anim(B.drawDotted(t.ext, 0.35)) : null; },
        function () {
          return Promise.all([anim(B.growLine(t.base, 0.45)),
                              anim(o.solid ? B.growLine(t.h, 0.45) : B.drawDotted(t.h, 0.45))]);
        },
        function () { return Promise.all([anim(B.squareIn(t.sq)), anim(B.labelsIn([t.bl, t.hl], 0.1))]); }
      ]);
    };
    return t;
  }

  global.Pages.addSection({
    name: 'height',
    scenes: [{ name: 'baseHeight', play: playHeight }],
    build: function () { g = document.getElementById('figHeight'); },
    parts: function () { return g ? [g] : []; },
    reset: function () { if (g) g.textContent = ''; }
  });
})(window);
