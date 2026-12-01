import type { Lang } from './i18n';
import type { LiveEvent } from './live';
import type { InteractiveTask } from './workbooks';

const labels = {
  ru: { connection: 'Соединил', selected: 'Выбрал', removed: 'Убрал', answer: 'Ответ', expected: 'Правильно', statement: 'Утверждение', prompt: 'Задание', total: 'Сумма', target: 'Нужно набрать', basket: 'В корзине', letter: 'Буква', point: 'Точка', region: 'Область', color: 'Цвет / код', count: 'Найдено', position: 'Строка, столбец', coordinates: 'Координаты', foundWord: 'Найденное слово', blank: 'Пропуск', formed: 'Собрано', task: 'Задание', empty: '(пусто)', yes: 'Правда', no: 'Неправда', message: 'Подсказка', stars: 'Звёзды', lesson: 'Урок', score: 'Оценка речи' },
  en: { connection: 'Connected', selected: 'Selected', removed: 'Removed', answer: 'Answer', expected: 'Correct answer', statement: 'Statement', prompt: 'Task', total: 'Total', target: 'Target total', basket: 'In the basket', letter: 'Letter', point: 'Point', region: 'Region', color: 'Color / code', count: 'Found', position: 'Row, column', coordinates: 'Coordinates', foundWord: 'Found word', blank: 'Blank', formed: 'Built', task: 'Task', empty: '(empty)', yes: 'True', no: 'False', message: 'Hint', stars: 'Stars', lesson: 'Lesson', score: 'Speech score' },
  ua: { connection: 'З’єднав', selected: 'Обрав', removed: 'Прибрав', answer: 'Відповідь', expected: 'Правильно', statement: 'Твердження', prompt: 'Завдання', total: 'Сума', target: 'Потрібно набрати', basket: 'У кошику', letter: 'Літера', point: 'Точка', region: 'Область', color: 'Колір / код', count: 'Знайдено', position: 'Рядок, стовпець', coordinates: 'Координати', foundWord: 'Знайдене слово', blank: 'Пропуск', formed: 'Складено', task: 'Завдання', empty: '(порожньо)', yes: 'Правда', no: 'Неправда', message: 'Підказка', stars: 'Зірки', lesson: 'Урок', score: 'Оцінка мовлення' },
};

type DetailKey = Exclude<keyof typeof labels.ru, 'task' | 'empty' | 'yes' | 'no'>;
type DetailValue = string | number | boolean;
export type LiveDetailRow = { key: DetailKey; value: DetailValue; index?: number; expected?: DetailValue; correct?: boolean; images?: string[] };
type Data = Record<string, unknown>;
const data = (value: unknown): Data => value && typeof value === 'object' && !Array.isArray(value) ? value as Data : {};
const array = (value: unknown): unknown[] => Array.isArray(value) ? value : [];
const text = (value: unknown) => typeof value === 'string' ? value.trim() : '';
const itemText = (value: unknown, index?: number) => {
  const item = data(value);
  return text(value) || text(item.text) || text(item.label) || text(item.word) || text(item.name) || text(item.alt) || (index === undefined ? '' : `#${index + 1}`);
};
const itemImage = (value: unknown) => {
  const item = data(value);
  return text(item.miniImage) || text(item.mini_image) || text(item.thumbnail) || text(item.thumb) || text(item.image) || text(item.image_url) || text(item.imageUrl) || text(item.photo) || text(item.photo_url);
};

/** Resolve indices while the student still has the exact task used for this attempt. */
export function snapshotLiveTaskEvent(task: InteractiveTask | undefined, eventType: string, payload: Data = {}, taskIndex?: number): Data {
  const source = data(task?.payload_json);
  const mechanic = text(payload.mechanic) || task?.mechanic_type || '';
  const rows: LiveDetailRow[] = [];
  const wrong = eventType === 'answer_wrong';
  const answering = wrong || eventType === 'answer_correct';
  const choosing = eventType === 'choice_selected';
  const add = (key: DetailKey, value: unknown, extra: Omit<LiveDetailRow, 'key' | 'value'> = {}) => {
    if (typeof value === 'string' || typeof value === 'number' || typeof value === 'boolean') rows.push({ key, value, ...extra });
  };
  const addItem = (key: DetailKey, item: unknown, index?: number) => {
    const image = itemImage(item);
    add(key, itemText(item, index), image ? { images: [image] } : {});
  };
  const index = typeof payload.index === 'number' ? payload.index : undefined;
  if (mechanic === 'matching' || mechanic === 'word_lego') {
    const pairs = array(source.pairs).map(data);
    if (choosing && index !== undefined) addItem('selected', pairs[index]?.[text(payload.side) || 'left'], index);
    if (answering && typeof payload.left === 'number' && typeof payload.right === 'number') {
      const left = pairs[payload.left]?.left;
      const right = pairs[payload.right]?.right;
      add('connection', `${itemText(left, payload.left)} → ${itemText(right, payload.right)}`, { images: [itemImage(left), itemImage(right)].filter(Boolean) });
      if (wrong) {
        const expectedIndex = typeof payload.expected === 'number' ? payload.expected : payload.left;
        const expected = pairs[expectedIndex]?.right;
        add('expected', `${itemText(left, payload.left)} → ${itemText(expected, expectedIndex)}`, { images: [itemImage(left), itemImage(expected)].filter(Boolean) });
      }
    }
  } else if (mechanic === 'fill_letters' && answering) {
    add('prompt', source.text);
    const values = array(payload.values);
    array(payload.answers ?? source.answers).forEach((answer, i) => {
      const value = typeof values[i] === 'string' ? values[i] as string : '';
      const expected = typeof answer === 'string' ? answer : '';
      add('blank', value, { index: i + 1, expected, correct: value.trim().toLowerCase() === expected.toLowerCase() });
    });
  } else if (mechanic === 'odd_one_out') {
    const items = array(source.items);
    if (index !== undefined && (choosing || answering)) addItem(choosing ? 'selected' : 'answer', items[index], index);
    if (wrong) items.forEach((item, i) => { if (data(item).is_odd) addItem('expected', item, i); });
  } else if (mechanic === 'category_sorting') {
    const categories = array(source.categories).map(data);
    const items = categories.flatMap((category, categoryIndex) => array(category.items).map((item, itemIndex) => ({ item, id: `${categoryIndex}-${itemIndex}` })));
    const item = items.find(entry => entry.id === payload.itemId)?.item;
    if (choosing) addItem('selected', item ?? payload.item);
    if (answering) {
      add('connection', `${itemText(item ?? payload.item)} → ${text(payload.category)}`, { images: [itemImage(item)].filter(Boolean) });
      if (wrong) add('expected', `${itemText(item ?? payload.item)} → ${text(payload.expected)}`);
    }
  } else if (mechanic === 'true_false') {
    const statements = array(source.statements).filter(item => text(data(item).text));
    const statement = data(index === undefined ? undefined : statements[index]);
    add('statement', statement.text, { images: [itemImage(statement)].filter(Boolean) });
    if (choosing || answering) add('answer', payload.answer);
    if (wrong) add('expected', payload.expected ?? Boolean(statement.is_true));
  } else if (mechanic === 'mini_shop') {
    const items = array(source.items).filter(item => text(data(item).name));
    if (choosing && index !== undefined) {
      const item = data(items[index]);
      addItem(payload.action === 'removed' ? 'removed' : 'selected', { ...item, text: `${itemText(item, index)} (${Number(item.price) || 0})` });
    }
    if (Array.isArray(payload.items)) add('basket', payload.items.map(i => itemText(items[Number(i)], Number(i))).join(', '));
    if (choosing || answering) {
      add('total', payload.total);
      add('target', payload.target ?? source.target_total);
    }
  } else if (mechanic === 'digital_coloring') {
    const region = array(source.regions).map(data).find(item => item.id === payload.region);
    const code = payload.selectedCode ?? payload.code;
    const color = array(source.palette).map(data).find(item => String(item.code) === String(code));
    add('region', region?.label || payload.region);
    if (code !== undefined) add('color', `${String(code)}${color?.color ? ` (${color.color})` : ''}`);
    if (wrong) add('expected', payload.expected);
  } else if (mechanic === 'connect_dots') {
    add('point', payload.order);
    if (payload.fromOrder !== undefined) add('connection', `${payload.fromOrder} → ${payload.order}`);
    if (wrong) add('expected', payload.expected);
  } else if (mechanic === 'spot_and_count') {
    if (index !== undefined) add('selected', `#${index + 1}`);
    if (payload.x !== undefined && payload.y !== undefined) add('coordinates', `${payload.x}%, ${payload.y}%`);
    add('count', payload.count);
  } else {
    // Text answers, speech transcripts and letters are already known by their task.
    if (mechanic === 'speaking_practice') add('prompt', source.prompt || source.target);
    add('letter', payload.letter);
    if (payload.row !== undefined && payload.col !== undefined) add('position', `${Number(payload.row) + 1}, ${Number(payload.col) + 1}`);
    add('formed', payload.built);
    if (payload.answer !== undefined) add('answer', payload.answer);
    if (payload.word !== undefined) add('foundWord', payload.word);
    if (Array.isArray(payload.cells) && payload.cells.length) add('position', payload.cells.map(cell => {
      const position = data(cell);
      return `${Number(position.row) + 1}, ${Number(position.col) + 1}`;
    }).join(' → '));
    if (payload.transcript !== undefined) add('answer', payload.transcript);
    if (wrong) {
      const expected = payload.expected;
      add('expected', Array.isArray(expected) ? expected.join(', ') : expected);
    }
    if (payload.score !== undefined) add('score', `${payload.score}%`);
  }
  return { ...payload, mechanic, ...(taskIndex === undefined ? {} : { taskIndex }), detailRows: rows };
}

const mechanicNames: Record<Lang, Record<string, string>> = {
  ru: { matching: 'Найди пары', word_lego: 'Собери слова', fill_letters: 'Заполни пропуски', anagram_unscramble: 'Собери анаграмму', odd_one_out: 'Найди лишнее', category_sorting: 'Разложи по категориям', cipher_decoder: 'Расшифруй слово', word_search: 'Найди слова', speaking_practice: 'Говорим вслух', connect_dots: 'Соедини точки', spot_and_count: 'Найди и посчитай', digital_coloring: 'Раскрась рисунок', true_false: 'Правда или неправда', mini_shop: 'Магазин' },
  en: { matching: 'Match the pairs', word_lego: 'Build the words', fill_letters: 'Fill in the blanks', anagram_unscramble: 'Unscramble the word', odd_one_out: 'Find the odd one out', category_sorting: 'Sort into categories', cipher_decoder: 'Decode the word', word_search: 'Find the words', speaking_practice: 'Speak out loud', connect_dots: 'Connect the dots', spot_and_count: 'Spot and count', digital_coloring: 'Color the picture', true_false: 'True or false', mini_shop: 'Mini-shop' },
  ua: { matching: 'Знайди пари', word_lego: 'Склади слова', fill_letters: 'Заповни пропуски', anagram_unscramble: 'Склади анаграму', odd_one_out: 'Знайди зайве', category_sorting: 'Розклади за категоріями', cipher_decoder: 'Розшифруй слово', word_search: 'Знайди слова', speaking_practice: 'Говоримо вголос', connect_dots: 'З’єднай точки', spot_and_count: 'Знайди та порахуй', digital_coloring: 'Розфарбуй малюнок', true_false: 'Правда чи неправда', mini_shop: 'Магазин' },
};

export function liveEventDetails(event: LiveEvent, lang: Lang) {
  const p = data(event.payload_json);
  const copy = labels[lang];
  let rows = array(p.detailRows) as LiveDetailRow[];
  // Older events can still display the text they did record, without inventing card contents.
  if (!Array.isArray(p.detailRows)) rows = snapshotLiveTaskEvent(undefined, event.event_type, p).detailRows as LiveDetailRow[];
  if (event.event_type === 'teacher_hint') rows = [{ key: 'message', value: text(p.message) }];
  if (event.event_type === 'lesson_opened') rows = [{ key: 'lesson', value: text(p.lessonTitle) }];
  if (event.event_type === 'lesson_completed' && typeof p.stars === 'number') rows = [{ key: 'stars', value: p.stars }];
  const valueText = (value: DetailValue) => typeof value === 'boolean' ? value ? copy.yes : copy.no : String(value).trim() || copy.empty;
  const mechanic = text(p.mechanic);
  const taskIndex = typeof p.taskIndex === 'number' ? p.taskIndex : event.event_type === 'task_opened' && typeof p.index === 'number' ? p.index : undefined;
  const title = [taskIndex === undefined ? '' : `${copy.task} ${taskIndex + 1}`, mechanicNames[lang][mechanic] || ''].filter(Boolean).join(' · ');
  return {
    title,
    rows: rows.filter(row => row.key in copy).map(row => ({
      label: `${copy[row.key]}${row.index === undefined ? '' : ` ${row.index}`}`,
      value: valueText(row.value),
      expected: row.correct === false && row.expected !== undefined ? `${copy.expected}: ${valueText(row.expected)}` : '',
      correct: row.correct,
      images: row.images || [],
    })),
  };
}
