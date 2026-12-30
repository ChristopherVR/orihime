import { baseOf } from '../sim/items.ts';
import { PRINTS, planRank } from '../sim/plans.ts';
import { SIGNALS, type Mission } from '../sim/rescue.ts';
import { MISSIONS, STAGES } from '../sim/stages.ts';
import { ALL_CREWS, wingRank, wingSize, WING_REWARDS } from '../sim/support.ts';
import { DISPATCHES } from '../story/dispatches.ts';
import { contact, PLACES } from './atlas.ts';
import { button, el, glyph } from './dom.ts';
import type { View } from './session.ts';
import { Drydock } from './three/drydock.ts';

const MARK = 'M5 12l5 5L20 6';
const CALL = 'M3 12a9 9 0 1 1 18 0 9 9 0 0 1-18 0M12 7v10M7 12h10';
const ROUTE = 'M3 10 21 3 14 21 11 13Z';

/** The same scene stays live as the player reads messages and inspects upgrades. */
export class FlightLog {
  dock?: Drydock;
  private selected?: number;
  private mail?: string;
  dispose() {
    this.dock?.dispose();
    this.dock=undefined;
  }

  page(view:View, header:HTMLElement, locate?: (id:Mission)=>void) {
    const {campaign:c,stage,sortie} = view;
    const total = wingSize(c.records,stage,sortie.signals);
    const rank = wingRank(total);
    const model = total===ALL_CREWS ? 'gold' : 'kite';
    if (this.dock?.model!==model) {
      this.dispose();
      this.dock=new Drydock(model);
    }
    const title = el('b');
    const caption = el('p');
    const current = el('span');
    const stations = el('div','steps');
    const info = el('section','flight-rewards','', el('div','', '', title,current), caption);
    info.setAttribute('aria-live','polite');
    const show = (i:number) => {
      this.selected=i;
      const item=WING_REWARDS[i]!;
      title.textContent=item.name;
      current.textContent=total>=item.at ? 'In service' : `${item.at-total} more ${item.at-total===1?'crew':'crews'}`;
      caption.textContent=item.detail;
      info.classList.toggle('ready',total>=item.at);
      Array.from(stations.children).forEach((b,index)=>b.setAttribute('aria-pressed',String(i===index)));
    };
    for (const [i,tier] of WING_REWARDS.entries()) {
      const b=button(String(tier.at),total>=tier.at?'earned':'',()=>show(i));
      b.title=tier.name;
      b.dataset.k='tier-'+i;
      b.setAttribute('aria-label',tier.name+' · '+tier.at+' crews');
      b.onfocus=b.onpointerenter=()=>show(i);
      stations.append(b);
    }
    show(this.selected ?? Math.max(0,rank-1));
    const lens=this.dock.area;
    lens.className='wing-lens';
    const left=el('section','squadron','',
      el('div','wing-head','',el('small','kicker','Kite interceptor'),el('h2','',rank===6?'Golden wings':'Rescue wing'),
        el('b','wing-total','',el('strong','',String(total)),document.createTextNode(' / '+ALL_CREWS+' crews'))),
      lens,
      el('div','wing-console','',el('div','turn-label','',glyph('M6 15C0 14 0 9 5 8Q12 5 19 8C24 10 24 14 13 15M16 12l-3 3 3 3'),document.createTextNode('Drag to rotate')),stations,info));
    const heading=header.querySelector('.aside')!;
    const flybys=sortie.flybys?` · ${sortie.flybys} ${sortie.flybys===1?'assist':'assists'} this mission`:'';
    heading.textContent=(rank?'Evade a hit, parry or reflect, then strike within 2.5s.':'Stay inside a cyan ring until the crew is aboard.')+flybys;
    const rows=el('section','rows manifest-log');
    for(const id of MISSIONS) {
      if(id==='orihime' || (id!==stage && contact(c,id)!=='open' && !c.records[id])) continue;
      const logged=c.records[id]?.signals ?? 0;
      const mask=logged | (stage===id ? sortie.signals : 0);
      const route=el('div','wing-route','',el('b','',PLACES[id].name),el('span','',STAGES[id].title));
      if(locate) {
        const course=button('Chart','flight-chart',()=>locate(id));
        course.append(glyph(ROUTE));
        course.dataset.k='course-'+id;
        course.setAttribute('aria-label','Locate '+PLACES[id].name+' on chart');
        route.append(course);
      }
      const group=el('section','crew-pair','',route);
      for(const [i,person] of SIGNALS[id].entries()) {
        const saved=!!(mask&(1<<i));
        const tag='crew-'+id+'-'+i;
        const pending=saved && !(logged&(1<<i));
        const status=pending?'Aboard · Extract to save':saved?'Read message':`SOS · ${person.seconds}s`;
        const item=button('', 'message'+(saved?' home':''),()=>{
          this.mail=this.mail===tag ? undefined : tag;
          rows.querySelectorAll<HTMLButtonElement>('.message').forEach(b=>{
            const open=b.dataset.k===this.mail;
            b.setAttribute('aria-expanded',String(open));
            b.querySelector('p')!.hidden=!open;
          });
          item.scrollIntoView({block:'nearest'});
        });
        item.dataset.k=tag;
        const text = saved ? '“'+DISPATCHES[id][i]+'”' :
          `Listen for ${person.name} during “${STAGES[id].rooms[person.room]!.order}”. Hold inside the ring for 1.4s. Two pilots can do it in half the time.`;
        const note=el('p','',text);
        note.hidden=this.mail!==tag;
        item.setAttribute('aria-expanded',String(!note.hidden));
        item.append(glyph(saved?MARK:CALL),el('div','', '',el('b','',person.name),el('small','',status)),
          glyph('M6 9l6 6 6-6'),note);
        group.append(item);
      }
      const rank=planRank(c,id);
      group.append(el('small','log-plan'+(rank?' ready':''),'',glyph('M3 8l9-5 9 5-9 5ZM3 12l9 5 9-5M3 16l9 5 9-5'),
        document.createTextNode(baseOf(PRINTS[id].base).name+' · '+(rank===2?'Tuning available':rank?'Plan recovered':'Rescue a crew for plans'))));
      rows.append(group);
    }
    rows.append(el('p','crew-foot','Reach the exit to keep new rescues. You can return for missed calls on another run.'));
    return [left,header,rows];
  }
}
