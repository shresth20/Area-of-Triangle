/* ==========================================================================
 * s3-cut.js -- the diagonal cuts the parallelogram into two triangles
 * (storyboard slides 8-12), one scene on the parallelogram of s2-para.js
 *   8   two opposite corners glow
 *   9   the learner joins them: dragged from one to the other, or tapped
 *       one then the other
 *   10  the diagonal draws itself and is named
 *   11  the two halves turn blue and orange; the orange slides apart
 *   12  each half shown with the parallelogram's own base and height
 * ========================================================================== */
(function (global) {
  'use strict';

  var K = global.Pages.kit, G = global.Geo, B = global.Beats, M = global.Motion, Flow = global.Flow, W = global.W;
  var P = G.P;
  function T(k, r) { return global.T(k, r); }
  function anim(a) { return Flow.anim(a); }

  var g = null;
  var SNAP = 44;           /* figure units: how near a glowing point counts */

  /* ---- joining two points ----------------------------------------------------
     Resolves { tries, auto } once a line runs from one glowing point to the
     other. A line let go anywhere else is a wrong try: it is taken back and
     the reason said (o.onWrong(tries), awaited). The hand shows the move if
     nothing happens for a while; Skip joins them for the learner. */
  function joinPoints(a, b, o) {
    var d = K.dom(), svg = d.figure;
    var draft = null, press = null, picked = null, live = true, busy = false, joined = false;
    var tries = 0, touched = false, stopHand = null;

    function toFig(ev) {
      var m = svg.getScreenCTM();
      if (!m) return null;
      var pt = svg.createSVGPoint();
      pt.x = ev.clientX; pt.y = ev.clientY;
      var q = pt.matrixTransform(m.inverse());
      return { x: q.x, y: q.y };
    }
    function toClient(p) {
      var m = svg.getScreenCTM();
      var pt = svg.createSVGPoint();
      pt.x = p.x; pt.y = p.y;
      var q = m ? pt.matrixTransform(m) : pt;
      return { x: q.x, y: q.y };
    }
    function dotAt(p) {
      if (!p) return null;
      if (G.dist(p, a.p) <= SNAP) return a;
      if (G.dist(p, b.p) <= SNAP) return b;
      return null;
    }
    function other(dt) { return dt === a ? b : a; }
    function drawDraft(from, to) {
      if (!draft) draft = G.line(g, from, to, { cls: 'is-draft' });
      draft.setAttribute('d', G.seg(from, to));
    }
    function dropDraft() {
      if (draft && draft.parentNode) draft.parentNode.removeChild(draft);
      draft = null;
    }
    function pick(dt) {
      picked = dt;
      a.g.classList.toggle('is-picked', dt === a);
      b.g.classList.toggle('is-picked', dt === b);
    }
    function moved() {
      touched = true;
      if (stopHand) { stopHand(); stopHand = null; }
    }
    function join(from) {
      joined = true;
      live = false;
      drawDraft(from.p, other(from).p);
      d.gate.dispatchEvent(new MouseEvent('click'));
    }
    function miss() {
      busy = true;
      tries++;
      pick(null);
      dropDraft();
      B.sfx('wrong');
      var said = o && o.onWrong ? o.onWrong(tries) : null;
      K.quiet(Promise.resolve(said).then(function () { busy = false; }, function () { busy = false; }));
    }

    function onDown(ev) {
      if (!live || busy || press) return;
      var dt = ev.currentTarget === a.hit ? a : b;
      if (ev.cancelable) ev.preventDefault();
      moved();
      if (picked && picked !== dt) { join(picked); return; }
      press = { from: dt, id: ev.pointerId, x0: ev.clientX, y0: ev.clientY, far: false };
      try { ev.currentTarget.setPointerCapture(ev.pointerId); } catch (e) {}
    }
    function onMove(ev) {
      if (!press || ev.pointerId !== press.id) return;
      if (Math.abs(ev.clientX - press.x0) + Math.abs(ev.clientY - press.y0) > 6) press.far = true;
      if (!press.far) return;
      var q = toFig(ev);
      if (!q) return;
      var near = dotAt(q);
      drawDraft(press.from.p, near && near !== press.from ? near.p : q);
    }
    function onUp(ev) {
      if (!press || ev.pointerId !== press.id) return;
      var p = press; press = null;
      if (!p.far) {                       /* a tap: this point is picked */
        pick(picked === p.from ? null : p.from);
        return;
      }
      var end = dotAt(toFig(ev));
      if (end && end !== p.from) { join(p.from); return; }
      if (end === p.from) { dropDraft(); return; }
      miss();
    }
    function onCancel(ev) {
      if (press && ev.pointerId === press.id) { press = null; dropDraft(); }
    }

    [a, b].forEach(function (dt) {
      dt.hit.addEventListener('pointerdown', onDown);
      dt.hit.style.touchAction = 'none';
    });
    document.addEventListener('pointermove', onMove);
    document.addEventListener('pointerup', onUp);
    document.addEventListener('pointercancel', onCancel);

    K.quiet(Flow.wait(K.NUDGE_AFTER).then(function () {
      if (live && !touched) stopHand = W.handDrag(function () { return toClient(a.p); }, function () { return toClient(b.p); }, 56);
    }));

    function off() {
      live = false;
      if (stopHand) { stopHand(); stopHand = null; }
      [a, b].forEach(function (dt) { dt.hit.removeEventListener('pointerdown', onDown); });
      document.removeEventListener('pointermove', onMove);
      document.removeEventListener('pointerup', onUp);
      document.removeEventListener('pointercancel', onCancel);
      pick(null);
      dropDraft();
    }
    return Flow.once(d.gate, { auto: true }).then(function () {
      var auto = !joined;
      off();
      return { tries: tries, auto: auto };
    }, function (err) { off(); throw err; });
  }

  function playCut() {
    var s = {};
    var Q = global.PARA;
    var BL = Q.BL, BR = Q.BR, TR = Q.TR, TL = Q.TL, F1 = Q.F1, F2 = Q.F2;
    var mid = G.mid(TL, BR);
    var along = G.unit(G.sub(BR, TL));
    var ang = Math.atan2(along.y, along.x) * 180 / Math.PI;

    return K.seq([
      K.wipeBoard,
      function () {
        K.quiet(K.tag('tagCut'));
        s.para = G.poly(g, [BL, BR, TR, TL], { tone: 'is-violet' });
        return anim(B.showPoly(s.para, 0.5));
      },

      /* ---- 8: two corners glow --------------------------------------------- */
      function () {
        s.dTL = G.corner(g, TL, { r: 9, hit: true, hitR: 40 });
        s.dBR = G.corner(g, BR, { r: 9, hit: true, hitR: 40 });
        return K.say('c8Cut', null, function () {
          return K.seq([
            function () { return Flow.wait(500); },
            function () { return Promise.all([anim(B.dotIn(s.dTL)), anim(B.dotIn(s.dBR))]); },
            function () { B.dotCall(s.dTL); B.dotCall(s.dBR); }
          ]);
        });
      },

      /* ---- 9: join the two glowing points ---------------------------------- */
      function () { return K.say('c9Join'); },
      function () {
        return K.turn(function () {
          return joinPoints(s.dTL, s.dBR, {
            onWrong: function () {
              return K.say('c9Wrong', 'no').then(function () { K.remind('c9Join'); });
            }
          });
        }).then(function (r) { s.join = r; });
      },
      function () {
        s.diag = G.line(g, TL, BR, { cls: 'is-diag' });
        M.set(s.diag, { opacity: 1 });
        if (!s.join.auto) K.burstAt(mid.x, mid.y - 10);
        return K.say('c9Right', 'yes');
      },
      function () { return Flow.wait(K.BEAT); },

      /* ---- 10: the diagonal ------------------------------------------------- */
      function () {
        var at = G.add(mid, G.mul(G.perp(along), -24));
        s.diagLbl = G.label(g, T('lblDiagonal'), at, { cls: 'is-diag', rotate: ang });
        var corners = K.onPhrase('c10Diag', 'opposite corners', function () {
          B.dotStill(s.dTL); B.dotStill(s.dBR);
          return K.seq([
            function () { return anim(B.markPulse([s.dTL.core, s.dBR.core], 1)); },
            function () { return Promise.all([anim(B.dotOut(s.dTL)), anim(B.dotOut(s.dBR))]); }
          ]);
        });
        s.dTL.core.at = TL; s.dBR.core.at = BR;
        return K.say('c10Diag', null, function () {
          return K.seq([
            function () { M.set(s.diag, { opacity: 0 }); return anim(B.growLine(s.diag, 0.9)); },
            function () { return anim(B.labelsIn([s.diagLbl])); }
          ]);
        }).then(function () { return corners; });
      },
      function () { return K.handOver(); },

      /* ---- 11: two triangles ------------------------------------------------ */
      function () {
        s.blue = G.poly(g, [TL, TR, BR], { tone: 'is-sky' });
        s.orange = G.poly(g, [BL, BR, TL], { tone: 'is-sun' });
        return K.say('c11Two', null, function () {
          return K.seq([
            function () {
              return Promise.all([
                anim(B.fadePoly(s.blue, 0.6)),
                anim(B.fadePoly(s.orange, 0.6)),
                anim(B.fadeTo([s.para.g, s.diag, s.diagLbl], 0, 0.6))
              ]);
            },
            function () { return Flow.wait(K.SHORT); },
            function () { return anim(B.slideGroup(s.orange.g, -60, 40, 0.9)); }
          ]);
        });
      },
      function () { return K.handOver(); },

      /* ---- 12: the same base and the same height ---------------------------- */
      function () {
        var b = s.blue.g, o = s.orange.g;
        s.bBase = G.line(b, TL, TR, { cls: 'is-base' });
        s.bBaseLbl = G.label(b, T('lblBase'), P(540, 37), { cls: 'is-base' });
        s.bH = G.line(b, F2, BR, { cls: 'is-height' });
        s.bSq = G.square(b, F2, BR, TL, { size: 18 });
        s.bHLbl = G.label(b, T('lblHeight'), P(570, 175), { cls: 'is-height is-small', anchor: 'end' });
        s.bHAr = G.arrow(b, P(576, 175), P(600, 175), { cls: 'is-height' });
        s.oBase = G.line(o, BL, BR, { cls: 'is-base' });
        s.oBaseLbl = G.label(o, T('lblBase'), P(420, 343), { cls: 'is-base' });
        s.oH = G.line(o, TL, F1, { cls: 'is-height' });
        s.oSq = G.square(o, F1, BR, TL, { size: 18 });
        s.oHLbl = G.label(o, T('lblHeight'), P(362, 215), { cls: 'is-height is-small', anchor: 'start' });
        return K.say('c12Same', null, function () {
          return K.seq([
            function () { return anim(B.growLine(s.bBase, 0.6)); },
            function () { return anim(B.labelsIn([s.bBaseLbl])); },
            function () { return anim(B.drawDotted(s.bH, 0.6)); },
            function () { return anim(B.squareIn(s.bSq)); },
            function () { return anim(B.tagLabel(s.bHLbl, s.bHAr, { x: -20, y: 0 })); },
            function () { return anim(B.growLine(s.oBase, 0.6)); },
            function () { return anim(B.labelsIn([s.oBaseLbl])); },
            function () { return anim(B.drawDotted(s.oH, 0.6)); },
            function () { return anim(B.squareIn(s.oSq)); },
            function () { return anim(B.labelsIn([s.oHLbl])); }
          ]);
        });
      },
      function () { return K.handOver(); }
    ]);
  }

  global.Pages.addSection({
    name: 'cut',
    scenes: [{ name: 'diagonal', play: playCut }],
    build: function () { g = document.getElementById('figCut'); },
    parts: function () { return g ? [g] : []; },
    reset: function () { if (g) g.textContent = ''; }
  });
})(window);
