// modeler.js —— 言塑 (SculptChat) 本地建模内核
// 纯 JS 几何引擎：在 JavaScriptCore 里跑，产出网格 JSON，Swift 侧转 SceneKit。
(function (global) {
  'use strict';

  // ---------------- 向量 / 矩阵 ----------------
  function add(a, b) { return [a[0] + b[0], a[1] + b[1], a[2] + b[2]]; }
  function sub(a, b) { return [a[0] - b[0], a[1] - b[1], a[2] - b[2]]; }
  function mul(a, s) { return [a[0] * s, a[1] * s, a[2] * s]; }
  function dot(a, b) { return a[0] * b[0] + a[1] * b[1] + a[2] * b[2]; }
  function cross(a, b) {
    return [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  }
  function len(a) { return Math.sqrt(dot(a, a)); }
  function norm(a) { var l = len(a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; }
  function clamp(x, a, b) { return x < a ? a : (x > b ? b : x); }
  function lerp(a, b, t) { return a + (b - a) * t; }
  var DEG = Math.PI / 180;

  // ---------------- 网格 ----------------
  function mesh(pos, idx, opts) {
    opts = opts || {};
    return {
      name: opts.name || 'part',
      positions: pos,
      indices: idx,
      color: opts.color || '#b9b9c0',
      opacity: opts.opacity === undefined ? 1 : opts.opacity,
      metalness: opts.metalness === undefined ? 0.05 : opts.metalness,
      roughness: opts.roughness === undefined ? 0.65 : opts.roughness
    };
  }

  function transform(m, fn) {
    m.positions = m.positions.map(fn);
    return m;
  }
  function translate(m, x, y, z) {
    return transform(m, function (p) { return [p[0] + x, p[1] + y, p[2] + z]; });
  }
  function scaleM(m, sx, sy, sz) {
    if (sy === undefined) { sy = sx; sz = sx; }
    return transform(m, function (p) { return [p[0] * sx, p[1] * sy, p[2] * sz]; });
  }
  function rotateX(m, deg) {
    var c = Math.cos(deg * DEG), s = Math.sin(deg * DEG);
    return transform(m, function (p) { return [p[0], p[1] * c - p[2] * s, p[1] * s + p[2] * c]; });
  }
  function rotateY(m, deg) {
    var c = Math.cos(deg * DEG), s = Math.sin(deg * DEG);
    return transform(m, function (p) { return [p[0] * c + p[2] * s, p[1], -p[0] * s + p[2] * c]; });
  }
  function rotateZ(m, deg) {
    var c = Math.cos(deg * DEG), s = Math.sin(deg * DEG);
    return transform(m, function (p) { return [p[0] * c - p[1] * s, p[0] * s + p[1] * c, p[2]]; });
  }
  // 绕任意支点旋转（关节用）
  function rotateZAbout(m, deg, px, py) {
    translate(m, -px, -py, 0); rotateZ(m, deg); translate(m, px, py, 0);
    return m;
  }
  function rotateXAbout(m, deg, py, pz) {
    translate(m, 0, -py, -pz); rotateX(m, deg); translate(m, 0, py, pz);
    return m;
  }

  // 顶点焊接：合并重合顶点，保证网格连续
  function weld(m, eps) {
    eps = eps || 1e-6;
    var map = {}, newPos = [], remap = [];
    for (var i = 0; i < m.positions.length; i++) {
      var p = m.positions[i];
      var k = Math.round(p[0] / eps) + ',' + Math.round(p[1] / eps) + ',' + Math.round(p[2] / eps);
      if (map[k] === undefined) { map[k] = newPos.length; newPos.push(p); }
      remap[i] = map[k];
    }
    var idx = [];
    for (var t = 0; t < m.indices.length; t++) {
      var f = m.indices[t];
      var a = remap[f[0]], b = remap[f[1]], c = remap[f[2]];
      if (a !== b && b !== c && a !== c) idx.push([a, b, c]);
    }
    m.positions = newPos; m.indices = idx;
    return m;
  }

  function merge() {
    var out = mesh([], []);
    for (var i = 0; i < arguments.length; i++) {
      var m = arguments[i];
      if (!m) continue;
      var off = out.positions.length;
      out.positions = out.positions.concat(m.positions);
      for (var t = 0; t < m.indices.length; t++) {
        out.indices.push([m.indices[t][0] + off, m.indices[t][1] + off, m.indices[t][2] + off]);
      }
    }
    return out;
  }

  function mirrorX(m) {
    var out = mesh([], [], m);
    out.positions = m.positions.map(function (p) { return [-p[0], p[1], p[2]]; });
    out.indices = m.indices.map(function (f) { return [f[0], f[2], f[1]]; });
    return weld(out);
  }

  // 简单面积加权平滑法线
  function computeNormals(m) {
    var n = new Array(m.positions.length);
    for (var i = 0; i < n.length; i++) n[i] = [0, 0, 0];
    for (var t = 0; t < m.indices.length; t++) {
      var f = m.indices[t];
      var a = m.positions[f[0]], b = m.positions[f[1]], c = m.positions[f[2]];
      var fn = cross(sub(b, a), sub(c, a));
      n[f[0]] = add(n[f[0]], fn); n[f[1]] = add(n[f[1]], fn); n[f[2]] = add(n[f[2]], fn);
    }
    m.normals = n.map(function (v) { var l = len(v); return l > 1e-12 ? mul(v, 1 / l) : [0, 1, 0]; });
    return m;
  }
  global.__modelerCore = {
    mesh: mesh, add: add, sub: sub, mul: mul, dot: dot, cross: cross, len: len, norm: norm,
    clamp: clamp, lerp: lerp, DEG: DEG,
    transform: transform, translate: translate, scaleM: scaleM,
    rotateX: rotateX, rotateY: rotateY, rotateZ: rotateZ,
    rotateZAbout: rotateZAbout, rotateXAbout: rotateXAbout,
    weld: weld, merge: merge, mirrorX: mirrorX, computeNormals: computeNormals
  };
})(typeof globalThis !== 'undefined' ? globalThis : this);
