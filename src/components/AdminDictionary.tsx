import '@/components/admin/AdminTrashButton.css';
import { useEffect, useId, useState } from 'react';
import { Check, Image, Loader2, Plus, Search, Trash2, Upload, Volume2, VolumeX, X } from 'lucide-react';
import { type Lang, t } from '../lib/i18n';
import { addDictWords, deleteDictWord, type DictWord, loadDictionary } from '../lib/dictionary';
import { signedUrlFor, uploadWorkbookAsset } from '../lib/workbooks';
import type { User } from '../lib/auth';
import { deleteDictionaryWordAudio } from '../lib/cardAudio';
import { WorkbookAssetImage } from './WorkbookAssetImage';
import './AdminDictionary.css';

const labels = {
  ru: {
    students: 'Кому добавить слово',
    current: 'Текущему ученику',
    selected: 'Выбранным ученикам',
    audio: 'Аудио слова',
    uploadAudio: 'Загрузить аудио',
    replaceAudio: 'Заменить аудио',
    audioReady: 'Аудио прикреплено',
    removeAudio: 'Убрать аудио',
    uploadError: 'Не удалось загрузить аудио',
    image: 'Фото слова',
    uploadImage: 'Загрузить фото',
    replaceImage: 'Заменить фото',
    imageReady: 'Фото прикреплено',
    removeImage: 'Убрать фото',
    imageUploadError: 'Не удалось загрузить фото',
    saved: 'Слово добавлено',
    deleteGeneratedAudio: 'Удалить аудио',
    selectedCount: (count: number) => `${count} ученик(а)`,
  },
  en: {
    students: 'Who gets this word',
    current: 'Current student',
    selected: 'Selected students',
    audio: 'Word audio',
    uploadAudio: 'Upload audio',
    replaceAudio: 'Replace audio',
    audioReady: 'Audio attached',
    removeAudio: 'Remove audio',
    uploadError: 'Could not upload audio',
    image: 'Word photo',
    uploadImage: 'Upload photo',
    replaceImage: 'Replace photo',
    imageReady: 'Photo attached',
    removeImage: 'Remove photo',
    imageUploadError: 'Could not upload photo',
    saved: 'Word added',
    deleteGeneratedAudio: 'Delete audio',
    selectedCount: (count: number) => `${count} student(s)`,
  },
  ua: {
    students: 'Кому додати слово',
    current: 'Поточному учню',
    selected: 'Обраним учням',
    audio: 'Аудіо слова',
    uploadAudio: 'Завантажити аудіо',
    replaceAudio: 'Замінити аудіо',
    audioReady: 'Аудіо прикріплено',
    removeAudio: 'Прибрати аудіо',
    uploadError: 'Не вдалося завантажити аудіо',
    image: 'Фото слова',
    uploadImage: 'Завантажити фото',
    replaceImage: 'Замінити фото',
    imageReady: 'Фото прикріплено',
    removeImage: 'Прибрати фото',
    imageUploadError: 'Не вдалося завантажити фото',
    saved: 'Слово додано',
    deleteGeneratedAudio: 'Видалити аудіо',
    selectedCount: (count: number) => `${count} учень/учні`,
  },
} as const;

export default function AdminDictionary({ userId, lang, users = [] }: { userId: string; lang: Lang; users?: User[] }) {
  const copy = labels[lang];
  const text = (ru: string, ua: string, en: string) => lang === 'en' ? en : lang === 'ua' ? ua : ru;
  const prefix = useId();
  const [words, setWords] = useState<DictWord[]>([]);
  const [lesson, setLesson] = useState('');
  const [category, setCategory] = useState('');
  const [word, setWord] = useState('');
  const [translation, setTranslation] = useState('');
  const [emoji, setEmoji] = useState('✨');
  const [audioUrl, setAudioUrl] = useState<string | null>(null);
  const [imageUrl, setImageUrl] = useState<string | null>(null);
  const [uploadingAudio, setUploadingAudio] = useState(false);
  const [uploadingImage, setUploadingImage] = useState(false);
  const [selectedIds, setSelectedIds] = useState<string[]>([userId]);
  const [query, setQuery] = useState('');
  const [saving, setSaving] = useState(false);
  const [confirmDel, setConfirmDel] = useState<string | null>(null);
  const [audioBusyId, setAudioBusyId] = useState<string | null>(null);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const studentOptions = users.filter(user => user.role === 'student');
  const visibleStudents = studentOptions.filter(student => `${student.name} ${student.email}`.toLowerCase().includes(query.trim().toLowerCase()));
  const refresh = () => loadDictionary(userId).then(setWords);
  useEffect(() => {
    let active = true;
    loadDictionary(userId).then(data => { if (active) setWords(data); });
    setSelectedIds([userId]);
    return () => { active = false; };
  }, [userId]);
  const toggleStudent = (id: string) => setSelectedIds(current => current.includes(id) ? current.filter(item => item !== id) : [...current, id]);
  const upload = async (file: File | undefined, kind: 'audio' | 'image') => {
    if (!file) return;
    const setBusy = kind === 'audio' ? setUploadingAudio : setUploadingImage;
    setBusy(true); setError('');
    try {
      const path = await uploadWorkbookAsset(file);
      if (!path) throw new Error('upload_failed');
      (kind === 'audio' ? setAudioUrl : setImageUrl)(path);
    } catch { setError(kind === 'audio' ? copy.uploadError : copy.imageUploadError); }
    finally { setBusy(false); }
  };
  const play = async (path: string) => {
    try { const url = await signedUrlFor(path); if (url) await new Audio(url).play(); }
    catch { setError(text('Не удалось воспроизвести аудио.', 'Не вдалося відтворити аудіо.', 'Could not play audio.')); }
  };
  const add = async () => {
    if (saving || uploadingAudio || uploadingImage || !word.trim() || !translation.trim() || !selectedIds.length) return;
    setSaving(true); setError(''); setMessage('');
    try {
      const added = await addDictWords(selectedIds, { lesson: lesson.trim(), category: category.trim(), word: word.trim(), translation: translation.trim(), emoji: emoji.trim() || '✨', audioUrl, imageUrl });
      const failed = selectedIds.filter(id => !added.some(item => item.userId === id));
      await refresh();
      if (failed.length) {
        setSelectedIds(failed);
        setError(text('Слово не сохранилось для части учеников. Выбраны только они — попробуйте ещё раз.', 'Слово не збереглося для частини учнів. Обрані лише вони — спробуйте ще раз.', 'Some students did not receive the word. Only those students remain selected; please try again.'));
        return;
      }
      setWord(''); setTranslation(''); setEmoji('✨'); setAudioUrl(null); setImageUrl(null); setMessage(copy.saved);
    } catch { setError(text('Не удалось добавить слово.', 'Не вдалося додати слово.', 'Could not add the word.')); }
    finally { setSaving(false); }
  };
  const removeWord = async (id: string) => {
    if (confirmDel !== id) { setConfirmDel(id); setTimeout(() => setConfirmDel(current => current === id ? null : current), 3000); return; }
    await deleteDictWord(id); setConfirmDel(null); await refresh();
  };
  const removeAudio = async (id: string) => {
    setAudioBusyId(id); setError('');
    try { await deleteDictionaryWordAudio(id); await refresh(); }
    catch { setError(text('Не удалось удалить аудио.', 'Не вдалося видалити аудіо.', 'Could not remove audio.')); }
    finally { setAudioBusyId(null); }
  };
  return <div className="admin-dictionary">
    <form className="admin-dictionary__form" onSubmit={event => { event.preventDefault(); void add(); }}>
      <h3><Plus size={18} aria-hidden="true" />{t(lang, 'dict_add_title').replace(/^➕\s*/, '')}</h3>
      <div className="admin-dictionary__fields">
        {[
          { key: 'lesson', label: t(lang, 'dict_lesson_field'), value: lesson, change: setLesson, placeholder: 'Lesson 1' },
          { key: 'category', label: t(lang, 'dict_category_field'), value: category, change: setCategory, placeholder: 'Animals' },
          { key: 'word', label: t(lang, 'dict_word_field'), value: word, change: setWord, placeholder: 'Cow', required: true },
          { key: 'translation', label: t(lang, 'dict_translation_field'), value: translation, change: setTranslation, placeholder: lang === 'en' ? 'Translation' : lang === 'ua' ? 'Корова' : 'Корова', required: true },
          { key: 'emoji', label: t(lang, 'dict_emoji_field'), value: emoji, change: setEmoji, placeholder: '✨' },
        ].map(field => <div className="admin-dictionary__field" key={field.key}><label htmlFor={`${prefix}-${field.key}`}>{field.label}</label><input id={`${prefix}-${field.key}`} value={field.value} onChange={event => field.change(event.target.value)} placeholder={field.placeholder} required={field.required} maxLength={field.key === 'emoji' ? 8 : undefined} disabled={saving} /></div>)}
        <div className="admin-dictionary__field"><span>{copy.audio}</span><div className="admin-dictionary__upload-row"><label className="admin-dictionary__upload"><Upload size={16} aria-hidden="true" />{uploadingAudio ? '…' : audioUrl ? copy.replaceAudio : copy.uploadAudio}<input type="file" accept="audio/*" disabled={saving || uploadingAudio} onChange={event => { void upload(event.target.files?.[0], 'audio'); event.target.value = ''; }} /></label>{audioUrl && <><button type="button" className="admin-dictionary__icon-button" onClick={() => void play(audioUrl)} aria-label={copy.audioReady}><Volume2 size={16} /></button><button type="button" className="admin-dictionary__icon-button" disabled={saving} onClick={() => setAudioUrl(null)} aria-label={copy.removeAudio}><X size={16} /></button></>}</div></div>
        <div className="admin-dictionary__field admin-dictionary__field--wide"><span>{copy.image}</span><div className="admin-dictionary__upload-row"><label className="admin-dictionary__upload">{uploadingImage ? <Loader2 size={16} className="animate-spin" /> : <Image size={16} />}{uploadingImage ? '…' : imageUrl ? copy.replaceImage : copy.uploadImage}<input type="file" accept="image/*" disabled={saving || uploadingImage} onChange={event => { void upload(event.target.files?.[0], 'image'); event.target.value = ''; }} /></label>{imageUrl && <><span className="admin-dictionary__attached">{copy.imageReady}</span><button type="button" className="admin-dictionary__icon-button" disabled={saving} onClick={() => setImageUrl(null)} aria-label={copy.removeImage}><X size={16} /></button></>}</div></div>
      </div>
      {studentOptions.length > 1 && <fieldset className="admin-dictionary__recipients"><legend>{copy.students}</legend><div className="admin-dictionary__recipient-top"><label className="admin-dictionary__search"><Search size={16} aria-hidden="true" /><input type="search" aria-label={text('Поиск ученика', 'Пошук учня', 'Search students')} placeholder={text('Имя или email', 'Ім’я або email', 'Name or email')} value={query} onChange={event => setQuery(event.target.value)} /></label><span>{copy.selectedCount(selectedIds.length)}</span></div><div className="admin-dictionary__student-list">{visibleStudents.map(student => <button key={student.id} type="button" aria-pressed={selectedIds.includes(student.id)} disabled={saving} onClick={() => toggleStudent(student.id)}><span className="admin-dictionary__checkbox">{selectedIds.includes(student.id) && <Check size={16} aria-hidden="true" />}</span><span><strong>{student.name}</strong><small>{student.email}</small></span></button>)}{visibleStudents.length === 0 && <p className="admin-dictionary__empty">{text('Ученики не найдены', 'Учнів не знайдено', 'No students found')}</p>}</div></fieldset>}
      <button type="submit" disabled={saving || uploadingAudio || uploadingImage || !word.trim() || !translation.trim() || selectedIds.length === 0} className="admin-dictionary__add">{saving ? <Loader2 size={16} className="animate-spin" /> : <Plus size={16} />}{t(lang, 'dict_add_btn').replace(/^✨\s*/, '')}</button>
    </form>
    <div aria-live="polite">{error && <p className="admin-dictionary__error" role="alert">{error}</p>}{message && <p className="admin-dictionary__success" role="status">{message}</p>}</div>
    {words.length === 0 ? <p className="admin-dictionary__empty">{t(lang, 'dict_empty')}</p> : <div className="admin-dictionary__words">{words.map(item => <article key={item.id} className="admin-dictionary__word"><span className="admin-dictionary__thumb">{item.imageUrl ? <WorkbookAssetImage path={item.imageUrl} className="h-full w-full object-contain p-1" surface="AdminDictionary.Word" fallback={item.emoji} /> : item.emoji}</span><div className="admin-dictionary__word-text"><h4>{item.word}<span> — {item.translation}</span></h4><p>{[item.lesson, item.category].filter(Boolean).join(' · ')}</p></div><div className="admin-dictionary__word-actions">{item.audioUrl && <><button type="button" className="admin-dictionary__icon-button" onClick={() => void play(item.audioUrl!)} aria-label={`${copy.audioReady}: ${item.word}`}><Volume2 size={16} /></button><button type="button" className="admin-dictionary__remove-audio" disabled={audioBusyId === item.id} onClick={() => void removeAudio(item.id)}>{audioBusyId === item.id ? <Loader2 size={14} className="animate-spin" aria-hidden="true" /> : <VolumeX size={14} aria-hidden="true" />}{copy.deleteGeneratedAudio}</button></>}<button type="button" className="admin-dictionary__icon-button admin-dictionary__delete admin-trash-button" data-confirm={confirmDel === item.id} onClick={() => void removeWord(item.id)} aria-label={`${text('Удалить слово', 'Видалити слово', 'Delete word')}: ${item.word}`}>{confirmDel === item.id ? text('Уверены?', 'Впевнені?', 'Sure?') : <Trash2 size={16} />}</button></div></article>)}</div>}
  </div>;
}
