import { expect, test } from 'vitest';
import { iconFor, moveName, reading } from '../src/client/actions.ts';
import { specialOf } from '../src/client/special.ts';
import { PLAYER, SHIP, STRIDER, weaponOf } from '../src/sim/data.ts';
import { isParrying, stepPlayer } from '../src/sim/player.ts';
import { Btn, type HeroId } from '../src/sim/types.ts';
import { envOf } from '../src/sim/zone.ts';
import { input, party } from './helpers.ts';

test('a special lights up at the spend threshold of the current hull and counts down to the beam',()=>{
  for(const id of ['saturn','moon'] as const) {
    const {w,ps}=party(id,['mira','kaito']);
    const p=ps[0]!, escort=ps[1]!;
    const tick=(buttons=0)=>stepPlayer(p,input({buttons}),envOf(w));
    const need=id==='saturn'? 50 : 100;
    expect(specialOf(p).at).toBe(need);
    expect(specialOf(escort).at).toBe(50);
    expect(moveName(escort,'special')).toBe('Lance');
    p.meter=need-1;
    expect(reading(p,'special').mode).toBe('building');
    tick(Btn.Special);
    expect(p.state).toBe('free');
    p.meter++;
    expect(reading(p,'special').mode).toBe('charged');
    tick();
    expect(p.meter).toBe(0);
    expect(p.state).toBe(id==='saturn'?'special':'charge');
    if(id==='moon'){
      expect(reading(p,'special').value).toBe('2.5s');
      for (let i=1;i<SHIP.charge;i++) tick();
      expect(reading(p,'special').value).toBe('0.1s');
      tick();
      expect(p.state).toBe('beam');
      expect(reading(p,'special').value).toBeUndefined();
    }
  }
});

test('readiness follows real reloads, ending on the first tick the weapon can fire again',()=>{
  for(const stage of ['mars','saturn','kharis','moon'] as const){
    const {w,ps}=party(stage,['kaito','juno']);
    for(const p of ps){
      const advance=(buttons=0)=>stepPlayer(p,input({buttons}),envOf(w));
      advance(Btn.Heavy);
      const ticks=p.cool2;
      expect(ticks).toBeGreaterThan(60);
      expect(reading(p,'heavy').fill).toBe(0);
      for(let i=1;i<ticks;i++) {
        advance();
        expect(reading(p,'heavy').mode).toBe('recover');
        expect(reading(p,'heavy').fill).toBeCloseTo(i/ticks);
      }
      advance();
      expect(reading(p,'heavy').mode).toBe('ready');
      advance(Btn.Dodge);
      if(stage==='mars'){
        expect(p.jumpCool).toBe(STRIDER.leap.cooldown);
        expect(reading(p,'dodge').value).toBe('3.0s');
      }
    }
  }
});

test('the magenta shield stays lit only for the parry window, even with spawn protection',()=>{
  for(const stage of ['harbor','saturn'] as const) {
    const {w,ps}=party(stage,['reyes']);
    const p=ps[0]!;
    for(let i=0;i<40;i++) {
      stepPlayer(p,input({buttons:Btn.Parry}),envOf(w));
      expect(reading(p,'parry').mode==='active').toBe(isParrying(p));
    }
  }
});

test('the attack chain indicator follows each equipped weapon including the last swing',()=>{
  const icons=new Set<string>();
  for(const hero of ['kaito','mira','juno','reyes'] as HeroId[]) {
    const {w,ps}=party('harbor',[hero]);
    const p=ps[0]!;
    icons.add(iconFor(p,'special'));
    const tick=(buttons=0)=>stepPlayer(p,input({buttons}),envOf(w));
    const n=weaponOf(p).light.length;
    for(let i=0;i<n;i++) {
      tick(Btn.Attack);
      expect(reading(p,'attack').tag).toBe(`${i+1}/${n}`);
      while (p.state==='attack' && reading(p,'attack').mode!=='chain') tick();
      expect(p.state).toBe('attack');
    }
    p.stamina=0;
    expect(reading(p,'dodge').mode).toBe('spent');
    expect(reading(p,'parry').mode).toBe('spent');
    p.hp--; p.flasks=1; p.state='free'; tick(Btn.Heal);
    for(let i=0;i<PLAYER.heal.at;i++)tick();
    expect(reading(p,'heal').mode).toBe('empty');
    p.jam=true; p.heat=67;
    expect(reading(p,'shoot').mode).toBe('jammed');
  }
  expect(icons.size).toBe(4);
});
