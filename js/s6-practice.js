/* ==========================================================================
 * s6-practice.js -- finding the area (storyboard slides 25-33)
 * The figure, with its lengths, stands on the left; the working is a panel
 * on the right, its blanks chosen from dropdowns one at a time.
 *   p1  25-26  a right-angled triangle: choose the base, then the height
 *   p2  27-30  an obtuse one, step by step: height, base, area
 *   p3  31     an acute one: the area
 *   p4  32     a tilted one: find the base first (14 - 4), then the area
 *   p5  33     triangle ABC: its area, then the height AD from it
 * ========================================================================== */
(function (global) {
  'use strict';

  var K = global.Pages.kit, G = global.Geo, B = global.Beats, Flow = global.Flow, W = global.W, MT = global.MathText;
  var P = G.P;
  function T(k, r) { return global.T(k, r); }
  function anim(a) { return Flow.anim(a); }

  var g = null;

  /* A length written straight beside its side (no arrow line): the side
     lights up as the number appears, so it is clear which side it names.
     off > 0 puts the number on the left of a -> b, off < 0 on the right. */
  function sideMark(a, b, text, off, o) {
    o = o || {};
    var u = G.unit(G.sub(b, a)), n = G.perp(u);
    if (off < 0) { n = G.mul(n, -1); off = -off; }
    var deg = 0;
    if (o.along) {
      deg = Math.atan2(u.y, u.x) * 180 / Math.PI;
      if (deg > 90) deg -= 180;
      if (deg < -90) deg += 180;
    }
    var m = {
      line: G.line(g, a, b, { cls: o.line || 'is-side-a' }),
      label: G.label(g, text, G.add(G.mid(a, b), G.mul(n, off)),
                     { cls: 'is-measure' + (o.cls ? ' ' + o.cls : ''), rotate: deg })
    };
    m.parts = function () { return [m.line, m.label]; };
    return m;
  }
  /* the number pops in while its side glows, then the glow goes */
  function sideIn(m) {
    return K.seq([
      function () { return Promise.all([anim(B.labelsIn([m.label])), anim(B.fadeIn([m.line], 0.25))]); },
      function () { return anim(B.partPulse([m.line], 2)); },
      function () { return anim(B.fadeTo([m.line], 0, 0.3)); }
    ]);
  }
  function sideFlash(m) {
    return K.seq([
      function () { return anim(B.fadeIn([m.line], 0.2)); },
      function () { return anim(B.partPulse([m.line], 2)); },
      function () { return anim(B.fadeTo([m.line], 0, 0.3)); }
    ]);
  }

  /* ---- the working panel ---------------------------------------------------- */
  function panel(x, y) {
    return K.piece('work', x, y, { anchor: 'topleft' });
  }
  /* A row of the working: text and blanks. parts: strings (written as they
     are, a ½ stood up) or { dd: options } for a blank. Hidden until shown. */
  function row(host, parts) {
    var r = K.h('div', 'work__row', host);
    var dds = [];
    parts.forEach(function (p) {
      if (typeof p === 'string') { MT.write(K.h('span', null, r), p); return; }
      dds.push(W.dropdown(r, p));
    });
    r.setAttribute('hidden', '');
    return { el: r, dds: dds, show: function () {
      r.removeAttribute('hidden');
      return anim(B.rowIn(r));
    } };
  }
  function opts(keys) { return keys.map(function (k) { return { key: k, text: T(k) }; }); }
  /* A blank asked: the learner's turn. Wrong picks say their reason. */
  function askBlank(dd) { return K.turn(function () { return dd.ask(); }); }
  function wrongSay(map, remindKey) {
    return function (key) {
      return K.say(map[key], 'no').then(function () { if (remindKey) K.remind(remindKey); });
    };
  }
  function panelIn(el) { return anim(B.cardIn(el)); }

  /* ======================================================================
   * p1 -- slides 25-26: the right-angled triangle, 6 / 8 / 10 cm
   * ====================================================================== */
  function playP1() {
    var s = {};
    var R = P(100, 285), E = P(388, 285), Tp = P(100, 69);      /* 36 units a cm */
    return K.seq([
      K.wipeBoard,
      function () {
        K.quiet(K.tag('tagPractice'));
        s.tri = G.poly(g, [Tp, R, E], { tone: 'is-sky' });
        s.sq = G.square(g, R, E, Tp, { size: 20 });
        s.mH = sideMark(Tp, E, T('v10cm'), -26, { along: true });
        s.mU = sideMark(Tp, R, T('v6cm'), 26);
        s.mB = sideMark(R, E, T('v8cm'), 26);
        return K.seq([
          function () { return anim(B.drawPoly(s.tri, { time: 1.1 })); },
          function () { return anim(B.squareIn(s.sq)); },
          function () { return sideIn(s.mH); },
          function () { return sideIn(s.mU); },
          function () { return sideIn(s.mB); }
        ]);
      },
      function () { return K.say('q25Find'); },
      function () {
        s.panel = panel(520, 100);
        var t = K.h('p', 'work__title', s.panel);
        t.textContent = T('q25Title');
        var lens = ['v6cm', 'v8cm', 'v10cm'];
        s.r1 = row(s.panel, [T('wAreaHalf'),
          { options: opts(lens), right: 'v8cm', placeholder: T('lblBase'),
            onWrong: wrongSay({ v6cm: 'q25Wrong6', v10cm: 'q25Wrong10' }, 'q25Base') },
          T('opTimes'),
          { options: opts(lens), right: 'v6cm', placeholder: T('lblHeight'), locked: true, openOnAsk: true,
            onWrong: wrongSay({ v8cm: 'q26Wrong8', v10cm: 'q26Wrong10' }, 'q26Height') }]);
        s.r1.el.removeAttribute('hidden');
        s.r2 = row(s.panel, [T('wArea'), T('opEquals'), T('v24cm2')]);
        return panelIn(s.panel);
      },
      function () { return K.say('q25Base'); },
      function () { return askBlank(s.r1.dds[0]); },
      function () { return K.say('q25Right', 'yes', function () { return sideFlash(s.mB); }); },
      function () { return K.say('q26Height'); },
      function () { return askBlank(s.r1.dds[1]); },
      function () {
        return K.say('q26Right', 'yes', function () {
          return K.seq([
            function () { return anim(B.flashGreen([s.tri], 1.4)); },
            function () { return s.r2.show(); }
          ]);
        });
      },
      function () { K.celebrate(); return K.handOver(); }
    ]);
  }

  /* ======================================================================
   * p2 -- slides 27-30: an obtuse triangle, step by step
   * ====================================================================== */
  function playP2() {
    var s = {};
    /* 30 units a cm: height 6, extension 4, base 8 */
    var F = P(110, 255), A = P(110, 75), B1 = P(230, 255), B2 = P(470, 255);
    return K.seq([
      K.wipeBoard,
      function () {
        K.quiet(K.tag('tagPractice'));
        s.tri = G.poly(g, [A, B1, B2], { tone: 'is-sun' });
        s.ext = G.line(g, B1, F, { cls: 'is-ext' });
        s.h = G.line(g, A, F, { cls: 'is-height' });
        s.sq = G.square(g, F, B1, A, { size: 16 });
        s.hLen = G.label(g, T('v6cm'), P(96, 167), { cls: 'is-height is-measure', anchor: 'end' });
        s.mB = G.measure(g, B1, B2, { off: 28, text: T('v8cm'), cls: 'is-base' });
        s.mF = G.measure(g, F, B2, { off: 72, text: T('v12cm') });
        return K.seq([
          function () { return anim(B.drawPoly(s.tri, { time: 1.0 })); },
          function () { return anim(B.drawDotted(s.ext, 0.5)); },
          function () { return anim(B.drawDotted(s.h, 0.6)); },
          function () { return Promise.all([anim(B.squareIn(s.sq)), anim(B.labelsIn([s.hLen]))]); },
          function () { return anim(B.measureIn(s.mB)); },
          function () { return anim(B.measureIn(s.mF)); }
        ]);
      },
      function () { return K.say('q27Steps'); },
      function () {
        s.panel = panel(505, 95);
        s.r1 = row(s.panel, [T('r27Height'),
          { options: opts(['v8cm', 'v6cm', 'v12cm']), right: 'v6cm',
            onWrong: wrongSay({ v8cm: 'q27Wrong8', v12cm: 'q27Wrong12' }, 'q27Height') }]);
        s.r2 = row(s.panel, [T('r28Base'),
          { options: opts(['v12cm', 'v8cm', 'v6cm']), right: 'v8cm', openOnAsk: true,
            onWrong: wrongSay({ v6cm: 'q28Wrong6', v12cm: 'q28Wrong12' }, 'q28Base') }]);
        s.r3 = row(s.panel, [T('rArea'),
          { options: opts(['v48cm2', 'v24cm2', 'v96cm2']), right: 'v24cm2', openOnAsk: true,
            onWrong: wrongSay({ v48cm2: 'q29Wrong48', v96cm2: 'q29Wrong96' }, 'q29Area') }]);
        s.r1.el.removeAttribute('hidden');
        return panelIn(s.panel);
      },
      function () { return K.say('q27Height'); },
      function () { return askBlank(s.r1.dds[0]); },
      function () { return K.say('q27Right', 'yes', function () { return anim(B.partPulse([s.h], 2)); }); },
      function () { return s.r2.show(); },
      function () { return K.say('q28Base'); },
      function () { return askBlank(s.r2.dds[0]); },
      function () { return K.say('q28Right', 'yes', function () { return anim(B.partPulse([s.mB.line], 2)); }); },
      function () { return s.r3.show(); },
      function () { return K.say('q29Area'); },
      function () { return askBlank(s.r3.dds[0]); },
      function () { return K.say('q29Right', 'yes'); },
      /* ---- 30: well done ---- */
      function () {
        K.celebrate();
        return K.say('q30Done', 'yes', function () { return anim(B.flashGreen([s.tri], 1.6)); });
      },
      function () { return K.handOver(); }
    ]);
  }

  /* ======================================================================
   * p3 -- slide 31: an acute triangle, base 6 cm, height 4 cm
   * ====================================================================== */
  function playP3() {
    var s = {};
    var B1 = P(110, 280), B2 = P(410, 280), A = P(230, 80), F = P(230, 280);   /* 50 units a cm */
    return K.seq([
      K.wipeBoard,
      function () {
        K.quiet(K.tag('tagPractice'));
        s.tri = G.poly(g, [A, B1, B2], { tone: 'is-sky' });
        s.h = G.line(g, A, F, { cls: 'is-height' });
        s.sq = G.square(g, F, B2, A, { size: 16 });
        s.hLen = G.label(g, T('v4cm'), P(244, 186), { cls: 'is-measure', anchor: 'start' });
        s.mB = sideMark(B1, B2, T('v6cm'), 26, { cls: 'is-base', line: 'is-base' });
        return K.seq([
          function () { return anim(B.drawPoly(s.tri, { time: 1.0 })); },
          function () { return anim(B.drawDotted(s.h, 0.6)); },
          function () { return Promise.all([anim(B.squareIn(s.sq)), anim(B.labelsIn([s.hLen]))]); },
          function () { return sideIn(s.mB); }
        ]);
      },
      function () { return K.say('q31Find'); },
      function () {
        s.panel = panel(530, 150);
        s.r1 = row(s.panel, [T('rArea'),
          { options: opts(['v24cm2', 'v12cm2', 'v10cm2']), right: 'v12cm2',
            onWrong: wrongSay({ v24cm2: 'q31Wrong24', v10cm2: 'q31Wrong10' }, 'q31Find') }]);
        s.r1.el.removeAttribute('hidden');
        return panelIn(s.panel);
      },
      function () { return askBlank(s.r1.dds[0]); },
      function () { return K.say('q31Right', 'yes', function () { return anim(B.flashGreen([s.tri], 1.4)); }); },
      function () { K.celebrate(); return K.handOver(); }
    ]);
  }

  /* ======================================================================
   * p4 -- slide 32: a tilted triangle; the base is 14 - 4 = 10 cm
   * ====================================================================== */
  function playP4() {
    var s = {};
    var CM = 24;                                     /* units a cm */
    var tilt = -18 * Math.PI / 180;
    var u = P(Math.cos(tilt), Math.sin(tilt));       /* along the base line   */
    var n = P(u.y, -u.x);                            /* toward the top corner */
    var F = P(150, 260);
    var B1 = G.add(F, G.mul(u, 4 * CM)), B2 = G.add(F, G.mul(u, 14 * CM)), A = G.add(F, G.mul(n, 8 * CM));
    var deg = tilt * 180 / Math.PI;
    var away = G.mul(G.perp(G.unit(G.sub(F, A))), 1);   /* the outer side of the height */
    return K.seq([
      K.wipeBoard,
      function () {
        K.quiet(K.tag('tagPractice'));
        s.tri = G.poly(g, [A, B1, B2], { tone: 'is-violet' });
        s.h = G.line(g, A, F, { cls: 'is-height' });
        s.sq = G.square(g, F, B1, A, { size: 16 });
        s.hLen = G.label(g, T('v8cm'), G.add(G.mid(A, F), G.mul(away, 38)), { cls: 'is-height is-measure' });
        s.ext = G.line(g, B1, F, { cls: 'is-ext' });
        s.mE = G.measure(g, F, B1, { off: 28, text: T('v4cm'), along: true, cls: 'is-ext' });
        s.mF = G.measure(g, F, B2, { off: 72, text: T('v14cm'), along: true });
        s.base = G.line(g, B1, B2, { cls: 'is-base' });
        s.bLen = G.label(g, T('v10cm'), G.add(G.mid(B1, B2), G.mul(n, 26)), { cls: 'is-base is-measure', rotate: deg });
        return anim(B.drawPoly(s.tri, { time: 1.1 }));
      },
      /* "This triangle is tilted. ..." -- height, extension, full length */
      function () {
        return K.say('q32Tilted', null, function () {
          return K.seq([
            function () { return anim(B.drawDotted(s.h, 0.6)); },
            function () { return Promise.all([anim(B.squareIn(s.sq)), anim(B.labelsIn([s.hLen]))]); },
            function () { return anim(B.drawDotted(s.ext, 0.5)); },
            function () { return anim(B.measureIn(s.mE)); },
            function () { return anim(B.measureIn(s.mF)); }
          ]);
        });
      },
      function () {
        s.panel = panel(540, 125);
        s.r1 = row(s.panel, [T('rArea'),
          { options: opts(['v80cm2', 'v40cm2', 'v56cm2']), right: 'v40cm2', openOnAsk: true,
            onWrong: wrongSay({ v80cm2: 'q32Wrong80', v56cm2: 'q32Wrong56' }, 'q32Ask') }]);
        s.r1.el.removeAttribute('hidden');
        return panelIn(s.panel);
      },
      function () { return askBlank(s.r1.dds[0]); },
      function () {
        return K.say('q32Right', 'yes', function () {
          return K.seq([
            function () { return anim(B.growLine(s.base, 0.7)); },
            function () { return anim(B.labelsIn([s.bLen])); },
            function () { return anim(B.flashGreen([s.tri], 1.4)); }
          ]);
        });
      },
      function () { K.celebrate(); return K.handOver(); }
    ]);
  }

  /* ======================================================================
   * p5 -- slide 33: triangle ABC, right-angled at A; then AD
   * ====================================================================== */
  function playP5() {
    var s = {};
    /* 36 units a cm: BC = 10, BD = 3.6, AD = 4.8 */
    var Bp = P(70, 270), C = P(430, 270), D = P(199.6, 270), A = P(199.6, 97.2);
    var ab = G.unit(G.sub(A, Bp)), ac = G.unit(G.sub(C, A));
    var abDeg = Math.atan2(ab.y, ab.x) * 180 / Math.PI, acDeg = Math.atan2(ac.y, ac.x) * 180 / Math.PI;
    return K.seq([
      K.wipeBoard,
      function () {
        K.quiet(K.tag('tagPractice'));
        s.tri = G.poly(g, [A, Bp, C], { tone: 'is-mint' });
        s.sqA = G.square(g, A, Bp, C, { size: 16 });
        s.pts = [G.label(g, T('ptA'), P(199.6, 72), { cls: 'is-point' }),
                 G.label(g, T('ptB'), P(48, 270), { cls: 'is-point' }),
                 G.label(g, T('ptC'), P(452, 270), { cls: 'is-point' })];
        s.sides = [G.label(g, T('v6cm'), G.add(G.mid(Bp, A), G.mul(P(ab.y, -ab.x), 24)), { cls: 'is-measure', rotate: abDeg }),
                   G.label(g, T('v8cm'), G.add(G.mid(A, C), G.mul(P(ac.y, -ac.x), 24)), { cls: 'is-measure', rotate: acDeg })];
        s.mBC = G.measure(g, Bp, C, { off: 52, text: T('v10cm') });
        s.h = G.line(g, A, D, { cls: 'is-height' });
        s.sqD = G.square(g, D, C, A, { size: 14 });
        s.dLbl = G.label(g, T('ptD'), P(186, 290), { cls: 'is-point is-small' });
        s.ask = G.label(g, T('ptUnknown'), P(214, 186), { cls: 'is-ask', anchor: 'start' });
        s.adLen = G.label(g, T('v4_8cm'), P(212, 186), { cls: 'is-height is-measure', anchor: 'start' });
        return K.seq([
          function () { return anim(B.drawPoly(s.tri, { time: 1.1 })); },
          function () { return Promise.all([anim(B.squareIn(s.sqA)), anim(B.labelsIn(s.pts, 0.12))]); },
          function () { return anim(B.labelsIn(s.sides, 0.16)); },
          function () { return anim(B.measureIn(s.mBC)); },
          function () { return anim(B.drawDotted(s.h, 0.6)); },
          function () { return Promise.all([anim(B.squareIn(s.sqD)), anim(B.labelsIn([s.dLbl, s.ask], 0.14))]); }
        ]);
      },
      function () { return K.say('q33Intro', null, function () { return anim(B.markPulse([s.sqA], 2)); }); },
      function () { return K.say('q33Plan', null, function () { return anim(B.partPulse([s.h], 2)); }); },
      function () {
        s.panel = panel(520, 120);
        s.r1 = row(s.panel, [T('r33Area'),
          { options: opts(['v48cm2', 'v24cm2', 'v30cm2']), right: 'v24cm2',
            onWrong: wrongSay({ v48cm2: 'q33Wrong48', v30cm2: 'q33Wrong30' }, 'q33Plan') }]);
        s.r2 = row(s.panel, [T('r33AD'),
          { options: opts(['v4_8cm', 'v2_4cm', 'v9_6cm']), right: 'v4_8cm', openOnAsk: true,
            onWrong: wrongSay({ v2_4cm: 'q33Wrong2_4', v9_6cm: 'q33Wrong9_6' }, 'q33Next') }]);
        s.r1.el.removeAttribute('hidden');
        return panelIn(s.panel);
      },
      function () { return askBlank(s.r1.dds[0]); },
      function () { return K.say('q33RightArea', 'yes', function () { return anim(B.flashGreen([s.tri], 1.2)); }); },
      function () { return s.r2.show(); },
      function () { return K.say('q33Next'); },
      function () { return askBlank(s.r2.dds[0]); },
      function () {
        return K.say('q33RightAD', 'yes', function () {
          return K.seq([
            function () { return anim(B.fadeTo([s.ask], 0, 0.25)); },
            function () { return anim(B.labelsIn([s.adLen])); },
            function () { return anim(B.partPulse([s.h], 2)); }
          ]);
        });
      },
      function () { K.celebrate(); return K.handOver(); }
    ]);
  }

  global.Pages.addSection({
    name: 'practice',
    scenes: [
      { name: 'practice1', play: playP1 },
      { name: 'practice2', play: playP2 },
      { name: 'practice3', play: playP3 },
      { name: 'practice4', play: playP4 },
      { name: 'practice5', play: playP5 }
    ],
    build: function () { g = document.getElementById('figPractice'); },
    parts: function () { return g ? [g] : []; },
    reset: function () { if (g) g.textContent = ''; }
  });
})(window);
