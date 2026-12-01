import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterAll, afterEach, beforeAll, beforeEach, expect, it, vi } from 'vitest';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from './select';

const originalScrollIntoView = Object.getOwnPropertyDescriptor(HTMLElement.prototype, 'scrollIntoView');
beforeAll(() => Object.defineProperty(HTMLElement.prototype, 'scrollIntoView', { configurable: true, value: vi.fn() }));
afterAll(() => {
  if (originalScrollIntoView) Object.defineProperty(HTMLElement.prototype, 'scrollIntoView', originalScrollIntoView);
  else Reflect.deleteProperty(HTMLElement.prototype, 'scrollIntoView');
});

let callbacks: Map<number, FrameRequestCallback>;
let clock: number;
let nextId: number;

const advanceFrames = (count: number) => {
  for (let index = 0; index < count; index++) {
    clock += 16;
    const pending = [...callbacks.values()];
    callbacks.clear();
    act(() => pending.forEach(callback => callback(clock)));
  }
};

beforeEach(() => {
  callbacks = new Map();
  clock = 0;
  nextId = 0;
  vi.stubGlobal('requestAnimationFrame', (callback: FrameRequestCallback) => {
    callbacks.set(++nextId, callback);
    return nextId;
  });
  vi.stubGlobal('cancelAnimationFrame', (id: number) => callbacks.delete(id));
  vi.spyOn(HTMLElement.prototype, 'clientHeight', 'get').mockReturnValue(80);
  vi.spyOn(HTMLElement.prototype, 'scrollHeight', 'get').mockReturnValue(400);
  vi.spyOn(HTMLElement.prototype, 'offsetHeight', 'get').mockReturnValue(40);
});

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

const openMenu = async () => {
  const result = render(<Select defaultOpen defaultValue="0">
    <SelectTrigger><SelectValue /></SelectTrigger>
    <SelectContent smoothScroll>
      {Array.from({ length: 10 }, (_, i) => <SelectItem key={i} value={String(i)}>Option {i}</SelectItem>)}
    </SelectContent>
  </Select>);
  await act(async () => { advanceFrames(3); });
  const content = screen.getByRole('listbox');
  const viewport = content.querySelector<HTMLElement>('[data-radix-select-viewport]')!;
  // Position the list between its boundaries so both directions are available.
  viewport.scrollTop = 120;
  fireEvent.scroll(viewport);
  const up = content.querySelector('.lucide-chevron-up')!.parentElement!;
  const down = content.querySelector('.lucide-chevron-down')!.parentElement!;
  return { ...result, viewport, up, down };
};

it('scrolls continuously in either direction while hovered and stops on leave', async () => {
  const { viewport, up, down } = await openMenu();
  fireEvent.pointerEnter(down, { pointerType: 'mouse' });
  advanceFrames(10);
  expect(viewport.scrollTop).toBeGreaterThan(120);
  expect(viewport.scrollTop).toBeLessThan(160);
  fireEvent.pointerLeave(down);
  const stopped = viewport.scrollTop;
  advanceFrames(10);
  expect(viewport.scrollTop).toBe(stopped);

  fireEvent.pointerEnter(up, { pointerType: 'mouse' });
  advanceFrames(10);
  expect(viewport.scrollTop).toBeLessThan(stopped);
});

it('stops at the list boundary and cancels scrolling when the menu closes', async () => {
  const { viewport, down, up, unmount } = await openMenu();
  viewport.scrollTop = 319;
  fireEvent.pointerMove(down, { pointerType: 'mouse' });
  advanceFrames(5);
  expect(viewport.scrollTop).toBe(320);
  expect(callbacks.size).toBe(0);

  viewport.scrollTop = 120;
  fireEvent.pointerEnter(up, { pointerType: 'mouse' });
  advanceFrames(3);
  unmount();
  expect(callbacks.size).toBe(0);
});
