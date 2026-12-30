import { describe, expect, it } from 'vitest';
import { autoAim } from '../src/client/aim.ts';

type Foe = Parameters<typeof autoAim>[1][number];
const me = { x: 0, y: 0, craft: 'foot', state: 'free' } as const;
const foe = (id: number, x: number, more: Partial<Foe> = {}): Foe => ({ id, kind: 'trooper', x, y: 0, state: 'stalk', phase: 1, ...more }) as Foe;

describe('aim for thumbs', () => {
  it('faces the nearest enemy awake and in reach', () => {
    expect(autoAim(me, [foe(1, 300), foe(2, -200)], 'idle', 0)?.id).toBe(2);
    expect(autoAim(me, [foe(1, 900)], 'idle', 0)).toBeNull();
    expect(autoAim(me, [foe(1, 100, { state: 'dead' })], 'gun', 0)).toBeNull();
  });
  it('reaches further with the gun than with the blade', () => {
    expect(autoAim(me, [foe(1, 500)], 'swing', 0)).toBeNull();
    expect(autoAim(me, [foe(1, 500)], 'gun', 0)?.id).toBe(1);
  });
  it('leaves sleepers alone until the player strikes', () => {
    const asleep = [foe(1, 100, { state: 'sleep' })];
    expect(autoAim(me, asleep, 'idle', 0)).toBeNull();
    expect(autoAim(me, asleep, 'swing', 0)?.id).toBe(1);
  });
  it('stays with its target rather than flickering between two', () => {
    expect(autoAim(me, [foe(1, 210), foe(2, -200)], 'idle', 1)?.id).toBe(1);
    expect(autoAim(me, [foe(1, 330), foe(2, -200)], 'idle', 1)?.id).toBe(2);
  });
  it('does not give away the cloaked hunter', () => {
    for (const state of ['recover','stalk'] as const) {
      const pilot={ ...me, craft:'ship' } as const;
      for (const phase of [1,2,3]){
        const target=foe(1,300,{kind:'mirage',phase,state});
        expect(autoAim(pilot,[target],'gun',1)).toBe(phase===3?target:null);
        const attack={...target,state:'windup'} as const;
        expect(autoAim(pilot,[attack],'gun',1)).toBe(attack);
      }
    }
  });
  it('turns a charging Dawn Cannon to the great enemy, however far', () => {
    const boss = foe(2, 2000, { kind: 'carrion' as Foe['kind'] });
    expect(autoAim({ ...me, craft: 'ship', state: 'charge' }, [foe(1, 200), boss], 'gun', 0)?.id).toBe(2);
  });
});
