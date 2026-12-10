/* scene.js -- the 8.5-second parallax film, drawn on a 1920x1080 canvas.
 *
 *   var scene = Scene.build(images);   images: { spriteName: HTMLImageElement }
 *   scene.render(ctx, t);              draws the frame at t seconds (0..duration)
 *   scene.renderWelcome(ctx, t, a);    the welcome screen at t seconds, drawn at opacity a
 *   scene.viewFor(aspect);             canvas size {w, h} for a window of that shape
 *
 * The film is composed in a 1920x1080 frame. A canvas of another landscape
 * shape (MIN_ASPECT..MAX_ASPECT) keeps that frame centred and shows more of
 * the scene around it, so the picture fills the window with no black bars
 * and the board is never cropped. Export uses the plain 1920x1080 frame.
 *   scene.destroy();                   kills the timeline
 *
 * Playback and export sample the same camera path and paused GSAP timeline.
 * Layout coordinates are the projected positions at the origin. The camera
 * travels between planes, changing their positions and apparent sizes according
 * to distance. The runway and board are at depth 1, and foreground clouds can
 * pass behind us.
 */
var Scene = (function () {
  'use strict';

  var W = 1920, H = 1080;
  var MIN_ASPECT = 4 / 3, MAX_ASPECT = 2.2;   /* the scenery covers any canvas between */
  var FPS = 30, FRAMES = 255;           /* 255 frames = 8.5 s; the last frame is the board, held */
  var DURATION = FRAMES / FPS;

  var DEPTH = {
    sky: 14, skyline: 3.6, traffic: 2.8, towers: 1.28, cloudsBlue: 1.75,
    domes: 1.45, board: 1, ground: 0.86, cars: 1.13
  };
  /* the point the camera flies toward: the board's centre */
  var FOCUS = { x: 960, y: 540 };

  /* The glass board floating above the runway, at depth 1, in px at that
     depth: exactly 16:9, translucent, with a thin white border at 0.7
     opacity. It sits on the camera axis, so it stays centred. At the end of
     the push it fills BOARD_END_FILL of the frame width: 1728 x 972 on
     screen, from (96, 54) -- the space the teaching content uses. */
  var BOARD = { x: 960, y: 540, w: 445, h: 445 * 9 / 16, radius: 12 };
  var BOARD_END_FILL = 0.9;
  var BOARD_BORDER = 3;                 /* px on screen, whatever the zoom */
  /* the runway, its far edge just below the board */
  var BASE = { y: 679, s: 0.345 };
  var GRADE_ALPHA = 0.19;               /* strength of the violet tint at full grade */

  /* The camera never pans, tilts or rolls: it only travels straight forward
     along the axis through the board's centre, so the board stays centred and
     every plane grows about it. The zoom runs at one constant rate: the board
     grows by the same factor every second (about 1.23x), so the push never
     seems to speed up or slow down. That means the camera's distance to the
     board shrinks exponentially. Over the last CAM_LAND seconds the rate eases
     smoothly to zero, so the camera settles on the board instead of stopping
     dead, and the film holds there. */
  var CAM_START_DISTANCE = 1.24;         /* to the board plane, at the first frame */
  var CAM_END_DISTANCE = BOARD.w / (BOARD_END_FILL * W);   /* board plane at 3.88x */
  var CAM_LAND = 1.8;                    /* s of settling at the end */
  var CAM_RATE = Math.log(CAM_START_DISTANCE / CAM_END_DISTANCE) / (DURATION - CAM_LAND / 2);

  var COLOR = {
    skyLow: '#0196fc',                  /* bottom row of the sky art */
    floor: '#231f8a',
    farGround: '#1a2484',               /* ground under the far skyline */
    gradeTint: '#6a30e0',               /* the film drifts from cyan to violet */
    boardTop: 'rgba(160, 168, 255, 0.44)',     /* frosted glass, lighter at the top */
    boardBottom: 'rgba(112, 98, 232, 0.52)',
    boardBorder: 'rgba(255, 255, 255, 1)',
    boardGlow: 'rgba(190, 200, 255, 0.22)',
    jetOuter: ['rgba(255, 196, 70, 0.95)', 'rgba(255, 110, 40, 0.8)', 'rgba(255, 60, 110, 0)'],
    jetCore: ['rgba(255, 255, 235, 1)', 'rgba(255, 226, 110, 0.85)', 'rgba(255, 170, 60, 0)'],
    jetGlow: 'rgba(255, 150, 60, 0.32)',
    streakGlow: 'rgba(120, 238, 255, ',
    streakCore: 'rgba(255, 255, 255, '
  };

  /* ---------- layout (world coordinates) ---------- */
  var SKY = { x: -370, y: -380, s: 1.55 };
  var SKYLINES = [
    { x: -260, y: -50, s: 1.18 },
    { x: 1760, y: -30, s: 1.12 }
  ];
  var TOWERS = [
    { n: 'towerSpire', x: 1150, bottom: 705, s: 0.62, depth: 1.83 },
    { n: 'towerBlock', x: 210, bottom: 730, s: 0.69, depth: 1.48 },
    { n: 'towerBlock', x: 1880, bottom: 760, s: 0.82, depth: DEPTH.towers },
    { n: 'towerSpire', x: -340, bottom: 775, s: 0.84, depth: 0.9 },
    { n: 'towerBlock', x: 1480, bottom: 780, s: 0.95, depth: 0.83 }
  ];
  var CLOUDS_BLUE = [
    { x: -360, y: 395, s: 1.02 },
    { x: 1510, y: 420, s: 0.96 },
    { x: 3380, y: 390, s: 1.0 }
  ];
  var DOMES = [
    { x: -230, y: 390, s: 0.9 },
    { x: 1250, y: 405, s: 0.88 },
    { x: 2710, y: 390, s: 0.92 }
  ];
  var FLOOR_Y = 610;
  var GROUND = [
    { n: 'groundLong', x: -180, y: 825, s: 0.74 },
    { n: 'groundDome', x: 315, y: 667, s: 0.84 },
    { n: 'groundHill', x: 1100, y: 905, s: 0.9 },
    { n: 'groundArch', x: 1430, y: 790, s: 0.82 },
    { n: 'groundDome', x: 1300, y: 670, s: 0.84 }
  ];
  /* Farther banks first, so near clouds can sweep across their silhouettes.
     Clouds never fade. Each one drifts out of the picture at a steady speed
     (drift: px per second at its own depth) while the camera's push spreads
     it outward too, and it is only dropped once it is wholly outside the
     frame. Left pieces go left, right pieces go right, low ones sink; nearer
     pieces drift faster, as parallax would have it. The near banks hold the
     opening closed until from: seconds, then ease up to their speed over
     DRIFT_RAMP and keep it. The centre opens at about 1.6 s and the last
     cloud leaves at about 3.5 s. */
  var CLOUD_PIECES = [
    { n: 'puffBlueBig',   x:  -240, y:  499, s: 2.0 , depth: 0.74, flip: true, drift: [-113,  22] },
    { n: 'puffBlueBig',   x:  1170, y:  472, s: 1.9 , depth: 0.67, drift: [ 113,  22] },
    { n: 'puffBlueSmall', x:   400, y:  560, s: 1.5 , depth: 0.61, drift: [ -96,  17] },
    { n: 'puffMid',       x:  1250, y:  550, s: 1.16, depth: 0.58, flip: true, drift: [  96,  17] },
    { n: 'puffBlueBig',   x:  -100, y:  702, s: 1.7 , depth: 0.52, drift: [ -95,  48] },
    { n: 'puffBlueBig',   x:  1090, y:  680, s: 1.85, depth: 0.48, flip: true, drift: [  95,  48] },
    { n: 'puffMid',       x:  1250, y:  746, s: 1.02, depth: 0.41, drift: [ 138,  86] },
    { n: 'puffBlueSmall', x:   375, y:  747, s: 1.25, depth: 0.39, drift: [-138,  86] },
    { n: 'puffBig',       x:   800, y:  781, s: 0.95, depth: 0.34, drift: [   0, 138], from: 0.4 },
    { n: 'puffSmall',     x:   580, y:  735, s: 1.1 , depth: 0.31, drift: [-162, 108], from: 0.4 },
    { n: 'cloudsLight',   x:  -950, y:  940, s: 1.3 , depth: 0.30, drift: [   0, 100], from: 0.3 },
    { n: 'cloudsLight',   x:   310, y:  965, s: 1.3 , depth: 0.30, flip: true, drift: [   0, 100], from: 0.3 },
    { n: 'puffDots',      x:   490, y:  613, s: 0.95, depth: 0.28, drift: [-188,  54], from: 0.4 },
    { n: 'cloudsLight',   x: -1120, y:  400, s: 1.14, depth: 0.24, drift: [-592,   0], from: 0.5 },
    { n: 'cloudsLight',   x:   680, y:  400, s: 1.28, depth: 0.22, flip: true, drift: [ 592,   0], from: 0.5 },
    { n: 'puffBig',       x:  1580, y: -300, s: 2.9 , depth: 0.21, flip: true, drift: [ 383,   0], from: 0.4 },
    { n: 'puffBig',       x: -1550, y: -400, s: 3.0 , depth: 0.20, drift: [-418,   0], from: 0.6 },
    { n: 'puffBig',       x: -1070, y: -360, s: 2.62, depth: 0.19, drift: [-418,   0], from: 0.6 },
    { n: 'puffBig',       x:   980, y: -455, s: 2.85, depth: 0.18, flip: true, drift: [ 418,   0], from: 0.6 }
  ];
  var DRIFT_RAMP = 0.6;                  /* s to reach full drift speed */

  /* The ship does not dive. It flies level, in a straight line at a steady
     speed, away into the city at a fixed depth; the camera's push carries it
     down and out of the frame, as in the reference. Its line is set by where
     it shows on screen (centre, px) at two moments. */
  var SHIP = {
    depth: 0.24,
    size: 0.23,                          /* on-screen scale at the first moment */
    from: { t: 0,    x: 560, y: 415 },
    to:   { t: 1.25, x: 820, y: 830 }
  };
  var SHIP_END = 2.0;                    /* long gone by then; stop drawing */
  var STREAK_STEPS = 10;                 /* exhaust glow behind each engine */
  var STREAK_LENGTH = 0.5;               /* in ship widths */

  /* Three craft with light trails cross the upper sky, alternating
     direction, each only once. Every one flies in from beyond one edge of the frame and out
     past the other at a steady speed; none appears or fades mid-sky. start
     and end are when it is just outside the frame (the first is already on
     its way at the first frame); y is its height and s its trail scale, in
     px at the traffic depth. All are gone before the film stops on the board. */
  var FLIGHTS = [
    { start: -1.2, end: 4.0, right: true,  y: 150, s: 0.62 },
    { start:  0.6, end: 6.0, right: false, y: 262, s: 0.5 },
    { start:  2.4, end: 7.5, right: true,  y: 192, s: 0.56 }
  ];
  var DRONE_S = 0.16;                    /* craft size, as a share of its sprite */
  var EDGE_MARGIN = 30;                  /* px beyond the frame edge where flights begin and end */
  var WIDEST_EXTRA = (H * MAX_ASPECT - W) / 2;   /* scenery shown beside the frame on the widest canvas */

  /* The welcome screen: the welcome art filling the canvas, kept alive by
     one craft crossing the sky and one hover car crossing below the title
     at a time, on a loop of WELCOME_LOOP seconds. Each enters and leaves
     beyond the edges at a steady speed. y is in px of a 1080-high canvas. */
  var WELCOME_LOOP = 9;
  /* the title and play button, placed as in the reference welcome screen
     (1920x1080 frame px): the centre of each, and its scale */
  var WELCOME_TITLE = { x: 960, y: 390, s: 0.73, cx: 889, cy: 446 };   /* cx, cy: art centre, sprite px */
  var WELCOME_BUTTON = { x: 956, y: 708, d: 265 };                     /* d: diameter */
  var BUTTON_PULSE = 0.035, BUTTON_PERIOD = 1.6;                       /* gentle breathing */
  var WELCOME_FLIGHTS = [
    { start: 0.5, end: 6.0, right: true,  y: 200, s: 0.6 },
    { start: 5.0, end: 10.4, right: false, y: 120, s: 0.5 }
  ];
  var WELCOME_CARS = [
    { start: 1.5, end: 7.5, right: false, y: 905, s: 0.32 },
    { start: 6.5, end: 12.5, right: true, y: 955, s: 0.36 }
  ];

  /* two hover cars below the runway, one each way: start times and crossing time */
  var CAR_STARTS = [1.2, 2.3];
  var CAR_LIFE = 3.2;
  /* A flame shoots straight out of the back of each car, from between its
     exhaust vents (the sprite's rear point, measured by tools/cut_sprites.py).
     Just fire, no nozzle; it flickers. */
  var JET_LENGTH = 0.42;                 /* flame length, in car widths */
  var JET_WIDTH = 1.15;                  /* flame half-height, in vent half-heights */

  /* ---------- helpers ---------- */
  function clamp01(v) { return v < 0 ? 0 : v > 1 ? 1 : v; }
  function lerp(a, b, p) { return a + (b - a) * p; }
  function hash(k) { var s = Math.sin(k * 12.9898 + 78.233) * 43758.5453; return s - Math.floor(s); }

  /* Seconds' worth of drift covered by time t, for a cloud that starts at
     t0: its speed rises smoothly from 0 to full over DRIFT_RAMP, then holds.
     (The integral of a smoothstep, so the start has no jolt.) */
  function drifted(t, t0) {
    if (t <= t0) return 0;
    var u = (t - t0) / DRIFT_RAMP;
    if (u < 1) return DRIFT_RAMP * (u * u * u - u * u * u * u / 2);
    return DRIFT_RAMP * 0.5 + (t - t0 - DRIFT_RAMP);
  }

  /* How far the zoom has gone by time t, as log magnification: a straight
     line, then over CAM_LAND its slope falls smoothly to zero (the speed
     follows 1 - smoothstep, so there is no jolt going in or coming to rest). */
  function zoomed(t) {
    var landAt = DURATION - CAM_LAND;
    if (t <= landAt) return CAM_RATE * t;
    var u = Math.min(1, (t - landAt) / CAM_LAND);
    return CAM_RATE * (landAt + CAM_LAND * (u - u * u * u + u * u * u * u / 2));
  }

  /* the camera's forward position; the board plane is at depth 1 */
  function cameraAt(t) {
    return DEPTH.board - CAM_START_DISTANCE * Math.exp(-zoomed(t));
  }

  /* how much a plane at this depth is magnified at film time t */
  function magnification(depth, t) { return depth / (depth - cameraAt(t)); }

  /* the ship's world line, from its two on-screen marks */
  function shipWorld(mark) {
    var k = magnification(SHIP.depth, mark.t);
    return { x: FOCUS.x + (mark.x - FOCUS.x) / k, y: FOCUS.y + (mark.y - FOCUS.y) / k };
  }
  var SHIP_A = shipWorld(SHIP.from), SHIP_B = shipWorld(SHIP.to);
  var SHIP_VX = (SHIP_B.x - SHIP_A.x) / (SHIP.to.t - SHIP.from.t);
  var SHIP_VY = (SHIP_B.y - SHIP_A.y) / (SHIP.to.t - SHIP.from.t);
  var SHIP_SCALE = SHIP.size / magnification(SHIP.depth, SHIP.from.t);

  function build(images) {
    var M = window.SPRITES;
    var st = { grade: 0, board: 0 };
    var tl = gsap.timeline({ paused: true });
    tl.fromTo(st, { grade: 0 }, { grade: 1, duration: 3.45, ease: 'sine.inOut' }, 0.15)
      .fromTo(st, { board: 0 }, { board: 1, duration: 0.55, ease: 'back.out(1.6)' }, 2.95);
    tl.seek(0);

    var base = { x: FOCUS.x - (M.baseBoard.top[0] + M.baseBoard.top[1]) / 2 * BASE.s, y: BASE.y };

    /* ---------- drawing ---------- */
    var ctx, cameraZ;
    var OX = 0, OY = 0;        /* where the 1920x1080 frame sits in the canvas */

    /* a plane at this depth, scaled about the focus by how close the camera is */
    function layer(depth) {
      var k = depth / (depth - cameraZ);
      ctx.setTransform(k, 0, 0, k, OX + FOCUS.x * (1 - k), OY + FOCUS.y * (1 - k));
    }

    /* draw a sprite with its top-left at (x, y), scaled by s; flip mirrors it */
    function sprite(name, x, y, s, flip) {
      var img = images[name], w = M[name].w * s, h = M[name].h * s;
      if (flip) {
        ctx.save();
        ctx.translate(x + w, y);
        ctx.scale(-1, 1);
        ctx.drawImage(img, 0, 0, w, h);
        ctx.restore();
      } else {
        ctx.drawImage(img, x, y, w, h);
      }
    }

    function drawSky() {
      layer(DEPTH.sky);
      var w = M.sky.w * SKY.s, h = M.sky.h * SKY.s;
      ctx.fillStyle = COLOR.skyLow;
      ctx.fillRect(-3000, SKY.y + h - 2, W + 6000, 4000);
      ctx.drawImage(images.sky, SKY.x, SKY.y, w, h);
    }

    /* Each flight is a straight line at a steady speed in the traffic plane.
       Its two ends are placed so that the whole craft and trail are just
       outside the frame at its start and end times, at the zoom of those
       moments. x is where the craft meets its trail. */
    var flights = FLIGHTS.map(function (f) {
      var tw = M.trail.w * f.s, th = M.trail.h * f.s;
      var dn = f.right ? 'droneRight' : 'droneLeft';
      var dw = M[dn].w * DRONE_S, dh = M[dn].h * DRONE_S;
      var k0 = magnification(DEPTH.traffic, f.start), k1 = magnification(DEPTH.traffic, f.end);
      var leftEdge = function (k) { return FOCUS.x + (-WIDEST_EXTRA - EDGE_MARGIN - FOCUS.x) / k; };
      var rightEdge = function (k) { return FOCUS.x + (W + WIDEST_EXTRA + EDGE_MARGIN - FOCUS.x) / k; };
      var x0, x1;
      if (f.right) {                       /* trail behind (left), craft in front */
        x0 = leftEdge(k0) - 0.72 * dw;
        x1 = rightEdge(k1) + tw;
      } else {                             /* trail behind (right), craft in front */
        x0 = rightEdge(k0) + 0.72 * dw;
        x1 = leftEdge(k1) - tw;
      }
      return { f: f, x0: x0, x1: x1, tw: tw, th: th, dn: dn, dw: dw, dh: dh };
    });

    function drawTraffic(t) {
      layer(DEPTH.traffic);
      flights.forEach(function (fl) {
        var f = fl.f;
        if (t <= f.start || t >= f.end) return;
        var x = lerp(fl.x0, fl.x1, (t - f.start) / (f.end - f.start));
        ctx.save();
        ctx.translate(x, f.y);
        if (f.right) ctx.scale(-1, 1);
        /* the trail's rounded bright end leads, right behind the craft */
        ctx.drawImage(images.trail, 0, -fl.th / 2, fl.tw, fl.th);
        ctx.drawImage(images[fl.dn], -fl.dw * 0.72, -fl.dh * 0.55, fl.dw, fl.dh);
        ctx.restore();
      });
    }

    function drawBase() {
      layer(DEPTH.board);
      sprite('baseBoard', base.x, base.y, BASE.s);
    }

    function roundRect(x, y, w, h, r) {
      ctx.beginPath();
      ctx.moveTo(x + r, y);
      ctx.arcTo(x + w, y, x + w, y + h, r);
      ctx.arcTo(x + w, y + h, x, y + h, r);
      ctx.arcTo(x, y + h, x, y, r);
      ctx.arcTo(x, y, x + w, y, r);
      ctx.closePath();
    }

    /* The board switches on: it grows from 90% with a slight overshoot as it
       fades in. Drawn in screen space so the border stays a crisp thin line. */
    /* the board as last drawn (frame px + opacity), for the page layer that
       traces its crisp rim and art on top; null when it is not on screen */
    var lastBoard = null;
    var htmlRim = true;        /* the page draws the rim; the export draws its own */
    function drawBoard() {
      lastBoard = null;
      if (st.board <= 0.001) return;
      var k = DEPTH.board / (DEPTH.board - cameraZ);
      var grow = 0.9 + 0.1 * st.board;
      var w = BOARD.w * k * grow, h = BOARD.h * k * grow, r = BOARD.radius * k * grow;
      var cx = FOCUS.x + k * (BOARD.x - FOCUS.x), cy = FOCUS.y + k * (BOARD.y - FOCUS.y);
      var x = cx - w / 2, y = cy - h / 2;
      lastBoard = { x: x, y: y, w: w, h: h, a: clamp01(st.board) };
      ctx.setTransform(1, 0, 0, 1, OX, OY);
      ctx.globalAlpha = clamp01(st.board);
      /* the one and only board: the same blue-to-indigo glass the lesson
         is taught on (no second board is laid over it any more) */
      var fill = ctx.createLinearGradient(x, y, x + w, y + h);
      fill.addColorStop(0, 'rgba(50, 104, 236, 0.7)');     /* see-through: the city */
      fill.addColorStop(0.46, 'rgba(56, 70, 218, 0.7)');   /* shows behind at 30%   */
      fill.addColorStop(1, 'rgba(80, 46, 186, 0.7)');
      roundRect(x, y, w, h, r);
      ctx.fillStyle = fill;
      ctx.fill();
      if (!htmlRim) {
        ctx.strokeStyle = COLOR.boardGlow;
        ctx.lineWidth = BOARD_BORDER * 3;
        ctx.stroke();
        ctx.strokeStyle = COLOR.boardBorder;
        ctx.lineWidth = BOARD_BORDER;
        ctx.stroke();
      }
      ctx.globalAlpha = 1;
    }

    function drawClouds(t) {
      CLOUD_PIECES.forEach(function (c) {
        var distance = c.depth - cameraZ;
        if (distance <= 0) return;
        var k = c.depth / distance;
        var d = drifted(t, c.from || 0);
        var x = c.x + c.drift[0] * d, y = c.y + c.drift[1] * d;
        var w = M[c.n].w * c.s, h = M[c.n].h * c.s;
        /* wholly outside the frame: gone, so skip it */
        if (FOCUS.x + k * (x + w - FOCUS.x) <= -OX || FOCUS.x + k * (x - FOCUS.x) >= W + OX ||
            FOCUS.y + k * (y + h - FOCUS.y) <= -OY || FOCUS.y + k * (y - FOCUS.y) >= H + OY) return;
        layer(c.depth);
        sprite(c.n, x, y, c.s, c.flip);
      });
    }

    /* on screen: the world point seen through the camera at time t */
    function shipAt(t) {
      var k = magnification(SHIP.depth, t), dt = t - SHIP.from.t;
      var wx = SHIP_A.x + SHIP_VX * dt, wy = SHIP_A.y + SHIP_VY * dt;
      return { x: FOCUS.x + k * (wx - FOCUS.x), y: FOCUS.y + k * (wy - FOCUS.y), s: SHIP_SCALE * k };
    }

    /* a tapered ribbon through points, widest at the first */
    function ribbon(pts, width, color) {
      if (pts.length < 2) return;
      var left = [], right = [];
      for (var i = 0; i < pts.length; i++) {
        var a = pts[Math.max(0, i - 1)], b = pts[Math.min(pts.length - 1, i + 1)];
        var dx = b[0] - a[0], dy = b[1] - a[1], len = Math.hypot(dx, dy) || 1;
        var nx = -dy / len, ny = dx / len;
        var wv = width * (1 - i / (pts.length - 1));
        left.push([pts[i][0] + nx * wv, pts[i][1] + ny * wv]);
        right.push([pts[i][0] - nx * wv, pts[i][1] - ny * wv]);
      }
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.arc(pts[0][0], pts[0][1], width, 0, Math.PI * 2);
      ctx.moveTo(left[0][0], left[0][1]);
      for (i = 1; i < left.length; i++) ctx.lineTo(left[i][0], left[i][1]);
      for (i = right.length - 1; i >= 0; i--) ctx.lineTo(right[i][0], right[i][1]);
      ctx.closePath();
      ctx.fill();
    }

    function drawShip(t) {
      /* stop once it has left, and never once the camera reaches its depth */
      if (t < 0 || t > SHIP_END || SHIP.depth - cameraZ < 0.02) return;
      var sh = shipAt(t);
      var w = M.ship.w * sh.s, h = M.ship.h * sh.s;
      if (sh.y - h / 2 > H + OY || sh.x - w / 2 > W + OX) return;
      ctx.setTransform(1, 0, 0, 1, OX + sh.x - w / 2, OY + sh.y - h / 2);
      /* headlight streak: a tapered white-cyan glow straight back from each
         engine, flickering slightly */
      var length = w * STREAK_LENGTH * (0.94 + 0.06 * Math.sin(t * 47));
      M.ship.engines.forEach(function (eng) {
        var ex = eng.x * sh.s, ey = eng.y * sh.s, pts = [];
        for (var k = 0; k <= STREAK_STEPS; k++) pts.push([ex - length * k / STREAK_STEPS, ey]);
        var r = eng.ry * sh.s;
        ribbon(pts, r * 1.15, COLOR.streakGlow + '0.45)');
        ribbon(pts, r * 0.62, COLOR.streakCore + '0.9)');
      });
      ctx.drawImage(images.ship, 0, 0, w, h);
    }

    /* one teardrop flame from (0, 0) along +y: hw is half its width at the
       root, len its length, lean how far its tip drifts sideways */
    function flame(hw, len, lean, stops) {
      var g = ctx.createLinearGradient(0, 0, 0, len);
      g.addColorStop(0, stops[0]);
      g.addColorStop(0.45, stops[1]);
      g.addColorStop(1, stops[2]);
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.moveTo(-hw, 0);
      ctx.bezierCurveTo(-hw, len * 0.45, lean - hw * 0.22, len * 0.8, lean, len);
      ctx.bezierCurveTo(lean + hw * 0.22, len * 0.8, hw, len * 0.45, hw, 0);
      ctx.closePath();
      ctx.fill();
    }

    /* the jet out of a car's back: a soft glow, the orange flame, a hot
       white core. Its root starts just inside the body and the car is drawn
       over it, so the fire seems to come out of the car itself. */
    function drawJet(name, x, y, s, dir, t, i) {
      var rear = M[name].rear, w = M[name].w * s;
      var flick = 1 + 0.1 * Math.sin(t * 31 + i * 2.1) + 0.06 * Math.sin(t * 57 + i * 4.3);
      var len = w * JET_LENGTH * flick, hw = rear.ry * s * JET_WIDTH;
      var lean = hw * 0.12 * Math.sin(t * 17 + i);
      ctx.save();
      ctx.translate(x + (rear.x + dir * 6) * s, y + rear.y * s);
      if (dir > 0) ctx.scale(-1, 1);     /* a car going right fires to the left */
      ctx.rotate(-Math.PI / 2);          /* the flame's axis now points backward */
      var glow = ctx.createRadialGradient(0, hw * 0.6, 0, 0, hw * 0.6, hw * 1.8);
      glow.addColorStop(0, COLOR.jetGlow);
      glow.addColorStop(1, 'rgba(255, 150, 60, 0)');
      ctx.fillStyle = glow;
      ctx.fillRect(-hw * 1.8, hw * 0.6 - hw * 1.8, hw * 3.6, hw * 3.6);
      flame(hw, len, lean, COLOR.jetOuter);
      flame(hw * 0.48, len * 0.62, lean * 0.62, COLOR.jetCore);
      ctx.restore();
    }

    /* progress through a looping flight, from 0 at its start (>= 1: not on screen) */
    function loopP(t, f) {
      if (t < f.start) return 1;           /* not yet: nothing wraps in before its first run */
      var lt = ((t - f.start) % WELCOME_LOOP + WELCOME_LOOP) % WELCOME_LOOP;
      return lt / (f.end - f.start);
    }

    function renderWelcome(context, t, alpha) {
      ctx = context;
      var cw = ctx.canvas.width, ch = ctx.canvas.height;
      var iw = M.welcomeBg.w, ih = M.welcomeBg.h;
      var k = Math.max(cw / iw, ch / ih);           /* cover the canvas */
      var ox = (cw - W) / 2, oy = (ch - H) / 2;     /* the 1920x1080 frame, centred */
      var u = 1;
      ctx.save();
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.globalAlpha = alpha === undefined ? 1 : alpha;
      ctx.globalCompositeOperation = 'source-over';
      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = 'medium';
      ctx.drawImage(images.welcomeBg, (cw - iw * k) / 2, (ch - ih * k) / 2, iw * k, ih * k);
      ctx.translate(ox, oy);
      WELCOME_FLIGHTS.forEach(function (f) {
        var p = loopP(t, f);
        if (p >= 1) return;
        var tw = M.trail.w * f.s * u, th = M.trail.h * f.s * u;
        var dn = f.right ? 'droneRight' : 'droneLeft';
        var dw = M[dn].w * DRONE_S * u, dh = M[dn].h * DRONE_S * u;
        var x = f.right ? lerp(-ox - dw - EDGE_MARGIN, W + ox + tw + EDGE_MARGIN, p)
                        : lerp(W + ox + dw + EDGE_MARGIN, -ox - tw - EDGE_MARGIN, p);
        ctx.save();
        ctx.translate(x, f.y * u);
        if (f.right) ctx.scale(-1, 1);
        ctx.drawImage(images.trail, 0, -th / 2, tw, th);
        ctx.drawImage(images[dn], -dw * 0.72, -dh * 0.55, dw, dh);
        ctx.restore();
      });
      drawWelcomeTitle(t);
      WELCOME_CARS.forEach(function (c, i) {
        var p = loopP(t, c);
        if (p >= 1) return;
        var name = c.right ? 'carRight' : 'carLeft', s = c.s * u;
        var w = M[name].w * s, jet = w * JET_LENGTH * 1.2;
        var x = c.right ? lerp(-ox - w - jet, W + ox + jet, p) : lerp(W + ox + jet, -ox - w - jet, p);
        var y = c.y * u - M[name].h * s / 2 + Math.sin((t + i) * Math.PI * 2 * 0.9) * 6 * u;
        drawJet(name, x, y, s, c.right ? 1 : -1, t, i);
        sprite(name, x, y, s);
      });
      ctx.restore();
    }

    /* the title and play button, over the sky crafts and under the cars */
    function drawWelcomeTitle(t) {
      var T = WELCOME_TITLE, ts = T.s;
      ctx.drawImage(images.welcomeTitle, T.x - T.cx * ts, T.y - T.cy * ts,
                    M.welcomeTitle.w * ts, M.welcomeTitle.h * ts);
      var B = WELCOME_BUTTON;
      var bs = B.d / M.playButton.w * (1 + BUTTON_PULSE * Math.sin(t * Math.PI * 2 / BUTTON_PERIOD));
      var bw = M.playButton.w * bs, bh = M.playButton.h * bs;
      ctx.drawImage(images.playButton, B.x - bw / 2, B.y - bh / 2, bw, bh);
    }

    function drawCars(t) {
      layer(DEPTH.cars);
      CAR_STARTS.forEach(function (start, i) {
        var life = CAR_LIFE + hash(i + 40) * 0.3;
        var p = (t - start) / life;
        if (p < 0 || p > 1) return;
        var right = i % 3 !== 1;
        var x = right ? lerp(-280, 2200, p) : lerp(2200, -280, p);
        var y = 722 + i * 30 + Math.sin((t + i) * Math.PI * 2 * 0.9) * 6;
        var s = 0.2 + i * 0.03;
        var name = right ? 'carRight' : 'carLeft';
        drawJet(name, x, y, s, right ? 1 : -1, t, i);
        sprite(name, x, y, s);
      });
    }

    function render(context, t) {
      ctx = context;
      t = Math.max(0, Math.min(DURATION, t));
      tl.seek(t, false);
      cameraZ = cameraAt(t);
      OX = (ctx.canvas.width - W) / 2;
      OY = (ctx.canvas.height - H) / 2;

      ctx.save();
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.globalAlpha = 1;
      ctx.globalCompositeOperation = 'source-over';
      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = 'medium';   /* mipmapped; 'high' adds a costly filter, measured at ~3x the frame time */
      /* back to front; the sky covers the whole frame, so no clear is needed */
      drawSky();

      layer(DEPTH.skyline);
      /* distant ground under the skyline, so the bright horizon never shows
         between layers that move at different speeds */
      ctx.fillStyle = COLOR.farGround;
      ctx.fillRect(-4000, 390, W + 10000, 6000);
      SKYLINES.forEach(function (city) {
        sprite('skyline', city.x, city.y, city.s);
      });

      drawTraffic(t);

      TOWERS.forEach(function (tw) {
        layer(tw.depth);
        sprite(tw.n, tw.x, tw.bottom - M[tw.n].h * tw.s, tw.s);
      });

      layer(DEPTH.cloudsBlue);
      CLOUDS_BLUE.forEach(function (cloud) {
        sprite('cloudsBlue', cloud.x, cloud.y, cloud.s);
      });

      layer(DEPTH.domes);
      ctx.fillStyle = COLOR.floor;
      ctx.fillRect(-4000, FLOOR_Y, W + 8000, 6000);
      DOMES.forEach(function (district) {
        sprite('domes', district.x, district.y, district.s);
      });

      /* the background drifts from cyan to violet: one flat tint over the
         layers behind the runway, so the runway and board keep their colour.
         A plain source-over fill: a 'color' blend looks the same here but
         makes the GPU read back the whole frame, which drops frames. */
      if (st.grade > 0) {
        ctx.setTransform(1, 0, 0, 1, 0, 0);
        ctx.globalAlpha = st.grade * GRADE_ALPHA;
        ctx.fillStyle = COLOR.gradeTint;
        ctx.fillRect(0, 0, ctx.canvas.width, ctx.canvas.height);
        ctx.globalAlpha = 1;
      }

      drawBase();
      drawBoard();

      layer(DEPTH.ground);
      GROUND.forEach(function (gp) { sprite(gp.n, gp.x, gp.y, gp.s); });

      drawCars(t);
      drawClouds(t);
      drawShip(t);
      ctx.restore();
    }

    return {
      width: W, height: H, fps: FPS, frames: FRAMES, duration: DURATION,
      /* where the board sits on the last frame, in canvas px */
      board: (function () {
        var k = 1 / CAM_END_DISTANCE, w = BOARD.w * k, h = BOARD.h * k;
        return { x: W / 2 - w / 2, y: H / 2 - h / 2, w: w, h: h, radius: BOARD.radius * k };
      })(),
      render: render,
      renderWelcome: renderWelcome,
      /* the board as last rendered, or null (see lastBoard) */
      boardNow: function () { return lastBoard; },
      /* true: the page traces the rim (live); false: drawn on the canvas (export) */
      setHtmlRim: function (on) { htmlRim = !!on; },
      /* the play button on the welcome screen, 1920x1080 frame px */
      startButton: { x: WELCOME_BUTTON.x - WELCOME_BUTTON.d / 2, y: WELCOME_BUTTON.y - WELCOME_BUTTON.d / 2,
                     w: WELCOME_BUTTON.d, h: WELCOME_BUTTON.d },
      /* the canvas for a window of this shape: the 1920x1080 frame, widened
         or heightened to match (kept within MIN_ASPECT..MAX_ASPECT) */
      viewFor: function (aspect) {
        var a = Math.max(MIN_ASPECT, Math.min(MAX_ASPECT, aspect || W / H));
        return a >= W / H ? { w: Math.round(H * a), h: H } : { w: W, h: Math.round(W / a) };
      },
      destroy: function () { tl.kill(); }
    };
  }

  return { build: build };
})();
