import { act, cleanup, render, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import TheoryLessonView from './TheoryLessonView';
import { signedUrlFor } from '../lib/workbooks';
vi.mock('../lib/workbooks', () => ({ signedUrlFor: vi.fn().mockResolvedValue('https://storage.example/lesson.mp3') }));
vi.mock('../lib/cardAudio', () => ({ signedLessonAudioUrl: vi.fn() }));
vi.mock('./WorkbookAssetImage', () => ({ WorkbookAssetImage: () => null }));
afterEach(() => { cleanup(); vi.unstubAllGlobals(); vi.restoreAllMocks(); vi.clearAllMocks(); });
describe('selective lesson audio metadata', () => {
  it('resolves/preloads an audio block only as it approaches the viewport, without changing its player', async () => {
    let visible: IntersectionObserverCallback;
    vi.stubGlobal('IntersectionObserver', class {
      constructor(callback: IntersectionObserverCallback) { visible = callback; }
      observe() {} disconnect() {} unobserve() {}
    });
    vi.spyOn(HTMLMediaElement.prototype, 'pause').mockImplementation(() => {});
    const content = { title: 'Lesson', blocks: [{ id: 'a', type: 'audio' as const, title: 'Recording', description: '', audio: 'lesson.mp3' }] };
    const view = render(<TheoryLessonView content={content} fallbackTitle="Lesson" lang="en" />);
    expect(signedUrlFor).not.toHaveBeenCalled();
    expect(view.container.querySelector('audio')).toBeNull();
    await act(async () => visible([{ isIntersecting: true }] as IntersectionObserverEntry[], {} as IntersectionObserver));
    await waitFor(() => expect(view.container.querySelector('audio')).toHaveAttribute('src', 'https://storage.example/lesson.mp3'));
    expect(view.container.querySelector('audio')).toHaveAttribute('preload', 'metadata');
    view.rerender(<TheoryLessonView content={content} fallbackTitle="Lesson" lang="ru" />);
    expect(signedUrlFor).toHaveBeenCalledTimes(1);
  });
});
