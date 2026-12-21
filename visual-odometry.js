(function (root, factory) {
  if (typeof module === "object" && module.exports) module.exports = factory();
  else root.VisualOdometry = factory();
})(typeof self !== "undefined" ? self : this, function () {
  "use strict";

  function toNormalized(pixel, K) {
    return {
      x: (pixel.u - K.cx) / K.fx,
      y: (pixel.v - K.cy) / K.fy
    };
  }

  function toPixel(point, K) {
    return {
      u: K.fx * point.x / point.z + K.cx,
      v: K.fy * point.y / point.z + K.cy
    };
  }

  function syntheticForwardPair(point, K, D) {
    if (!(point.z > D) || !(D > 0)) throw new Error("Point must be in front of both cameras");
    return {
      first: toPixel(point, K),
      second: toPixel({ x: point.x, y: point.y, z: point.z - D }, K)
    };
  }

  function recoverForwardPoint(first, second, K, D) {
    if (!(D > 0) || !K || !(K.fx > 0) || !(K.fy > 0)) return null;
    const a = toNormalized(first, K);
    const b = toNormalized(second, K);
    const denominator = a.x * a.x + a.y * a.y;
    if (denominator < 1e-8) return null;
    const lambda = (a.x * b.x + a.y * b.y) / denominator;
    if (!(lambda > 1)) return null;
    const z = D * lambda / (lambda - 1);
    if (!Number.isFinite(z) || z <= D) return null;
    const point = { x: z * a.x, y: z * a.y, z };
    const projected = toPixel({ x: point.x, y: point.y, z: point.z - D }, K);
    const reprojectionErrorPx = Math.hypot(projected.u - second.u, projected.v - second.v);
    if (!Number.isFinite(reprojectionErrorPx)) return null;
    return { point, lambda, reprojectionErrorPx };
  }

  function recoverForwardPoints(matches, K, D, maxReprojectionErrorPx) {
    const limit = maxReprojectionErrorPx == null ? 3 : maxReprojectionErrorPx;
    const result = [];
    for (const match of matches) {
      const recovered = recoverForwardPoint(match.first, match.second, K, D);
      if (recovered && recovered.reprojectionErrorPx <= limit) result.push(recovered);
    }
    return result;
  }

  function detectFeatures(gray, w, h, maxFeatures, minScore) {
    const limit = maxFeatures == null ? 80 : maxFeatures;
    const threshold = minScore == null ? 1000 : minScore;
    const candidates = [];
    for (let y = 2; y < h - 2; y++) {
      for (let x = 2; x < w - 2; x++) {
        let sxx = 0, syy = 0, sxy = 0;
        for (let dy = -1; dy <= 1; dy++) {
          for (let dx = -1; dx <= 1; dx++) {
            const i = (y + dy) * w + x + dx;
            const ix = (gray[i + 1] - gray[i - 1]) * 0.5;
            const iy = (gray[i + w] - gray[i - w]) * 0.5;
            sxx += ix * ix;
            syy += iy * iy;
            sxy += ix * iy;
          }
        }
        const trace = sxx + syy;
        const score = sxx * syy - sxy * sxy - 0.04 * trace * trace;
        if (score > threshold) candidates.push({ u: x, v: y, score });
      }
    }
    candidates.sort((a, b) => b.score - a.score);
    const selected = [];
    for (const candidate of candidates) {
      let separate = true;
      for (const other of selected) {
        if (Math.hypot(other.u - candidate.u, other.v - candidate.v) < 6) {
          separate = false;
          break;
        }
      }
      if (separate) selected.push(candidate);
      if (selected.length >= limit) break;
    }
    return selected;
  }

  function patchNCC(grayA, grayB, w, h, ax, ay, bx, by, radius) {
    let count = 0, sumA = 0, sumB = 0;
    for (let dy = -radius; dy <= radius; dy++) {
      for (let dx = -radius; dx <= radius; dx++) {
        const x1 = ax + dx, y1 = ay + dy, x2 = bx + dx, y2 = by + dy;
        if (x1 < 0 || y1 < 0 || x1 >= w || y1 >= h || x2 < 0 || y2 < 0 || x2 >= w || y2 >= h) return -2;
        sumA += grayA[y1 * w + x1];
        sumB += grayB[y2 * w + x2];
        count++;
      }
    }
    const meanA = sumA / count, meanB = sumB / count;
    let numerator = 0, denominatorA = 0, denominatorB = 0;
    for (let dy = -radius; dy <= radius; dy++) {
      for (let dx = -radius; dx <= radius; dx++) {
        const a = grayA[(ay + dy) * w + ax + dx] - meanA;
        const b = grayB[(by + dy) * w + bx + dx] - meanB;
        numerator += a * b;
        denominatorA += a * a;
        denominatorB += b * b;
      }
    }
    if (denominatorA <= 0 || denominatorB <= 0) return -2;
    return numerator / Math.sqrt(denominatorA * denominatorB);
  }

  function matchFeatures(grayA, grayB, w, h, features, searchRadius, patchRadius, minScore) {
    const radius = searchRadius == null ? 20 : searchRadius;
    const patch = patchRadius == null ? 4 : patchRadius;
    const threshold = minScore == null ? 0.65 : minScore;
    const matches = [];
    for (const feature of features) {
      let bestScore = -2, bestU = feature.u, bestV = feature.v;
      const minX = Math.max(patch, feature.u - radius);
      const maxX = Math.min(w - patch - 1, feature.u + radius);
      const minY = Math.max(patch, feature.v - radius);
      const maxY = Math.min(h - patch - 1, feature.v + radius);
      for (let y = minY; y <= maxY; y++) {
        for (let x = minX; x <= maxX; x++) {
          const score = patchNCC(grayA, grayB, w, h, feature.u, feature.v, x, y, patch);
          if (score > bestScore) {
            bestScore = score;
            bestU = x;
            bestV = y;
          }
        }
      }
      if (bestScore >= threshold) {
        matches.push({
          first: { u: feature.u, v: feature.v },
          second: { u: bestU, v: bestV },
          score: bestScore
        });
      }
    }
    return matches;
  }

  return {
    toNormalized,
    toPixel,
    syntheticForwardPair,
    recoverForwardPoint,
    recoverForwardPoints,
    detectFeatures,
    matchFeatures
  };
});
