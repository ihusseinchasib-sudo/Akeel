const fs = require('fs');
const path = require('path');
const { PNG } = require('pngjs');

// Read the generated cropped logo and refine edge transparency:
// Any pixel on outer edges that isn't the crisp logo contour is set to 0.
const fileBuffer = fs.readFileSync('./public/akeel-logo.png');
const png = PNG.sync.read(fileBuffer);
const { width, height } = png;

// Perform flood fill from all four corners to erase any leftover outer noise / shadow halo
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
  const r = png.data[idx];
  const g = png.data[idx+1];
  const b = png.data[idx+2];
  const a = png.data[idx+3];

  if (a === 0) {
    queue.push([x+1, y], [x-1, y], [x, y+1], [x, y-1]);
    continue;
  }

  // If this pixel is part of the outer background/shadow (not the crisp white border > 210 and not inside black logo):
  // The outer white border is bright white (r > 220, g > 220, b > 220).
  // The soft drop shadow/checkerboard remnants are r < 200 and outside.
  if (r < 215 || g < 215 || b < 215) {
    png.data[idx+3] = 0; // Make transparent
    queue.push([x+1, y], [x-1, y], [x, y+1], [x, y-1]);
  }
}

// Autocrop tightly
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

console.log('Finished refining logo transparency. Final dimensions:', cropW, 'x', cropH);
