import { starterBag, type Bag } from '../sim/items.ts';
import type { HeroId } from '../sim/types.ts';
import { sfx } from './audio.ts';
import { symbols } from './actions.ts';
import { ACTIONS, bindings, codesOf, label, rebind, reset, setBindings, type ActionId, type Device } from './bindings.ts';
import { controller } from './controller.ts';
import { button, el, glyph } from './dom.ts';
import { listen, pads, stopListening } from './input.ts';
import type { Screen } from './three/screen.ts';
import { Showcase } from './three/showcase.ts';

const deviceName = (d:Device) => d==='touch' ? 'Touch' : d==='keys' ? 'Keyboard and mouse' : d==='keys2' ? 'Second keyboard player' : `Gamepad ${Number(d.slice(3))+1}`;
const deviceIcon = (d:Device) => d.startsWith('pad') ? 'M7 6h10c4 0 7 13 4 13l-5-4H8l-5 4C0 19 3 6 7 6zM6 11h4M8 9v4M15 12h.2M17 10h.2'
  : d==='touch' ? 'M2 6h20v12H2zM5 12h.1M10 14l4-4m0 4v-4h-4'
  : 'M2 6h20v12H2zM5 10h1m2 0h1m2 0h1m2 0h1m2 0h1M6 14h2m2 0h8';
const guides:Record<ActionId,[string,string,string]> = {
  up:['Move up','M5 13l7-7 7 7M12 6v14','Walk around a warning ring or close in under cover.'],
  down:['Move down','M5 11l7 7 7-7M12 18V4','Back away from a strike while keeping your aim on the attacker.'],
  left:['Move left','M13 5l-7 7 7 7M6 12h14','Strafe across the path of a shot to keep clear of it.'],
  right:['Move right','M11 5l7 7-7 7M18 12H4','Circle the attacker to get behind a shield.'],
  attack:['Attack',symbols.sword,'Hold for a melee combo or sustained fire in space. Watch the green stamina bar between swings.'],
  shoot:['Sidearm',symbols.shoot,'Keep the enemy in your sights while you move. Let the magazine refill between bursts.'],
  heavy:['Heavy attack',symbols.breaker,'Start the swing early and let the blow land as the enemy comes into reach. In space, fire missiles.'],
  dodge:['Roll',symbols.dodge,'Move and roll through a hit at the last moment. Strike back before the opening closes.'],
  parry:['Parry',symbols.parry,'Meet a magenta attack just as it lands. Follow with a hit to call your rescue wing once unlocked.'],
  special:['Special',symbols.beam,'Build the gold gauge with hits. Spend a full charge on your officer’s special or the ship’s Dawn Cannon.'],
  heal:['Repair',symbols.heal,'Use a repair charge to recover health. Rest at a beacon to refill your supplies.'],
  interact:['Use',symbols.use,'Talk, collect salvage or rest at a beacon. Hold beside a fallen crewmate to bring them back.'],
  thread:['Thread',symbols.thread,'Hold with a crewmate to draw a thread between you. Move together to sweep it across enemies.'],
  bag:['Loadout','M3 6l9-4 9 4v12l-9 4-9-4zM3 6l9 5 9-5M12 11v11M8 4l9 4','Compare equipment and try on a new kit. Equipment changes wait until you are out of combat.'],
};
const touchNotes:Partial<Record<ActionId,string>> = {
  up:'Slide your left thumb to move. A small slide walks. Pinch to zoom on the star chart and drag to pan or orbit.',
  attack:'Tap for one swing or hold for a combo. Slide off Attack, Gun or Heavy to aim by hand.',
  shoot:'Your officer aims at the nearest enemy. Drag away from Gun to aim your shot by hand.',
  dodge:'Slide your left thumb in a direction, then tap Roll. Time it to slip through a hit.',
  parry:'Tap Parry as a magenta strike lands. Strike back while the enemy is exposed.',
  interact:'Use appears near a beacon, a crewmate, a chest or a patrol you can sneak past. Hold to revive.',
  bag:'Tap Gear to check your loadout. On the star chart, pinch to zoom. Drag to pan or orbit. Tap a planet or signal to inspect it.',
};
const fixed = (device:Device)=> device==='touch' ? 'Slide to aim  ·  Pinch to zoom on the chart'
  : device==='keys' ? 'Mouse to aim  ·  Esc for menu  ·  M to mute  ·  Scroll to zoom the chart'
  : device==='keys2' ? 'Aim in your direction of travel. Both players share the same keyboard.'
  : 'Left stick to move  ·  Right stick to aim  ·  Start for menu  ·  LB / RB to zoom the chart';

/** One copy per settings visit. Switching devices keeps the actor, the
 * selected move and the scroll position. No key ever reaches the demo. */
export function controlsPage(mine:Device,hero:HeroId,bag:Bag=starterBag(hero)) {
  const root=el('div','bindings');
  const stage=el('div','control-actor');
  const title=el('h3');
  const help=el('p');
  const art=el('div','control-print');
  const note=el('p','control-note');
  note.setAttribute('role','status');
  const deck=el('div','control-view','',stage,el('div','control-guide','',title,help),art);
  const actor=new Showcase();
  actor.load(hero,'Field kit',bag);
  let device=mine;
  let selected:ActionId='attack';
  let slot=0;
  let waiting='';
  let disposed=false;

  function describe(action:ActionId,n=0) {
    selected=action;
    slot=n;
    const [name,,info]=guides[action];
    title.textContent=device==='touch' && action==='up'?'Move':name;
    help.textContent=device==='touch' ? touchNotes[action]??info : info;
    actor.demonstrate(action);
    for (const item of root.querySelectorAll<HTMLElement>('[data-move]')) {
      const on=item.dataset.move===action;
      item.classList.toggle('selected',on);
      if (item.tagName==='BUTTON') item.setAttribute('aria-pressed',String(on));
    }
    const code=device==='touch'?action:codesOf(device,action)[n]!;
    art.replaceChildren(controller(device,action,code));
  }

  function choose(action:ActionId,n:number,k:string) {
    const picked=device;
    waiting=k;
    note.textContent=device.startsWith('pad') ? `Press a button on ${deviceName(device).toLowerCase()}. Start cancels.` : 'Press a key or mouse button. Esc cancels.';
    render(k);
    listen(picked,code=>{
      if (disposed) return;
      waiting='';
      note.textContent='';
      const done=code && rebind(bindings(),picked,action,n,code);
      if (done) {
        setBindings(done.next);
        const {swap}=done;
        const whose=swap && swap.device!==picked ? ` (${deviceName(swap.device).toLowerCase()})`:'';
        note.textContent=swap ? `${ACTIONS[action]} now uses ${label(code)}. ${ACTIONS[swap.action]}${whose} moved to ${label(swap.code)}.` : `${ACTIONS[action]} now uses ${label(code)}.`;
      }
      sfx(done?'ui_ok':'ui_back',.5);
      render(k);
    });
  }

  function render(focus='') {
    const scroll=root.querySelector('.binds')?.scrollTop ?? 0;
    const all=[...new Set<Device>(['keys','keys2','pad0',mine,...pads().map(p=>`pad${p.index}` as Device),'touch'])].sort();
    const devices=el('div','control-devices','',...all.map(d=>{
      const b=button(deviceName(d),'device',()=>{
        if (waiting) stopListening();
        device=d;
        slot=0;
        note.textContent='';
        render(`dev-${d}`);
      });
      b.prepend(glyph(deviceIcon(d)));
      b.dataset.k='dev-'+d;
      b.dataset.short=d==='keys'?'Keys':d==='keys2'?'Keys 2':d==='touch'?'Touch':'Pad '+(Number(d.slice(3))+1);
      b.setAttribute('aria-label',deviceName(d));
      b.setAttribute('aria-pressed',String(d===device));
      return b;
    }));
    const touch=device==='touch';
    const actions=(Object.keys(ACTIONS) as ActionId[]).filter(a=>touch?!['down','left','right'].includes(a):codesOf(device,a).length);
    if (!actions.includes(selected)) { selected='attack'; slot=0; }
    const rows=actions.map(a=>{
      const [name,icon]=guides[a];
      if (touch) {
        const b=button(a==='up'?'Left thumb':name,'touch-action',()=>describe(a));
        b.prepend(glyph(icon));
        b.dataset.k='move-'+a;
        b.dataset.move=a;
        b.onfocus=()=>describe(a);
        return b;
      }
      const row=el('div','bind','',glyph(icon),el('span','',ACTIONS[a]));
      row.dataset.move=a;
      codesOf(device,a).forEach((code,n)=>{
        const k=`bind-${a}-${n}`;
        const b=button(k===waiting?'Press…':label(code),'key',()=>choose(a,n,k));
        b.dataset.k=k;
        b.setAttribute('aria-label',ACTIONS[a]+', '+(k===waiting?'waiting for input':label(code)));
        if (k===waiting) b.classList.add('waiting');
        b.onfocus=()=>describe(a,n);
        row.append(b);
      });
      row.onpointermove=(e)=>{
        if (waiting || e.pointerType==='touch') return;
        const n=Math.max(0,[...row.querySelectorAll('.key')].indexOf(e.target as Element));
        if (a!==selected || n!==slot) describe(a,n);
      };
      row.onclick=e=>{ if ((e.target as Element).closest('.key')===null) describe(a); };
      return row;
    });
    const undo=button('Reset to defaults','reset-controls',()=>{
      setBindings(reset(bindings(),device));
      note.textContent=deviceName(device)+' is back to its defaults.';
      sfx('ui_ok',.5);
      render('reset');
    });
    undo.dataset.k='reset';
    const list=el('div','binds','',...rows);
    const status=el('div','control-info','',note,el('p','control-fixed',touch ? 'Choose a move to see how it works.' : 'Select a key or button to reassign it. A shared binding swaps the two actions.'));
    deck.querySelector('.control-caption')?.remove();
    deck.append(el('div','control-caption',fixed(device)));
    root.dataset.device=device;
    root.classList.toggle('asking',!!waiting);
    root.replaceChildren(devices,list,deck,el('div','control-footer','',status,...(touch?[]:[undo])));
    list.scrollTop=scroll;
    describe(selected,slot);
    if (focus) root.querySelector<HTMLElement>(`[data-k="${focus}"]`)?.focus({focusVisible:true});
  }
  render();
  return { root,
    draw(screen:Screen,dt:number) {
      const box=stage.getBoundingClientRect();
      if (!box.height) return false;
      actor.draw(screen,dt,box);
      return true;
    },
    dispose() {
      disposed=true;
      if (waiting) stopListening();
      actor.dispose();
    },
  };
}
