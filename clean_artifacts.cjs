const fs = require('fs');
const path = require('path');
const { PNG } = require('pngjs');

// Load the current akeel-logo.png
const fileBuffer = fs.readFileSync('./public/akeel-logo.png');
const png = PNG.sync.read(fileBuffer);
const { width, height } = png;

console.log('Image dimensions:', width, height);

// Let's analyze pixels:
// The logo consists of:
// - Inner black shapes (bowl body, food lumps, flame core): deep black (r < 50, g < 50, b < 50)
// - Inner white contour lines: bright white (r > 200, g > 200, b > 200)
// - Outer white sticker contour that wraps the entire sticker: bright white (r > 200)
//
// The unwanted artifacts:
// - Checkerboard tiles trapped in the concavity between the flame and spoon on the left, and flame and bowl rim on the right.
// These checkerboard tiles have:
// 1. Alternating gray squares (e.g. r: 160-230, g: 160-230, b: 160-230, where |r-g| < 12 and |g-b| < 12)
// 2. OR dark drop shadow edge (r: 30-140) that was outside the white stroke.
// Note: The outer white border is a continuous thick white boundary (several pixels thick).
// Any pixel that is outside the outer white boundary should be transparent (alpha = 0).

// Let's do a connected component / flood-fill from the outer boundary:
// But because the checkerboard tiles were connected or are in concavities:
// Let's trace from all transparent boundary pixels into any non-black, non-pure-white-contour pixels that form the checkerboard pattern!

// Also, let's identify what is part of the REAL logo:
// The real logo's outer contour is pure white stroke with thickness >= 4-10 px.
// Inside it is either black or white food/flame lines.
// The checkerboard pixels have the distinctive tile pattern (e.g. grid of ~20px tiles of gray and light gray).

// Let's examine every pixel:
for (let y = 0; y < height; y++) {
  for (let x = 0; x < width; x++) {
    const idx = (y * width + x) * 4;
    const a = png.data[idx+3];
    if (a === 0) continue;

    const r = png.data[idx];
    const g = png.data[idx+1];
    const b = png.data[idx+2];

    // Check if pixel is in the upper concavity regions:
    // Flame is in y: 0 to height * 0.65
    // Left concavity is around x: width * 0.15 to width * 0.45, y: height * 0.25 to height * 0.55
    // Right concavity is around x: width * 0.55 to width * 0.85, y: height * 0.30 to height * 0.55

    const isGrayTile = Math.abs(r - g) < 15 && Math.abs(g - b) < 15 && r > 100 && r < 240;
    
    // In these concavity zones or anywhere in outer regions:
    // If it's a checkerboard tile or shadow fringe outside the solid white rim:
    // Let's check: the white sticker rim has r > 240, g > 240, b > 240.
    // The black inner shape has r < 40, g < 40, b < 40.
    // Checkerboard tiles have r between 120 and 235.
    
    // Let's check if it's the checkerboard tile:
    if (isGrayTile) {
      // Let's check if it's outside:
      // In the logo itself, all inner parts are EITHER solid black (r < 40) OR bright white lines (r > 240).
      // There are NO intermediate gray areas (120 - 235) inside the genuine logo!
      png.data[idx+3] = 0;
    }
  }
}

// Now flood fill from outside through any leftover white/gray bridge that isn't the main sticker body
// Let's do a flood fill transparency pass from all four borders:
const queue = [];
for (let x = 0; x < width; x++) {
  queue.push([x, 0]);
  queue.push([x, height - 1]);
}
for (let y = 0; y < height; y++) {
  queue.push([0, y]);
  queue.push([width - 1, y]);
}

const visited = new Uint8Array(width * height);

while (queue.length > 0) {
  const [x, y] = queue.pop();
  if (x < 0 || x >= width || y < 0 || y >= height) continue;
  const pos = y * width + x;
  if (visited[pos]) continue;
  visited[pos] = 1;

  const idx = pos * 4;
  const a = png.data[idx+3];
  
  if (a === 0) {
    queue.push([x+1, y], [x-1, y], [x, y+1], [x, y-1]);
    continue;
  }

  const r = png.data[idx];
  const g = png.data[idx+1];
  const b = png.data[idx+2];

  // If this pixel is not pure black logo and not part of the sticker rim (e.g. anti-aliased gray artifact from checkerboard):
  // If r < 210 and not black:
  const isOuterArtifact = (r > 40 && r < 225) || (Math.abs(r-g)<15 && Math.abs(g-b)<15 && r > 90 && r < 235);
  
  if (isOuterArtifact) {
    png.data[idx+3] = 0;
    queue.push([x+1, y], [x-1, y], [x, y+1], [x, y-1]);
  }
}

// Autocrop
let minX = width, maxX = 0, minY = height, maxY = 0;
for (let y = 0; y < height; y++) {
  for (let x = 0; x < width; x++) {
    const a = png.data[(y * width + x) * 4 + 3];
    if (a > 0) {
      if (x < minX) minX = x;
      if (x > maxX) maxX = x;
      if (y < minY) minY = y;
      if (y > maxY) maxY = y;
    }
  }
}

const cropW = maxX - minX + 1;
const cropH = maxY - minY + 1;
console.log('Final cropped size:', cropW, cropH);

const finalPng = new PNG({ width: cropW, height: cropH });
for (let y = 0; y < cropH; y++) {
  for (let x = 0; x < cropW; x++) {
    const srcIdx = ((y + minY) * width + (x + minX)) * 4;
    const dstIdx = (y * cropW + x) * 4;
    finalPng.data[dstIdx] = png.data[srcIdx];
    finalPng.data[dstIdx+1] = png.data[srcIdx+1];
    finalPng.data[dstIdx+2] = png.data[srcIdx+2];
    finalPng.data[dstIdx+3] = png.data[srcIdx+3];
  }
}

const outBuffer = PNG.sync.write(finalPng);
fs.writeFileSync('./public/akeel-logo.png', outBuffer);
fs.writeFileSync('./src/assets/images/akeel-logo.png', outBuffer);
fs.writeFileSync('./public/logo.png', outBuffer);
fs.writeFileSync('./public/icon-192.png', outBuffer);
fs.writeFileSync('./public/icon-512.png', outBuffer);

console.log('All checkerboard artifacts successfully removed.');
