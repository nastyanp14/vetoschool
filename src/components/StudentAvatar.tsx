import { useState } from 'react';
import * as Dialog from '@radix-ui/react-dialog';
import { X } from 'lucide-react';
import type { Lang } from '@/lib/i18n';
import type { AvatarDef } from '@/lib/stars';
import './StudentAvatar.css';
import { UserPortrait } from './UserPortrait';

interface StudentAvatarProps {
  avatar?: AvatarDef;
  name: string;
  lang: Lang;
  onChoose?: () => void;
}

const copy = {
  ru: { view: 'Посмотреть аватарку', title: 'Моя аватарка', close: 'Закрыть', choose: 'Выбрать аватарку' },
  en: { view: 'View avatar', title: 'My avatar', close: 'Close', choose: 'Choose an avatar' },
  ua: { view: 'Переглянути аватарку', title: 'Моя аватарка', close: 'Закрити', choose: 'Обрати аватарку' },
};

export default function StudentAvatar({ avatar, name, lang, onChoose }: StudentAvatarProps) {
  const [open, setOpen] = useState(false);
  const labels = copy[lang];
  const visual = (enlarged = false) => <UserPortrait avatar={avatar} name={name} size="inherit" label={enlarged ? labels.title : undefined} />;

  return (
    <Dialog.Root open={open} onOpenChange={setOpen}>
      <Dialog.Trigger asChild>
        <button type="button" className="student-avatar__trigger" aria-label={labels.view}>
          {visual()}
        </button>
      </Dialog.Trigger>
      <Dialog.Portal>
        <Dialog.Overlay className="app-modal-backdrop student-avatar__overlay" />
        <Dialog.Content className="app-modal-surface student-avatar__dialog">
          <Dialog.Close className="student-avatar__close" aria-label={labels.close}>
            <X size={20} aria-hidden="true" />
          </Dialog.Close>
          <Dialog.Title className="student-avatar__title">{labels.title}</Dialog.Title>
          <div className="student-avatar__stage">
            <div className="student-avatar__portrait">{visual(true)}</div>
          </div>
          <Dialog.Description className="student-avatar__name">{name}</Dialog.Description>
          <div className="student-avatar__actions">
            <Dialog.Close className="student-avatar__button">{labels.close}</Dialog.Close>
            {onChoose && (
              <button type="button" className="student-avatar__button student-avatar__button--primary" onClick={() => {
                setOpen(false);
                onChoose();
              }}>
                {labels.choose}
              </button>
            )}
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
