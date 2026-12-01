import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ImageOptimizer } from './imageOptimizer';
import { inspectPng, preserveWebpExif, worthwhileImageSaving, type ImageWorkerResponse } from './imageOptimizationPolicy';

const file = (name = 'Photo.PNG', type = 'image/png', size = 30000) => new File([new Uint8Array(size)], name, { type });
function setup() {
  const worker = { onmessage: null, onerror: null, terminate: vi.fn(), postMessage: vi.fn() };
  const createWorker = vi.fn(() => worker as unknown as Worker);
  const optimizer = new ImageOptimizer({ createWorker, timeoutMs: 100 });
  const respond = (response: Omit<ImageWorkerResponse, 'id'>) => {
    const id = worker.postMessage.mock.calls.at(-1)![0].id;
    worker.onmessage!({ data: { id, ...response } });
  };
  return { worker, createWorker, optimizer, respond };
}
beforeEach(() => vi.useFakeTimers());
afterEach(() => { vi.clearAllTimers(); vi.useRealTimers(); });

describe('nonblocking image preparation', () => {
  it('returns a smaller verified WebP with matching MIME/name, preserving the original File', async () => {
    const { optimizer, respond } = setup();
    const original = file(); const request = optimizer.optimize(original);
    respond({ reason: 'optimized', blob: new Blob([new Uint8Array(2000)], { type: 'image/webp' }), pixelsVerified: true, width: 100, height: 50 });
    const result = await request;
    expect(result.file.name).toBe('Photo.webp');
    expect(result.file.type).toBe('image/webp');
    expect(result.file.size).toBe(2000);
    expect(original.name).toBe('Photo.PNG');
    expect(original.size).toBe(30000);
  });
  it.each(['image/webp', 'image/avif', 'image/jpeg', 'image/gif', 'image/svg+xml', 'audio/mpeg', 'application/pdf'])('leaves %s bytes alone without starting a worker', async type => {
    const { optimizer, createWorker } = setup(); const original = file('asset', type);
    expect((await optimizer.optimize(original)).file).toBe(original);
    expect(createWorker).not.toHaveBeenCalled();
  });
  it('does not upload a larger, mislabelled or unverified candidate', async () => {
    const { optimizer, respond } = setup();
    for (const candidate of [
      { blob: new Blob([new Uint8Array(40000)], { type: 'image/webp' }), pixelsVerified: true },
      { blob: new Blob(['small'], { type: 'image/jpeg' }), pixelsVerified: true },
      { blob: new Blob(['small'], { type: 'image/webp' }), pixelsVerified: false },
    ]) {
      const original = file(); const request = optimizer.optimize(original);
      respond({ reason: 'optimized', ...candidate });
      expect((await request).file).toBe(original);
    }
  });
  it('deduplicates a File shared by consumers and serializes distinct work', async () => {
    const { optimizer, respond, worker, createWorker } = setup();
    const original = file();const first = optimizer.optimize(original);
    expect(optimizer.optimize(original)).toBe(first);
    const second = optimizer.optimize(file('second.png'));
    expect(worker.postMessage).toHaveBeenCalledTimes(1);
    respond({ reason: 'not-smaller' }); await first;
    expect(worker.postMessage).toHaveBeenCalledTimes(2);
    respond({ reason: 'not-smaller' }); await second;
    expect(createWorker).toHaveBeenCalledOnce();
  });
  it('falls back to the original on timeout and terminates the blocked worker', async () => {
    const { optimizer, worker } = setup();const original = file();const request = optimizer.optimize(original);
    await vi.advanceTimersByTimeAsync(101);
    expect(await request).toMatchObject({ file: original, reason: 'timeout' });
    expect(worker.terminate).toHaveBeenCalledOnce();
  });
  it('falls back on worker boot/codec errors without rejecting the upload', async () => {
    const original = file();
    const failed = new ImageOptimizer({ createWorker: () => { throw new Error('CSP/unsupported'); } });
    expect((await failed.optimize(original)).file).toBe(original);
    const { optimizer, worker } = setup();const request = optimizer.optimize(original);
    worker.onerror!({ preventDefault: vi.fn() });
    expect((await request).file).toBe(original);
  });
  it('bounds a busy queue rather than accumulating unlimited decoded-image work', async () => {
    const { optimizer, respond } = setup();
    const requests = Array.from({ length: 5 }, (_, i) => optimizer.optimize(file(`${i}.png`)));
    const extra = file('extra.png');
    expect(await optimizer.optimize(extra)).toMatchObject({ file: extra, reason: 'queue-full' });
    for (let i = 0; i < requests.length; i++) respond({ reason: 'not-smaller' });
    await Promise.all(requests);
  });
});

function png(extra: Array<[string, Uint8Array]> = [], width = 2, depth = 8) {
  const ihdr = new Uint8Array(13);const view = new DataView(ihdr.buffer);view.setUint32(0, width);view.setUint32(4, 2);ihdr[8] = depth;ihdr[9] = 6;
  const parts = [['IHDR', ihdr], ...extra, ['IDAT', new Uint8Array(1)], ['IEND', new Uint8Array(0)]] as Array<[string, Uint8Array]>;
  const bytes = new Uint8Array(8 + parts.reduce((sum, [, data]) => sum + data.length + 12, 0));bytes.set([137,80,78,71,13,10,26,10]);
  let offset = 8;for (const [name, data] of parts) { new DataView(bytes.buffer).setUint32(offset, data.length);bytes.set([...name].map(x => x.charCodeAt(0)), offset + 4);bytes.set(data, offset + 8);offset += data.length + 12; }
  return bytes;
}
describe('image fidelity guards', () => {
  it('rejects animations, colour profiles, HDR/16-bit and malformed EXIF images without flattening or stripping them', () => {
    for (const chunk of ['acTL', 'fcTL', 'iCCP', 'cICP', 'eXIf']) expect(inspectPng(png([[chunk, new Uint8Array(4)]])).reason).not.toBe('optimized');
    expect(inspectPng(png([], 2, 16)).reason).toBe('bit-depth');
  });
  it('preserves safe EXIF verbatim but leaves rotated originals untouched', () => {
    const exif = new Uint8Array(26);const view = new DataView(exif.buffer);
    exif.set([73, 73, 42, 0, 8, 0, 0, 0, 1, 0]);
    view.setUint16(10, 0x0112, true);view.setUint16(12, 3, true);view.setUint32(14, 1, true);view.setUint16(18, 1, true);
    expect(inspectPng(png([['eXIf', exif]]))).toMatchObject({ reason: 'optimized', exif });
    const webp = new Uint8Array(26);webp.set([82, 73, 70, 70, 18, 0, 0, 0, 87, 69, 66, 80, 86, 80, 56, 76]);
    const output = preserveWebpExif(webp, 513, 1025, true, exif);
    expect(String.fromCharCode(...output.subarray(12, 16))).toBe('VP8X');
    expect(output[20]).toBe(0x18);
    expect([...output.subarray(24, 30)]).toEqual([0, 2, 0, 0, 4, 0]);
    expect(new DataView(output.buffer).getUint32(4, true)).toBe(output.length - 8);
    expect(output.subarray(output.length - exif.length)).toEqual(exif);
    view.setUint16(18, 6, true);
    expect(inspectPng(png([['eXIf', exif]])).reason).toBe('metadata');
    expect(preserveWebpExif(webp, 2, 2, false)).toBe(webp);
  });
  it('checks dimensions and broken chunks before any pixel allocation', () => {
    expect(inspectPng(png([], 100000)).reason).toBe('large');
    expect(inspectPng(png().subarray(0, 35)).reason).toBe('invalid');
    expect(inspectPng(new Uint8Array(100)).reason).toBe('invalid');
  });
  it('keeps already efficient PNG files when the saving is insignificant', () => {
    expect(worthwhileImageSaving(100000, 100001)).toBe(false);
    expect(worthwhileImageSaving(100000, 99999)).toBe(false);
    expect(worthwhileImageSaving(100000, 90000)).toBe(true);
  });
});
