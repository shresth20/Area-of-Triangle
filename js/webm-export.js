/* webm-export.js -- frame-exact WebM export with WebCodecs, no libraries.
 *
 *   WebmExport.supported()                      -> Promise<boolean>
 *   WebmExport.record({ canvas, render, frames, fps, onProgress })
 *                                               -> Promise<Blob>
 *
 * Each frame n is drawn by render(n / fps), encoded with VideoEncoder (VP9,
 * else VP8) and written into a WebM file built here: EBML header, Segment
 * with Info (duration), Tracks, Cues (a seek point per key frame) and one
 * Cluster per second. Unlike a real-time MediaRecorder capture, no frame can
 * be dropped, and the file has a duration and can be seeked.
 */
var WebmExport = (function () {
  'use strict';

  var CODECS = [
    { codec: 'vp09.00.41.08', id: 'V_VP9' },
    { codec: 'vp8', id: 'V_VP8' }
  ];
  var BITRATE = 16000000;

  function configFor(c, w, h, fps) {
    return { codec: c.codec, width: w, height: h, bitrate: BITRATE, framerate: fps };
  }

  /* the first codec this browser can encode at this size, or null */
  function pick(w, h, fps) {
    if (!window.VideoEncoder || !window.VideoFrame) return Promise.resolve(null);
    var i = 0;
    function next() {
      if (i >= CODECS.length) return Promise.resolve(null);
      var c = CODECS[i++];
      return VideoEncoder.isConfigSupported(configFor(c, w, h, fps))
        .then(function (r) { return r.supported ? c : next(); }, next);
    }
    return next();
  }

  function supported() {
    return pick(1920, 1080, 30).then(function (c) { return !!c; });
  }

  /* ---------- EBML ---------- */
  /* element size as an 8-byte variable-length integer */
  function size8(n) {
    var b = new Uint8Array(8);
    b[0] = 0x01;
    for (var i = 7; i >= 1; i--) { b[i] = n % 256; n = Math.floor(n / 256); }
    return b;
  }
  function uint(n, bytes) {
    if (!bytes) { bytes = 1; while (bytes < 8 && n >= Math.pow(256, bytes)) bytes++; }
    var b = new Uint8Array(bytes);
    for (var i = bytes - 1; i >= 0; i--) { b[i] = n % 256; n = Math.floor(n / 256); }
    return b;
  }
  function float64(v) {
    var b = new Uint8Array(8);
    new DataView(b.buffer).setFloat64(0, v);
    return b;
  }
  function ascii(s) {
    var b = new Uint8Array(s.length);
    for (var i = 0; i < s.length; i++) b[i] = s.charCodeAt(i) & 0x7f;
    return b;
  }
  function concat(parts) {
    var len = 0, i;
    for (i = 0; i < parts.length; i++) len += parts[i].length;
    var out = new Uint8Array(len), at = 0;
    for (i = 0; i < parts.length; i++) { out.set(parts[i], at); at += parts[i].length; }
    return out;
  }
  /* element: id bytes + size + payload (bytes, or a list of child elements) */
  function el(id, payload) {
    var body = Array.isArray(payload) ? concat(payload) : payload;
    return concat([new Uint8Array(id), size8(body.length), body]);
  }

  /* chunks: [{ data: Uint8Array, key: bool, ms: number }] in order */
  function mux(chunks, o) {
    var header = el([0x1A, 0x45, 0xDF, 0xA3], [
      el([0x42, 0x86], uint(1)), el([0x42, 0xF7], uint(1)),
      el([0x42, 0xF2], uint(4)), el([0x42, 0xF3], uint(8)),
      el([0x42, 0x82], ascii('webm')),
      el([0x42, 0x87], uint(4)), el([0x42, 0x85], uint(2))
    ]);
    var info = el([0x15, 0x49, 0xA9, 0x66], [
      el([0x2A, 0xD7, 0xB1], uint(1000000)),            /* timestamps in ms */
      el([0x44, 0x89], float64(o.durationMs)),
      el([0x4D, 0x80], ascii('parallax-webm')),
      el([0x57, 0x41], ascii('parallax-webm'))
    ]);
    var tracks = el([0x16, 0x54, 0xAE, 0x6B], [
      el([0xAE], [
        el([0xD7], uint(1)), el([0x73, 0xC5], uint(1)), el([0x83], uint(1)),
        el([0x9C], uint(0)),
        el([0x86], ascii(o.codecId)),
        el([0x23, 0xE3, 0x83], uint(Math.round(1e9 / o.fps))),
        el([0xE0], [el([0xB0], uint(o.width)), el([0xBA], uint(o.height))])
      ])
    ]);

    /* one cluster per key frame */
    var clusters = [], cur = null;
    chunks.forEach(function (c) {
      if (c.key || !cur) { cur = { ms: c.ms, blocks: [] }; clusters.push(cur); }
      var head = new Uint8Array(4);
      head[0] = 0x81;                                     /* track 1 */
      new DataView(head.buffer).setInt16(1, c.ms - cur.ms);
      head[3] = c.key ? 0x80 : 0x00;
      cur.blocks.push(el([0xA3], concat([head, c.data])));
    });
    var clusterBytes = clusters.map(function (cl) {
      return el([0x1F, 0x43, 0xB6, 0x75], [el([0xE7], uint(cl.ms))].concat(cl.blocks));
    });

    /* cues sit before the clusters; positions are fixed-width, so the cues'
       own size is known before the positions are */
    function cues(positions) {
      return el([0x1C, 0x53, 0xBB, 0x6B], clusters.map(function (cl, i) {
        return el([0xBB], [
          el([0xB3], uint(cl.ms)),
          el([0xB7], [el([0xF7], uint(1)), el([0xF1], uint(positions[i], 8))])
        ]);
      }));
    }
    var cuesLen = cues(clusters.map(function () { return 0; })).length;
    var pos = info.length + tracks.length + cuesLen, positions = [];
    clusterBytes.forEach(function (b) { positions.push(pos); pos += b.length; });

    var segment = el([0x18, 0x53, 0x80, 0x67], [info, tracks, cues(positions)].concat(clusterBytes));
    return new Blob([header, segment], { type: 'video/webm' });
  }

  /* ---------- encoding ---------- */
  function record(o) {
    var w = o.canvas.width, h = o.canvas.height;
    return pick(w, h, o.fps).then(function (codec) {
      if (!codec) throw new Error('no WebCodecs VP8/VP9 encoder');
      var chunks = [], failed = null;
      var enc = new VideoEncoder({
        output: function (chunk) {
          var data = new Uint8Array(chunk.byteLength);
          chunk.copyTo(data);
          chunks.push({ data: data, key: chunk.type === 'key',
                        ms: Math.round(chunk.timestamp / 1000) });
        },
        error: function (e) { failed = e; }
      });
      enc.configure(configFor(codec, w, h, o.fps));

      var n = 0;
      function wait(ms) { return new Promise(function (r) { setTimeout(r, ms); }); }
      function step() {
        if (failed) throw failed;
        if (n >= o.frames) return enc.flush();
        if (enc.encodeQueueSize > 3) return wait(4).then(step);
        o.render(n / o.fps);
        var frame = new VideoFrame(o.canvas, {
          timestamp: Math.round(n * 1e6 / o.fps),
          duration: Math.round(1e6 / o.fps)
        });
        enc.encode(frame, { keyFrame: n % o.fps === 0 });
        frame.close();
        n++;
        if (o.onProgress) o.onProgress(n / o.frames);
        return wait(0).then(step);                       /* let the page paint */
      }
      return step().then(function () {
        enc.close();
        if (failed) throw failed;
        chunks.sort(function (a, b) { return a.ms - b.ms; });
        return mux(chunks, { codecId: codec.id, width: w, height: h, fps: o.fps,
                             durationMs: o.frames * 1000 / o.fps });
      });
    });
  }

  return { supported: supported, record: record };
})();
