import type { CastId } from '../story/cast.ts';
import type { Player } from '../sim/types.ts';
import { sceneOf, type Line, type Scene, type SceneId, type Shot, type ShotArt } from '../story/scenes.ts';
import type { RecordBook } from '../sim/rescue.ts';
import { cutToAction, edit, type Cue, type Effect } from '../story/edit.ts';
import type { Screen } from './three/screen.ts';
import type { Feel } from './three/people.ts';
import { cover, homeOf } from './three/cover.ts';
import { buildSet, type FilmSet } from './three/stages.ts';

/** Share one short idle slot even when a skip releases all the remaining sets
 * at once. A timeout guarantees progress on a busy or 120 Hz display. */
const retired: Generator<void>[] = [];
function recycle(sets: FilmSet[]): void {
  if (!sets.length) return;
  const active = retired.length > 0;
  for (const set of sets) retired.push(set.release());
  if (!active) scheduleDisposal();
}
function scheduleDisposal(): void {
  if (typeof requestIdleCallback === 'function') requestIdleCallback(disposeSome, { timeout: 180 });
  else setTimeout(disposeSome, 8);
}
function disposeSome(idle?: IdleDeadline): void {
  const budget = !idle || idle.didTimeout ? .85 : Math.min(1.8, Math.max(.2, idle.timeRemaining() - .5));
  const until = performance.now() + budget;
  while (retired.length && performance.now() < until) {
    if (retired[0]!.next().done) retired.shift();
  }
  if (retired.length) scheduleDisposal();
}

/** One cut: the shot's own picture, or a face while it speaks. */
interface View {
  shot: number;
  from: number;
  face: Cue | null;
  outro?: ShotArt;
}
/** Pictures of the ship far from home: Earth is a voice on a screen here. */
const YARD: ShotArt[] = ['flyby', 'crossing', 'galaxy'];

/** Everything necessary to draw a reel. Keeping this independent of
 * transport and audio lets adjacent scenes share a single loading break. */
export class FilmPlan {
  readonly id: SceneId;
  readonly scene: Scene;
  readonly starts: number[];
  readonly total: number;
  readonly cues: Cue[];
  readonly effects: Effect[];
  readonly views: View[];
  readonly districts: number;
  private readonly records?: RecordBook;
  private readonly pilot?: Pick<Player, 'hero' | 'slot'>;
  private readonly screen: Screen;
  /** Keep sets through their last return shot, including any reverse angles. */
  readonly sets = new Map<string, FilmSet>();
  readonly lastUse = new Map<FilmSet, number>();
  readonly toBuild: number[];
  readonly toDraw: FilmSet[] = [];
  readonly compiling = new Set<Promise<void>>();
  private readonly preparedRooms = new WeakSet<FilmSet>();

  constructor(screen:Screen, id:SceneId, pilot?:Pick<Player,'hero'|'slot'>, records?:RecordBook, districts=0) {
    this.screen=screen;
    this.id=id;
    this.pilot=pilot;
    this.records=records;
    this.districts=districts;
    this.scene=sceneOf(id);
    const editList=edit(id);
    this.starts=editList.starts;
    this.total=editList.total;
    this.cues=editList.cues;
    this.effects=editList.effects;
    this.views=this.cut();
    this.toBuild=this.views.map((_,i)=>i);
  }

  get ready() {
    return !this.toBuild.length && !this.toDraw.length && !this.compiling.size;
  }

  get progress() {
    return .72*(1-this.toBuild.length/this.views.length)
      + .28*(this.toBuild.length?0:1-this.toDraw.length/Math.max(1,this.sets.size));
  }

  dispose() {
    this.release([...this.sets.values()]);
    this.toBuild.length=this.toDraw.length=0;
    this.compiling.clear();
    this.sets.clear();
    this.lastUse.clear();
  }

  /** A skip can arrive during parallel shader compilation. Detach the set
   * immediately, then let the GPU finish linking before deleting its programs.
   * A close-up may share the location's materials, so wait for the whole batch. */
  release(sets: FilmSet[]): void {
    if (this.compiling.size) void Promise.allSettled(this.compiling).then(() => recycle(sets));
    else recycle(sets);
  }

  /** The edit: hold on the picture, then go to whoever is talking, and back when they have finished. */
  private cut(): View[] {
    const out: View[] = [];
    this.scene.shots.forEach((s: Shot, shot) => {
      const end = this.starts[shot + 1] ?? this.total;
      const wide = (from: number) => void (out.at(-1)?.face || out.at(-1)?.shot !== shot ? out.push({ shot, from, face: null }) : 0);
      wide(this.starts[shot]!);
      for (const q of this.cues.filter((c) => c.shot === shot)) {
        const mine = s.art === 'closeup' && q.who === s.on;
        const how = q.how?.cut;
        const closer = q.line > 0 && (how === 'tight' || how === 'eyes');
        if (q.who === 'narrator' || how === 'wide' || (mine && !closer)) { wide(q.from - 0.1); continue; }
        // The first words are heard over the place; a reply is always seen.
        const late = q.line || how === 'open' ? 0 : Math.min(2.2, Math.max(1.1, q.len * 0.42));
        if (q.len - late < 1) continue;
        // Still talking, in the same breath: stay on them
        const was = out.at(-1)?.face;
        if (was && was.shot === shot && was.who === q.who && was.how?.feel === q.how?.feel && was.how?.cut === how) continue;
        // Opening on a face: the picture has not been seen yet, so there is nothing to cut away from
        const opened = how === 'open' && !q.line;
        if (opened) out.pop();
        out.push({ shot, from: opened ? this.starts[shot]! : q.from + late - 0.1, face: q });
        if (how === 'open') {
          wide(cutToAction(q.from, q.len));
          if (s.outro && q.line === s.lines!.length - 1) out.at(-1)!.outro = s.outro;
        }
      }
      // A cutaway runs on its own clock, even over the end of a line.
      // The master camera and the cast advance on the original clock.
      const inserts = s.inserts ?? [];
      inserts.forEach((insert, i) => {
        out.push({shot,from:insert.from,face:null,outro:insert.art});
        // Two consecutive cutaways have no intervening master frame.
        if (insert.until < end && insert.until !== inserts[i+1]?.from)
          out.push({shot,from:insert.until,face:null});
      });
      const last = this.cues.findLast((c) => c.shot === shot);
      if (last && end - last.from - last.len > 1.1) wide(last.from + last.len + 0.35);
    });
    return out.sort((a,b)=>a.from-b.from);
  }
  private compile(set: FilmSet, shadows?: boolean): void {
    const ready = this.screen.compile(set.scene, set.camera, shadows);
    this.compiling.add(ready);
    void ready.finally(() => this.compiling.delete(ready));
  }

  buildNext(): void {
    const next = this.toBuild.shift();
    if (next !== undefined) {
      const had = this.sets.size;
      const set = this.setOf(next);
      this.lastUse.set(set, next);
      if (set.location) this.lastUse.set(set.location, next);
      if (this.sets.size > had) {
        this.toDraw.push(set);
        this.compile(set);
        if (set.insert) this.compile(set, false);
        const shot = this.views[next]!.shot;
        set.prepareFaces(this.screen.gl);
        for (const cue of this.cues) if (cue.shot === shot) {
          set.cast.get(cue.who)?.f?.prepareFace(this.screen.gl, cue.how?.feel ?? 'calm');
        }
        // The portrait lens draws the room without shadows. Prepare that
        // shader variant for effects that are invisible on the first frame,
        // including the flash outside Magpie's bridge during Maro's line.
        const room = set.portraitRoom;
        if (room && !this.preparedRooms.has(room)) {
          this.preparedRooms.add(room);
          this.compile(room, false);
          room.prepareFaces(this.screen.gl);
        }
      }
    } else if (!this.compiling.size && this.toDraw.length) {
      const set = this.toDraw.shift()!;
      set.pose({ t: 0, k: 0, speaker: null, mouth: 0, blink: false }, 1 / 60);
      set.frame(0, [0, 0, 1], this.screen.aspect, 0);
      set.dress(this.screen, 0, 1, true);
      set.render(this.screen,0,0);
      if (set.insert && set.insert.cut>0) {
        const t = set.insert.cut;
        set.pose({ t, k: 0, speaker: null, mouth: 0, blink: false }, 1 / 60);
        set.frame(0,[0,0,1],this.screen.aspect,t);
        set.render(this.screen,0,t);
      }
    }
  }

  /** What a view is filmed on. */
  setOf(n: number): FilmSet {
    const v = this.views[n]!;
    const s = this.scene.shots[v.shot]! as Shot;
    if (v.outro) return this.room(v.outro);
    if (s.reverse && v.face?.line === 0) return this.room(s.reverse);
    if (v.face) return this.face(v.shot, v.face.who, v.face.how, n);
    return s.art === 'closeup' && s.on ? this.face(v.shot, s.on, this.cues.find((c) => c.shot === v.shot && c.who === s.on)?.how, n) : this.room(s.art, s.on);
  }
  private room(art: ShotArt, on?: CastId): FilmSet {
    const key = art + (on ?? '');
    let s = this.sets.get(key);
    if (!s) this.sets.set(key, (s = buildSet(art, on, this.pilot, this.records, this.districts)));
    return s;
  }
  /** A face on its own ground. */
  private face(shot: number, who: CastId, how: Line['how'], seed: number): FilmSet {
    const s = this.scene.shots[shot]! as Shot;
    const key = `${shot}:${who}:${how?.feel}:${how?.cut}`;
    const had = this.sets.get(key);
    if (had) return had;
    const near = s.art === 'closeup' ? null : this.room(s.art);
    const home = homeOf(who, this.id);
    const place = near?.cast.has(who) ? near : home ? this.room(home) : null;
    // Whoever speaks first in a conversation looks right, whoever answers looks left
    const others = [...new Set([s.on, ...this.cues.filter((c) => c.shot === shot && c.who !== 'narrator').map((c) => c.who)].filter(Boolean))];
    const set = cover(this.screen.gl, who, place, {
      feel: (how?.feel ?? 'calm') as Feel, framing: how?.cut === 'eyes' ? 'eyes' : how?.cut === 'tight' ? 'tight' : 'bust',
      side: this.id === 'rearguard' && who === 'maro' ? -1 : (others.indexOf(who) < 0 ? seed : others.indexOf(who)) % 2 ? -1 : 1,
      comm: YARD.includes(s.art) && who === 'adeyemi',
    });
    this.sets.set(key, set);
    return set;
  }
}
