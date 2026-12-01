import { useEffect, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import { AssetSessionChangedError, cachedAssetBlob } from '../lib/privateAssetCache';
import { useAssetVisibility } from '../hooks/useAssetVisibility';
import { sanitizeWorkbookAssetUrl, signedUrlFor, workbookAssetDebugLog } from '../lib/workbooks';

type WorkbookAssetImageSource = {
  src: string;
  kind: 'direct' | 'proxy-blob';
  revoke?: () => void;
};

function shouldProxyWorkbookAssetUrl(value: string) {
  if (typeof window === 'undefined' || typeof fetch !== 'function' || typeof URL.createObjectURL !== 'function') {
    return false;
  }

  try {
    const url = new URL(value);
    return (
      url.protocol === 'https:' &&
      url.hostname.endsWith('.supabase.co') &&
      url.pathname.includes('/storage/v1/object/sign/workbook-assets/') &&
      url.searchParams.has('token')
    );
  } catch {
    return false;
  }
}

async function workbookAssetImageSource(url: string, asBlob: boolean, forceProxy: boolean): Promise<WorkbookAssetImageSource> {
  // Normal image GETs reuse the browser cache and the exact same signed CDN URL.
  if (!asBlob && !forceProxy) return { src: url, kind: 'direct' };
  try {
    const blob = await cachedAssetBlob(url, async () => {
      if (!forceProxy) {
        try {
          const response = await fetch(url, { cache: 'default' });
          if (response.ok) return await response.blob();
        } catch { /* Keep the existing same-origin compatibility fallback. */ }
      }
      if (!shouldProxyWorkbookAssetUrl(url)) throw new Error('Image unavailable');
      const response = await fetch('/api/workbook-asset-proxy', {
        method: 'POST', headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ url }),
      });
      if (!response.ok) throw new Error('Image unavailable');
      return response.blob();
    });
    const src = URL.createObjectURL(blob);
    return { src, kind: 'proxy-blob', revoke: () => URL.revokeObjectURL(src) };
  } catch (error) {
    if (error instanceof AssetSessionChangedError) throw error;
    if (!forceProxy) return { src: url, kind: 'direct' };
    throw error;
  }
}

function useWorkbookAssetUrl(assetPath: string, active: boolean, asBlob: boolean, forceProxy: boolean, surface?: string) {
  const debugSurface = useRef(surface);
  debugSurface.current = surface;
  const [resolved, setResolved] = useState<{ path: string; source: WorkbookAssetImageSource } | null>(null);
  useEffect(() => {
    if (!active || !assetPath.trim()) return;
    let alive = true;
    let revoke: (() => void) | undefined;
    signedUrlFor(assetPath).then(value => {
      if (!alive || !value) return null;
      return workbookAssetImageSource(value, asBlob, forceProxy);
    }).then(source => {
      if (!alive) { source?.revoke?.(); return; }
      if (!source) return;
      revoke = source.revoke;
      setResolved({ path: assetPath, source });
      workbookAssetDebugLog('consumer:resolve-result', {
        surface: debugSurface.current || null, relativePath: assetPath,
        success: true, sourceKind: source.kind, renderedUrl: sanitizeWorkbookAssetUrl(source.src),
      }, assetPath);
    }).catch(() => { if (alive) setResolved(null); });
    return () => { alive = false; revoke?.(); };
  }, [assetPath, active, asBlob, forceProxy]);
  return resolved?.path === assetPath ? resolved.source : null;
}

export function WorkbookAssetImage({
  path,
  alt = '',
  className,
  placeholderClassName,
  draggable,
  surface,
  fallback,
  removeWhiteBackground = false,
  loading = 'lazy',
}: {
  path: string;
  alt?: string;
  className?: string;
  placeholderClassName?: string;
  draggable?: boolean;
  surface?: string;
  fallback?: ReactNode;
  removeWhiteBackground?: boolean;
  loading?: 'lazy' | 'eager';
}) {
  const { ref, visible } = useAssetVisibility(loading === 'eager');
  const [proxyFor, setProxyFor] = useState<string | null>(null);
  const source = useWorkbookAssetUrl(path, visible, removeWhiteBackground, proxyFor === path, surface);
  const [processedSrc, setProcessedSrc] = useState<string | null>(null);

  useEffect(() => {
    if (!removeWhiteBackground || !source?.src) {
      setProcessedSrc(null);
      return;
    }

    let active = true;
    let objectUrl: string | null = null;

    const processSticker = async () => {
      try {
        const response = await fetch(source.src);
        if (!response.ok) return;
        const bitmap = await createImageBitmap(await response.blob());
        const canvas = document.createElement('canvas');
        canvas.width = bitmap.width;
        canvas.height = bitmap.height;
        const context = canvas.getContext('2d', { willReadFrequently: true });
        if (!context) {
          bitmap.close();
          return;
        }
        context.drawImage(bitmap, 0, 0);
        bitmap.close();

        const imageData = context.getImageData(0, 0, canvas.width, canvas.height);
        const { data, width, height } = imageData;
        const visited = new Uint8Array(width * height);
        const queue = new Int32Array(width * height);
        let head = 0;
        let tail = 0;
        const isWhiteBackground = (pixel: number) => {
          const offset = pixel * 4;
          const red = data[offset];
          const green = data[offset + 1];
          const blue = data[offset + 2];
          return red > 238 && green > 238 && blue > 238 && Math.max(red, green, blue) - Math.min(red, green, blue) < 18;
        };
        const enqueue = (pixel: number) => {
          if (pixel < 0 || pixel >= width * height || visited[pixel] || !isWhiteBackground(pixel)) return;
          visited[pixel] = 1;
          queue[tail++] = pixel;
        };

        for (let x = 0; x < width; x += 1) {
          enqueue(x);
          enqueue((height - 1) * width + x);
        }
        for (let y = 1; y < height - 1; y += 1) {
          enqueue(y * width);
          enqueue(y * width + width - 1);
        }
        while (head < tail) {
          const pixel = queue[head++];
          data[pixel * 4 + 3] = 0;
          const x = pixel % width;
          if (x > 0) enqueue(pixel - 1);
          if (x < width - 1) enqueue(pixel + 1);
          if (pixel >= width) enqueue(pixel - width);
          if (pixel + width < width * height) enqueue(pixel + width);
        }

        context.putImageData(imageData, 0, 0);
        let left = width;
        let top = height;
        let right = -1;
        let bottom = -1;
        for (let y = 0; y < height; y += 1) {
          for (let x = 0; x < width; x += 1) {
            if (data[(y * width + x) * 4 + 3] <= 12) continue;
            left = Math.min(left, x);
            top = Math.min(top, y);
            right = Math.max(right, x);
            bottom = Math.max(bottom, y);
          }
        }
        if (right < left || bottom < top) return;

        const margin = Math.round(Math.max(right - left + 1, bottom - top + 1) * 0.04);
        left = Math.max(0, left - margin);
        top = Math.max(0, top - margin);
        right = Math.min(width - 1, right + margin);
        bottom = Math.min(height - 1, bottom + margin);
        const outputCanvas = document.createElement('canvas');
        outputCanvas.width = right - left + 1;
        outputCanvas.height = bottom - top + 1;
        const outputContext = outputCanvas.getContext('2d');
        if (!outputContext) return;
        outputContext.drawImage(canvas, left, top, outputCanvas.width, outputCanvas.height, 0, 0, outputCanvas.width, outputCanvas.height);
        const output = await new Promise<Blob | null>(resolve => outputCanvas.toBlob(resolve, 'image/png'));
        if (!output || !active) return;
        objectUrl = URL.createObjectURL(output);
        setProcessedSrc(objectUrl);
      } catch {
        // Preserve the original asset when it cannot be processed in this browser.
      }
    };

    void processSticker();
    return () => {
      active = false;
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [removeWhiteBackground, source?.src]);

  if (!source?.src) return fallback ? <span ref={ref} className="contents" data-asset-fallback="true">{fallback}</span> : <div ref={ref} className={placeholderClassName || `bg-purple-100 animate-pulse ${className}`} />;

  return (
    <img
      ref={ref}
      loading={loading}
      decoding="async"
      src={processedSrc || source.src}
      alt={alt}
      className={className}
      draggable={draggable}
      onLoad={event => workbookAssetDebugLog('image:load', {
        surface: surface || null,
        relativePath: path,
        sourceKind: source.kind,
        renderedUrl: sanitizeWorkbookAssetUrl(event.currentTarget.currentSrc || event.currentTarget.src),
        naturalWidth: event.currentTarget.naturalWidth,
        naturalHeight: event.currentTarget.naturalHeight,
      }, path)}
      onError={event => {
        if (source.kind === 'direct' && shouldProxyWorkbookAssetUrl(source.src) && proxyFor !== path) setProxyFor(path);
        workbookAssetDebugLog('image:error', {
        surface: surface || null,
        relativePath: path,
        sourceKind: source.kind,
        renderedUrl: sanitizeWorkbookAssetUrl(event.currentTarget.currentSrc || event.currentTarget.src),
        complete: event.currentTarget.complete,
        naturalWidth: event.currentTarget.naturalWidth,
        naturalHeight: event.currentTarget.naturalHeight,
      }, path);
      }}
    />
  );
}
