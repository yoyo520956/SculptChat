// modeler_api.js —— 给 LLM 用的建模 DSL：全局对象 M
(function (global) {
  'use strict';
  var C = global.__modelerCore, P = global.__modelerPrims, K = global.__modelerChar;
  var parts = K.parts;

  function push(m) { if (m) parts.push(m); return m; }

  var M = {
    // ---- 场景 ----
    reset: function () { parts.length = 0; return M; },
    add: function (m) { return push(m); },

    // ---- 人物模板 ----
    human: function (spec) { parts.length = 0; K.human(spec || {}); return parts; },
    hair: function (style, color) {
      K.hair(style || 'short', color || '#2a1d16', M._hd, M._headY); return parts;
    },
    cloth: function (spec) { K.cloth(spec || {}); return parts; },
    prop: function (spec) { K.prop(spec || {}); return parts; },

    // ---- 图元 ----
    sphere: function (r, su, sv, o) { return push(P.sphere(r, su || 32, sv || 20, o || {})); },
    capsule: function (r, h, su, sv, o) { return push(P.capsule(r, h, su || 20, sv || 6, o || {})); },
    cylinder: function (r1, r2, h, su, o) { return push(P.cylinder(r1, r2, h, su || 24, o || {})); },
    box: function (w, h, d, o) { return push(P.box(w, h, d, o || {})); },
    torus: function (R, r, su, sv, o) { return push(P.torus(R, r, su || 40, sv || 14, o || {})); },
    lathe: function (profile, su, o) { return push(P.lathe(profile, su || 32, o || {})); },
    extrude: function (poly, depth, o) { return push(P.extrude(poly, depth, o || {})); },

    // ---- 变换 ----
    move: function (m, x, y, z) { return C.translate(m, x || 0, y || 0, z || 0); },
    scale: function (m, sx, sy, sz) {
      return C.scaleM(m, sx, sy === undefined ? sx : sy, sz === undefined ? sx : sz);
    },
    rotX: function (m, d) { return C.rotateX(m, d || 0); },
    rotY: function (m, d) { return C.rotateY(m, d || 0); },
    rotZ: function (m, d) { return C.rotateZ(m, d || 0); },
    mirrorX: function (m) { return push(C.mirrorX(m)); },
    merge: function () { return push(C.merge.apply(null, arguments)); },

    // ---- 结果 ----
    __parts: function () {
      var out = [];
      for (var i = 0; i < parts.length; i++) {
        var m = parts[i];
        if (!m.positions || m.positions.length === 0) continue;
        C.computeNormals(m);
        out.push({
          name: m.name, color: m.color, opacity: m.opacity,
          metalness: m.metalness, roughness: m.roughness,
          positions: m.positions, normals: m.normals, indices: m.indices
        });
      }
      return out;
    },
    // 对指定部件做 Loop 细分平滑（可选，增加细节与柔度）
    subdivide: function (m, rounds) { return push(C.subdivide(m, rounds || 1)); },
    // 对全部部件细分
    smoothAll: function (rounds) {
      for (var i = 0; i < parts.length; i++) parts[i] = C.subdivide(parts[i], rounds || 1);
      return parts;
    },

    finish: function () { return M.__parts(); }
  };

  M._hd = 0.23;
  M._headY = 1.6;
  global.M = M;
})(typeof globalThis !== 'undefined' ? globalThis : this);
