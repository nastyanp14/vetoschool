import { afterEach, describe, expect, it, vi } from 'vitest';
import { getTaskVoicePlan, resolveInteractiveVoiceUrl, voiceAssetId } from './interactiveVoices';
import { signedUrlFor, type InteractiveTask } from './workbooks';
vi.mock('./workbooks', () => ({ signedUrlFor: vi.fn().mockResolvedValue('https://storage.example/signed-model.mp3') }));
afterEach(() => vi.clearAllMocks());

describe('task voice integration catalog', () => {
  it('preloads only instruction and model for the current speaking task, without resolving other tasks', () => {
    const task = { mechanic_type: 'speaking_practice', payload_json: { target: 'cat', audio: 'lesson/cat.mp3' } } as InteractiveTask;
    expect(getTaskVoicePlan(task)).toMatchObject({
      preload: ['speakingInstruction', 'asset:lesson/cat.mp3'],
      intro: [{ id: 'speakingInstruction' }, { id: 'asset:lesson/cat.mp3' }],
    });
    expect(signedUrlFor).not.toHaveBeenCalled();
  });
  it('keeps speech synthesis for tasks without recordings and does not request text as an audio file', () => {
    const task = { mechanic_type: 'speaking_practice', payload_json: { target: 'cat' } } as InteractiveTask;
    expect(getTaskVoicePlan(task)).toMatchObject({ preload: ['speakingInstruction'], intro: [{ id: 'speakingInstruction' }, { text: 'cat', lang: 'en-US' }] });
  });
  it('does not invent voice files for mechanics that have none', () => {
    for (const mechanic_type of ['connect_dots', 'spot_and_count', 'digital_coloring']) {
      expect(getTaskVoicePlan({ mechanic_type, payload_json: {} } as InteractiveTask).preload).toEqual([]);
    }
  });
  it('uses the supplied Mini-shop recording as the task instruction', async () => {
    expect(getTaskVoicePlan({ mechanic_type: 'mini_shop', payload_json: {} } as InteractiveTask)).toMatchObject({
      preload: ['miniShopInstruction'],
      intro: [{ id: 'miniShopInstruction' }],
    });
    expect(await resolveInteractiveVoiceUrl('miniShopInstruction')).toBe('/sounds/mini-shop-instruction.mp3');
  });
  it('preserves public, remote and Storage paths, resolving only Storage keys', async () => {
    expect(await resolveInteractiveVoiceUrl(voiceAssetId('/sounds/matching-instruction.mp3'))).toBe('/sounds/matching-instruction.mp3');
    expect(await resolveInteractiveVoiceUrl(voiceAssetId('https://storage.example/model.mp3'))).toBe('https://storage.example/model.mp3');
    expect(signedUrlFor).not.toHaveBeenCalled();
    expect(await resolveInteractiveVoiceUrl(voiceAssetId('lesson/cat.mp3'))).toBe('https://storage.example/signed-model.mp3');
    expect(signedUrlFor).toHaveBeenCalledOnce();
    expect(await resolveInteractiveVoiceUrl('F001')).toBe('');
  });
});
