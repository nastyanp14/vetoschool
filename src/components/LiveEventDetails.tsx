import type { Lang } from '../lib/i18n';
import type { LiveEvent } from '../lib/live';
import { liveEventDetails, snapshotLiveTaskEvent } from '../lib/liveTaskDetails';
import type { InteractiveTask } from '../lib/workbooks';
import { WorkbookAssetImage } from './WorkbookAssetImage';

export default function LiveEventDetails({ event, lang, tasks = [] }: { event: LiveEvent; lang: Lang; tasks?: InteractiveTask[] }) {
  const taskIndex = tasks.findIndex(task => task.id === event.task_id);
  const task = tasks[taskIndex];
  const details = liveEventDetails(task && !Array.isArray(event.payload_json?.detailRows)
    ? { ...event, payload_json: snapshotLiveTaskEvent(task, event.event_type, event.payload_json || {}, taskIndex) }
    : event, lang);
  return <div className="mt-1 space-y-1 whitespace-pre-wrap break-words font-body text-xs leading-relaxed text-purple-600 dark:text-purple-200 [overflow-wrap:anywhere]">
    {details.title && <div className="text-purple-400 dark:text-purple-300">{details.title}</div>}
    {details.rows.map((row, index) => <div key={index}>
      <div><span className="font-bold">{row.label}: </span>{row.value}{row.correct !== undefined && <span className={row.correct ? 'text-emerald-600 dark:text-emerald-300' : 'text-rose-600 dark:text-rose-300'}> {row.correct ? '✓' : '✗'}</span>}</div>
      {row.expected && <div className="font-bold">{row.expected}</div>}
      {row.images.length > 0 && <div className="my-1 flex flex-wrap items-center gap-2">
        {row.images.map((path, imageIndex) => <WorkbookAssetImage key={`${path}-${imageIndex}`} path={path} alt={`${row.label}: ${row.value}`} className="h-14 w-14 rounded-lg bg-white/70 object-contain" placeholderClassName="h-14 w-14 rounded-lg" surface="live-event" />)}
      </div>}
    </div>)}
  </div>;
}
