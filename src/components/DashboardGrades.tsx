import { useMemo, useRef, useState, type ReactNode } from 'react';
import { CalendarDays, Check, ChevronDown, ChevronRight, LayoutGrid, MessageCircle, SlidersHorizontal } from 'lucide-react';
import type { ContentItem, ContentType } from '../lib/content';
import { t, type Lang } from '../lib/i18n';
import { DropdownMenu, DropdownMenuContent, DropdownMenuRadioGroup, DropdownMenuRadioItem, DropdownMenuTrigger } from './ui/dropdown-menu';
import './DashboardGrades.css';

const RATING_STAR_SRC = '/dashboard/rating-user-star.png?v=20260815';

export function DashboardGradeStars({ rating, large = false }: { rating: number; large?: boolean }) {
  const filledStars = Math.max(0, Math.min(5, Math.round(rating)));
  return (
    <div className={`flex justify-center ${large ? 'gap-1.5' : '-space-x-1'}`} aria-label={`${filledStars} / 5`}>
      {[1, 2, 3, 4, 5].map(star => <img key={star} src={RATING_STAR_SRC} alt="" aria-hidden="true" draggable={false} className={`${large ? 'h-11 w-11 max-sm:h-8 max-sm:w-8' : 'h-7 w-7'} shrink-0 object-contain drop-shadow-[0_3px_5px_rgba(217,119,6,0.2)] ${star <= filledStars ? '' : 'opacity-20 grayscale-[0.35]'}`} />)}
    </div>
  );
}

type GradeCategory = Extract<ContentType, 'homework' | 'practice' | 'checkpoint' | 'grammar' | 'listening'>;
type CategoryFilter = GradeCategory | 'all';
type GradesView = 'grades' | 'all' | 'planned' | 'submitted';
type GradeFilter = 'all' | 'waiting' | 'review' | 'graded' | 'revision';
type GradeCategoryConfig = { id: GradeCategory; label: string; tabIcon: string; itemIcon: string };

type DashboardGradesProps = {
  lang: Lang;
  ratingAverage: number;
  totalEarned: number;
  itemsByType: Record<GradeCategory, ContentItem[]>;
  onOpenItem: (item: ContentItem) => void;
  upcomingEvents?: ReactNode;
};

const CATEGORY_IDS: GradeCategory[] = ['homework', 'practice', 'checkpoint', 'grammar', 'listening'];

const copyByLang = {
  ru: {
    noDue: 'Без срока сдачи', feedback: 'Отзыв учителя', revisionTitle: 'Есть работы на доработке', revisionHint: 'Начни с замечаний учителя и отправь исправления.', revisionAction: 'Посмотреть доработки', emptyTitle: 'Всё ещё впереди', emptyNextHint: 'Здесь появятся задания от учителя.', reviewTitle: 'Работы на проверке', reviewHint: 'Учитель проверит задания, а результаты появятся здесь.', reviewAction: 'Посмотреть отправленные', noFilteredHint: 'Выбери другую категорию или статус либо сбрось фильтры.',
    nextTitle: 'Твой следующий шаг', nextHint: 'Здесь собраны задания к сдаче и работы на доработке.', nextAction: 'Посмотреть задания', doneTitle: 'Все задания сданы!', doneHint: 'Отличная работа! Посмотри свои результаты и отзывы учителя.', doneAction: 'Посмотреть результаты',
    title: 'Твои оценки', subtitle: 'Все успехи, задания и отзывы учителя — в одном месте.', progress: 'Сдано заданий', reset: 'Сбросить фильтры', emptyHint: 'Здесь появятся твои задания и результаты.',
    allGrades: 'Все оценки', gradeResults: 'Показано оценок', emptyGradesHint: 'Здесь появятся работы, которым уже выставлена оценка', average: 'Средний балл', earned: 'Получено звёзд', noGrades: 'Пока нет оценок',
    planned: 'Нужно сделать', submitted: 'Сданные', all: 'Все задания', categories: 'Категории заданий', allCategories: 'Все категории', allStatuses: 'Все статусы',
    waitingFilter: 'Ожидают сдачи', reviewFilter: 'Ждут проверки', gradedFilter: 'Проверены', revisionFilter: 'На доработке',
    due: 'Сдать до:', submittedOn: 'Сдано:', checkedOn: 'Проверено:', waiting: 'Ожидает сдачи', overdue: 'Срок сдачи прошёл', review: 'Ждёт проверки', graded: 'Оценено', checked: 'Проверено без оценки', revision: 'Нужна доработка',
    noItems: 'Заданий пока нет', noPlanned: 'Нет заданий к сдаче или на доработке', noPlannedHint: 'Всё сдано! Посмотри результаты во вкладке «Сданные».', noSubmittedHint: 'Выполни и отправь задание из вкладки «Нужно сделать» — оно появится здесь.', noSubmitted: 'Сданных работ пока нет', noFiltered: 'Нет заданий с таким статусом',
  },
  en: {
    noDue: 'No due date', feedback: 'Teacher feedback', revisionTitle: 'Some work needs revision', revisionHint: 'Start with your teacher’s feedback and send your changes.', revisionAction: 'View revisions', emptyTitle: 'Your journey starts here', emptyNextHint: 'Assignments from your teacher will appear here.', reviewTitle: 'Your work is in review', reviewHint: 'Your teacher will review it and the results will appear here.', reviewAction: 'View submissions', noFilteredHint: 'Choose another category or status, or reset the filters.',
    nextTitle: 'Your next step', nextHint: 'Find assignments to submit or revise here.', nextAction: 'View assignments', doneTitle: 'All assignments submitted!', doneHint: 'Great work! Explore your results and teacher feedback.', doneAction: 'View results',
    title: 'Your grades', subtitle: 'Your achievements, assignments and teacher feedback, all together.', progress: 'Assignments submitted', reset: 'Reset filters', emptyHint: 'Your assignments and results will appear here.',
    allGrades: 'All grades', gradeResults: 'Grades shown', emptyGradesHint: 'Work with an assigned grade will appear here', average: 'Average score', earned: 'Stars earned', noGrades: 'No grades yet',
    planned: 'To do', submitted: 'Submitted', all: 'All assignments', categories: 'Assignment categories', allCategories: 'All categories', allStatuses: 'All statuses',
    waitingFilter: 'Awaiting submission', reviewFilter: 'Awaiting review', gradedFilter: 'Reviewed', revisionFilter: 'Needs revision',
    due: 'Due:', submittedOn: 'Submitted:', checkedOn: 'Checked:', waiting: 'Awaiting submission', overdue: 'Past due', review: 'Awaiting review', graded: 'Graded', checked: 'Checked without a grade', revision: 'Needs revision',
    noItems: 'No assignments yet', noPlanned: 'No assignments to submit or revise', noPlannedHint: 'Everything is submitted! Explore your results in the Submitted tab.', noSubmittedHint: 'Complete and submit an assignment from the To do tab to see it here.', noSubmitted: 'No submitted assignments yet', noFiltered: 'No assignments with this status',
  },
  ua: {
    noDue: 'Без терміну здачі', feedback: 'Відгук викладача', revisionTitle: 'Є роботи на доопрацюванні', revisionHint: 'Почни із зауважень викладача та надішли виправлення.', revisionAction: 'Переглянути доопрацювання', emptyTitle: 'Усе ще попереду', emptyNextHint: 'Тут з’являться завдання від викладача.', reviewTitle: 'Роботи на перевірці', reviewHint: 'Викладач перевірить завдання, а результати з’являться тут.', reviewAction: 'Переглянути надіслані', noFilteredHint: 'Обери іншу категорію чи статус або скинь фільтри.',
    nextTitle: 'Твій наступний крок', nextHint: 'Тут зібрано завдання до здачі та роботи на доопрацюванні.', nextAction: 'Переглянути завдання', doneTitle: 'Усі завдання здано!', doneHint: 'Чудова робота! Переглянь свої результати й відгуки викладача.', doneAction: 'Переглянути результати',
    title: 'Твої оцінки', subtitle: 'Усі успіхи, завдання й відгуки викладача — в одному місці.', progress: 'Здано завдань', reset: 'Скинути фільтри', emptyHint: 'Тут з’являться твої завдання й результати.',
    allGrades: 'Усі оцінки', gradeResults: 'Показано оцінок', emptyGradesHint: 'Тут з’являться роботи, яким уже виставлено оцінку', average: 'Середній бал', earned: 'Отримано зірок', noGrades: 'Оцінок поки немає',
    planned: 'Треба зробити', submitted: 'Здані', all: 'Усі завдання', categories: 'Категорії завдань', allCategories: 'Усі категорії', allStatuses: 'Усі статуси',
    waitingFilter: 'Очікують здачі', reviewFilter: 'Чекають перевірки', gradedFilter: 'Перевірені', revisionFilter: 'На доопрацюванні',
    due: 'Здати до:', submittedOn: 'Здано:', checkedOn: 'Перевірено:', waiting: 'Очікує здачі', overdue: 'Термін здачі минув', review: 'Чекає перевірки', graded: 'Оцінено', checked: 'Перевірено без оцінки', revision: 'Потрібне доопрацювання',
    noItems: 'Завдань поки немає', noPlanned: 'Немає завдань до здачі чи на доопрацюванні', noPlannedHint: 'Усе здано! Переглянь результати у вкладці «Здані».', noSubmittedHint: 'Виконай і надішли завдання з вкладки «Треба зробити» — воно з’явиться тут.', noSubmitted: 'Зданих робіт поки немає', noFiltered: 'Немає завдань із таким статусом',
  },
} as const;

function hasRating(item: ContentItem) { return typeof item.starRating === 'number' && item.starRating > 0; }

function dueTimestamp(item: ContentItem) {
  if (!item.dueDate) return Infinity;
  const date = /^\d{4}-\d{2}-\d{2}$/.test(item.dueDate) ? `${item.dueDate}T23:59:59.999` : item.dueDate;
  const value = new Date(date).getTime();
  return Number.isNaN(value) ? Infinity : value;
}

function statusKind(item: ContentItem): Exclude<GradeFilter, 'all'> | 'checked' | 'overdue' {
  if (item.homeworkStatus === 'revision_requested') return 'revision';
  if (item.homeworkStatus === 'submitted') return 'review';
  if (item.studentResult === 'Revision Requested' && item.homeworkStatus !== 'reviewed') return 'revision';
  if (hasRating(item)) return 'graded';
  if (item.checkedAt || item.homeworkStatus === 'reviewed') return 'checked';
  if (item.submittedAt) return 'review';
  if (item.homeworkStatus === 'late' || dueTimestamp(item) < Date.now()) return 'overdue';
  return 'waiting';
}

function needsAction(item: ContentItem) { return ['waiting', 'overdue', 'revision'].includes(statusKind(item)); }
function belongsToView(item: ContentItem, view: GradesView) {
  return view === 'grades' ? hasRating(item) : view === 'planned' ? needsAction(item) : view === 'submitted' ? !needsAction(item) : true;
}
function matchesFilter(item: ContentItem, filter: GradeFilter) {
  const kind = statusKind(item);
  if (filter === 'all') return true;
  if (filter === 'graded') return kind === 'graded' || kind === 'checked';
  if (filter === 'waiting') return kind === 'waiting' || kind === 'overdue';
  return kind === filter;
}
function recentTimestamp(item: ContentItem) {
  const value = item.checkedAt || item.submittedAt;
  const time = value ? new Date(value).getTime() : 0;
  return Number.isNaN(time) ? 0 : time;
}
function formatDate(value: string | null | undefined, locale: string) {
  if (!value) return '';
  const date = new Date(/^\d{4}-\d{2}-\d{2}$/.test(value) ? `${value}T12:00:00` : value);
  return Number.isNaN(date.getTime()) ? '' : date.toLocaleDateString(locale, { day: 'numeric', month: 'short', ...(date.getFullYear() !== new Date().getFullYear() ? { year: 'numeric' } : {}) });
}

function moduleLabel(moduleId: string) {
  const numbered = moduleId.match(/^module-(\d+)$/i);
  if (numbered) return `Unit ${numbered[1]}`;
  if (/^(admin-|lesson-block:|grammar-|listening-|checkpoint-|preview)/i.test(moduleId)) return '';
  return moduleId.replace(/[-_]+/g, ' ').trim();
}

export default function DashboardGrades({ lang, ratingAverage, totalEarned, itemsByType, onOpenItem, upcomingEvents }: DashboardGradesProps) {
  const copy = copyByLang[lang];
  const locale = lang === 'en' ? 'en-GB' : lang === 'ua' ? 'uk-UA' : 'ru-RU';
  const [view, setView] = useState<GradesView>('grades');
  const [activeCategory, setActiveCategory] = useState<CategoryFilter>('all');
  const [filter, setFilter] = useState<GradeFilter>('all');
  const contentRef = useRef<HTMLDivElement>(null);

  const categories: GradeCategoryConfig[] = [
    { id: 'homework', label: t(lang, 'dash_homework'), tabIcon: '/dashboard/grades-homework-pencil.png', itemIcon: '/dashboard/grades-homework-books.png' },
    { id: 'practice', label: t(lang, 'dash_practice'), tabIcon: '/dashboard/grades-practice-gamepad.png', itemIcon: '/dashboard/grades-practice-target.png' },
    { id: 'checkpoint', label: 'Unit Checkpoint', tabIcon: '/dashboard/grades-checkpoint-flag.png', itemIcon: '/dashboard/grades-checkpoint-flag.png' },
    { id: 'grammar', label: t(lang, 'dash_grammar'), tabIcon: '/dashboard/grammar-book.png', itemIcon: '/dashboard/grammar-task.png' },
    { id: 'listening', label: t(lang, 'dash_listening'), tabIcon: '/dashboard/listening-headphones.png', itemIcon: '/dashboard/listening-note.png' },
  ];

  const allItems = useMemo(() => CATEGORY_IDS.flatMap(category => itemsByType[category]), [itemsByType]);
  const plannedCount = allItems.filter(needsAction).length;
  const submittedCount = allItems.length - plannedCount;
  const revisionCount = allItems.filter(item => statusKind(item) === 'revision').length;
  const reviewCount = allItems.filter(item => statusKind(item) === 'review').length;
  const categoryItems = activeCategory === 'all' ? allItems : itemsByType[activeCategory];
  const activeConfig = activeCategory === 'all' ? null : categories.find(category => category.id === activeCategory) || null;
  const viewItems = categoryItems.filter(item => belongsToView(item, view));
  const visibleItems = useMemo(() => categoryItems
    .filter(item => belongsToView(item, view) && (view === 'grades' || matchesFilter(item, filter)))
    .sort((a, b) => {
      if (view === 'grades') return recentTimestamp(b) - recentTimestamp(a) || a.title.localeCompare(b.title, locale);
      const timestamp = (item: ContentItem) => {
        const time = new Date(item.createdAt || item.submittedAt || item.checkedAt || item.updatedAt || '').getTime();
        return Number.isNaN(time) ? 0 : time;
      };
      return timestamp(b) - timestamp(a) || a.title.localeCompare(b.title, locale);
    }), [categoryItems, filter, view, locale]);

  const filters: { id: GradeFilter; label: string }[] = [
    { id: 'all', label: copy.allStatuses },
    { id: 'waiting', label: copy.waitingFilter },
    { id: 'review', label: copy.reviewFilter },
    { id: 'graded', label: copy.gradedFilter },
    { id: 'revision', label: copy.revisionFilter },
  ];
  const availableFilters = filters.filter(option => view === 'planned' ? ['all', 'waiting', 'revision'].includes(option.id) : view === 'submitted' ? ['all', 'review', 'graded'].includes(option.id) : true);
  const activeFilterLabel = filters.find(option => option.id === filter)?.label || copy.allStatuses;
  const statusStickers = {
    waiting: '/dashboard/grades-status-clock.png',
    review: '/dashboard/grades-status-review.png',
    revision: '/dashboard/grades-status-revision.png',
    graded: '/dashboard/checkpoint-completed-check.png',
  };
  const statusMenu = () => <DropdownMenu>
    <DropdownMenuTrigger asChild>
      <button type="button" className="grades-category-select grades-status-select" aria-label={activeFilterLabel} title={activeFilterLabel} data-filtered={filter !== 'all'}>
        <SlidersHorizontal size={17} aria-hidden="true" />
      </button>
    </DropdownMenuTrigger>
    <DropdownMenuContent align="end" sideOffset={8} className="grades-category-menu" collisionPadding={12}>
      <DropdownMenuRadioGroup value={filter} onValueChange={value => setFilter(value as GradeFilter)} aria-label={copy.allStatuses}>
      {availableFilters.map(option => {
        const selected = filter === option.id;
        return <DropdownMenuRadioItem key={option.id} value={option.id} className={`grades-category-option ${selected ? 'shop-sort-option--active' : 'shop-sort-option--inactive'}`} data-selected={selected}>
          {selected && <span className="shop-sort-option__active-bg" aria-hidden="true" />}
          {option.id === 'all' ? <SlidersHorizontal size={22} aria-hidden="true" /> : <img className={['review', 'revision'].includes(option.id) ? 'grades-status-sticker-enlarged' : undefined} src={statusStickers[option.id]} alt="" aria-hidden="true" draggable={false} />}
          <span className="grades-category-option-label">{option.label}</span>
          <span className="grades-chip-count">{viewItems.filter(item => matchesFilter(item, option.id)).length}</span>
          {selected && <Check size={16} aria-hidden="true" />}
        </DropdownMenuRadioItem>;
      })}
      </DropdownMenuRadioGroup>
    </DropdownMenuContent>
  </DropdownMenu>;
  const viewTabs: { id: GradesView; label: string; count?: number }[] = [
    { id: 'grades', label: copy.allGrades, count: categoryItems.filter(hasRating).length },
    { id: 'all', label: copy.all, count: categoryItems.length },
    { id: 'planned', label: copy.planned, count: categoryItems.filter(needsAction).length },
    { id: 'submitted', label: copy.submitted, count: categoryItems.filter(item => !needsAction(item)).length },
  ];

  const statusPresentation = (item: ContentItem) => {
    const kind = statusKind(item);
    return { kind, label: copy[kind] };
  };

  const focusView = (nextView: GradesView) => window.requestAnimationFrame(() => {
    contentRef.current?.scrollIntoView?.({ block: 'start', behavior: 'auto' });
    contentRef.current?.querySelector<HTMLButtonElement>(`#grades-tab-${nextView}`)?.focus({ preventScroll: true });
  });
  const selectView = (nextView: GradesView) => {
    setView(nextView);
    if (nextView === 'grades') setFilter('all');
    if ((nextView === 'planned' && ['review', 'graded'].includes(filter)) || (nextView === 'submitted' && ['waiting', 'revision'].includes(filter))) setFilter('all');
  };
  const emptyText = view === 'grades' ? copy.noGrades : filter !== 'all' ? copy.noFiltered : view === 'planned' ? copy.noPlanned : view === 'submitted' ? copy.noSubmitted : copy.noItems;
  const emptyHint = view === 'grades' ? copy.emptyGradesHint : filter !== 'all' ? copy.noFilteredHint : activeCategory !== 'all' ? copy.noFilteredHint : !allItems.length ? copy.emptyNextHint : view === 'planned' ? copy.noPlannedHint : view === 'submitted' ? copy.noSubmittedHint : copy.emptyHint;
  const tabIcons = {
    grades: '/dashboard/grades-tab-progress.png',
    all: '/dashboard/grades-tab-all.png',
    planned: '/dashboard/grades-tab-planned.png',
    submitted: '/dashboard/grades-tab-submitted.png',
  };
  const resetFilters = () => { setActiveCategory('all'); setFilter('all'); };
  const hasFilters = activeCategory !== 'all' || (view !== 'grades' && filter !== 'all');
  const nextView: GradesView = plannedCount ? 'planned' : allItems.length ? 'submitted' : 'all';
  const nextFilter: GradeFilter = revisionCount ? 'revision' : !plannedCount && reviewCount ? 'review' : 'all';
  const nextTitle = !allItems.length ? copy.emptyTitle : revisionCount ? copy.revisionTitle : plannedCount ? copy.nextTitle : reviewCount ? copy.reviewTitle : copy.doneTitle;
  const nextHint = !allItems.length ? copy.emptyNextHint : revisionCount ? copy.revisionHint : plannedCount ? copy.nextHint : reviewCount ? copy.reviewHint : copy.doneHint;
  const nextAction = !allItems.length ? copy.all : revisionCount ? copy.revisionAction : plannedCount ? copy.nextAction : reviewCount ? copy.reviewAction : copy.doneAction;

  return (
    <section className="grades-view" data-testid="dashboard-grades" aria-labelledby="grades-title">
      <div className="grades-layout">
      <div className="grades-main">
      <header className="grades-header">
        <img className="grades-hero-art grades-hero-art-light" src="/shop/panels/shop-hero.png" alt="" aria-hidden="true" draggable={false} />
        <img className="grades-hero-art grades-hero-art-dark" src="/shop/panels/shop-hero-dark.png" alt="" aria-hidden="true" draggable={false} />
        <div className="grades-hero-copy">
        <div className="grades-heading">
          <div><h2 id="grades-title">{copy.title}</h2><p>{copy.subtitle}</p></div>
        </div>
        <div className="grades-hero-stats">
          <div className="grades-hero-stat grades-hero-stat-average">
            <img src="/dashboard/menu-icons/grades.png" alt="" aria-hidden="true" />
            <strong>{ratingAverage > 0 ? `${ratingAverage} / 5` : '—'}</strong>
            <span>{copy.average}</span>
          </div>
          <div className="grades-hero-stat grades-hero-stat-earned">
            <img src={RATING_STAR_SRC} alt="" aria-hidden="true" />
            <strong>{totalEarned.toLocaleString(locale)}</strong>
            <span>{copy.earned}</span>
          </div>
          <div className="grades-hero-stat grades-hero-stat-progress">
            <img src="/dashboard/checkpoint-completed-check.png" alt="" aria-hidden="true" />
            <strong>{submittedCount} / {allItems.length}</strong>
            <span>{copy.progress}</span>
          </div>
        </div>
        </div>
      </header>
      <div className="grades-content" ref={contentRef}>
      <div className="grades-header-controls">
      <nav className="grades-tabs" aria-label={copy.title} role="tablist" onKeyDown={event => {
        if (!['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(event.key)) return;
        const tabs = Array.from(event.currentTarget.querySelectorAll<HTMLButtonElement>('[role="tab"]'));
        const index = tabs.indexOf(document.activeElement as HTMLButtonElement);
        const next = event.key === 'Home' ? 0 : event.key === 'End' ? tabs.length - 1 : (index + (event.key === 'ArrowRight' ? 1 : -1) + tabs.length) % tabs.length;
        event.preventDefault(); tabs[next].focus(); tabs[next].click();
      }}>
        {viewTabs.map(tab => {
          return <button key={tab.id} id={`grades-tab-${tab.id}`} type="button" role="tab" aria-selected={view === tab.id} aria-controls="grades-panel" tabIndex={view === tab.id ? 0 : -1} onClick={() => selectView(tab.id)} className={`grades-tab shop-filter-pill ${view === tab.id ? 'shop-filter-pill--active' : 'shop-filter-pill--inactive'}`}>
            {view === tab.id && <span className="shop-filter-pill__active-bg" aria-hidden="true" />}
            {tab.id === 'grades' ? <span className="grades-tab-sticker grades-tab-sticker-crop" aria-hidden="true"><img src={tabIcons[tab.id]} alt="" draggable={false} /></span> : <img className="grades-tab-sticker" src={tabIcons[tab.id]} alt="" aria-hidden="true" draggable={false} />}<span>{tab.label}</span>
            {typeof tab.count === 'number' && <span className="grades-tab-count">{tab.count}</span>}
          </button>;
        })}
      </nav>
      <div className="grades-header-filters">
      {view !== 'grades' && statusMenu()}
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <button type="button" className="grades-category-select" aria-label={`${copy.categories}: ${activeConfig?.label || copy.allCategories}`}>
            <span>{activeConfig?.label || copy.allCategories}</span><ChevronDown size={16} aria-hidden="true" />
          </button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" sideOffset={8} className="grades-category-menu" collisionPadding={12}>
          <DropdownMenuRadioGroup value={activeCategory} onValueChange={value => {
            setActiveCategory(value as CategoryFilter);
          }} aria-label={copy.categories}>
            {[{ id: 'all' as const, label: copy.allCategories, tabIcon: null }, ...categories].map(category => <DropdownMenuRadioItem key={category.id} value={category.id} className={`grades-category-option ${activeCategory === category.id ? 'shop-sort-option--active' : 'shop-sort-option--inactive'}`} data-selected={activeCategory === category.id}>
              {activeCategory === category.id && <span className="shop-sort-option__active-bg" aria-hidden="true" />}
              {category.tabIcon ? <img src={category.tabIcon} alt="" aria-hidden="true" /> : <LayoutGrid size={22} aria-hidden="true" />}
              <span className="grades-category-option-label">{category.label}</span>
              <span className="grades-chip-count">{(category.id === 'all' ? allItems : itemsByType[category.id]).filter(item => belongsToView(item, view)).length}</span>
              {activeCategory === category.id && <Check className="grades-category-check" size={16} aria-hidden="true" />}
            </DropdownMenuRadioItem>)}
          </DropdownMenuRadioGroup>
        </DropdownMenuContent>
      </DropdownMenu>
      </div>
      </div>

      <div id="grades-panel" role="tabpanel" aria-labelledby={`grades-tab-${view}`}>
        <div className="grades-work-list">
          {visibleItems.length === 0 ? <div className="grades-empty">
            <span className="grades-empty-icon"><img src={activeConfig?.tabIcon || '/dashboard/menu-icons/grades.png'} alt="" aria-hidden="true" /></span>
            <h4>{emptyText}</h4><p>{emptyHint}</p>
            {hasFilters && <button type="button" className="grades-reset" onClick={resetFilters}>{copy.reset}</button>}
          </div> : visibleItems.map(item => {
            const category = categories.find(option => option.id === item.type) || categories[0];
            const status = statusPresentation(item);
            const meta = moduleLabel(item.moduleId);
            const primaryDate = view === 'grades' ? item.checkedAt || item.submittedAt : needsAction(item) ? item.dueDate : status.kind === 'review' ? item.submittedAt : item.checkedAt || item.submittedAt;
            const dateLabel = view === 'grades' ? copy.checkedOn : needsAction(item) ? copy.due : status.kind === 'review' ? copy.submittedOn : copy.checkedOn;
            const feedback = item.reviewComment?.trim() || (view === 'grades' || ['graded', 'checked', 'revision'].includes(status.kind) ? item.teacherComment?.trim() : '');
            return <button key={item.id} type="button" onClick={() => onOpenItem(item)} className="grades-work-row">
              <span className={`grades-work-icon grades-category-${category.id}`}><img src={category.itemIcon} alt="" aria-hidden="true" draggable={false} /></span>
              <span className="grades-work-name"><strong>{item.title}</strong><span>{[category.label, meta].filter(Boolean).join(' · ')}</span>{feedback && <span className="grades-work-feedback"><MessageCircle size={13} aria-hidden="true" /><span><span className="sr-only">{copy.feedback}: </span>{feedback}</span></span>}</span>
              <span className="grades-work-date"><CalendarDays size={17} aria-hidden="true" /><span><span>{dateLabel}</span><strong>{formatDate(primaryDate, locale) || (view !== 'grades' && needsAction(item) ? copy.noDue : '—')}</strong></span></span>
              <span className={`grades-work-status grades-work-status-${status.kind}`}>{status.label}</span>
              <span className="grades-work-rating">{item.starRating && item.starRating > 0 ? <><img src={RATING_STAR_SRC} alt="" aria-hidden="true" /><strong>{item.starRating} / 5</strong></> : <span>—</span>}</span>
              <ChevronRight className="grades-work-arrow" size={19} aria-hidden="true" />
            </button>;
          })}
        </div>
      </div>
      </div>
      </div>
      <aside className="grades-sidebar">
        {upcomingEvents}
        <section className="grades-next">
          <img src="/dashboard/grades-practice-target.png" alt="" aria-hidden="true" draggable={false} />
          <h3>{nextTitle}</h3>
          <p>{nextHint}</p>
          <button type="button" onClick={() => { resetFilters(); setView(nextView); setFilter(nextFilter); focusView(nextView); }}>
            {nextAction}<ChevronRight size={17} aria-hidden="true" />
          </button>
        </section>
      </aside>
      </div>
    </section>
  );
}
