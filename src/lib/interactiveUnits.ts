import { queryOptions } from '@tanstack/react-query';
import { getLessonProgress, listAvailableWorkbooks, listLessonsForUnits, listUnitsForWorkbooks } from './workbooks';

export function interactiveUnitsQuery(userId: string) {
  return queryOptions({
    queryKey: ['interactive-units', userId],
    staleTime: 60_000,
    queryFn: async () => {
      const [workbooks, progress] = await Promise.all([listAvailableWorkbooks(userId), getLessonProgress(userId)]);
      const unitRows = await listUnitsForWorkbooks(workbooks.map(workbook => workbook.id));
      const lessonRows = await listLessonsForUnits(unitRows.map(unit => unit.id));
      return {
        workbooks,
        units: workbooks.flatMap(workbook => unitRows.filter(unit => unit.workbook_id === workbook.id)),
        lessons: Object.fromEntries(unitRows.map(unit => [unit.id, lessonRows.filter(lesson => lesson.unit_id === unit.id)])),
        progress,
      };
    },
  });
}
