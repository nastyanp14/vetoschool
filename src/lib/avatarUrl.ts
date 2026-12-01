import { cachedPrivateAssetUrl } from './privateAssetCache';
import { useEffect, useState } from 'react';
import { supabase } from '@/integrations/supabase/client';

const AVATAR_BUCKET = 'avatars';
const SIGNED_URL_TTL_SECONDS = 60 * 60;

function storagePathFromUrl(value?: string | null) {
  if (!value) return null;
  if (/^(data:|blob:)/.test(value)) return null;
  // Bundled shop avatars are public site assets, not private storage paths.
  if (value.startsWith('/') && !value.includes(`/storage/v1/object/`)) return null;
  const marker = `/${AVATAR_BUCKET}/`;
  const index = value.indexOf(marker);
  if (index === -1) return value.startsWith('http') ? null : value;
  return decodeURIComponent(value.slice(index + marker.length).split('?')[0]);
}

/**
 * The avatars bucket is private, so stored public URLs must be exchanged for
 * short-lived signed URLs before they can be rendered.
 */
export async function resolveAvatarUrl(value?: string | null): Promise<string | null> {
  if (!value) return null;
  if (/^(data:|blob:)/.test(value)) return value;

  const path = storagePathFromUrl(value);
  if (!path) return value;

  return cachedPrivateAssetUrl(AVATAR_BUCKET, path, SIGNED_URL_TTL_SECONDS, async () => {
    const { data, error } = await supabase.storage.from(AVATAR_BUCKET).createSignedUrl(path, SIGNED_URL_TTL_SECONDS);
    return error || !data?.signedUrl ? null : data.signedUrl;
  });
}

export function useAvatarUrl(value?: string | null) {
  const [resolved, setResolved] = useState<{ value: string; url: string | null } | null>(null);

  useEffect(() => {
    let active = true;
    if (!value) {
      setResolved(null);
      return () => {
        active = false;
      };
    }
    resolveAvatarUrl(value)
      .then(resolved => {
        if (active) setResolved({ value, url: resolved });
      })
      .catch(() => {
        if (active) setResolved({ value, url: null });
      });
    return () => {
      active = false;
    };
  }, [value]);

  // Never show the previous person's photo while a new private URL resolves.
  if (!value) return null;
  if (!storagePathFromUrl(value)) return value;
  return resolved?.value === value ? resolved.url : null;
}
