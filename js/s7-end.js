/* ==========================================================================
 * s7-end.js -- the end: the rule once more, and Play again
 * (no storyboard slide: a close written for the lesson -- see the notes
 * for the content team)
 * ========================================================================== */
(function (global) {
  'use strict';

  var K = global.Pages.kit, G = global.Geo, B = global.Beats, M = global.Motion, Flow = global.Flow;
  var P = G.P;
  function T(k, r) { return global.T(k, r); }
  function anim(a) { return Flow.anim(a); }

  var g = null;

  function playEnd() {
    var s = {};
    var A = P(270, 60), L = P(100, 310), R = P(470, 310), F = P(270, 310);
    return K.seq([
      K.wipeBoard,
      function () {
        K.quiet(K.tag('tagDone'));
        s.tri = G.poly(g, [A, L, R], { tone: 'is-sky' });
        s.base = G.line(g, L, R, { cls: 'is-base' });
        s.h = G.line(g, A, F, { cls: 'is-height' });
        s.sq = G.square(g, F, R, A, { size: 18 });
        s.bl = G.label(g, T('lblBase'), P(285, 344), { cls: 'is-base' });
        s.hl = G.label(g, T('lblHeight'), P(284, 200), { cls: 'is-height is-small', anchor: 'start' });
        return K.seq([
          function () { return anim(B.drawPoly(s.tri, { time: 1.1 })); },
          function () { return Promise.all([anim(B.growLine(s.base, 0.5)), anim(B.drawDotted(s.h, 0.5))]); },
          function () { return Promise.all([anim(B.squareIn(s.sq)), anim(B.labelsIn([s.bl, s.hl], 0.12))]); }
        ]);
      },
      function () {
        s.plate = K.piece('formula formula--card', 745, 190);
        var name = K.h('span', 'formula__name', s.plate);
        name.textContent = T('fAreaTri');
        var rule = K.h('span', 'formula__rule', s.plate);
        rule.innerHTML = K.ruleHtml('fRuleHalfBH');
        s.fb = rule.querySelector('.f-base');
        s.fh = rule.querySelector('.f-height');
        return anim(B.ruleIn(s.plate));
      },
      function () {
        K.celebrate();
        return K.say('endWell', 'yes', function () { return anim(B.flashGreen([s.tri], 1.4)); });
      },
      function () {
        return K.say('endRule', null, function () {
          return Promise.all([anim(B.glowText([s.fb, s.fh], 2)), anim(B.partPulse([s.base, s.h], 2))]);
        });
      },
      function () {
        K.lessonOver();
        var d = K.dom();
        d.endActions.removeAttribute('hidden');
        M.button3d(d.replayBtn, { edge: 5 });
        return anim(B.controlIn(d.replayBtn));
      }
    ]);
  }

  global.Pages.addSection({
    name: 'end',
    scenes: [{ name: 'end', play: playEnd }],
    build: function () { g = document.getElementById('figEnd'); },
    parts: function () { return g ? [g] : []; },
    reset: function () { if (g) g.textContent = ''; }
  });
})(window);
