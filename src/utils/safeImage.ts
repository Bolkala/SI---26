/**
 * Memory-safe client-side image compression.
 * Uses ObjectURL (never reads raw multi-MB files as base64 strings into JS heap)
 * and resizes directly onto a compact canvas so mobile browsers and preview iframes
 * never crash or reset when selecting large camera/gallery photos.
 */
export function compressImageFileSafe(
  file: File,
  maxEdge = 640,
  quality = 0.72,
): Promise<string> {
  return new Promise((resolve, reject) => {
    const objectUrl = URL.createObjectURL(file);
    let cleaned = false;

    const cleanup = () => {
      if (!cleaned) {
        cleaned = true;
        try {
          URL.revokeObjectURL(objectUrl);
        } catch {
          // ignore
        }
      }
    };

    const drawToDataUrl = (source: CanvasImageSource, natW: number, natH: number): string => {
      const safeW = Math.max(1, natW || 640);
      const safeH = Math.max(1, natH || 640);
      const scale = Math.min(1, maxEdge / Math.max(safeW, safeH));
      const w = Math.max(1, Math.round(safeW * scale));
      const h = Math.max(1, Math.round(safeH * scale));
      const canvas = document.createElement('canvas');
      canvas.width = w;
      canvas.height = h;
      const ctx = canvas.getContext('2d');
      if (!ctx) {
        throw new Error('Canvas unavailable');
      }
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, w, h);
      ctx.drawImage(source, 0, 0, w, h);
      return canvas.toDataURL('image/jpeg', quality);
    };

    // Prefer createImageBitmap with native downscaling when available (lowest RAM spike)
    if (typeof createImageBitmap === 'function') {
      createImageBitmap(file)
        .then((bitmap) => {
          try {
            const dataUrl = drawToDataUrl(bitmap, bitmap.width, bitmap.height);
            bitmap.close?.();
            cleanup();
            resolve(dataUrl);
          } catch (err) {
            bitmap.close?.();
            cleanup();
            reject(err);
          }
        })
        .catch(() => {
          // Fallback to HTMLImageElement + ObjectURL
          const img = new Image();
          img.onload = () => {
            try {
              const dataUrl = drawToDataUrl(img, img.naturalWidth, img.naturalHeight);
              cleanup();
              resolve(dataUrl);
            } catch (err) {
              cleanup();
              reject(err);
            }
          };
          img.onerror = () => {
            cleanup();
            reject(new Error('Could not decode image.'));
          };
          img.src = objectUrl;
        });
      return;
    }

    const img = new Image();
    img.onload = () => {
      try {
        const dataUrl = drawToDataUrl(img, img.naturalWidth, img.naturalHeight);
        cleanup();
        resolve(dataUrl);
      } catch (err) {
        cleanup();
        reject(err);
      }
    };
    img.onerror = () => {
      cleanup();
      reject(new Error('Could not decode image.'));
    };
    img.src = objectUrl;
  });
}
