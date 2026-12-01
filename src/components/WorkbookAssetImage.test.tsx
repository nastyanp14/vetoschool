import { cleanup, fireEvent, render, screen, waitFor, act } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { WorkbookAssetImage } from './WorkbookAssetImage';
import { clearPrivateAssetCache } from '../lib/privateAssetCache';

const mocks = vi.hoisted(() => ({
  signedUrlFor: vi.fn(),
  workbookAssetDebugLog: vi.fn(),
}));

vi.mock('../lib/workbooks', () => ({
  signedUrlFor: mocks.signedUrlFor,
  sanitizeWorkbookAssetUrl: (value: string | null | undefined) => ({ pathname: value || null }),
  workbookAssetDebugLog: mocks.workbookAssetDebugLog,
}));

afterEach(() => {
  cleanup();
  clearPrivateAssetCache();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  mocks.signedUrlFor.mockReset();
  mocks.workbookAssetDebugLog.mockReset();
});

describe('WorkbookAssetImage', () => {
  it('renders the signed URL returned for a workbook asset relative path', async () => {
    const signedUrl = 'https://ggflcriakiudnejmiuwh.supabase.co/storage/v1/object/sign/workbook-assets/1785387148381-77xpfb.png?token=new';
    mocks.signedUrlFor.mockResolvedValue(signedUrl);

    render(
      <WorkbookAssetImage
        path="1785387148381-77xpfb.png"
        alt="Workbook asset"
        className="asset-image"
        surface="TrueFalse"
      />,
    );

    const image = await screen.findByRole('img', { name: 'Workbook asset' });
    expect(mocks.signedUrlFor).toHaveBeenCalledWith('1785387148381-77xpfb.png');
    expect(image).toHaveAttribute('src', signedUrl);
    expect(image).toHaveClass('asset-image');
  });

  it('keeps a same-origin proxy fallback if a direct signed image cannot load', async () => {
    const signedUrl = 'https://ggflcriakiudnejmiuwh.supabase.co/storage/v1/object/sign/workbook-assets/1785387148381-77xpfb.png?token=new';
    const objectUrl = 'blob:https://vetoschool.eu/workbook-asset';
    const fetchMock = vi.fn().mockResolvedValue(new Response(new Blob(['png'], { type: 'image/png' }), {
      status: 200,
      headers: { 'content-type': 'image/png' },
    }));
    const createObjectURL = vi.fn(() => objectUrl);
    const revokeObjectURL = vi.fn();
    mocks.signedUrlFor.mockResolvedValue(signedUrl);
    vi.stubGlobal('fetch', fetchMock);
    vi.stubGlobal('URL', class extends URL {
      static createObjectURL = createObjectURL;
      static revokeObjectURL = revokeObjectURL;
    });

    const { unmount } = render(
      <WorkbookAssetImage
        path="1785387148381-77xpfb.png"
        alt="Workbook asset"
        surface="TrueFalse"
      />,
    );

    const image = await screen.findByRole('img', { name: 'Workbook asset' });
    expect(fetchMock).not.toHaveBeenCalled();
    fireEvent.error(image);
    await waitFor(() => expect(image).toHaveAttribute('src', objectUrl));
    expect(fetchMock).toHaveBeenCalledWith('/api/workbook-asset-proxy', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ url: signedUrl }),
    });
    expect(image).toHaveAttribute('src', objectUrl);

    unmount();
    await waitFor(() => expect(revokeObjectURL).toHaveBeenCalledWith(objectUrl));
  });
});


describe('selective image requests', () => {
  it('does not resolve offscreen images, and does not reload on a debug surface/rerender change', async () => {
    let intersect: IntersectionObserverCallback;
    vi.stubGlobal('IntersectionObserver', class {
      constructor(callback: IntersectionObserverCallback) { intersect = callback; }
      observe() {} disconnect() {} unobserve() {}
    });
    mocks.signedUrlFor.mockResolvedValue('https://storage.example/image.png');
    const view = render(<WorkbookAssetImage path="asset.png" alt="Lazy" surface="List" />);
    expect(mocks.signedUrlFor).not.toHaveBeenCalled();
    await act(async () => intersect([{ isIntersecting: true }] as IntersectionObserverEntry[], {} as IntersectionObserver));
    await screen.findByRole('img', { name: 'Lazy' });
    view.rerender(<WorkbookAssetImage path="asset.png" alt="Lazy" surface="Cards" />);
    expect(mocks.signedUrlFor).toHaveBeenCalledTimes(1);
  });
  it('allows explicit preload for the current visible asset', async () => {
    vi.stubGlobal('IntersectionObserver', class { observe() {} disconnect() {} });
    mocks.signedUrlFor.mockResolvedValue('https://storage.example/current.png');
    render(<WorkbookAssetImage path="current.png" alt="Current" loading="eager" />);
    expect(await screen.findByRole('img', { name: 'Current' })).toHaveAttribute('loading', 'eager');
  });
});


it('preserves the original external image if optional background processing is blocked by CORS', async () => {
  mocks.signedUrlFor.mockResolvedValue('https://external.example/original.png');
  vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new TypeError('CORS')));
  render(<WorkbookAssetImage path="https://external.example/original.png" alt="Original" removeWhiteBackground />);
  expect(await screen.findByRole('img', { name: 'Original' })).toHaveAttribute('src', 'https://external.example/original.png');
});
