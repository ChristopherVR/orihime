import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { loadCampaign, loadProfile, saveCampaign, selectVoyage, startVoyage, voyages } from '../src/client/save.ts';
import { cleanCampaign } from '../src/net/protocol.ts';
import { newCampaign } from '../src/sim/world.ts';

const store = new Map<string,string>();
const voyage = 'orihime:voyage';
beforeEach(() => {
  store.clear();
  vi.stubGlobal('localStorage',{
    getItem:(key:string)=>store.get(key)??null,
    setItem:(key:string,value:string)=>store.set(key,value),
  });
});
afterEach(()=>{vi.unstubAllGlobals();});

test('A pre-archive voyage, including a legacy clear, survives two new departures',()=>{
  const raw={done:['harbor','gate'],difficulty:3,seen:['crossing'],ship:{hull:2},
    records:{gate:{stars:2,signals:2,ticks:8461,clears:3}}};
  store.set(voyage,JSON.stringify(raw));
  const earlier=loadCampaign();
  expect(earlier?.seen).toEqual(['crossing','afterglow']);
  expect(store.get(voyage)).toBe(JSON.stringify(raw));
  startVoyage({...newCampaign(),difficulty:0});
  startVoyage({...newCampaign(),difficulty:2});
  expect(voyages().map(v=>v.id)).toEqual([3,2,1]);
  expect(selectVoyage(1)).toBe(true);
  expect(loadCampaign()).toEqual(earlier);
  expect(loadCampaign(3)?.difficulty).toBe(2);
  expect(loadCampaign(2)?.difficulty).toBe(0);
  const before=store.get(voyage);
  expect(selectVoyage(99)).toBe(false);
  expect(store.get(voyage)).toBe(before);
});

test('Saving from a background tab advances its own log without taking over the active slot',()=>{
  startVoyage(newCampaign());
  startVoyage({...newCampaign(),difficulty:2});
  const paused=loadCampaign(2);
  saveCampaign({...newCampaign(),done:['saturn'],seen:['saturn']},1);
  expect(loadCampaign()).toEqual(paused);
  expect(selectVoyage(1)).toBe(true);
  expect(loadCampaign()?.done).toEqual(['saturn']);
  expect(loadCampaign()?.seen).toEqual(['saturn']);
  expect(voyages()).toHaveLength(2);
  const raw=JSON.parse(store.get(voyage)!);
  expect(cleanCampaign(raw)).toEqual(loadCampaign());
  expect(cleanCampaign(raw)).not.toHaveProperty('earlier');
});

test('Crew gear and currency are per seat and shared between logs',()=>{
  store.set('orihime:crew:0:mira',JSON.stringify({scrap:815,cores:2}));
  const profile=loadProfile(0,'mira','Beryl');
  expect(profile.scrap).toBe(815);
  saveCampaign(newCampaign());
  startVoyage({...newCampaign(),difficulty:3});
  expect(loadProfile(0,'mira','Beryl')).toEqual(profile);
  selectVoyage(1);
  expect(loadProfile(0,'mira','Beryl')).toEqual(profile);
  expect(loadProfile(1,'mira','Beryl').scrap).toBe(0);
});

test('Every log is validated and saved without nesting older copies or room tokens',()=>{
  store.set(voyage,JSON.stringify({done:[],slot:1,earlier:[
    null,{id:1},{id:3,campaign:{host:true,token:'abc',earlier:[{}],difficulty:300,done:['unknown','saturn']}},
    {id:3,campaign:{done:[]}},{id:-1,campaign:{done:[]}},
  ]}));
  expect(voyages()).toHaveLength(2);
  expect(selectVoyage(3)).toBe(true);
  expect(loadCampaign()?.difficulty).toBe(3);
  expect(loadCampaign()?.done).toEqual(['saturn']);
  for(let n=0;n<20;n++)selectVoyage(n%2 ? 1 : 3);
  const text=store.get(voyage)!;
  expect((text.match(/"earlier"/g)??[])).toHaveLength(1);
  expect(text).not.toContain('token');
});

test('Older voyages inherit their officer once, and every log remembers its own selection',()=>{
  store.set('orihime:hero',JSON.stringify('juno'));
  store.set('orihime:name',JSON.stringify('Blue'));
  store.set(voyage,JSON.stringify({done:['moon'],difficulty:1}));
  const blue={hero:'juno', name:'Blue'};
  const next={hero:'mira' as const, name:'Deck'};
  expect(voyages()[0]?.officer).toEqual(blue);
  startVoyage(newCampaign(),next);
  store.set('orihime:hero',JSON.stringify('mira'));
  expect(voyages().map(v=>v.officer)).toEqual([next,blue]);
  saveCampaign({...newCampaign(),done:['moon','jupiter']},1);
  const selection={officer:{hero:'reyes' as const,name:'Field'}, difficulty:2};
  expect(selectVoyage(1,selection)).toBe(true);
  const [current,previous]=voyages();
  expect(current?.officer).toEqual(selection.officer);
  expect(current?.campaign.done).toEqual(['moon','jupiter']);
  expect(current?.campaign.difficulty).toBe(2);
  expect(previous?.officer).toEqual(next);
  expect(previous?.campaign.done).toEqual([]);
  expect(cleanCampaign(JSON.parse(store.get(voyage)!))).not.toHaveProperty('officer');
});

test('Invalid local crew metadata cannot select an unknown hero or leak arbitrary fields',()=>{
  store.set(voyage,JSON.stringify({done:[],officer:{hero:'toString',name:'123456789123456789',token:'bad'}}));
  expect(voyages()[0]?.officer).toEqual({hero:'kaito',name:'12345678912345'});
  saveCampaign(newCampaign());
  expect(store.get(voyage)).not.toContain('token');
});
