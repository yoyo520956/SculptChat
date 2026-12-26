// test_modeler.js —— 在 node 里跑建模内核，验证网格
const fs = require('fs');
const vm = require('vm');
const path = require('path');

const dir = path.join(__dirname, 'SculptChat/Resources');
const files = ['modeler.js', 'modeler_prims.js', 'modeler_hair.js', 'modeler_char.js', 'modeler_api.js'];

const ctx = vm.createContext({ console, Math, JSON });
for (const f of files) {
  vm.runInContext(fs.readFileSync(path.join(dir, f), 'utf8'), ctx, { filename: f });
}

const script = `
  M.reset();
  M.human({ height: 1.78, gender: 'female', build: 'slim', skin: '#e8bd9f',
            hairStyle: 'ponytail', hairColor: '#5a2f1a', elfEar: true,
            eyeColor: '#2f6b4a' });
  M.cloth({ type: 'armor', color: '#7a6a52', height: 1.78 });
  M.cloth({ type: 'pants', color: '#3d3a36', height: 1.78 });
  M.cloth({ type: 'boots', color: '#4a3a2c', height: 1.78 });
  M.prop({ kind: 'sword', height: 1.78 });
  M.finish();
`;
vm.runInContext(script, ctx, { filename: 'scene.js' });
const parts = vm.runInContext('M.__parts()', ctx);

let totalV = 0, totalF = 0;
const bbox = [[1e9, 1e9, 1e9], [-1e9, -1e9, -1e9]];
for (const p of parts) {
  totalV += p.positions.length;
  totalF += p.indices.length;
  for (const v of p.positions) {
    for (let i = 0; i < 3; i++) {
      bbox[0][i] = Math.min(bbox[0][i], v[i]);
      bbox[1][i] = Math.max(bbox[1][i], v[i]);
    }
  }
}
console.log('parts:', parts.length, 'verts:', totalV, 'tris:', totalF);
console.log('bbox:', bbox.map(b => b.map(x => +x.toFixed(3))));
console.log('names:', parts.map(p => p.name).join(','));

// 导出 OBJ 供 trimesh 校验
let obj = '# SculptChat test\n';
let off = 1;
for (const p of parts) {
  obj += `o ${p.name}\n`;
  for (const v of p.positions) obj += `v ${v[0]} ${v[1]} ${v[2]}\n`;
  for (const n of p.normals) obj += `vn ${n[0]} ${n[1]} ${n[2]}\n`;
  for (const f of p.indices) {
    obj += `f ${f[0] + off}//${f[0] + off} ${f[1] + off}//${f[1] + off} ${f[2] + off}//${f[2] + off}\n`;
  }
  off += p.positions.length;
}
fs.writeFileSync('/tmp/char_test.obj', obj);
fs.writeFileSync('/tmp/char_parts.json', JSON.stringify(parts));
console.log('obj bytes:', obj.length);
