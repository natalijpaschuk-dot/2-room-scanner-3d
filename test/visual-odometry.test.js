const assert = require("assert");
const fs = require("fs");
const VO = require("../visual-odometry.js");

const K = { fx: 800, fy: 800, cx: 320, cy: 240 };
const D = 0.5;
const points = [
  { x: 0.3, y: 0.1, z: 2.0 },
  { x: -0.4, y: 0.2, z: 3.0 },
  { x: 0.1, y: -0.25, z: 1.2 }
];

for (const expected of points) {
  const pair = VO.syntheticForwardPair(expected, K, D);
  const recovered = VO.recoverForwardPoint(pair.first, pair.second, K, D);
  assert(recovered);
  assert(Math.abs(recovered.point.x - expected.x) < 1e-9);
  assert(Math.abs(recovered.point.y - expected.y) < 1e-9);
  assert(Math.abs(recovered.point.z - expected.z) < 1e-9);
  assert(recovered.reprojectionErrorPx < 1e-8);
}

const pair = VO.syntheticForwardPair(points[0], K, D);
const outlier = {
  first: pair.first,
  second: { u: pair.second.u + 35, v: pair.second.v - 28 }
};
const outlierRecovered = VO.recoverForwardPoint(outlier.first, outlier.second, K, D);
if (outlierRecovered) assert(outlierRecovered.reprojectionErrorPx > 2);
const filtered = VO.recoverForwardPoints([
  { first: pair.first, second: pair.second },
  outlier
], K, D, 2);
assert.strictEqual(filtered.length, 1);

const reversed = VO.recoverForwardPoint(pair.second, pair.first, K, D);
assert.strictEqual(reversed, null);

const w = 64, h = 64;
const grayA = new Uint8ClampedArray(w * h);
const grayB = new Uint8ClampedArray(w * h);
for (let i = 0; i < grayA.length; i++) grayA[i] = (i * 37 + (i % 13) * 17) % 256;
const dx = 3, dy = 2, radius = 5;
for (let y = radius; y < h - radius; y++) {
  for (let x = radius; x < w - radius; x++) {
    grayB[(y + dy) * w + x + dx] = grayA[y * w + x];
  }
}
const matches = VO.matchFeatures(grayA, grayB, w, h, [{ u: 20, v: 20 }], 7, 3, 0.95);
assert.strictEqual(matches.length, 1);
assert(Math.abs(matches[0].second.u - 23) <= 1);
assert(Math.abs(matches[0].second.v - 22) <= 1);
assert(matches[0].score > 0.95);

const iw = 64, ih = 64;
const integratedK = { fx: 50, fy: 50, cx: 32, cy: 32 };
const integratedD = 0.2;
const worldPoints = [
  { x: -0.2, y: 0.1, z: 1.0 },
  { x: 0.375, y: -0.225, z: 1.5 },
  { x: 0.04, y: 0.2, z: 0.8 }
];
const integratedA = new Uint8ClampedArray(iw * ih);
const integratedB = new Uint8ClampedArray(iw * ih);
const integratedFeatures = [];
worldPoints.forEach((point, index) => {
  const pair = VO.syntheticForwardPair(point, integratedK, integratedD);
  const first = { u: Math.round(pair.first.u), v: Math.round(pair.first.v) };
  const second = { u: Math.round(pair.second.u), v: Math.round(pair.second.v) };
  integratedFeatures.push(first);
  for (let dy = -3; dy <= 3; dy++) {
    for (let dx = -3; dx <= 3; dx++) {
      const value = (index * 53 + (dx + 3) * 31 + (dy + 3) * 17 + (dx * dy + 9) * 13) % 256;
      integratedA[(first.v + dy) * iw + first.u + dx] = value;
      integratedB[(second.v + dy) * iw + second.u + dx] = value;
    }
  }
});
const integratedMatches = VO.matchFeatures(
  integratedA, integratedB, iw, ih, integratedFeatures, 6, 3, 0.9
);
assert(integratedMatches.length >= 2);
const integratedPoints = VO.recoverForwardPoints(integratedMatches, integratedK, integratedD, 8);
assert(integratedPoints.length >= 2);
for (const recovered of integratedPoints) {
  assert(recovered.point.z > integratedD);
  assert(recovered.point.z < 2);
}
assert(VO.detectFeatures(integratedA, iw, ih, 20, 100).length > 0);

const html = fs.readFileSync(__dirname + "/../visual-odometry.html", "utf8");
assert(!html.includes('<script src="visual-odometry.js"></script>'));
assert(html.includes("root.VisualOdometry = factory()"));

console.log("visual-odometry tests passed");
