import { useEffect, useState } from 'react';
import type { LiveEvent } from '../lib/live';
import { listTasks, type InteractiveTask } from '../lib/workbooks';

/** One cached task read per lesson supports events written before text snapshots existed. */
export function useLiveEventTasks(lessonId: string | undefined, events: LiveEvent[]) {
  const [context, setContext] = useState<{ lessonId: string; tasks: InteractiveTask[] } | null>(null);
  const needsContext = events.some(event => event.task_id && !Array.isArray(event.payload_json?.detailRows));
  useEffect(() => {
    if (!lessonId || !needsContext) return;
    let active = true;
    void listTasks(lessonId).then(tasks => {
      if (active) setContext({ lessonId, tasks });
    }).catch(() => { /* Keep the recorded event readable if old task content is unavailable. */ });
    return () => { active = false; };
  }, [lessonId, needsContext]);
  return context && context.lessonId === lessonId ? context.tasks : [];
}
