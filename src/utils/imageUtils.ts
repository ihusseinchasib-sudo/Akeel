/**
 * Utility functions for handling, compressing, and validating meal photos from device or camera
 */

export function compressImage(
  imgSource: HTMLImageElement | HTMLVideoElement,
  maxDim = 1200,
  quality = 0.84
): string {
  const canvas = document.createElement('canvas');
  let width =
    imgSource instanceof HTMLVideoElement
      ? imgSource.videoWidth || 640
      : imgSource.naturalWidth || imgSource.width;
  let height =
    imgSource instanceof HTMLVideoElement
      ? imgSource.videoHeight || 480
      : imgSource.naturalHeight || imgSource.height;

  if (width > maxDim || height > maxDim) {
    if (width > height) {
      height = Math.round((height * maxDim) / width);
      width = maxDim;
    } else {
      width = Math.round((width * maxDim) / height);
      height = maxDim;
    }
  }

  canvas.width = Math.max(width, 100);
  canvas.height = Math.max(height, 100);

  const ctx = canvas.getContext('2d');
  if (!ctx) return '';
  ctx.drawImage(imgSource, 0, 0, canvas.width, canvas.height);
  return canvas.toDataURL('image/jpeg', quality);
}

/**
 * Reads and compresses files uploaded from the user device
 */
export async function processImageFiles(
  files: FileList | File[],
  currentPhotosCount = 0,
  maxPhotos = 5
): Promise<string[]> {
  const fileArray = Array.from(files);
  const imageFiles = fileArray.filter((f) => f.type.startsWith('image/'));
  if (imageFiles.length === 0) return [];

  const remainingSlots = Math.max(0, maxPhotos - currentPhotosCount);
  const filesToProcess = imageFiles.slice(0, remainingSlots);

  const promises = filesToProcess.map((file) => {
    return new Promise<string>((resolve) => {
      const reader = new FileReader();
      reader.onload = (e) => {
        const result = e.target?.result as string;
        if (!result) {
          resolve('');
          return;
        }
        const img = new Image();
        img.onload = () => {
          const compressed = compressImage(img, 1200, 0.84);
          resolve(compressed || result);
        };
        img.onerror = () => {
          resolve(result);
        };
        img.src = result;
      };
      reader.onerror = () => resolve('');
      reader.readAsDataURL(file);
    });
  });

  const results = await Promise.all(promises);
  return results.filter((url) => Boolean(url));
}
