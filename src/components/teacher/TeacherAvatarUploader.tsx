import { ChangeEvent, useEffect, useMemo, useState } from 'react';
import { ImagePlus, RefreshCw, Trash2, Upload } from 'lucide-react';
import { Lang } from '@/lib/i18n';
import { clearTeacherAvatar, TeacherRecord, uploadTeacherAvatar, validateTeacherAvatar } from '@/lib/teachers';
import { teacherLocalizedDisplayName } from '@/lib/teacherUi';
import { TeacherAvatar } from './TeacherAvatar';

const labels = {
  ru: {
    title: 'Фотография',
    choose: 'Выбрать фото',
    save: 'Сохранить фото',
    remove: 'Удалить фото',
    uploading: 'Загружаем...',
    saved: 'Фотография обновлена',
    removed: 'Фотография удалена',
    role: 'Учитель Vetoschool',
    hint: 'JPG, PNG или WebP · до 5 МБ',
  },
  ua: {
    title: 'Фотографія',
    choose: 'Вибрати фото',
    save: 'Зберегти фото',
    remove: 'Видалити фото',
    uploading: 'Завантажуємо...',
    saved: 'Фотографію оновлено',
    removed: 'Фотографію видалено',
    role: 'Учитель Vetoschool',
    hint: 'JPG, PNG або WebP · до 5 МБ',
  },
  en: {
    title: 'Photo',
    choose: 'Choose photo',
    save: 'Save photo',
    remove: 'Remove photo',
    uploading: 'Uploading...',
    saved: 'Photo updated',
    removed: 'Photo removed',
    role: 'Vetoschool teacher',
    hint: 'JPG, PNG or WebP · up to 5 MB',
  },
};

export function TeacherAvatarUploader({
  teacher,
  lang,
  onSaved,
}: {
  teacher: TeacherRecord;
  lang: Lang;
  onSaved: (message: string) => Promise<void> | void;
}) {
  const copy = labels[lang];
  const name = teacherLocalizedDisplayName(teacher, lang);
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!file) {
      setPreview(null);
      return;
    }
    const url = URL.createObjectURL(file);
    setPreview(url);
    return () => URL.revokeObjectURL(url);
  }, [file]);

  const visibleSrc = useMemo(() => preview || teacher.avatarUrl, [preview, teacher.avatarUrl]);

  const handleFile = (event: ChangeEvent<HTMLInputElement>) => {
    const next = event.target.files?.[0] || null;
    event.target.value = '';
    setError('');
    if (!next) return;
    try {
      validateTeacherAvatar(next);
      setFile(next);
    } catch (err) {
      setFile(null);
      setError(err instanceof Error ? err.message : 'Invalid file');
    }
  };

  const handleUpload = async () => {
    if (!file) return;
    setBusy(true);
    setError('');
    try {
      await uploadTeacherAvatar(teacher.id, file, teacher.avatarUrl);
      setFile(null);
      await onSaved(copy.saved);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Upload failed');
    } finally {
      setBusy(false);
    }
  };

  const handleRemove = async () => {
    setBusy(true);
    setError('');
    try {
      await clearTeacherAvatar(teacher.id, teacher.avatarUrl);
      setFile(null);
      await onSaved(copy.removed);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Remove failed');
    } finally {
      setBusy(false);
    }
  };

  return (
    <section className="teacher-profile__panel teacher-profile__photo" aria-labelledby="teacher-photo-title">
      <h3 id="teacher-photo-title">{copy.title}</h3>
      <div className="teacher-profile__avatar"><TeacherAvatar src={visibleSrc} name={name} size="xl" /></div>
      <p className="teacher-profile__name">{name}</p>
      <p className="teacher-profile__photo-role">{copy.role}</p>
      <div className="teacher-profile__photo-actions">
        <label className="teacher-profile__button teacher-profile__button--outline">
          <ImagePlus size={18} aria-hidden="true" />
          {copy.choose}
          <input type="file" accept="image/jpeg,image/png,image/webp" className="sr-only" disabled={busy} onChange={handleFile} />
        </label>
        <p className="teacher-profile__photo-hint">{copy.hint}</p>
        {file && <p className="teacher-profile__filename">{file.name}</p>}
        <button type="button" disabled={!file || busy} aria-busy={busy} onClick={handleUpload} className="teacher-profile__button teacher-profile__button--primary">
          {busy ? <RefreshCw size={18} className="teacher-profile__spinner" aria-hidden="true" /> : <Upload size={18} aria-hidden="true" />}
          {busy ? copy.uploading : copy.save}
        </button>
        {(teacher.avatarUrl || preview) && (
          <button type="button" disabled={busy} onClick={handleRemove} className="teacher-profile__button teacher-profile__button--remove">
            <Trash2 size={16} aria-hidden="true" />{copy.remove}
          </button>
        )}
      </div>
      {error && <p role="alert" className="teacher-profile__error">{error}</p>}
    </section>
  );
}
