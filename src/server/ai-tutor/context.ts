import { createClient } from '@supabase/supabase-js';
import { isInjection, isUnsafe, minimizeText, type TutorInput } from './policy';
import { TutorError } from './ollama';

type Env = { VITE_SUPABASE_URL?: string; VITE_SUPABASE_PUBLISHABLE_KEY?: string };
export function supabaseAccess(env: Env) {
  return async (token: string, signal: AbortSignal) => {
    if (!env.VITE_SUPABASE_URL || !env.VITE_SUPABASE_PUBLISHABLE_KEY) throw new TutorError('SERVER_NOT_CONFIGURED');
    // All database reads carry the student's JWT. No service-role key or RLS bypass.
    const client = createClient(env.VITE_SUPABASE_URL, env.VITE_SUPABASE_PUBLISHABLE_KEY, {
      global: { headers: { Authorization: `Bearer ${token}` }, fetch: (url, init) => fetch(url, { ...init, signal }) },
      auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
    });
    const { data, error } = await client.auth.getUser(token);
    if (error || !data.user) throw new TutorError('UNAUTHORIZED', 401);
    const role = await client.from('user_roles').select('role').eq('user_id', data.user.id).eq('role', 'student').limit(1);
    if (role.error || !role.data?.length) throw new TutorError('STUDENT_REQUIRED', 403);
    return {
      userId: data.user.id,
      async materials(input: TutorInput) {
        const [all, direct, groups] = await Promise.all([
          client.from('workbooks').select('id,is_global').limit(100),
          client.from('workbook_assignments').select('workbook_id').eq('user_id', data.user!.id).eq('assignee_type', 'student').limit(100),
          client.from('student_group_members').select('group_id').eq('user_id', data.user!.id).limit(30),
        ]);
        if (all.error) throw new TutorError('MATERIALS_UNAVAILABLE');
        const groupIds = groups.data?.map(x => x.group_id) ?? [];
        const groupAssignments = groupIds.length ? await client.from('workbook_assignments').select('workbook_id').in('group_id', groupIds).eq('assignee_type', 'group').limit(100) : { data: [] };
        const ids = [...new Set([...(all.data ?? []).filter(x => x.is_global).map(x => x.id), ...(direct.data ?? []).map(x => x.workbook_id), ...(groupAssignments.data ?? []).map(x => x.workbook_id)])];
        if (!ids.length) return '';
        const units = await client.from('units').select('id').in('workbook_id', ids).limit(100);
        if (units.error) throw new TutorError('MATERIALS_UNAVAILABLE');
        if (!units.data?.length) return '';
        const lessons = await client.from('lessons').select('id,title').in('unit_id', units.data.map(x => x.id)).eq('type', 'theory').order('order').limit(150);
        if (lessons.error) throw new TutorError('MATERIALS_UNAVAILABLE');
        const terms = `${input.scenario?.replace(/_/g, ' ') ?? ''} ${input.text}`.toLowerCase().match(/[a-zа-яіїє]{3,}/g) ?? [];
        const candidates = (lessons.data ?? []).map(x => ({ ...x, score: terms.filter(t => x.title.toLowerCase().includes(t)).length })).sort((a, b) => b.score - a.score).slice(0, 12);
        if (!candidates.length) return '';
        const tasks = await client.from('interactive_tasks').select('lesson_id,payload_json').in('lesson_id', candidates.map(x => x.id)).eq('mechanic_type', 'theory_content').limit(12);
        if (tasks.error) throw new TutorError('MATERIALS_UNAVAILABLE');
        // Text only: no audio, signed URLs, task solutions, student work or profile data.
        return (tasks.data ?? []).map(task => {
          const title = candidates.find(x => x.id === task.lesson_id)?.title ?? '';
          const excerpt = extractTheory(task.payload_json);
          return { title, excerpt, score: terms.filter(t => `${title} ${excerpt}`.toLowerCase().includes(t)).length };
        }).filter(x => x.score > 0 && !isUnsafe(x.excerpt) && !isInjection(x.excerpt)).sort((a, b) => b.score - a.score).slice(0, 3)
          .map(x => `${minimizeText(x.title)}: ${minimizeText(x.excerpt)}`).join('\n').slice(0, 2800);
      },
    };
  };
}

// Read only known educational fields, never arbitrary object values or asset metadata.
export function extractTheory(value: unknown): string {
  if (!value || typeof value !== 'object') return '';
  const v = value as Record<string, unknown>;
  const strings = (o: Record<string, unknown>, keys: string[]) => keys.map(k => typeof o[k] === 'string' ? String(o[k]).slice(0, 500) : '').filter(Boolean).join(' ');
  const parts = [strings(v, ['title', 'subtitle', 'tipBody'])];
  for (const b of (Array.isArray(v.blocks) ? v.blocks : []).slice(0, 12)) {
    if (!b || typeof b !== 'object') continue;
    if (['text', 'rule'].includes(b.type)) parts.push(strings(b, ['title', 'body', 'formula']));
    if (['vocabulary', 'examples'].includes(b.type)) for (const i of (Array.isArray(b.items) ? b.items : []).slice(0, 12)) if (i && typeof i === 'object') parts.push(strings(i, ['word', 'translation', 'sentence', 'note']));
    if (b.type === 'grammar' && Array.isArray(b.rows)) parts.push(b.rows.slice(0, 12).flat().filter((x: unknown) => typeof x === 'string').map((x: string) => x.slice(0, 150)).join(' | '));
  }
  return parts.join('\n').slice(0, 1800);
}
