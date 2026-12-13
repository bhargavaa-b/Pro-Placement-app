import React, { useEffect, useState } from 'react';
import { THREELION_LOGO_DATA_URI } from '../assets/threeLlionLogoData';

interface ThreeLlionLogoProps {
  className?: string;
  size?: 'sm' | 'md' | 'lg' | 'xl';
  animated?: boolean;
  transparentBg?: boolean;
  zoom?: boolean;
}

let cachedTransparentLogoUri: string | null = null;

function createTransparentLogoUri(): Promise<string> {
  if (cachedTransparentLogoUri) {
    return Promise.resolve(cachedTransparentLogoUri);
  }
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => {
      try {
        const w = img.naturalWidth || img.width;
        const h = img.naturalHeight || img.height;
        const canvas = document.createElement('canvas');
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve(THREELION_LOGO_DATA_URI);
          return;
        }
        ctx.drawImage(img, 0, 0);
        const imageData = ctx.getImageData(0, 0, w, h);
        const data = imageData.data;

        let minX = w;
        let minY = h;
        let maxX = 0;
        let maxY = 0;

        for (let y = 0; y < h; y++) {
          for (let x = 0; x < w; x++) {
            const i = (y * w + x) * 4;
            const r = data[i];
            const g = data[i + 1];
            const b = data[i + 2];
            const max = Math.max(r, g, b);
            const min = Math.min(r, g, b);
            const lum = (r + g + b) / 3;
            const chroma = max - min;

            if (lum > 238 && chroma < 26) {
              data[i + 3] = 0;
            } else if (lum > 200 && chroma < 30) {
              const t = (238 - lum) / 38;
              data[i + 3] = Math.round(Math.max(0, Math.min(1, t)) * 255);
            }

            // Track tight bounding box of non-background artwork (skip outer 8px JPEG border)
            if (x > 8 && x < w - 8 && y > 8 && y < h - 8 && data[i + 3] > 28) {
              if (x < minX) minX = x;
              if (x > maxX) maxX = x;
              if (y < minY) minY = y;
              if (y > maxY) maxY = y;
            }
          }
        }
        ctx.putImageData(imageData, 0, 0);

        if (maxX > minX && maxY > minY) {
          const pad = 12;
          const sx = Math.max(0, minX - pad);
          const sy = Math.max(0, minY - pad);
          const sw = Math.min(w - sx, maxX - minX + pad * 2);
          const sh = Math.min(h - sy, maxY - minY + pad * 2);

          const cropped = document.createElement('canvas');
          cropped.width = sw;
          cropped.height = sh;
          const cCtx = cropped.getContext('2d');
          if (cCtx) {
            cCtx.drawImage(canvas, sx, sy, sw, sh, 0, 0, sw, sh);
            cachedTransparentLogoUri = cropped.toDataURL('image/png');
            resolve(cachedTransparentLogoUri);
            return;
          }
        }

        cachedTransparentLogoUri = canvas.toDataURL('image/png');
        resolve(cachedTransparentLogoUri);
      } catch {
        resolve(THREELION_LOGO_DATA_URI);
      }
    };
    img.onerror = () => resolve(THREELION_LOGO_DATA_URI);
    img.src = THREELION_LOGO_DATA_URI;
  });
}

export const ThreeLlionLogo: React.FC<ThreeLlionLogoProps> = React.memo(
  ({
    className = '',
    size = 'md',
    animated = false,
    transparentBg = false,
    zoom = false,
  }) => {
    const [srcUri, setSrcUri] = useState<string>(() =>
      transparentBg && cachedTransparentLogoUri
        ? cachedTransparentLogoUri
        : THREELION_LOGO_DATA_URI
    );

    useEffect(() => {
      if (!transparentBg) {
        setSrcUri(THREELION_LOGO_DATA_URI);
        return;
      }
      if (cachedTransparentLogoUri) {
        setSrcUri(cachedTransparentLogoUri);
        return;
      }
      let active = true;
      createTransparentLogoUri().then((uri) => {
        if (active) setSrcUri(uri);
      });
      return () => {
        active = false;
      };
    }, [transparentBg]);

    const sizeClasses = zoom
      ? 'w-full h-full object-contain'
      : {
          sm: 'h-10 sm:h-12 max-w-[180px] w-auto object-contain',
          md: 'h-16 sm:h-20 max-w-[260px] w-auto object-contain',
          lg: 'h-24 sm:h-32 max-w-[380px] w-auto object-contain',
          xl: 'h-36 sm:h-48 max-w-[500px] w-auto object-contain',
        }[size];

    return (
      <div
        className={`relative inline-flex items-center justify-center overflow-hidden select-none pointer-events-none ${
          animated ? 'animate-threelion-entrance' : ''
        } ${className}`}
      >
        <img
          src={srcUri}
          alt="3LLION"
          decoding="sync"
          loading="eager"
          className={`${sizeClasses} block`}
        />
        {animated && (
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-y-0 left-0 w-1/3 bg-gradient-to-r from-transparent via-white/70 to-transparent animate-threelion-sheen"
          />
        )}
      </div>
    );
  }
);
