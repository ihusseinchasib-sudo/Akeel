const fs = require('fs');
const { PNG } = require('pngjs');

const fileBuffer = fs.readFileSync('./public/akeel-logo.png');
const png = PNG.sync.read(fileBuffer);
const { width, height } = png;

// Let's inspect any leftover white/gray tile fragments outside the sticker boundary.
// Note: In the screenshot provided by the user:
// 1. On the left side: between the spoon handle (approx x: 100-240, y: 180-350) and the flame (x: 230-320, y: 150-350), there were some remaining checkerboard tiles!
// 2. On the right side: between the right flame contour (x: 350-450, y: 250-380) and the bowl right wing (x: 400-500, y: 350-450), there were checkerboard tiles!

// How to cleanly identify:
// Outside the black shapes, the sticker has a white border of thickness ~15-25px.
// Any white/gray pixel that is further than 28px away from ANY black pixel (r < 60, g < 60, b < 60) is NOT part of the logo's sticker outline, but is a checkerboard tile!

// Let's compute distance to nearest black pixel for every pixel in the image:
const isBlack = new Uint8Array(width * height);
for (let y = 0; y < height; y++) {
  for (let x = 0; x < width; x++) {
    const idx = (y * width + x) * 4;
    const a = png.data[idx+3];
    if (a > 0) {
      const r = png.data[idx];
      const g = png.data[idx+1];
      const b = png.data[idx+2];
      if (r < 65 && g < 65 && b < 65) {
        isBlack[y * width + x] = 1;
      }
    }
  }
}

// Distance transform from all black pixels:
// For every pixel, find distance to closest isBlack pixel:
const maxStickerRadius = 24; // The genuine white outline around the black shape is at most 18-22px thick
for (let y = 0; y < height; y++) {
  for (let x = 0; x < width; x++) {
    const idx = (y * width + x) * 4;
    if (png.data[idx+3] === 0) continue;
    if (isBlack[y * width + x] === 1) continue;

    // Check if there is any black pixel within maxStickerRadius
    let foundBlackNearby = false;
    for (let dy = -maxStickerRadius; dy <= maxStickerRadius && !foundBlackNearby; dy++) {
      const ny = y + dy;
      if (ny < 0 || ny >= height) continue;
      for (let dx = -maxStickerRadius; dx <= maxStickerRadius; dx++) {
        const nx = x + dx;
        if (nx < 0 || nx >= width) continue;
        if (dx * dx + dy * dy <= maxStickerRadius * maxStickerRadius) {
          if (isBlack[ny * width + nx] === 1) {
            foundBlackNearby = true;
            break;
          }
        }
      }
    }

    if (!foundBlackNearby) {
      // It's definitely a leftover checkerboard tile / artifact! Make it 100% transparent!
      png.data[idx+0] = 0;
      png.data[idx+1] = 0;
      png.data[idx+2] = 0;
      png.data[idx+3] = 0;
    }
  }
}

// Now smooth and autocrop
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
console.log('Distance-based cleaned size:', cropW, cropH);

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

console.log('Successfully applied distance-transform to remove any stray checkerboard pixels!');
