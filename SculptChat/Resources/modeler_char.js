// modeler_char.js —— 人物模板：人体 / 五官 / 头发 / 服装 / 装备
(function (global) {
  'use strict';
  var C = global.__modelerCore, P = global.__modelerPrims;
  var parts = [];

  function add(m) { if (m) parts.push(m); return m; }
  function clone(o) { var r = {}; for (var k in o) r[k] = o[k]; return r; }

  // ---------------- 人体 ----------------
  // spec: {height, gender:'male'|'female', build:'slim'|'normal'|'muscular'|'heavy',
  //        skin, hairStyle, hairColor, eyeColor, pose}
  function human(spec) {
    spec = spec || {};
    var h = spec.height || 1.75;
    var g = spec.gender || 'female';
    var build = spec.build || 'normal';
    var skin = spec.skin || '#e8bd9f';
    var female = (g === 'female');

    var bw = { slim: 0.86, normal: 1.0, muscular: 1.18, heavy: 1.3 }[build] || 1.0;
    var hd = h / (female ? 7.6 : 8.0);          // 头高
    // 以下均为「半径」量（人物总肩宽 ≈ 2*shoulderW）
    var shoulderW = (female ? 0.112 : 0.125) * h * (0.92 + 0.12 * bw);
    var waistW = (female ? 0.072 : 0.082) * h * bw;
    var hipW = (female ? 0.098 : 0.086) * h * bw;
    var chestD = (female ? 0.058 : 0.062) * h;
    var limbR = (female ? 0.0155 : 0.0175) * h * (0.92 + 0.10 * bw);

    var headY = h - hd * 0.5;                    // 头心
    var neckY = h - hd * 0.98;
    var shoulderY = h - hd * 1.35;
    var waistY = h * 0.60;
    var hipY = h * 0.52;
    var kneeY = h * 0.28;
    var ankleY = h * 0.055;

    // 头
    var head = P.sphere(hd * 0.5, 40, 26, { name: 'head', color: skin, roughness: 0.55 });
    C.scaleM(head, 1.0, 1.12, 1.02);
    C.translate(head, 0, headY, 0);
    add(head);

    // 下巴 / 下颌（收窄）
    var jaw = P.sphere(hd * 0.33, 28, 18, { name: 'jaw', color: skin });
    C.scaleM(jaw, 0.92, 0.8, 0.95);
    C.translate(jaw, 0, headY - hd * 0.30, hd * 0.03);
    add(jaw);

    // 脖子
    var neck = P.capsule(hd * 0.20, hd * 0.42, 22, 6, { name: 'neck', color: skin });
    C.translate(neck, 0, neckY - hd * 0.30, 0);
    add(neck);

    // 胸腔
    var torso = P.lathe([
      [0.0001, 0], [waistW * 0.94, 0], [waistW * 1.06, h * 0.055],
      [waistW * 1.24, h * 0.14], [shoulderW * 0.96, h * 0.24],
      [shoulderW * 0.80, h * 0.29], [shoulderW * 0.42, h * 0.325]
    ], 40, { name: 'torso', color: skin });
    C.scaleM(torso, 1, 1, chestD / (shoulderW * 0.96));
    C.translate(torso, 0, waistY, 0);
    add(torso);

    // 骨盆
    var pelvis = P.lathe([
      [hipW * 0.86, 0], [hipW * 1.00, h * 0.045], [hipW * 0.98, h * 0.10], [hipW * 0.80, h * 0.15]
    ], 36, { name: 'pelvis', color: skin });
    C.scaleM(pelvis, 1, 1, 0.72);
    C.translate(pelvis, 0, hipY - h * 0.09, 0);
    add(pelvis);

    // 四肢：左右对称生成
    function arm(side) {
      var sx = side; // -1 左 / 1 右
      var jointX = shoulderW * 0.92 * sx;
      var upperLen = h * 0.155, foreLen = h * 0.135, handLen = h * 0.085;
      var open = 9; // 手臂外展角度（度）

      var upper = P.capsule(limbR * 1.05, upperLen, 20, 6, { name: 'upperarm', color: skin });
      C.translate(upper, jointX, shoulderY - upperLen, 0);
      add(upper);

      var fore = P.capsule(limbR * 0.92, foreLen, 20, 6, { name: 'forearm', color: skin });
      C.translate(fore, jointX, shoulderY - upperLen - foreLen, 0);
      add(fore);

      var hand = P.sphere(limbR * 1.25, 20, 12, { name: 'hand', color: skin });
      C.scaleM(hand, 1.0, 1.35, 0.55);
      C.translate(hand, jointX, shoulderY - upperLen - foreLen - handLen * 0.5, 0);
      add(hand);

      // 整条手臂绕肩关节外展，保持链条相连
      C.rotateZAbout(upper, sx * open, jointX, shoulderY);
      C.rotateZAbout(fore, sx * open, jointX, shoulderY);
      C.rotateZAbout(hand, sx * open, jointX, shoulderY);

      // 腿
      var thighLen = hipY - kneeY, calfLen = kneeY - ankleY;
      var hipX = hipW * 0.52 * sx;
      var thigh = P.capsule(limbR * 1.35, thighLen, 22, 6, { name: 'thigh', color: skin });
      C.translate(thigh, hipX, kneeY, 0);
      add(thigh);

      var calf = P.capsule(limbR * 1.0, calfLen, 20, 6, { name: 'calf', color: skin });
      C.translate(calf, hipX, ankleY, 0);
      add(calf);

      var foot = P.box(limbR * 2.0, ankleY * 0.72, h * 0.085, { name: 'foot', color: '#3a3a3e' });
      C.translate(foot, hipX, 0, h * 0.022);
      add(foot);
    }
    arm(-1); arm(1);

    // ---------------- 五官 ----------------
    var fz = hd * 0.46;             // 面部平面 z
    var eyeR = hd * 0.088, eyeY = headY + hd * 0.055, eyeX = hd * 0.185;
    var eyeC = spec.eyeColor || (female ? '#4a3222' : '#3a2a1a');

    [-1, 1].forEach(function (sx) {
      var sclera = P.sphere(eyeR, 20, 14, { name: 'sclera', color: '#f4f1ee', roughness: 0.25 });
      C.scaleM(sclera, 1.0, 0.82, 0.85);
      C.translate(sclera, eyeX * sx, eyeY, fz * 0.92);
      add(sclera);

      var iris = P.sphere(eyeR * 0.55, 18, 12, { name: 'iris', color: eyeC, roughness: 0.15 });
      C.scaleM(iris, 1, 1, 0.45);
      C.translate(iris, eyeX * sx, eyeY, fz * 1.02);
      add(iris);

      var pupil = P.sphere(eyeR * 0.26, 14, 10, { name: 'pupil', color: '#120d0b', roughness: 0.1 });
      C.scaleM(pupil, 1, 1, 0.4);
      C.translate(pupil, eyeX * sx, eyeY, fz * 1.05);
      add(pupil);

      // 上眼睑
      var lid = P.sphere(eyeR * 1.06, 20, 12, { name: 'lid', color: skin, roughness: 0.6 });
      C.scaleM(lid, 1.04, 0.42, 0.9);
      C.translate(lid, eyeX * sx, eyeY + eyeR * 0.72, fz * 0.94);
      add(lid);

      // 眉毛
      var brow = P.box(hd * 0.16, hd * 0.022, hd * 0.03,
        { name: 'brow', color: spec.hairColor || '#2a1d16' });
      C.rotateZ(brow, sx * 5);
      C.translate(brow, eyeX * sx, eyeY + eyeR * 1.35, fz * 1.02);
      add(brow);

      // 耳朵
      var ear = P.sphere(hd * 0.105, 18, 12, { name: 'ear', color: skin });
      C.scaleM(ear, 0.42, 1.0, 0.72);
      C.translate(ear, sx * hd * 0.5, headY + hd * 0.02, -hd * 0.03);
      add(ear);
      if (spec.elfEar) {
        var tip = P.sphere(hd * 0.055, 16, 10, { name: 'earTip', color: skin });
        C.scaleM(tip, 0.4, 1.7, 0.5);
        C.translate(tip, sx * hd * 0.52, headY + hd * 0.16, -hd * 0.04);
        C.rotateZAbout(tip, sx * -18, sx * hd * 0.5, headY + hd * 0.02);
        add(tip);
      }
    });

    // 鼻
    var nose = P.sphere(hd * 0.075, 18, 12, { name: 'nose', color: skin, roughness: 0.5 });
    C.scaleM(nose, 0.62, 1.15, 1.05);
    C.translate(nose, 0, headY - hd * 0.045, fz * 0.98);
    add(nose);
    var noseTip = P.sphere(hd * 0.045, 14, 10, { name: 'noseTip', color: skin });
    C.scaleM(noseTip, 1.05, 0.85, 1.0);
    C.translate(noseTip, 0, headY - hd * 0.10, fz * 1.04);
    add(noseTip);

    // 嘴
    var lipColor = spec.lipColor || (female ? '#c4736c' : '#b06a60');
    var upperLip = P.lathe([[0.0001, 0], [hd * 0.045, 0.002], [hd * 0.062, 0.006], [hd * 0.03, 0.012]], 20,
      { name: 'lipUpper', color: lipColor, roughness: 0.35 });
    C.scaleM(upperLip, 1, 1, 1.6);
    C.translate(upperLip, 0, headY - hd * 0.235, fz * 0.93);
    add(upperLip);

    var lowerLip = P.lathe([[0.0001, 0], [hd * 0.055, -0.004], [hd * 0.038, -0.012]], 20,
      { name: 'lipLower', color: lipColor, roughness: 0.35 });
    C.scaleM(lowerLip, 1, 1, 1.6);
    C.translate(lowerLip, 0, headY - hd * 0.245, fz * 0.93);
    add(lowerLip);

    // 头发
    hair(spec.hairStyle || (female ? 'long' : 'short'), spec.hairColor || '#2a1d16', hd, headY);

    return parts;
  }

  // ---------------- 头发 ----------------
  function hair(style, color, hd, headY) {
    // 优先用分缕头发模块
    if (global.__modelerHair && global.__modelerHair.hairStrands) {
      var out = [];
      global.__modelerHair.hairStrands(style, color, hd, headY, out);
      for (var hi = 0; hi < out.length; hi++) add(out[hi]);
      return;
    }
    var o = { color: color, roughness: 0.45, name: 'hair' };

    function cap() {
      var m = P.sphere(hd * 0.525, 44, 26, o);
      C.scaleM(m, 1.02, 1.06, 1.04);
      C.translate(m, 0, headY + hd * 0.035, -hd * 0.02);
      add(m);
    }
    cap();

    if (style === 'long' || style === 'ponytail' || style === 'braid') {
      var back = P.lathe([[0.0001, 0], [hd * 0.42, -hd * 0.05], [hd * 0.46, -hd * 0.55],
      [hd * 0.38, -hd * 1.15], [hd * 0.20, -hd * 1.5], [0.0001, -hd * 1.55]], 34, o);
      C.scaleM(back, 1, 1, 0.62);
      C.translate(back, 0, headY - hd * 0.05, -hd * 0.24);
      add(back);
    }
    if (style === 'ponytail' || style === 'braid') {
      var tail = P.lathe([[0.0001, 0], [hd * 0.15, -hd * 0.02], [hd * 0.16, -hd * 0.30],
      [hd * 0.11, -hd * 0.62], [0.0001, -hd * 0.72]], 26, o);
      C.scaleM(tail, 1, 1, 0.8);
      C.translate(tail, 0, headY + hd * 0.06, -hd * 0.46);
      add(tail);
    }
    if (style === 'bob') {
      var bob = P.lathe([[0.0001, 0], [hd * 0.50, -hd * 0.06], [hd * 0.52, -hd * 0.34],
      [hd * 0.44, -hd * 0.52], [0.0001, -hd * 0.55]], 34, o);
      C.scaleM(bob, 1, 1, 0.86);
      C.translate(bob, 0, headY + hd * 0.02, -hd * 0.04);
      add(bob);
    }
    if (style === 'short') {
      var sh = P.lathe([[0.0001, 0], [hd * 0.50, -hd * 0.04], [hd * 0.50, -hd * 0.20], [0.0001, -hd * 0.24]], 32, o);
      C.scaleM(sh, 1, 1, 0.94);
      C.translate(sh, 0, headY + hd * 0.02, -hd * 0.03);
      add(sh);
    }
    if (style === 'bald') { parts.pop(); }
  }

  // ---------------- 服装 ----------------
  function cloth(spec) {
    spec = spec || {};
    var type = spec.type || 'shirt';
    var color = spec.color || '#4a6b8a';
    var h = spec.height || 1.75;
    var o = { name: 'cloth', color: color, roughness: 0.8, metalness: 0.02 };
    // 与人体同源的比例常量（半径量）
    var shoulderW = 0.112 * h, waistW = 0.072 * h, hipW = 0.098 * h;

    if (type === 'shirt' || type === 'armor' || type === 'robe' || type === 'dress') {
      var top = P.lathe([
        [0.0001, 0], [waistW * 1.30, 0], [waistW * 1.40, h * 0.10],
        [waistW * 1.55, h * 0.20], [shoulderW * 1.02, h * 0.30],
        [shoulderW * 0.72, h * 0.36], [shoulderW * 0.30, h * 0.395]
      ], 40, o);
      C.scaleM(top, 1, 1, 0.78);
      C.translate(top, 0, h * 0.555, 0);
      add(top);
    }
    if (type === 'pants') {
      var pants = P.lathe([[0.0001, 0], [hipW * 1.06, 0], [hipW * 1.0, h * 0.06],
      [hipW * 0.9, h * 0.16], [0.0001, h * 0.18]], 34, o);
      C.scaleM(pants, 1, 1, 0.78);
      C.translate(pants, 0, h * 0.36, 0);
      add(pants);
    }
    if (type === 'dress' || type === 'robe') {
      var skirt = P.lathe([[0.0001, 0], [hipW * 1.10, 0], [hipW * 1.5, -h * 0.12],
      [hipW * 2.2, -h * 0.30], [hipW * 2.6, -h * 0.38], [0.0001, -h * 0.39]], 44, o);
      C.scaleM(skirt, 1, 1, 0.9);
      C.translate(skirt, 0, h * 0.545, 0);
      add(skirt);
    }
    if (type === 'armor') {
      var plate = P.sphere(shoulderW * 0.40, 28, 16, { name: 'pauldron', color: color, metalness: 0.85, roughness: 0.35 });
      C.scaleM(plate, 1.15, 0.72, 1.0);
      C.translate(plate, -shoulderW * 0.86, h * 0.845, 0);
      add(plate);
      var plate2 = clone(plate); plate2.positions = plate.positions.map(function (p) { return [-p[0], p[1], p[2]]; });
      plate2.indices = plate.indices.map(function (f) { return [f[0], f[2], f[1]]; });
      add(plate2);
    }
    if (type === 'cape') {
      // 披风：背后一块披挂片
      var w = shoulderW * 2.05;
      var poly = [[-w / 2, 0], [w / 2, 0], [w * 0.42, -h * 0.52], [-w * 0.42, -h * 0.52]];
      var cape = P.extrude(poly, 0.010 * h, { name: 'cape', color: color, roughness: 0.85 });
      C.rotateX(cape, 6);
      C.translate(cape, 0, h * 0.845, -shoulderW * 0.62);
      add(cape);
    }
    if (type === 'belt') {
      var belt = P.torus(waistW * 1.42, 0.011 * h, 46, 12,
        { name: 'belt', color: color, metalness: 0.25, roughness: 0.55 });
      C.scaleM(belt, 1, 1.35, 0.80);
      C.translate(belt, 0, h * 0.615, 0);
      add(belt);
      var buckle = P.box(0.035 * h, 0.030 * h, 0.012 * h,
        { name: 'buckle', color: '#c9a227', metalness: 0.85, roughness: 0.3 });
      C.translate(buckle, 0, h * 0.615, waistW * 1.12);
      add(buckle);
    }
    if (type === 'chestplate') {
      var cp = P.lathe([
        [0.0001, 0], [waistW * 1.36, 0], [waistW * 1.46, h * 0.08],
        [waistW * 1.62, h * 0.16], [shoulderW * 1.02, h * 0.24],
        [shoulderW * 0.74, h * 0.30], [shoulderW * 0.34, h * 0.335]
      ], 42, { name: 'chestplate', color: color, metalness: 0.85, roughness: 0.32 });
      C.scaleM(cp, 1, 1, 0.80);
      C.translate(cp, 0, h * 0.565, 0);
      add(cp);
    }
    if (type === 'boots') {
      [-1, 1].forEach(function (sx) {
        var boot = P.lathe([[0.0001, 0], [0.062 * h, 0], [0.055 * h, 0.06 * h], [0.050 * h, 0.22 * h], [0.0001, 0.225 * h]], 26, o);
        C.translate(boot, sx * hipW * 0.52, 0, 0);
        add(boot);
      });
    }
  }

  // ---------------- 装备 ----------------
  function prop(spec) {
    spec = spec || {};
    var kind = spec.kind || 'sword';
    var color = spec.color || '#8a8f96';
    var h = spec.height || 1.75;
    if (kind === 'sword') {
      // 右手握剑，剑尖朝下
      var g = { name: 'sword', color: color, metalness: 0.9, roughness: 0.25 };
      var handX = 0.108 * h, handY = h * 0.605, handZ = 0.02 * h;

      var blade = P.box(0.075 * h, 0.52 * h, 0.016 * h, g);
      C.translate(blade, handX, handY - 0.54 * h, handZ + 0.05 * h);
      add(blade);

      var guard = P.box(0.24 * h, 0.026 * h, 0.030 * h,
        { name: 'guard', color: '#c9a227', metalness: 0.9, roughness: 0.3 });
      C.translate(guard, handX, handY - 0.015 * h, handZ + 0.05 * h);
      add(guard);

      var grip = P.cylinder(0.017 * h, 0.017 * h, 0.10 * h, 14,
        { name: 'grip', color: '#3a2416', metalness: 0.05, roughness: 0.8 });
      C.translate(grip, handX, handY - 0.005 * h, handZ + 0.05 * h);
      add(grip);

      var pommel = P.sphere(0.022 * h, 14, 10,
        { name: 'pommel', color: '#c9a227', metalness: 0.9, roughness: 0.3 });
      C.translate(pommel, handX, handY + 0.115 * h, handZ + 0.05 * h);
      add(pommel);
    } else if (kind === 'staff') {
      var sh = { name: 'staff', color: color, metalness: 0.1, roughness: 0.7 };
      var pole = P.cylinder(0.016 * h, 0.016 * h, 1.15 * h, 14, sh);
      C.translate(pole, 0.112 * h, h * 0.48, 0.03 * h);
      add(pole);
      var orb = P.sphere(0.055 * h, 22, 16,
        { name: 'orb', color: '#6fd8ff', metalness: 0.2, roughness: 0.15 });
      C.translate(orb, 0.112 * h, h * 1.08, 0.03 * h);
      add(orb);
    }
  }

  global.__modelerChar = { human: human, hair: hair, cloth: cloth, prop: prop, add: add, parts: parts };
})(typeof globalThis !== 'undefined' ? globalThis : this);
