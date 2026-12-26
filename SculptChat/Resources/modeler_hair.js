// modeler_hair.js —— 分缕头发（细管束）
(function (global) {
  'use strict';
  var C = global.__modelerCore, P = global.__modelerPrims;
  var parts = null;

  function setParts(p) { parts = p; }

  // 沿折线生成锥形细管
  function strand(pts, r0, r1, segU, opts) {
    segU = segU || 6;
    var rings = [];
    var up = [0, 1, 0];
    for (var i = 0; i < pts.length; i++) {
      var p = pts[i];
      var next = pts[Math.min(i + 1, pts.length - 1)];
      var prev = pts[Math.max(i - 1, 0)];
      var t = C.norm(C.sub(next, prev));
      var side = C.cross(t, up);
      if (C.len(side) < 1e-6) side = C.cross(t, [1, 0, 0]);
      side = C.norm(side);
      var upv = C.norm(C.cross(side, t));
      var s = i / (pts.length - 1);
      var r = r0 + (r1 - r0) * s;
      var ring = [];
      for (var k = 0; k < segU; k++) {
        var a = 2 * Math.PI * k / segU;
        ring.push([
          p[0] + side[0] * Math.cos(a) * r + upv[0] * Math.sin(a) * r,
          p[1] + side[1] * Math.cos(a) * r + upv[1] * Math.sin(a) * r,
          p[2] + side[2] * Math.cos(a) * r + upv[2] * Math.sin(a) * r
        ]);
      }
      rings.push(ring);
    }
    var m = P.fromRings(rings, opts || {}, true, true, true);
    return C.weld(m);
  }

  // 头皮参数化：lat 0=头顶 -> 1=发际/后颈；lon 0..1 环绕
  function scalpPoint(headY, hd, lat, lon) {
    var phi = lat * Math.PI * 0.62;          // 极角
    var theta = lon * 2 * Math.PI;
    var r = hd * 0.53;
    var y = headY + hd * 0.02 + r * Math.cos(phi);
    var rr = r * Math.sin(phi);
    return [rr * Math.cos(theta), y, rr * Math.sin(theta) - hd * 0.02];
  }

  // 生成分缕头发
  // style: long | short | bob | ponytail | braid | bald
  function hairStrands(style, color, hd, headY, target) {
    if (style === 'bald') return;
    var o = { color: color, roughness: 0.4, name: 'hair' };
    var count = 90;
    var latMax, len, drop, taper;

    if (style === 'short') { latMax = 0.42; len = 0.5; drop = 0.10; taper = 0.35; count = 80; }
    else if (style === 'bob') { latMax = 0.62; len = 0.62; drop = 0.22; taper = 0.30; }
    else if (style === 'long') { latMax = 0.58; len = 0.80; drop = 0.85; taper = 0.22; }
    else if (style === 'ponytail') { latMax = 0.50; len = 0.62; drop = 0.20; taper = 0.28; }
    else if (style === 'braid') { latMax = 0.52; len = 0.62; drop = 0.25; taper = 0.26; }
    else { latMax = 0.45; len = 0.55; drop = 0.12; taper = 0.30; }

    // 分层：外层密、内层疏
    for (var layer = 0; layer < 3; layer++) {
      var n = Math.floor(count / 3) + 6;
      var off = layer * 0.37;
      for (var i = 0; i < n; i++) {
        var lon = (i / n + off) % 1;
        var lat0 = 0.06 + (layer * 0.10);
        var pts = [];
        var steps = 7;
        for (var s = 0; s <= steps; s++) {
          var f = s / steps;
          var lat = lat0 + (latMax - lat0) * f;
          var p = scalpPoint(headY, hd, lat, lon);
          // 让发丝贴着头形外扩一点，并按落点向下延伸
          var outward = 0.012 + layer * 0.006;
          var rad = Math.hypot(p[0], p[2]) + 1e-9;
          var nx = p[0] / rad, nz = p[2] / rad;
          var x = p[0] + nx * outward;
          var z = p[2] + nz * outward;
          var y = p[1];
          // 后半部（z<0）头发往下垂
          var backness = (-z) / (hd * 0.53 + 1e-9);   // 0 前面 1 后面
          var hang = Math.max(0, backness) * drop * f * f;
          y -= hang;
          // 两侧下垂少一点
          if (Math.abs(nx) > 0.7) y -= drop * 0.25 * f * f;
          pts.push([x, y, z]);
        }
        var r0 = hd * 0.011 * (1 - layer * 0.12);
        var r1 = r0 * taper;
        var m = strand(pts, r0, r1, 5, o);
        target.push(m);
      }
    }

    // 马尾 / 辫子：后脑一束
    if (style === 'ponytail' || style === 'braid') {
      var tie = scalpPoint(headY, hd, 0.34, 0.25);
      var pts2 = [];
      var n2 = 9;
      for (var j = 0; j <= n2; j++) {
        var t = j / n2;
        var y = tie[1] - hd * 1.15 * t;
        var sway = Math.sin(t * 2.2) * hd * 0.10 * (style === 'braid' ? 1.4 : 0.7);
        pts2.push([tie[0] + sway, y, tie[2] - hd * 0.30 * t - hd * 0.05]);
      }
      var thick = hd * 0.055;
      target.push(strand(pts2, thick, thick * (style === 'braid' ? 0.35 : 0.55), 8, o));

      if (style === 'braid') {
        // 编发节：沿发束交替小鼓包
        for (var b = 0; b < 6; b++) {
          var t2 = 0.12 + b * 0.14;
          var pt = pts2[Math.min(pts2.length - 1, Math.floor(t2 * n2))];
          var seg = P.sphere(thick * (1.15 - b * 0.10), 10, 7, o);
          C.scaleM(seg, 1.0, 0.62, 1.0);
          C.translate(seg, pt[0], pt[1], pt[2]);
          target.push(seg);
        }
      }
    }
  }

  global.__modelerHair = { strand: strand, hairStrands: hairStrands, scalpPoint: scalpPoint, setParts: setParts };
})(typeof globalThis !== 'undefined' ? globalThis : this);
