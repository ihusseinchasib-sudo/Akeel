const fs = require('fs');
const path = require('path');
const { PNG } = require('pngjs');

// Let's create an exact, high-resolution PNG using pngjs from the image or draw pure clean transparent pixels
// But let's check if Jimp works in cjs or if we can use pure pngjs
async function run() {
  const JimpPkg = require('jimp');
  const Jimp = JimpPkg.Jimp || JimpPkg.default || JimpPkg;
  
  const inputPath = path.resolve('./src/assets/images/akeel_exact_logo_1788298089061.jpg');
  console.log('Reading image...');
  const image = await Jimp.read(inputPath);
  
  const width = image.bitmap.width;
  const height = image.bitmap.height;
  console.log('Image dimensions:', width, height);

  // We can write to a PNG with transparency
  const png = new PNG({ width, height });

  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const idx = (y * width + x) * 4;
      const r = image.bitmap.data[idx];
      const g = image.bitmap.data[idx+1];
      const b = image.bitmap.data[idx+2];
      
      const dx = x - width / 2;
      const dy = y - height / 2;
      const dist = Math.sqrt(dx * dx + dy * dy);

      // Check if it is the background checkerboard
      // The checkerboard has gray squares (~180-230) and light squares
      // The logo has:
      // - Black body (r < 70, g < 70, b < 70)
      // - White lines & inner white details & white sticker rim (r > 240, g > 240, b > 240)
      // - Shadow (r: 30-120) immediately hugging the white sticker rim
      // Outside the sticker + shadow radius (e.g. dist > width * 0.40) or anything that is the checkerboard pattern:
      
      const isCheckerboardGray = Math.abs(r - g) < 8 && Math.abs(g - b) < 8 && r >= 170 && r <= 235;
      const isOuterLight = dist > width * 0.38 && (r > 160 || isCheckerboardGray);
      const isFarOut = dist > width * 0.44;

      if (isFarOut || isOuterLight || (dist > width * 0.33 && isCheckerboardGray)) {
        png.data[idx] = 0;
        png.data[idx+1] = 0;
        png.data[idx+2] = 0;
        png.data[idx+3] = 0; // Transparent!
      } else {
        png.data[idx] = r;
        png.data[idx+1] = g;
        png.data[idx+2] = b;
        png.data[idx+3] = 255;
      }
    }
  }

  // Find non-transparent bounding box to crop tightly
  let minX = width, maxX = 0, minY = height, maxY = 0;
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const idx = (y * width + x) * 4;
      if (png.data[idx+3] > 0) {
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
        if (y < minY) minY = y;
        if (y > maxY) maxY = y;
      }
    }
  }

  console.log('Tight Bounding Box:', { minX, maxX, minY, maxY });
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
  console.log('Wrote transparent cropped PNG to ./public/akeel-logo.png and ./src/assets/images/akeel-logo.png');
}

run().catch(console.error);
