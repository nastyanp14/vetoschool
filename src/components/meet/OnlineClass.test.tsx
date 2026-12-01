import {cleanup,fireEvent,render,screen,within} from '@testing-library/react';
import {afterEach,describe,expect,it,vi} from 'vitest';
const state=vi.hoisted(()=>({rows:[] as unknown[],loading:false,error:'',syncError:'',refresh:vi.fn()}));
vi.mock('@/hooks/useConferences',()=>({useConferences:()=>state}));
import OnlineClass from './OnlineClass';
const lesson={id:'c1',roomId:'room',title:'English',date:'2026-10-15',time:'16:00',duration:45,teacherName:'Anna',status:'scheduled'};
afterEach(cleanup);
describe('student Meet list',()=>{
 it('localizes teacher names and initials in cards and open details when language changes',()=>{
  state.rows=[{...lesson,teacherName:'Анастасия Ветощук'}];
  const view=render(<OnlineClass lang="ru"/>);
  expect(screen.getAllByText(/Преподаватель: Анастасия Ветощук/)).toHaveLength(2);
  fireEvent.click(screen.getAllByRole('button',{name:/Смотреть детали/})[0]);
  expect(within(screen.getByRole('dialog')).getByText('Анастасия Ветощук')).toBeInTheDocument();
  view.rerender(<OnlineClass lang="en"/>);
  expect(screen.getAllByText(/Teacher: Anastasiia Vetoshchuk/)).toHaveLength(2);
  expect(within(screen.getByRole('dialog')).getByText('Anastasiia Vetoshchuk')).toBeInTheDocument();
  expect(within(screen.getByRole('dialog')).getByText('A')).toBeInTheDocument();
  expect(screen.queryByText('Анастасия Ветощук')).not.toBeInTheDocument();
  view.rerender(<OnlineClass lang="ua"/>);
  expect(screen.getAllByText(/Викладач: Анастасія Ветощук/)).toHaveLength(2);
  expect(within(screen.getByRole('dialog')).getByText('Анастасія Ветощук')).toBeInTheDocument();
 });

 it('shows assigned lesson and enables join only after start',()=>{
  state.rows=[lesson];const view=render(<OnlineClass lang="ua"/>);
  expect(screen.getAllByText('English').length).toBeGreaterThan(0);
  expect(screen.queryByRole('button',{name:/Приєднатися/})).not.toBeInTheDocument();
  state.rows=[{...lesson,status:'active'}];view.rerender(<OnlineClass lang="ua"/>);
  expect(screen.getAllByRole('button',{name:/Приєднатися/}).length).toBeGreaterThan(0);
  state.rows=[];view.rerender(<OnlineClass lang="ua"/>);
  expect(screen.queryByText('English')).not.toBeInTheDocument();
 });
 it.each(['cancelled','completed'])('moves %s to history with no join button',status=>{
  state.rows=[{...lesson,status}];render(<OnlineClass lang="ua"/>);
  expect(screen.queryByText('English')).not.toBeInTheDocument();
  fireEvent.mouseDown(screen.getByRole('tab',{name:'Історія занять'}),{button:0,ctrlKey:false});
  expect(screen.getByText('English')).toBeInTheDocument();
  expect(screen.queryByRole('button',{name:/Приєднатися/})).not.toBeInTheDocument();
 });
});
