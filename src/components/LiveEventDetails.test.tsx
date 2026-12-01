import { render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import LiveEventDetails from './LiveEventDetails';
import { snapshotLiveTaskEvent } from '../lib/liveTaskDetails';
import type { LiveEvent } from '../lib/live';
import type { InteractiveTask } from '../lib/workbooks';
vi.mock('./WorkbookAssetImage', () => ({ WorkbookAssetImage: ({ path, alt }: { path: string; alt: string }) => <img src={path} alt={alt} /> }));
const task: InteractiveTask = { id: 't', lesson_id: 'l', order: 0, mechanic_type: 'word_lego', payload_json: { pairs: [{ left: { text: 'rain', image: '/rain.png' }, right: { text: 'bow' } }, { left: { text: 'sun' }, right: { text: 'shine' } }] } };
const event: LiveEvent = { id: 'e', session_id: 's', lesson_id: 'l', student_id: 'u', actor_user_id: 'u', actor_role: 'student', task_id: 't', created_at: '2026-11-12T21:00:00Z', event_type: 'answer_wrong', payload_json: { mechanic: 'word_lego', left: 0, right: 1, expected: 0 } };

describe('teacher live event details', () => {
  it('resolves old numeric events against the task and renders exact connection and correction', () => {
    render(<LiveEventDetails event={event} lang="ru" tasks={[task]} />);
    expect(screen.getByText('rain → shine')).toBeInTheDocument();
    expect(screen.getByText('rain → bow')).toBeInTheDocument();
    expect(screen.getByText('Задание 1 · Собери слова')).toBeInTheDocument();
    expect(screen.getAllByRole('img')[0]).toHaveAttribute('src', '/rain.png');
    expect(screen.queryByText('expected 0')).not.toBeInTheDocument();
  });

  it('prefers the recorded snapshot over later task edits', () => {
    const payload = snapshotLiveTaskEvent(task, 'answer_correct', { left: 0, right: 0 }, 0);
    render(<LiveEventDetails event={{ ...event, event_type: 'answer_correct', payload_json: payload }} lang="en" tasks={[{ ...task, payload_json: { pairs: [] } }]} />);
    expect(screen.getByText('Connected:')).toBeInTheDocument();
    expect(screen.getByText('rain → bow')).toBeInTheDocument();
    expect(screen.queryByText('Correct answer:')).not.toBeInTheDocument();
  });
});
