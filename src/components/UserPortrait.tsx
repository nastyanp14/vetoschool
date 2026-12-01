import { useState, type CSSProperties } from 'react';
import { useAvatarUrl } from '@/lib/avatarUrl';
import { findAvatar, type AvatarDef } from '@/lib/stars';
import './UserPortrait.css';

function userInitial(name?: string | null) {
  return Array.from(name?.trim() || '')[0]?.toUpperCase() || 'V';
}

/** Shared identity visual for students, teachers and administrators. */
export function UserPortrait({ name, src, avatarId, avatar, size = 40, className = '', label }: {
  name?: string | null;
  src?: string | null;
  avatarId?: string | null;
  avatar?: AvatarDef;
  size?: number | 'inherit';
  className?: string;
  label?: string;
}) {
  const equipped = avatar || findAvatar(avatarId);
  const photo = useAvatarUrl(src);
  const image = src ? photo : equipped?.imageSrc;
  const [failedImage, setFailedImage] = useState<string | null>(null);
  const showImage = image && failedImage !== image;
  const style: CSSProperties = size === 'inherit'
    ? { width: '100%', height: '100%', fontSize: 'inherit' }
    : { width: size, height: size, fontSize: size * 0.6 };

  return <span className={`user-portrait ${className}`} style={style} role={label && !showImage ? 'img' : undefined} aria-label={!showImage ? label : undefined} aria-hidden={label ? undefined : true}>
    {showImage
      ? <img key={image} src={image} alt={label || ''} draggable={false} data-photo={Boolean(src)} onError={() => setFailedImage(image)} />
      : <span className="user-portrait__initial">{!src && !equipped?.imageSrc && equipped?.emoji || userInitial(name)}</span>}
  </span>;
}
