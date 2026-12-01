import initPng, { decode as decodePng } from '@jsquash/png/codec/pkg/squoosh_png.js';
import pngWasmUrl from '@jsquash/png/codec/pkg/squoosh_png_bg.wasm?url';
import createWebPEncoder from '@jsquash/webp/codec/enc/webp_enc.js';
import webpEncoderUrl from '@jsquash/webp/codec/enc/webp_enc.wasm?url';
import createWebPDecoder from '@jsquash/webp/codec/dec/webp_dec.js';
import webpDecoderUrl from '@jsquash/webp/codec/dec/webp_dec.wasm?url';
import { defaultOptions } from '@jsquash/webp/meta.js';
import { inspectPng, preserveWebpExif, worthwhileImageSaving, type ImageWorkerRequest, type ImageWorkerResponse } from '../lib/imageOptimizationPolicy';

// Single-threaded codecs inside our worker: no SharedArrayBuffer, COOP/COEP,
// Canvas colour conversion, or premultiplied-alpha round trips are needed.
let codecs: ReturnType<typeof loadCodecs> | null = null;
async function loadCodecs() {
  const [encoder, decoder] = await Promise.all([
    createWebPEncoder({ locateFile: () => webpEncoderUrl }),
    createWebPDecoder({ locateFile: () => webpDecoderUrl }),
    initPng(pngWasmUrl),
  ]);
  return { encoder, decoder };
}
const scope = self as unknown as {
  onmessage: ((event: MessageEvent<ImageWorkerRequest>) => void) | null;
  postMessage: (message: ImageWorkerResponse) => void;
};
scope.onmessage = event => {
  const { id, file } = event.data;
  void (async () => {
    const bytes = new Uint8Array(await file.arrayBuffer());
    const { exif, ...info } = inspectPng(bytes);
    if (info.reason !== 'optimized') return scope.postMessage({ id, ...info });
    codecs ||= loadCodecs();
    const { encoder, decoder } = await codecs;
    const pixels = decodePng(bytes);
    if (pixels.width !== info.width || pixels.height !== info.height || pixels.data.length !== pixels.width * pixels.height * 4) throw new Error('Invalid raster');
    const encoded = encoder.encode(pixels.data, pixels.width, pixels.height, {
      ...defaultOptions, lossless: 1, exact: 1, alpha_quality: 100,
      near_lossless: 100, method: 4, quality: 75, thread_level: 0,
    });
    if (!encoded) throw new Error('Image encoding failed');
    const alpha = pixels.data.some((value, i) => i % 4 === 3 && value !== 255);
    const candidate = preserveWebpExif(encoded.slice(), pixels.width, pixels.height, alpha, exif);
    if (!worthwhileImageSaving(file.size, candidate.byteLength)) return scope.postMessage({ id, ...info, reason: 'not-smaller', candidateBytes: candidate.byteLength });
    const verified = decoder.decode(candidate);
    if (!verified || verified.width !== pixels.width || verified.height !== pixels.height || verified.data.length !== pixels.data.length
      || !pixels.data.every((value, i) => value === verified.data[i])) return scope.postMessage({ id, ...info, reason: 'pixel-mismatch', candidateBytes: candidate.byteLength });
    scope.postMessage({ id, ...info, blob: new Blob([candidate], { type: 'image/webp' }), candidateBytes: candidate.byteLength, pixelsVerified: true });
  })().catch(() => scope.postMessage({ id, reason: 'error' }));
};
