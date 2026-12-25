import Jimp from 'jimp';
import path from 'path';
import fs from 'fs';

async function processLogo() {
  const inputPath = path.resolve('./src/assets/images/akeel_exact_logo_1788298089061.jpg');
  const outputPath = path.resolve('./public/akeel-logo.png');
  const srcOutputPath = path.resolve('./src/assets/images/akeel-logo.png');

  console.log('Loading image:', inputPath);
  const image = await Jimp.read(inputPath);
  
  // Find bounding box of the actual logo and make the checkerboard transparent
  const width = image.bitmap.width;
  const height = image.bitmap.height;

  // Let's analyze pixels:
  // The checkerboard consists of alternating light-gray (#CCCCCC - #FFFFFF) or similar squares in the background outside the sticker outline.
  // The sticker outline is pure white with a dark drop shadow.
  // Let's create a new RGBA transparent image
  const newImg = new Jimp(width, height, 0x00000000);

  let minX = width, maxX = 0, minY = height, maxY = 0;

  // Flood fill or distance from center or detect the background checkerboard
  // The checkerboard pattern is at corners (0,0), (width-1, 0), etc.
  // In the center is the black logo with white outline and drop shadow.
  
  // Let's detect non-background pixels:
  // Let's check color of corner (0,0) and surrounding area.
  // In generated image, the checkerboard squares are typically gray (#D4D4D4, #C0C0C0, #E0E0E0, #FFFFFF).
  
  image.scan(0, 0, width, height, function(x, y, idx) {
    const r = this.bitmap.data[idx + 0];
    const g = this.bitmap.data[idx + 1];
    const b = this.bitmap.data[idx + 2];
    const a = this.bitmap.data[idx + 3];

    // Check if pixel is part of the checkerboard grid outside
    // The logo core is dark (low r,g,b: < 60) or white stroke (> 230).
    // Let's check distance from center:
    const dx = x - width / 2;
    const dy = y - height / 2;
    const dist = Math.sqrt(dx * dx + dy * dy);

    // If it's near the edge and has neutral checkerboard color
    const isGray = Math.abs(r - g) < 10 && Math.abs(g - b) < 10 && Math.abs(r - b) < 10;
    
    // If it's outside the main circle/sticker or matches the checkerboard pattern:
    // Let's see: the logo is in the center.
    // If r,g,b are all between 170 and 235 and neutral gray, it's the checkerboard tile!
    // If it's pure white (>250) but in outer area, or checkerboard gray:
    if (dist > width * 0.44 || (isGray && r > 165 && r < 240 && dist > width * 0.32)) {
      // transparent
      newImg.bitmap.data[idx + 0] = 0;
      newImg.bitmap.data[idx + 1] = 0;
      newImg.bitmap.data[idx + 2] = 0;
      newImg.bitmap.data[idx + 3] = 0;
    } else {
      newImg.bitmap.data[idx + 0] = r;
      newImg.bitmap.data[idx + 1] = g;
      newImg.bitmap.data[idx + 2] = b;
      newImg.bitmap.data[idx + 3] = a;

      if (x < minX) minX = x;
      if (x > maxX) maxX = x;
      if (y < minY) minY = y;
      if (y > maxY) maxY = y;
    }
  });

  // Now crop tightly to minX, minY, maxX - minX, maxY - minY
  console.log('Bounding box:', { minX, minY, maxX, maxY });
  
  if (maxX > minX && maxY > minY) {
    const cropW = maxX - minX + 1;
    const cropH = maxY - minY + 1;
    newImg.crop(minX, minY, cropW, cropH);
  }

  // Also let's ensure any remaining outer light gray checkerboard pixels in the corners are transparent
  const finalW = newImg.bitmap.width;
  const finalH = newImg.bitmap.height;
  
  // Flood fill transparency from all 4 corners
  function floodTransparent(startX, startY) {
    const queue = [[startX, startY]];
    const visited = new Uint8Array(finalW * finalH);
    
    while(queue.length > 0) {
      const [cx, cy] = queue.pop();
      if (cx < 0 || cx >= finalW || cy < 0 || cy >= finalH) continue;
      const pos = cy * finalW + cx;
      if (visited[pos]) continue;
      visited[pos] = 1;
      
      const idx = (cy * finalW + cx) * 4;
      const r = newImg.bitmap.data[idx];
      const g = newImg.bitmap.data[idx+1];
      const b = newImg.bitmap.data[idx+2];
      const a = newImg.bitmap.data[idx+3];
      
      // If it's transparent already, continue flood
      if (a === 0) {
        queue.push([cx+1, cy], [cx-1, cy], [cx, cy+1], [cx, cy-1]);
        continue;
      }
      
      // If it's light gray or light checkerboard or white background outside
      const isLightOrGray = (r > 160 && g > 160 && b > 160) || (Math.abs(r-g)<15 && Math.abs(g-b)<15 && r > 140);
      // But NOT if it's the black logo (r < 60) or dark shadow
      if (isLightOrGray && !(r < 70 && g < 70 && b < 70)) {
        newImg.bitmap.data[idx+3] = 0; // make transparent
        queue.push([cx+1, cy], [cx-1, cy], [cx, cy+1], [cx, cy-1]);
      }
    }
  }

  floodTransparent(0, 0);
  floodTransparent(finalW - 1, 0);
  floodTransparent(0, finalH - 1);
  floodTransparent(finalW - 1, finalH - 1);

  // Autocrop again
  newImg.autocrop({ tolerance: 0.05, cropOnlyFrames: false });

  await newImg.writeAsync(outputPath);
  await newImg.writeAsync(srcOutputPath);
  console.log('Successfully saved clean transparent logo to:', outputPath, srcOutputPath);
}

processLogo().catch(err => console.error(err));
