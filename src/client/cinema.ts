import { ActTitle } from './actTitle.ts';
import { isEntrance, type EntranceId } from '../story/entrances.ts';
import { filmAct } from '../story/films.ts';
import type { Player } from '../sim/types.ts';
import { castOf } from '../story/cast.ts';
import type { SceneId, Shot } from '../story/scenes.ts';
import { jawAt, lipAt } from './visemes.ts';
import type { RecordBook } from '../sim/rescue.ts';
import { calm } from './presentation.ts';
import { GAP, transmission, type Cue } from '../story/edit.ts';
import { roomPending } from './three/rehearsal.ts';
import { FilmPlan } from './filmPlan.ts';
import { hush, mouth, music, playFilm, prepareFilm } from './audio.ts';
import { el, masthead } from './dom.ts';
import { FilmDeck, type Screening } from './filmDeck.ts';
import type { Screen } from './three/screen.ts';
import type { FilmSet } from './three/stages.ts';

export { lineTime } from '../story/edit.ts';
/** Follow the take. Use a syllable rhythm for silent previews and missing clips. */
export const flap = (t: number, len: number) => (t < 0 || t > len - 0.1 ? 0 : mouth(Math.max(0, Math.sin(t * 21) * 0.5 + Math.sin(t * 13.7 + 1) * 0.5) ** 0.7));
export const blinkAt = (t: number, seed: number) => ((t + seed * 1.7) % (3.1 + (seed % 3) * 0.6)) < 0.13;

/** Audio can stream in late. The longer prologue needs a separate GPU warm-up budget. */
const PATIENCE = 2.5;

/** Plays a scripted scene on 3D film sets: cameras on rails, voices, subtitles. The party watches together. */
export class Cinema {
  private readonly root = el('div', 'cinema');
  private readonly sub = el('p', 'subtitle');
  private readonly who = el('b');
  private readonly words = el('span');
  private readonly caption = el('div', 'caption');
  readonly deck = new FilmDeck(this.root, () => this.skip());
  private heldSize = '';
  private readonly tally = el('span');
  private readonly standby = el('div', 'standby', '', el('b', '', 'Waiting for crew'), this.tally);
  private logo = masthead();
  private readonly entrance = new ActTitle();
  private readonly screen: Screen;

  private active:FilmPlan|null=null;
  private readonly upcoming=new Map<SceneId,FilmPlan>();
  private get id(){return this.active?.id??null;}
  private get scene(){return this.active?.scene??null;}
  private get starts(){return this.active!.starts;}
  private get total(){return this.active!.total;}
  private get cues(){return this.active!.cues;}
  private get views(){return this.active!.views;}
  private get sets(){return this.active!.sets;}
  private setOf(n:number){return this.active!.setOf(n);}
  /** The offline renderer waits for sibling programs as well. */
  get compiling(){
    const queue=new Set(this.active?.compiling);
    for(const plan of this.upcoming.values())for(const task of plan.compiling)queue.add(task);
    return queue;
  }
  private clock: ReturnType<typeof playFilm> | null = null;
  private audioReady = false;
  private loadingAudio = false;
  private t = 0;
  private built = -1;
  private spoken = -1;
  private poseTime = -1;
  private voted = false;
  private set: FilmSet | null = null;
  private view = -1;
  private dark = 0;
  private began = 0;
  onDone: (id: SceneId) => void = () => {};

  constructor(host: HTMLElement, screen: Screen) {
    this.screen = screen;
    this.sub.append(this.who, this.words);
    this.standby.setAttribute('role', 'status');
    this.root.append(this.logo, this.entrance.root, this.caption, this.sub, this.standby);
    this.root.hidden = true;
    host.append(this.root);
  }

  get playing(): SceneId | null {
    return this.id;
  }

  get paused(): boolean { return this.deck.paused; }

  get preparing(): boolean {
    return !!this.id && !this.clock && !this.voted;
  }

  /** Scored films start music on frame one, after the sets are loaded. */
  get score() {
    return this.id && this.scene?.duration ? this.scene.music : null;
  }

  private reserve(id: SceneId, records?: RecordBook, districts=0): FilmPlan {
    let plan = this.upcoming.get(id);
    if (!plan) {
      plan = new FilmPlan(this.screen, id, undefined, records, districts);
      this.upcoming.set(id, plan);
      void prepareFilm(plan.cues, plan.effects, null);
    }
    return plan;
  }

  /** One setup step per report frame. The report draws over the rehearsal. */
  prepareEntrance(id: EntranceId) {
    const plan = this.reserve(id);
    if (!plan.ready) plan.buildNext();
  }

  play(id: SceneId, pilot?: Pick<Player, 'hero' | 'slot'>, mode: Screening = 'replay', records?: RecordBook, districts=0): void {
    this.clock?.stop();
    this.active?.dispose();
    if (id === 'launch' || id === 'crossing') {
      const title = masthead(filmAct(id));
      this.logo.replaceWith(title);
      this.logo = title;
    }
    const reserved=this.upcoming.get(id);
    this.upcoming.delete(id);
    // The departure exteriors have no pilot or branching rescue shots.
    const reuse=reserved && mode!=='replay' && (isEntrance(id) || (!pilot && reserved.districts===districts));
    if(!reuse)reserved?.dispose();
    this.active=reuse?reserved:new FilmPlan(this.screen,id,pilot,records,districts);
    this.clock=null;
    this.set=null;
    this.audioReady=this.loadingAudio=false;
    [this.t,this.built,this.spoken,this.poseTime,this.view,this.voted]=[0,-1,-1,-1,-1,false];

    // Stage the three parts of the confrontation together. A player
    // who skips the opening can still use any work already completed.
    if(mode!=='replay' && (id==='atGate'||id==='firstCut')){
      if(id==='atGate')this.reserve('firstCut',records,districts);
      this.reserve('forgeOut',records,districts);
    }
    this.root.classList.toggle('afterglow', id==='afterglow');
    [this.dark, this.began] = [0, performance.now()];
    this.caption.hidden = this.logo.hidden = true;
    this.standby.hidden = true;
    this.entrance.load(id);
    this.deck.load(id, mode, this.total);
    this.heldSize = '';
    this.root.classList.remove('strip');
    this.sub.hidden = true;
    this.root.hidden = false;
  }

  stop(keepUpcoming=false): void {
    if(!keepUpcoming){
      for(const roll of this.upcoming.values())roll.dispose();
      this.upcoming.clear();
    }
    if(!this.active)return;
    this.silence();
    this.active.dispose();
    this.active=null;
    this.set=null;
    this.root.hidden=true;
  }

  private silence(): void {
    this.clock?.stop();
    this.deck.close();
    hush();
    this.clock = null;
  }

  /** Every cut of a scene, for screenshots: when it starts and how long it lasts. */
  cuts(id: SceneId): { at: number; len: number; face: string }[] {
    this.play(id);
    return this.views.map((v, i) => ({ at: v.from, len: (this.views[i + 1]?.from ?? this.total) - v.from, face: v.outro ?? (v.face ? `${v.face.who} ${v.face.how?.feel ?? ''}` : this.scene!.shots[v.shot]!.art) }));
  }
  /** Still previews settle the pose. The video exporter supplies a lip sample
   * on each successive frame and keeps the motion from the last one. */
  freeze(t: number, lips?: number, dubbed=false): void {
    if (!this.voted) this.deck.close();
    this.voted = true;
    const now = this.cues.findLast((q) => t >= q.from && t < q.from + q.len + GAP * 0.7);
    this.words.textContent = now?.text ?? '';
    this.who.textContent = now ? castOf(now.who).name : '';
    this.sub.hidden = !now;
    if (lips !== undefined) return this.show(t, now, lips, dubbed);
    for (let i = 8; i >= 0; i--) this.show(Math.max(this.views.findLast((v) => v.from <= t)?.from ?? 0, t - i / 12), now);
  }

  private setUp(): boolean {
    const plan=this.active!;
    if(!this.loadingAudio){
      this.loadingAudio=true;
      void prepareFilm(plan.cues,plan.effects,this.score,plan.scene.segue)
        .then(()=>{if(this.active===plan)this.audioReady=true;});
    }
    const rolls=[plan,...this.upcoming.values()];
    if (rolls.every(f=>f.ready) && (this.audioReady || this.dark > PATIENCE))return true;
    this.root.classList.add('dark');
    this.dark=(performance.now()-this.began)/1000;
    // Build the next location while prior GPU programs finish linking.
    const until=performance.now()+6;
    do{
      const next=rolls.find(f=>f.toBuild.length)??rolls.find(f=>!f.compiling.size&&f.toDraw.length);
      if(!next)break;
      if (next.id==='forgeOut' && this.deck.replay && next.toBuild.length) {
        const view=next.views[next.toBuild[0]!]!;
        if(roomPending(view.outro??next.scene.shots[view.shot]!.art))break;
      }
      next.buildNext();
    }while(performance.now()<until);
    this.deck.progress.value=rolls.reduce((sum,f)=>sum+f.views.length*f.progress,0)
      / rolls.reduce((sum,f)=>sum+f.views.length,0);
    if(this.dark>=.4)this.root.classList.add('skippable');
    return false;
  }

  skip(): void {
    if (!this.id || this.voted || this.t + this.dark < 0.4) return;
    this.finish();
  }
  private finish(): void {
    this.voted = true;
    this.entrance.root.hidden = true;
    this.silence();
    this.onDone(this.id!);
  }

  /** `ready` of `party` have finished watching or asked to skip. */
  update(dt: number, ready: number, party: number): void {
    if (!this.id || !this.scene) return;
    // A player can vote before the first frame has been drawn. Keep the
    // crew count live without building or redrawing a film they skipped.
    if (this.voted && party > 1) {
      this.root.classList.remove('dark', 'skippable');
      this.standby.hidden = false;
      const count = `${Math.max(1, ready)} of ${party} ready`;
      if (this.tally.textContent !== count) this.tally.textContent = count;
      return;
    }
    if (!this.clock && !this.voted) {
      if (!this.setUp()) return;
      this.deck.begin();
      if (this.deck.replay && !this.score) music(this.scene.music);
    }
    if (this.voted) return;
    // A library screening ends here even if its score normally continues into battle.
    this.clock ??= playFilm(this.cues, this.active!.effects, this.score, this.deck.replay ? undefined : this.scene.segue);
    const seek = this.deck.takeSeek();
    if (seek !== null) {
      this.clock.seek(seek);
      this.t = seek;
      this.poseTime = -1;
    }
    if (!this.paused) this.t = this.clock.tick(dt);
    if (this.t >= this.total) {
      this.finish();
      return;
    }
    const t = this.deck.preview ?? this.t;
    this.deck.tick(t, ready, party);
    // Keep the held frame in the compositor. Redraw on resize, orientation
    // change or scrubbing, with no advance of simulation or audio time.
    if (this.paused) {
      const size = `${innerWidth}x${innerHeight}@${t}`;
      if (size === this.heldSize) return;
      this.heldSize = size;
    } else this.heldSize = '';
    const cue = this.cues.findLastIndex((q) => t >= q.from && t < q.from + q.len + GAP * 0.7);
    const now = this.cues[cue];
    if (cue !== this.spoken) {
      this.spoken = cue;
      this.who.textContent = now ? castOf(now.who).name : '';
      this.words.textContent = now?.text ?? '';
      this.sub.hidden = !now;
    }
    this.show(t, now);
  }

  /** Seconds a shot lasts, for screenshots. */
  length(id: SceneId, shot: number): number {
    this.play(id);
    return (this.starts[shot + 1] ?? this.total) - this.starts[shot]!;
  }
  /** Any moment of any shot, for screenshots. */
  async peek(id: SceneId, shot: number, st: number): Promise<void> {
    this.play(id);
    this.deck.close();
    this.voted = true;
    const cue = this.cues.find((c) => c.shot === shot);
    this.words.textContent = cue?.text ?? '';
    this.who.textContent = cue ? castOf(cue.who).name : '';
    this.sub.hidden = !cue;
    for (let i = 0; i <= 12; i++) this.show(this.starts[shot]! + (st * i) / 12, cue);
  }

  private show(t: number, now: Cue | undefined, lips?: number, dubbed=lips===undefined): void {
    let n = this.views.length - 1;
    while (n > 0 && this.views[n]!.from > t) n--;
    const v = this.views[n]!;
    const shot = v.shot;
    const s = this.scene!.shots[shot]! as Shot;
    if (this.view !== n) {
      // Release a finished set at the cut. Discarding the entire prologue
      // in one frame stalled the handoff to the first playable formation.
      if (!this.deck.replay && this.set && n > this.view) {
        for (const [key, set] of this.sets) {
          if ((this.active!.lastUse.get(set) ?? Infinity) > this.view) continue;
          this.sets.delete(key);
          this.active!.lastUse.delete(set);
          this.active!.release([set]);
        }
      }
      this.view = n;
      this.poseTime = -1;
      const first = this.cues.find((c) => c.shot === shot && c.who === s.on);
      this.set = this.setOf(n);
      this.screen.glow(1);
      if (this.built !== shot) {
        this.caption.textContent = s.caption ?? '';
        this.caption.classList.toggle('distress', s.art === 'eject');
        this.logo.hidden = !this.set.title;
        this.built = shot;
      }
      // A place and date belong to the establishing view. Retire them
      // before the first reverse angle or shuttle flyby.
      this.caption.hidden = !s.caption || (n > 0 && this.views[n - 1]!.shot === shot);
      const eyes = (v.face ? v.face.how : s.art === 'closeup' ? first?.how : null)?.cut === 'eyes';
      this.root.classList.toggle('strip', eyes);
    }
    const set = this.set!;
    const face = v.face !== null || s.art === 'closeup' || !!v.outro;
    // A face keeps its own time from the cut; a picture keeps the shot's, even when it has been away from it.
    const start = face ? v.from : this.starts[shot]!;
    const end = face ? this.views[n + 1]?.from ?? this.total : this.starts[shot + 1] ?? this.total;
    const st = Math.max(0, t - start);
    if(s.captionFor!==undefined)this.caption.hidden=t-this.starts[shot]!>=s.captionFor;
    const len = end - start;
    const k = Math.min(1, st / len);
    // Pose on the camera's clock, including sub-tick movement on high refresh displays.
    if (st !== this.poseTime || lips !== undefined) {
      const gap = this.poseTime < 0 || st < this.poseTime ? 1 / 60 : Math.min(0.3, st - this.poseTime);
      this.poseTime = st;
      // Cut to the reply a fraction before the voice. Let the listener take
      // a breath without borrowing the previous speaker's lips or expression.
      const cue = v.face && t < v.face.from ? v.face : now ?? this.cues.findLast((c) => c.shot === shot && c.from <= t);
      const delivery = cue ? Math.min(1, Math.max(0, (t - cue.from) / cue.len)) : 0;
      const speaking=now && now===cue;
      const lip=speaking && dubbed ? lipAt(now.clip,t-now.from) : undefined;
      const level=speaking ? lips ?? this.clock?.lips(now, t-now.from) ?? flap(t-now.from, now.len) : 0;
      const channel=set.command||set.portraitRoom?.command?transmission(this.cues,t):undefined;
      set.pose({ t: st, score: t, k, calm, delivery, channel, speaker: cue?.who ?? v.face?.who ?? null, feel: cue?.how?.feel ?? 'calm',
        lip, mouth: jawAt(lip,level), blink: blinkAt(t, shot) }, gap);
    }
    const [a, z] = (face ? null : s.move) ?? [[0, 0, 1], [0, 0, 1.04]];
    const e = 1 - (1 - k) ** 1.7;
    set.frame(k, [a[0] + (z[0] - a[0]) * e, a[1] + (z[1] - a[1]) * e, a[2] + (z[2] - a[2]) * e], this.screen.aspect, st, calm);
    // Stay in the action between shots. Fade to black only at the ends of the reel.
    const [opens, shuts] = [n === 0 || this.views[n - 1]!.shot !== shot, (this.views[n + 1]?.shot ?? -1) !== shot];
    const continuous = !!this.score;
    const edge = (shut: boolean, end: boolean) => (shut && (!face || v.outro) && (!continuous || end) ? (end ? 0.42 : 0.18) : 0);
    const last = this.views[n + 1]?.from ?? this.total;
    const fadeIn = edge(opens, n === 0), fadeOut = edge(shuts, n === this.views.length - 1);
    const black = 1 - Math.max(0, Math.min(1, fadeIn ? (t - v.from) / fadeIn : 1, fadeOut ? (last - t) / fadeOut : 1));
    this.entrance.frame(t);
    set.dress(this.screen, st, Math.max(black,this.entrance.fade(t)), calm);
    set.render(this.screen,t,st);
  }
}
