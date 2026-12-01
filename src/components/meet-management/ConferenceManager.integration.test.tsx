import { fireEvent,render,screen,waitFor,cleanup,within } from '@testing-library/react';
import { afterEach,describe,it,expect,vi } from 'vitest';
import ConferenceManager from './ConferenceManager';
import ConferenceForm from './ConferenceForm';
import type {Conference} from './model';
vi.mock('@/integrations/supabase/client',()=>({supabase:{}}));
const row:Conference={id:'c1',roomId:'room',version:2,title:'English',description:'',date:'2026-10-15',time:'16:00',duration:45,type:'group',teacherId:'teacher',studentIds:['student'],code:'CODE',status:'scheduled'};
const people={teachers:[{id:'teacher',name:'Anna'}],students:[{id:'student',name:'Sophie'}]};
afterEach(cleanup);
describe('live Meet forms',()=>{
 it('keeps a teacher’s completed lessons in history with copy controls and no start or edit action',()=>{
  const remote={save:vi.fn(),transition:vi.fn(),refresh:vi.fn()};
  render(<ConferenceManager lang="ru" role="teacher" teacherId="teacher" {...people} conferences={[{...row,status:'completed'},{...row,id:'other',teacherId:'someone-else',title:'Private lesson'}]} remote={remote}/>);
  expect(screen.queryByText('English')).not.toBeInTheDocument();
  expect(screen.queryByText('Private lesson')).not.toBeInTheDocument();
  fireEvent.mouseDown(screen.getByRole('tab',{name:'История занятий'}),{button:0,ctrlKey:false});
  fireEvent.click(screen.getByRole('button',{name:'Смотреть детали'}));
  const dialog=within(screen.getByRole('dialog'));
  expect(dialog.getByRole('button',{name:'Скопировать код'})).toBeInTheDocument();
  expect(dialog.getByRole('button',{name:'Скопировать ссылку'})).toBeInTheDocument();
  expect(dialog.queryByRole('button',{name:'Начать'})).not.toBeInTheDocument();
  expect(dialog.queryByRole('button',{name:'Редактировать'})).not.toBeInTheDocument();
  fireEvent.click(dialog.getByRole('button',{name:'Назад к занятиям'}));
  expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  expect(remote.transition).not.toHaveBeenCalled();
 });
 it('retains selected participants and disables duplicate saves while a redesigned form is saving',async()=>{
  let resolveSave:()=>void=()=>{};
  const onSave=vi.fn(()=>new Promise<void>(resolve=>{resolveSave=resolve;}));
  render(<ConferenceForm lang="ru" role="teacher" teacherId="teacher" {...people} initial={row} live onClose={vi.fn()} onSave={onSave}/>);
  expect(screen.getByRole('checkbox',{name:/Sophie/})).toBeChecked();
  fireEvent.click(screen.getByRole('button',{name:'Сохранить изменения'}));
  expect(screen.getByRole('button',{name:'Сохранить изменения'})).toBeDisabled();
  expect(screen.getByRole('button',{name:'Отменить'})).toBeDisabled();
  expect(onSave).toHaveBeenCalledOnce();
  expect(onSave).toHaveBeenCalledWith(expect.objectContaining({studentIds:['student'],teacherId:'teacher',duration:45}));
  resolveSave();
  await waitFor(()=>expect(screen.getByRole('button',{name:'Сохранить изменения'})).toBeEnabled());
 });
 it('saves existing ID through async callback and keeps rejected form visible',async()=>{
  const save=vi.fn().mockRejectedValue({message:'MEET_CONFLICT'});
  render(<ConferenceForm lang="ua" role="teacher" teacherId="teacher" {...people} initial={row} live onClose={vi.fn()} onSave={save}/>);
  fireEvent.click(screen.getByRole('button',{name:'Зберегти зміни'}));
  await waitFor(()=>expect(screen.getByRole('alert')).toHaveTextContent('Конференцію вже змінено'));
  expect(save).toHaveBeenCalledWith(expect.objectContaining({teacherId:'teacher',studentIds:['student']}));
 });
 it('requires confirmation and calls server cancellation for a teacher',async()=>{
  const remote={save:vi.fn(),transition:vi.fn().mockResolvedValue(undefined),refresh:vi.fn().mockResolvedValue(undefined)};
  render(<ConferenceManager lang="ua" role="teacher" teacherId="teacher" {...people} conferences={[row]} remote={remote}/>);
  fireEvent.keyDown(screen.getByRole('button',{name:'Інші дії: English'}),{key:'ArrowDown'});
  fireEvent.click(await screen.findByRole('menuitem',{name:'Скасувати'}));
  expect(remote.transition).not.toHaveBeenCalled();
  fireEvent.click(screen.getByRole('button',{name:'Підтвердити'}));
  await waitFor(()=>expect(remote.transition).toHaveBeenCalledWith(row,'cancelled'));
  expect(remote.refresh).toHaveBeenCalled();
 });
 it('keeps the school-wide list and administrator teacher selection in the shared layout', async()=>{
  const remote={save:vi.fn(),transition:vi.fn(),refresh:vi.fn()};
  render(<ConferenceManager lang="ru" role="admin" {...people} conferences={[{...row,status:'completed'},{...row,id:'c2',teacherId:'another',teacherName:'Morgan Lane',title:'Group lesson'}]} remote={remote}/>);
  expect(screen.getByRole('heading',{name:'English'})).toBeInTheDocument();
  fireEvent.change(screen.getByRole('searchbox'),{target:{value:'Morgan'}});
  expect(screen.queryByRole('heading',{name:'English'})).not.toBeInTheDocument();
  expect(screen.getByRole('heading',{name:'Group lesson'})).toBeInTheDocument();
  fireEvent.click(screen.getByRole('button',{name:'Создать конференцию'}));
  const dialog=within(await screen.findByRole('dialog'));
  expect(dialog.getByRole('combobox',{name:'Преподаватель'})).toBeInTheDocument();
  expect(dialog.getByRole('checkbox',{name:/Sophie/})).toBeInTheDocument();
  expect(remote.save).not.toHaveBeenCalled();
 });
 it('hides edit on active conferences and allows admin completion',async()=>{
  const remote={save:vi.fn(),transition:vi.fn().mockResolvedValue(undefined),refresh:vi.fn().mockResolvedValue(undefined)};
  render(<ConferenceManager lang="ua" role="admin" {...people} conferences={[{...row,status:'active'}]} remote={remote}/>);
  fireEvent.keyDown(screen.getByRole('button',{name:'Інші дії: English'}),{key:'ArrowDown'});
  expect(screen.queryByRole('menuitem',{name:'Редагувати'})).not.toBeInTheDocument();
  fireEvent.click(await screen.findByRole('menuitem',{name:'Завершити заняття'}));
  fireEvent.click(screen.getByRole('button',{name:'Підтвердити'}));
  await waitFor(()=>expect(remote.transition).toHaveBeenCalledWith(expect.objectContaining({version:2}),'completed'));
 });
});
