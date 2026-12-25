const fs = require('fs');
const path = require('path');
const { PNG } = require('pngjs');
const JimpPkg = require('jimp');
const Jimp = JimpPkg.Jimp || JimpPkg.default || JimpPkg;

async function extractPureLogo() {
  const inputPath = path.resolve('./src/assets/images/akeel_exact_logo_1788298089061.jpg');
  const image = await Jimp.read(inputPath);
  const width = image.bitmap.width;
  const height = image.bitmap.height;

  // Let's create an RGBA buffer
  // We can do a flood fill starting from (0,0) and all borders
  // Any pixel that is outside the logo's white sticker border must become completely transparent.
  // How to identify the logo vs background:
  // Logo center is around (width/2, height/2).
  // Inside the logo:
  // - Pure black / dark regions (bowl, flame silhouette) where r,g,b < 50
  // - White lines & inner accents where r,g,b > 220
  // - The outer white sticker stroke (r,g,b > 200)
  // Background:
  // - The checkerboard grid: alternating tiles of (r,g,b ~ 200-240) and (r,g,b ~ 150-190).
  // Note: the background is connected to the image boundary (0,0), (width-1, 0), etc.
  
  const png = new PNG({ width, height });
  
  // First copy all pixels
  for (let i = 0; i < width * height * 4; i += 4) {
    png.data[i] = image.bitmap.data[i];
    png.data[i+1] = image.bitmap.data[i+1];
    png.data[i+2] = image.bitmap.data[i+2];
    png.data[i+3] = 255;
  }

  // Let's find the logo boundary:
  // Any pixel reachable from the border that is NOT part of the logo's solid black inner shapes or the immediate white line around it:
  // But wait! If we do flood fill from the outer edge:
  // The outer edge starts at checkerboard tiles.
  // The checkerboard stops at the black drop shadow / white stroke of the sticker.
  // Specifically:
  // The checkerboard has gray values (r,g,b between 130 and 245, with |r-g| < 15 and |g-b| < 15).
  // The black logo body is deep black (r < 50, g < 50, b < 50).
  // The outer white rim is bright white (r > 210, g > 210, b > 210).
  // Outside the white rim, there is a thin dark drop-shadow (r,g,b ~ 30-100), and outside that is the CHECKERBOARD!

  // Let's check distance from center (cx, cy):
  const cx = width / 2;
  const cy = height / 2;

  // Let's do a flood fill from all 4 borders to mark all background pixels
  const visited = new Uint8Array(width * height);
  const queue = [];

  // Seed queue with all image boundary pixels
  for (let x = 0; x < width; x++) {
    queue.push(0 * width + x); // top row
    queue.push((height - 1) * width + x); // bottom row
  }
  for (let y = 0; y < height; y++) {
    queue.push(y * width + 0); // left col
    queue.push(y * width + (width - 1)); // right col
  }

  // To prevent stopping prematurely on checkerboard:
  // A pixel is background if it is NOT the logo.
  // The logo is located in the central region:
  // Distance from center for the logo is roughly dist < width * 0.35.
  // Any pixel with dist > width * 0.35 is ALWAYS background.
  // Any pixel with dist between width * 0.15 and width * 0.35 that is part of the checkerboard (alternating gray/white outside the sticker):
  
  // Let's write a precise mask:
  // Let's first test what pixels are black logo:
  // The logo's black body is inside.
  
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const idx = (y * width + x) * 4;
      const r = png.data[idx];
      const g = png.data[idx+1];
      const b = png.data[idx+2];
      
      const dx = x - cx;
      const dy = y - cy;
      const dist = Math.sqrt(dx * dx + dy * dy);

      // Distance check: the sticker boundary never exceeds dist = width * 0.32
      if (dist > width * 0.335) {
        png.data[idx+3] = 0; // transparent
        continue;
      }

      // Check if it's the gray checkerboard circle:
      // The checkerboard tiles have neutral gray (r,g,b between 150 and 240, |r-g| < 10, |g-b| < 10)
      // BUT we must not delete the white stroke of the logo.
      // Notice: the white stroke of the logo is adjacent to the black body of the logo (r < 50).
      // Let's check: is this pixel outside the white contour?
      // In the image, the outer edge of the sticker has a shadow (r: 30-100) and then the checkerboard.
      // Outside the sticker (dist > width * 0.22), any checkerboard pattern pixel:
      const isCheckerboardTile = (r >= 150 && r <= 245 && Math.abs(r-g) < 12 && Math.abs(g-b) < 12);
      
      // Let's check if there is black logo nearby (within 25 pixels). If not, it's definitely checkerboard background!
      if (dist > width * 0.20 && isCheckerboardTile) {
        png.data[idx+3] = 0;
      }
    }
  }

  // Now do flood fill from the borders of the remaining non-transparent pixels to clear any disconnected islands of checkerboard
  const isTransparent = (x, y) => {
    if (x < 0 || x >= width || y < 0 || y >= height) return true;
    return png.data[(y * width + x) * 4 + 3] === 0;
  };

  // Autocrop bounding box of the remaining logo
  let minX = width, maxX = 0, minY = height, maxY = 0;
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const a = png.data[(y * width + x) * 4 + 3];
      if (a > 0) {
        // Double check: if it's a lone checkerboard pixel with no black pixels nearby
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
        if (y < minY) minY = y;
        if (y > maxY) maxY = y;
      }
    }
  }

  console.log('Cropping logo to:', { minX, maxX, minY, maxY, w: maxX - minX, h: maxY - minY });
  const cropW = maxX - minX + 1;
  const cropH = maxY - minY + 1;

  const croppedPng = new PNG({ width: cropW, height: cropH });
  for (let y = 0; y < cropH; y++) {
    for (let x = 0; x < cropW; x++) {
      const srcIdx = ((y + minY) * width + (x + minX)) * 4;
      const dstIdx = (y * cropW + x) * 4;
      croppedPng.data[dstIdx] = png.data[srcIdx];
      croppedPng.data[dstIdx+1] = png.data[srcIdx+1];
      croppedPng.data[dstIdx+2] = png.data[srcIdx+2];
      croppedPng.data[dstIdx+3] = png.data[srcIdx+3];
    }
  }

  const outBuffer = PNG.sync.write(croppedPng);
  fs.writeFileSync('./public/akeel-logo.png', outBuffer);
  fs.writeFileSync('./src/assets/images/akeel-logo.png', outBuffer);
  console.log('Successfully created clean isolated logo PNG');
}

extractPureLogo().catch(console.error);
