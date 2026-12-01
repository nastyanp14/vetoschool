export const IMAGE_OPTIMIZATION_LIMITS = {
  minBytes: 16 * 1024,
  maxBytes: 20 * 1024 * 1024,
  maxPixels: 16 * 1024 * 1024,
  maxDimension: 8192,
  timeoutMs: 15000,
  idleMs: 30000,
  maxQueue: 4,
} as const;

export type ImageOptimizationReason = 'optimized' | 'format' | 'small' | 'large' | 'invalid'
  | 'animation' | 'profile' | 'metadata' | 'bit-depth' | 'not-smaller' | 'pixel-mismatch'
  | 'unsupported' | 'error' | 'timeout' | 'queue-full';
export type PngInspection = { reason: ImageOptimizationReason; width?: number; height?: number; exif?: Uint8Array };
export type ImageWorkerRequest = { id: number; file: File };
export type ImageWorkerResponse = {
  id: number; reason: ImageOptimizationReason; blob?: Blob; width?: number; height?: number;
  candidateBytes?: number; pixelsVerified?: boolean;
};

/** Inspect complete PNG chunk structure before decoding/allocating its pixels. */
export function inspectPng(bytes: Uint8Array): PngInspection {
  const signature = [137, 80, 78, 71, 13, 10, 26, 10];
  if (bytes.length < 33 || !signature.every((value, i) => bytes[i] === value)) return { reason: 'invalid' };
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  if (view.getUint32(8) !== 13 || String.fromCharCode(...bytes.subarray(12, 16)) !== 'IHDR') return { reason: 'invalid' };
  const width = view.getUint32(16), height = view.getUint32(20);
  const info = { width, height };
  if (!width || !height) return { ...info, reason: 'invalid' };
  if (width * height > IMAGE_OPTIMIZATION_LIMITS.maxPixels || Math.max(width, height) > IMAGE_OPTIMIZATION_LIMITS.maxDimension) return { ...info, reason: 'large' };
  if (bytes[24] > 8) return { ...info, reason: 'bit-depth' };
  let exif: Uint8Array | undefined;
  let imageData = false;
  let ended = false;
  for (let offset = 8; offset + 12 <= bytes.length;) {
    const length = view.getUint32(offset);
    if (offset + 12 + length > bytes.length) return { ...info, reason: 'invalid' };
    const name = String.fromCharCode(...bytes.subarray(offset + 4, offset + 8));
    if (name === 'acTL' || name === 'fcTL' || name === 'fdAT') return { ...info, reason: 'animation' };
    // Keep profiled/HDR originals rather than silently changing their colours.
    if (['iCCP', 'cICP', 'mDCv', 'cLLi'].includes(name)) return { ...info, reason: 'profile' };
    if (name === 'eXIf') {
      exif = bytes.subarray(offset + 8, offset + 8 + length);
      if (!safeExifOrientation(exif)) return { ...info, reason: 'metadata' };
    }
    // XMP, print dimensions and other custom display metadata are left intact
    // by keeping the original. EXIF is copied into the WebP container below.
    if (['iTXt', 'zTXt', 'tEXt', 'pHYs', 'sTER'].includes(name)) return { ...info, reason: 'metadata' };
    if (name === 'gAMA' && (length !== 4 || view.getUint32(offset + 8) !== 45455)) return { ...info, reason: 'profile' };
    if (name === 'cHRM') {
      const srgb = [31270, 32900, 64000, 33000, 30000, 60000, 15000, 6000];
      if (length !== 32 || srgb.some((value, i) => view.getUint32(offset + 8 + i * 4) !== value)) return { ...info, reason: 'profile' };
    }
    if (name === 'IDAT') imageData = true;
    if (name === 'IEND') { ended = true; break; }
    offset += 12 + length;
  }
  return { ...info, exif, reason: imageData && ended ? 'optimized' : 'invalid' };
}

function safeExifOrientation(bytes: Uint8Array): boolean {
  if (bytes.length < 10) return false;
  const little = bytes[0] === 73 && bytes[1] === 73;
  if (!little && !(bytes[0] === 77 && bytes[1] === 77)) return false;
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  if (view.getUint16(2, little) !== 42) return false;
  const offset = view.getUint32(4, little);
  if (offset < 8 || offset + 2 > bytes.length) return false;
  const count = view.getUint16(offset, little);
  if (offset + 2 + count * 12 + 4 > bytes.length) return false;
  for (let i = 0; i < count; i++) {
    const entry = offset + 2 + i * 12;
    if (view.getUint16(entry, little) === 0x0112
      && (view.getUint16(entry + 2, little) !== 3 || view.getUint32(entry + 4, little) !== 1 || view.getUint16(entry + 8, little) !== 1)) return false;
  }
  return true;
}

/** Copy TIFF EXIF bytes into a standards-compliant extended WebP container. */
export function preserveWebpExif(encoded: Uint8Array, width: number, height: number, alpha: boolean, exif?: Uint8Array): Uint8Array {
  if (!exif) return encoded;
  const name = (bytes: Uint8Array, offset: number) => String.fromCharCode(...bytes.subarray(offset, offset + 4));
  if (name(encoded, 0) !== 'RIFF' || name(encoded, 8) !== 'WEBP') throw new Error('Invalid WebP');
  const extended = name(encoded, 12) === 'VP8X';
  const prefix = extended ? 0 : 18;
  const output = new Uint8Array(encoded.length + prefix + 8 + exif.length + (exif.length % 2));
  output.set(encoded.subarray(0, 12));
  output.set(encoded.subarray(12), 12 + prefix);
  const view = new DataView(output.buffer);
  view.setUint32(4, output.length - 8, true);
  if (!extended) {
    output.set([86, 80, 56, 88], 12); // VP8X
    view.setUint32(16, 10, true);
    for (let i = 0; i < 3; i++) {
      output[24 + i] = ((width - 1) >>> (i * 8)) & 255;
      output[27 + i] = ((height - 1) >>> (i * 8)) & 255;
    }
  }
  output[20] |= 0x08 | (alpha ? 0x10 : 0);
  const offset = encoded.length + prefix;
  output.set([69, 88, 73, 70], offset); // EXIF
  view.setUint32(offset + 4, exif.length, true);
  output.set(exif, offset + 8);
  return output;
}

export function worthwhileImageSaving(originalBytes: number, candidateBytes: number) {
  return candidateBytes > 0 && candidateBytes <= originalBytes - Math.max(1024, Math.ceil(originalBytes * 0.02));
}
