import { UserPortrait } from '@/components/UserPortrait';

export function TeacherAvatar({ src, name, avatarId, size = 'md' }: {
  src?: string | null;
  name?: string | null;
  avatarId?: string | null;
  size?: 'sm' | 'md' | 'lg' | 'xl';
}) {
  return <UserPortrait src={src} name={name} avatarId={avatarId} size={{ sm: 36, md: 44, lg: 64, xl: 112 }[size]} />;
}
