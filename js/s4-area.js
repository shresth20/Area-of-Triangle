/* ==========================================================================
 * s4-area.js -- from base x height to half of it (storyboard slides 13-17)
 * The figure stands on the left; the answers come in on the right.
 *   13  what is the area of this parallelogram?
 *   14  the rule set down: Base x Height, its words glowing with the marks
 *   15  one triangle turned onto the other: they match exactly
 *   16  what is the area of this triangle? (the orange half)
 *   17  and of this one? (the blue half) -- then the rule for a triangle
 * ========================================================================== */
(function (global) {
  'use strict';

  var K = global.Pages.kit, G = global.Geo, B = global.Beats, Flow = global.Flow;
  var P = G.P;
  function T(k, r) { return global.T(k, r); }
  function anim(a) { return Flow.anim(a); }

  var BL = P(70, 295), BR = P(390, 295), TR = P(490, 85), TL = P(170, 85);
  var F1 = P(170, 295), F2 = P(390, 85);
  var MID = G.mid(TL, BR);
  var OPTS = { x: 590, y: 115, w: 360 };

  var g = null;

  /* A formula plate: the rule's name over "= Base x Height", the words in
     the colours of their marks. */
  function plate(x, y, nameKey, half, small) {
    var el = K.piece('formula formula--card' + (small ? ' formula--small' : ''), x, y);
    var name = K.h('span', 'formula__name', el);
    name.textContent = T(nameKey);
    var rule = K.h('span', 'formula__rule', el);
    var parts = K.ruleHtml(half ? 'fRuleHalfBH' : 'fRuleBH');
    rule.innerHTML = parts;
    return { el: el, base: rule.querySelector('.f-base'), height: rule.querySelector('.f-height') };
  }

  /* The base along the bottom and the height from the top-left corner, with
     their words: the marks every page here starts from. */
  function marksFor(host, base, top, foot, toward, o) {
    o = o || {};
    var m = {};
    m.base = G.line(host, base[0], base[1], { cls: 'is-base' });
    m.h = G.line(host, top, foot, { cls: 'is-height' });
    m.sq = G.square(host, foot, toward, top, { size: 16 });
    m.baseLbl = G.label(host, T('lblBase'), o.baseAt, { cls: 'is-base' });
    m.hLbl = G.label(host, T('lblHeight'), o.hAt, { cls: 'is-height' + (o.small ? ' is-small' : ''), anchor: o.hAnchor || 'start' });
    m.show = function () {
      return K.seq([
        function () { return Promise.all([anim(B.growLine(m.base, 0.6)), anim(B.drawDotted(m.h, 0.6))]); },
        function () { return Promise.all([anim(B.squareIn(m.sq)), anim(B.labelsIn([m.baseLbl, m.hLbl]))]); }
      ]);
    };
    m.all = function () { return [m.base, m.h, m.sq, m.baseLbl, m.hLbl]; };
    return m;
  }

  function ask(labelKeys, right, wrongKeys, askKey) {
    return K.seq([
      function () {
        return K.say(askKey, null, function () {
          return K.offerChoices(labelKeys.map(function (k) { return T(k); }), OPTS);
        });
      },
      function () {
        return K.askUntilRight(K.choices(), right, {
          onWrong: function (i) {
            return K.say(wrongKeys[i], 'no').then(function () { K.remind(askKey); });
          }
        });
      }
    ]);
  }

  function playArea() {
    var s = {};
    return K.seq([
      K.wipeBoard,

      /* ---- 13: the area of the parallelogram ------------------------------- */
      function () {
        K.quiet(K.tag('tagArea'));
        s.para = G.poly(g, [BL, BR, TR, TL], { tone: 'is-violet' });
        s.m = marksFor(g, [BL, BR], TL, F1, BR, { baseAt: P(230, 327), hAt: P(184, 190) });
        return anim(B.drawPoly(s.para, { time: 1.1 }));
      },
      function () { return s.m.show(); },
      function () { return K.say('a13Check'); },
      function () {
        return ask(['optHalfBH', 'optBH', 'opt2BplusH'], 1,
          { 0: 'a13WrongHalf', 2: 'a13WrongPerim' }, 'a13Ask');
      },
      function () { return K.say('a13Right', 'yes', function () { return anim(B.partPulse([s.m.base, s.m.h], 2)); }); },
      function () { return K.handOver(); },

      /* ---- 14: the rule ------------------------------------------------------ */
      function () { return K.clearStage(null); },
      function () {
        s.rule = plate(760, 190, 'fAreaPara', false);
        return K.say('a14Remember', null, function () {
          return K.seq([
            function () { return anim(B.ruleIn(s.rule.el)); },
            function () {
              return Promise.all([
                anim(B.glowText([s.rule.base, s.rule.height], 2)),
                anim(B.partPulse([s.m.base, s.m.h], 2))
              ]);
            }
          ]);
        });
      },
      function () { return K.handOver(); },

      /* ---- 15: one triangle onto the other ------------------------------------ */
      function () {
        return Promise.all([anim(B.cardOut([s.rule.el])), anim(B.marksOut(s.m.all()))]);
      },
      function () {
        s.diag = G.line(g, TL, BR, { cls: 'is-diag' });
        s.blue = G.poly(g, [TL, TR, BR], { tone: 'is-sky' });
        /* the orange slides in an outer group and turns inside it, so its
           turn is always about MID however far it has slid */
        s.slide = G.el('g', {}, g);
        s.orange = G.poly(s.slide, [BL, BR, TL], { tone: 'is-sun' });
        return K.seq([
          function () { return anim(B.growLine(s.diag, 0.6)); },
          function () {
            return Promise.all([anim(B.fadePoly(s.blue, 0.5)), anim(B.fadePoly(s.orange, 0.5)),
                                anim(B.fadeTo([s.para.g, s.diag], 0, 0.5))]);
          },
          function () { return anim(B.slideGroup(s.slide, -50, 30, 0.6)); }
        ]);
      },
      function () {
        return K.say('a15Place', null, function () {
          return Promise.all([
            anim(B.moveGroup(s.slide, { x: 0, y: 0 }, 1.5, 'power2.inOut')),
            anim(B.moveGroup(s.orange.g, { rotation: 180 }, 1.5, 'power2.inOut', MID.x + ' ' + MID.y))
          ]);
        });
      },
      function () { return K.say('a15Match', null, function () { return anim(B.flashGreen([s.orange, s.blue], 1.6)); }); },
      function () { return K.handOver(); },

      /* ---- 16: the area of the orange triangle -------------------------------- */
      function () { return K.clearStage(g); },
      function () {
        s.ghost = G.poly(g, [BL, BR, TR, TL], { cls: 'is-ghost' });
        s.tri = G.poly(g, [TL, BL, BR], { tone: 'is-sun' });
        s.m2 = marksFor(g, [BL, BR], TL, F1, BR, { baseAt: P(230, 327), hAt: P(184, 215), small: true });
        s.cap = plate(770, 56, 'fAreaParaThe', false, true);
        return K.seq([
          function () { return anim(B.showPoly(s.ghost, 0.5)); },
          function () { return anim(B.drawPoly(s.tri, { time: 0.9 })); },
          function () { return s.m2.show(); },
          function () { return anim(B.ruleIn(s.cap.el)); }
        ]);
      },
      function () { return K.say('a16Half', null, function () { return anim(B.partPulse([s.tri.edge], 2)); }); },
      function () {
        return ask(['optBH', 'opt2BH', 'optHalfBH'], 2,
          { 0: 'a16WrongWhole', 1: 'a16WrongDouble' }, 'a16Ask');
      },
      function () { return K.say('a16Right', 'yes', function () { return anim(B.flashGreen([s.tri], 1.4)); }); },
      function () { return K.handOver(); },

      /* ---- 17: the area of the blue triangle ---------------------------------- */
      function () { return K.clearStage(g); },
      function () {
        s.ghost2 = G.poly(g, [BL, BR, TR, TL], { cls: 'is-ghost' });
        s.tri2 = G.poly(g, [TL, TR, BR], { tone: 'is-sky' });
        s.m3 = marksFor(g, [TL, TR], F2, BR, TL, { baseAt: P(330, 61), hAt: P(378, 201), small: true, hAnchor: 'end' });
        /* the blue half's height drops from the top side onto its corner */
        s.m3.sq.parentNode.removeChild(s.m3.sq);
        s.m3.sq = G.square(g, F2, BR, TL, { size: 16 });
        return K.seq([
          function () { return anim(B.showPoly(s.ghost2, 0.5)); },
          function () { return anim(B.drawPoly(s.tri2, { time: 0.9 })); },
          function () { return s.m3.show(); }
        ]);
      },
      function () {
        return ask(['optHalfBH', 'optBH', 'optHalfBplusH'], 0,
          { 1: 'a17WrongNoHalf', 2: 'a17WrongAdd' }, 'a17Ask');
      },
      function () { return K.say('a17Right', 'yes', function () { return anim(B.flashGreen([s.tri2], 1.4)); }); },
      function () { return anim(B.cardOut(Array.prototype.slice.call(K.dom().layer.children))); },
      function () {
        K.dom().layer.textContent = '';
        s.rule2 = plate(760, 190, 'fAreaTri', true);
        return K.seq([
          function () { return anim(B.ruleIn(s.rule2.el)); },
          function () {
            return Promise.all([
              anim(B.glowText([s.rule2.base, s.rule2.height], 2)),
              anim(B.partPulse([s.m3.base, s.m3.h], 2))
            ]);
          }
        ]);
      },
      function () { K.celebrate(); return K.handOver(); }
    ]);
  }

  global.Pages.addSection({
    name: 'area',
    scenes: [{ name: 'area', play: playArea }],
    build: function () { g = document.getElementById('figArea'); },
    parts: function () { return g ? [g] : []; },
    reset: function () { if (g) g.textContent = ''; }
  });
})(window);
