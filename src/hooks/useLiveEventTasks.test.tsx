import { act, renderHook, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { useLiveEventTasks } from './useLiveEventTasks';
import { listTasks, type InteractiveTask } from '../lib/workbooks';
import type { LiveEvent } from '../lib/live';
vi.mock('../lib/workbooks', () => ({ listTasks: vi.fn() }));
const legacy = { task_id: 't', payload_json: { mechanic: 'word_lego' } } as LiveEvent;
const task = { id: 't' } as InteractiveTask;

describe('legacy live task context', () => {
  beforeEach(() => vi.clearAllMocks());
  it('renders safely before a session is selected and does not fetch for new snapshots', () => {
    const { result, rerender } = renderHook(({ lessonId, events }: { lessonId?: string; events: LiveEvent[] }) => useLiveEventTasks(lessonId, events), { initialProps: { lessonId: undefined, events: [] } });
    expect(result.current).toEqual([]);
    rerender({ lessonId: 'lesson', events: [{ ...legacy, payload_json: { detailRows: [] } }] });
    expect(listTasks).not.toHaveBeenCalled();
  });
  it('loads old task contents once while events continue to arrive', async () => {
    vi.mocked(listTasks).mockResolvedValue([task]);
    const { result, rerender } = renderHook(({ events }) => useLiveEventTasks('lesson', events), { initialProps: { events: [legacy] } });
    await waitFor(() => expect(result.current).toEqual([task]));
    rerender({ events: [legacy, legacy] });
    expect(listTasks).toHaveBeenCalledTimes(1);
  });
  it('ignores an old lesson response after the teacher switches sessions', async () => {
    let resolveFirst!: (tasks: InteractiveTask[]) => void;
    vi.mocked(listTasks).mockImplementation(id => id === 'first' ? new Promise(resolve => { resolveFirst = resolve; }) : Promise.resolve([{ id: 'new' } as InteractiveTask]));
    const { result, rerender } = renderHook(({ lessonId }) => useLiveEventTasks(lessonId, [legacy]), { initialProps: { lessonId: 'first' } });
    rerender({ lessonId: 'second' });
    await waitFor(() => expect(result.current[0]?.id).toBe('new'));
    await act(async () => resolveFirst([task]));
    expect(result.current[0]?.id).toBe('new');
  });
});
