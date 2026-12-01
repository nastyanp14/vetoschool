import { IMAGE_OPTIMIZATION_LIMITS as limits, worthwhileImageSaving, type ImageOptimizationReason, type ImageWorkerResponse } from './imageOptimizationPolicy';

export type ImageOptimizationResult = {
  file: File; reason: ImageOptimizationReason; durationMs: number;
  originalBytes: number; outputBytes: number; candidateBytes?: number;
  width?: number; height?: number; pixelsVerified?: boolean;
};
type Job = { id: number; file: File; started: number; resolve: (value: ImageOptimizationResult) => void };
type Options = { createWorker?: () => Worker; timeoutMs?: number };

export class ImageOptimizer {
  private worker: Worker | null = null;
  private active: Job | null = null;
  private queue: Job[] = [];
  private nextId = 0;
  private timeout: ReturnType<typeof setTimeout> | null = null;
  private idle: ReturnType<typeof setTimeout> | null = null;
  private results = new WeakMap<File, Promise<ImageOptimizationResult>>();
  constructor(private options: Options = {}) {}

  optimize(file: File): Promise<ImageOptimizationResult> {
    const cached = this.results.get(file);
    if (cached) return cached;
    const started = performance.now();
    const unchanged = (reason: ImageOptimizationReason) => Promise.resolve(this.result(file, started, { reason }));
    // Already compressed/vector/animated formats are never decoded or re-encoded.
    if (!/^image\/(?:x-)?png$/i.test(file.type) && !(file.type === '' && /\.png$/i.test(file.name))) return unchanged('format');
    if (file.size < limits.minBytes) return unchanged('small');
    if (file.size > limits.maxBytes) return unchanged('large');
    if (!this.options.createWorker && (typeof Worker === 'undefined' || typeof WebAssembly === 'undefined')) return unchanged('unsupported');
    if (this.queue.length >= limits.maxQueue) return unchanged('queue-full');
    const request = new Promise<ImageOptimizationResult>(resolve => {
      this.queue.push({ id: ++this.nextId, file, started, resolve });
      this.pump();
    });
    this.results.set(file, request);
    return request;
  }

  private result(file: File, started: number, response: Omit<ImageWorkerResponse, 'id'>): ImageOptimizationResult {
    const { reason, blob, candidateBytes, width, height, pixelsVerified } = response;
    // A worker response never gets to upload a larger/mislabelled/unverified file.
    const valid = reason === 'optimized' && pixelsVerified && blob?.type === 'image/webp' && worthwhileImageSaving(file.size, blob.size);
    const output = valid ? new File([blob], file.name.replace(/\.[^.]*$/, '') + '.webp', { type: 'image/webp', lastModified: file.lastModified }) : file;
    return { file: output, reason: reason === 'optimized' && !valid ? 'error' : reason,
      originalBytes: file.size, outputBytes: output.size, candidateBytes, width, height, pixelsVerified: Boolean(valid), durationMs: performance.now() - started };
  }

  private disposeWorker() {
    if (this.timeout) clearTimeout(this.timeout);
    if (this.idle) clearTimeout(this.idle);
    this.timeout = null;
    this.idle = null;
    if (this.worker) {
      this.worker.onmessage = null;
      this.worker.onerror = null;
      this.worker.terminate();
      this.worker = null;
    }
  }
  private finish(response: Omit<ImageWorkerResponse, 'id'>, reset = false) {
    const job = this.active;
    if (!job) return;
    this.active = null;
    if (this.timeout) clearTimeout(this.timeout);
    this.timeout = null;
    if (reset) this.disposeWorker();
    job.resolve(this.result(job.file, job.started, response));
    this.pump();
  }
  private pump() {
    if (this.active) return;
    if (this.idle) { clearTimeout(this.idle); this.idle = null; }
    const job = this.queue.shift();
    if (!job) { this.idle = setTimeout(() => this.disposeWorker(), limits.idleMs); return; }
    this.active = job;
    try {
      if (!this.worker) {
        this.worker = this.options.createWorker?.() || new Worker(new URL('../workers/imageOptimizer.worker.ts', import.meta.url), { type: 'module' });
        this.worker.onmessage = (event: MessageEvent<ImageWorkerResponse>) => {
          if (event.data.id !== this.active?.id) return;
          this.finish(event.data, event.data.reason === 'error');
        };
        this.worker.onerror = event => { event.preventDefault(); this.finish({ reason: 'error' }, true); };
      }
      this.timeout = setTimeout(() => this.finish({ reason: 'timeout' }, true), this.options.timeoutMs ?? limits.timeoutMs);
      this.worker.postMessage({ id: job.id, file: job.file });
    } catch { this.finish({ reason: 'error' }, true); }
  }
}

const imageOptimizer = new ImageOptimizer();
export const optimizeImage = (file: File) => imageOptimizer.optimize(file);
export async function optimizeImageForUpload(file: File): Promise<File> {
  return (await optimizeImage(file)).file;
}
