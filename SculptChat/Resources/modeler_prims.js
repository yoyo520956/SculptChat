// modeler_prims.js —— 图元生成
(function (global) {
  'use strict';
  var C = global.__modelerCore;
  var mesh = C.mesh, DEG = C.DEG, norm = C.norm, cross = C.cross, sub = C.sub;

  // 由「环」拼网格：rings = [[[x,y,z],...],...]（每环点数相同）
  function fromRings(rings, opts, closeU, capBottom, capTop) {
    var pos = [], idx = [], nu = rings[0].length, nv = rings.length;
    for (var j = 0; j < nv; j++) for (var i = 0; i < nu; i++) pos.push(rings[j][i]);
    var iu = closeU ? nu : nu - 1;
    for (var jj = 0; jj < nv - 1; jj++) {
      for (var ii = 0; ii < iu; ii++) {
        var a = jj * nu + ii, b = jj * nu + (ii + 1) % nu;
        var c2 = (jj + 1) * nu + (ii + 1) % nu, d = (jj + 1) * nu + ii;
        idx.push([a, b, c2]); idx.push([a, c2, d]);
      }
    }
    // 封口：以环心做扇形
    function cap(ringIndex, flip) {
      var base = pos.length;
      var cx = 0, cy = 0, cz = 0, ring = rings[ringIndex];
      for (var k = 0; k < nu; k++) { cx += ring[k][0]; cy += ring[k][1]; cz += ring[k][2]; }
      pos.push([cx / nu, cy / nu, cz / nu]);
      for (var k2 = 0; k2 < nu; k2++) {
        var i0 = ringIndex * nu + k2, i1 = ringIndex * nu + (k2 + 1) % nu;
        if (flip) idx.push([base, i1, i0]); else idx.push([base, i0, i1]);
      }
    }
    if (capBottom) cap(0, true);
    if (capTop) cap(nv - 1, false);
    var m = mesh(pos, idx, opts);
    return m;
  }

  function sphere(r, segU, segV, opts) {
    segU = segU || 32; segV = segV || 20;
    var rings = [];
    for (var j = 0; j <= segV; j++) {
      var phi = Math.PI * j / segV;      // 0..PI
      var y = r * Math.cos(phi), rad = r * Math.sin(phi);
      var ring = [];
      for (var i = 0; i < segU; i++) {
        var th = 2 * Math.PI * i / segU;
        ring.push([rad * Math.cos(th), y, rad * Math.sin(th)]);
      }
      rings.push(ring);
    }
    return C.weld(fromRings(rings, opts, true, false, false));
  }

  // 胶囊：半径 r，圆柱段高 h（含两端半球），沿 Y 轴，底部在 y=0
  function capsule(r, h, segU, segV, opts) {
    segU = segU || 24; segV = segV || 8;
    var rings = [];
    // 下半球 (phi: PI/2 -> 0 相对)
    for (var j = 0; j <= segV; j++) {
      var phi = (Math.PI / 2) * j / segV;
      var y = -h / 2 - r * Math.cos(phi);
      var rad = r * Math.sin(phi);
      if (rad < 1e-9) rad = 0.0001;
      var ring = [];
      for (var i = 0; i < segU; i++) {
        var th = 2 * Math.PI * i / segU;
        ring.push([rad * Math.cos(th), y, rad * Math.sin(th)]);
      }
      rings.push(ring);
    }
    for (var j2 = 0; j2 <= segV; j2++) {
      var phi2 = (Math.PI / 2) * j2 / segV;
      var y2 = h / 2 + r * Math.sin(phi2);
      var rad2 = r * Math.cos(phi2);
      if (rad2 < 1e-9) rad2 = 0.0001;
      var ring2 = [];
      for (var i2 = 0; i2 < segU; i2++) {
        var th2 = 2 * Math.PI * i2 / segU;
        ring2.push([rad2 * Math.cos(th2), y2, rad2 * Math.sin(th2)]);
      }
      rings.push(ring2);
    }
    var m = fromRings(rings, opts, true, false, false);
    C.translate(m, 0, h / 2, 0); // 底部对齐 y=0
    return C.weld(m);
  }

  function cylinder(r1, r2, h, segU, opts) {
    segU = segU || 24;
    var rings = [];
    for (var j = 0; j <= 1; j++) {
      var y = -h / 2 + h * j, r = j === 0 ? r1 : r2;
      var ring = [];
      for (var i = 0; i < segU; i++) {
        var th = 2 * Math.PI * i / segU;
        ring.push([r * Math.cos(th), y, r * Math.sin(th)]);
      }
      rings.push(ring);
    }
    var m = fromRings(rings, opts, true, true, true);
    C.translate(m, 0, h / 2, 0);
    return C.weld(m);
  }

  // 车削：profile = [[x,y],...] 由下到上，绕 Y 轴
  function lathe(profile, segU, opts) {
    segU = segU || 32;
    var rings = [];
    for (var j = 0; j < profile.length; j++) {
      var r = profile[j][0], y = profile[j][1];
      if (r < 1e-9) r = 0.0001;
      var ring = [];
      for (var i = 0; i < segU; i++) {
        var th = 2 * Math.PI * i / segU;
        ring.push([r * Math.cos(th), y, r * Math.sin(th)]);
      }
      rings.push(ring);
    }
    return C.weld(fromRings(rings, opts, true, false, false));
  }

  // 圆环
  function torus(R, r, segU, segV, opts) {
    segU = segU || 48; segV = segV || 16;
    var rings = [];
    for (var j = 0; j < segV; j++) {
      var phi = 2 * Math.PI * j / segV;
      var ring = [];
      for (var i = 0; i < segU; i++) {
        var th = 2 * Math.PI * i / segU;
        var rr = R + r * Math.cos(phi);
        ring.push([rr * Math.cos(th), r * Math.sin(phi), rr * Math.sin(th)]);
      }
      rings.push(ring);
    }
    // 首尾闭合
    rings.push(rings[0].map(function (p) { return p.slice(); }));
    return C.weld(fromRings(rings, opts, true, false, false));
  }

  // 挤出：polygon = [[x,y],...] 逆时针，沿 Z 挤出 depth
  function extrude(polygon, depth, opts) {
    var n = polygon.length, half = depth / 2;
    var pos = [], idx = [];
    for (var i = 0; i < n; i++) pos.push([polygon[i][0], polygon[i][1], half]);
    for (var i2 = 0; i2 < n; i2++) pos.push([polygon[i2][0], polygon[i2][1], -half]);
    // 侧壁
    for (var s = 0; s < n; s++) {
      var a = s, b = (s + 1) % n, c = n + (s + 1) % n, d = n + s;
      idx.push([a, d, c]); idx.push([a, c, b]);
    }
    // 扇形封口
    for (var k = 1; k < n - 1; k++) { idx.push([0, k, k + 1]); idx.push([n, n + k + 1, n + k]); }
    return C.weld(mesh(pos, idx, opts));
  }

  // 盒子
  function box(w, h, d, opts) {
    var poly = [[-w / 2, -h / 2], [w / 2, -h / 2], [w / 2, h / 2], [-w / 2, h / 2]];
    var m = extrude(poly, d, opts);
    C.translate(m, 0, h / 2, 0);
    return m;
  }

  global.__modelerPrims = {
    sphere: sphere, capsule: capsule, cylinder: cylinder, lathe: lathe,
    torus: torus, extrude: extrude, box: box, fromRings: fromRings
  };
})(typeof globalThis !== 'undefined' ? globalThis : this);
