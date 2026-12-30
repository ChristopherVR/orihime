import { isStanding } from './player.ts';
import { stepRescue, type Mission } from './rescue.ts';
import { TICK_RATE, type Craft, type EnemyKind, type PlayerInput, type Technique, type World } from './types.ts';
import { outfitForMatch, type Rematch } from './rematches.ts';
import { loadStage, refit, spawnEnemy, startWave, stepCombat } from './world.ts';

type Wave = [EnemyKind, number, number, boolean?][];
export type Course = Exercise | Rematch;
export interface Exercise {
  craft: Craft;
  stage: Mission;
  title: string;
  station: string;
  start: [number, number];
  seconds: number;
  goal: Technique;
  quota: number;
  brief: string;
  waves: [Wave, Wave, Wave];
}

/** Fixed rosters keep personal bests comparable. Each opens inside the first
 * encounter, with the terrain, oxygen clock and kit of the actual mission. */
export const COURSES: Exercise[] = [
  {
    title: 'Crossfire', station: 'Battleship', stage: 'moon', craft: 'ship', start: [-240, 0],
    seconds: 90, goal: 'dawn', quota: 2, brief: 'Hit two targets with the Dawn Cannon.',
    waves: [
      [['platform', 1140, 0], ['bomber', 730, 60], ['fighter', 1020, -270], ['fighter', 1130, 290]],
      [['fighter', 675, -740], ['fighter', 930, -720], ['fighter', 1150, -550], ['bomber', 1230, 330], ['bomber', 1070, 530]],
      [['destroyer', 1170, -320], ['destroyer', 1280, 215], ['fighter', 510, 140], ['fighter', 380, -480]],
    ],
  },
  {
    title: 'Breakwater', station: 'Boarding party', stage: 'harbor', craft: 'foot', start: [0, 615],
    seconds: 105, goal: 'strike', quota: 5, brief: 'Land five close combat hits.',
    waves: [
      [['hound', -125, 180], ['hound', -255, 315], ['trooper', 325, 130]],
      [['lancer', 110, 350], ['trooper', -335, 80], ['drone', 350, 250], ['hound', 0, 110]],
      [['lancer', -110, 235, true], ['shield', 15, 80], ['drone', 370, 655], ['trooper', -480, 340]],
    ],
  },
  {
    title: 'Dustfall', station: 'Strider', stage: 'mars', craft: 'strider', start: [120, 850],
    seconds: 90, goal: 'stomp', quota: 2, brief: 'Jump onto two hostiles.',
    waves: [
      [['trooper', -110, 740], ['trooper', -196, 655], ['trooper', -240, 285], ['drone', 215, 191]],
      [['crawler', 300, 380], ['crawler', 113, 290], ['crawler', 80, 150], ['lancer', 350, 480], ['trooper', -345, 535]],
      [['mortar', -290, 350], ['mortar', 53, 180], ['lancer', 245, 349, true], ['trooper', -280, 520], ['drone', 230, 688]],
    ],
  },
  {
    title: 'Glass run', station: 'Sand skiff', stage: 'kharis', craft: 'skiff', start: [-80, 950],
    seconds: 90, goal: 'ram', quota: 3, brief: 'Dash into three different targets.',
    waves: [
      [['crab', -65, 740], ['crab', -48, 555], ['crab', 261, 370]],
      [['crab', -250, 303], ['crab', -62, 250], ['crawler', 337, 495], ['crawler', 370, 670], ['drone', 20, 550]],
      [['crab', 35, 670, true], ['crab', 310, 330], ['crab', -295, 775], ['drone', -152, 365], ['drone', 20, 202]],
    ],
  },
  {
    title: 'Needle eye', station: 'Interceptor', stage: 'reef', craft: 'wing', start: [800, 40],
    seconds: 90, goal: 'torpedo', quota: 3, brief: 'Score three torpedo hits.',
    waves: [
      [['fighter', 1300, -600], ['fighter', 860, -820], ['bomber', 1210, -1130]],
      [['mine', 875, -1220], ['mine', 1320, -512], ['fighter', 680, -550], ['bomber', 1180, -180]],
      [['fighter', 1225, 170], ['bomber', 870, -1115], ['bomber', 1210, -830], ['platform', 1320, -1280]],
    ],
  },
];

export const CHAIN_TICKS = TICK_RATE * 4;
export type Finish = 'clear' | 'expired' | 'down';
export interface RunRecord { score: number; ticks: number; medal: number }

/** A single run always owns a new, local world. No campaign actions or
 * progression cross this boundary. The result is computed on the last tick. */
export class Trial {
  readonly course: Course;
  left: number;
  outcome?: Finish;
  wave = 0;
  breather = 0;
  chain = 0;
  chainLeft = 0;
  longest = 0;
  kills = 0;
  saves = 0;
  defenses = 0;
  hits = 0;
  combat = 0;
  condition = 0;
  timeBonus = 0;
  health = 1;
  spared = false;
  private tagged = new Set<number>();

  constructor(course: Course) {
    this.course = course;
    this.left = course.seconds * TICK_RATE;
  }

  get silver() { return 'boss' in this.course ? this.health>=.5 : this.saves>0; }
  get skilled() {
    const c=this.course;
    if ('boss' in c) return c.boss==='leviathan' ? this.spared : this.ticks<=c.par*TICK_RATE;
    return this.hits>=c.quota;
  }
  get silverBonus() { return this.silver && (!('boss' in this.course) || this.outcome==='clear') ? 1000 : 0; }
  get goldBonus() { return this.skilled && (!('boss' in this.course) || this.outcome==='clear') ? 750 : 0; }
  get score() { return this.combat + this.timeBonus + this.condition + this.silverBonus + this.goldBonus; }
  get medal() { return this.outcome === 'clear' ? 1 + Number(this.silver) * (1 + Number(this.skilled)) : 0; }
  get ticks() { return this.course.seconds * TICK_RATE - this.left; }

  begin(w: World): void {
    w.scene = null;
    loadStage(w, this.course.stage);
    w.events = [];
    w.enemies = [];
    const c=this.course;
    w.active = 'boss' in c ? c.room : 0;
    w.done = (1<<w.active)-1;
    const p = w.players[0]!;
    [p.x, p.y] = c.start;
    p.room = w.active;
    if ('boss' in c) outfitForMatch(w,c);
    p.craft = this.course.craft;
    if (p.craft === 'wing') [p.dx, p.dy] = [0, -1];
    p.iframes = 0;
    p.meter = 100;
    refit(w, p, true);
    this.launch(w);
  }

  private launch(w: World) {
    w.wave = this.wave;
    if ('boss' in this.course) return startWave(w);
    for (const [kind, x, y, elite] of this.course.waves[this.wave]!) {
      spawnEnemy(w, kind, x, y, 0, elite);
      w.events.push({ e: 'warp', x, y });
    }
  }

  /** A kill scores 100–500. A timed defense keeps the chain alive.
   * The oxygen timer and the chain both keep moving between waves. */
  tick = (w: World, inputs: Map<number, PlayerInput[]>): void => {
    if (this.outcome) return;
    w.tick++;
    this.left--;
    if (this.chainLeft > 0 && --this.chainLeft === 0) this.chain = 0;
    const before = w.events.length;
    const living = w.enemies.filter(e => e.hp > 0);
    stepCombat(w, inputs);
    const c=this.course;
    if (!('boss' in c)) stepRescue(w);
    for (let i = before; i < w.events.length; ++i) {
      const e = w.events[i]!;
      if (e.e === 'rescued') this.saves = 1;
      if (e.e === 'parry' || e.e === 'evade') {
        this.defenses++;
        this.combat += 60;
        if (this.chain) this.chainLeft = CHAIN_TICKS;
      }
      if ('boss' in c) {
        if (e.e==='hit') this.combat+=Math.round(e.n*.15);
        continue;
      }
      if (e.e !== 'hit' || e.technique !== c.goal || this.skilled) continue;
      // The beam pulses every five ticks. Count hulls, not pulses.
      if (e.technique === 'strike' || e.technique === 'torpedo' || !this.tagged.has(e.id)) {
        this.hits++;
        this.tagged.add(e.id);
      }
    }
    for (const enemy of living) if (enemy.hp <= 0) {
      this.kills++;
      this.chainLeft = CHAIN_TICKS;
      this.longest = Math.max(++this.chain, this.longest);
      this.combat += 100 * Math.min(this.chain, 5);
    }
    const p = w.players[0]!;
    this.health=p.hp/p.d.maxHp;
    this.spared=w.sortie.choirSpared===true;
    if (!isStanding(p) || !p.hp) this.outcome = 'down';
    else if (this.breather) {
      if (!--this.breather) {
        this.wave++;
        this.launch(w);
      }
    } else if (!w.enemies.some(e => e.hp > 0)) {
      if ('boss' in c || this.wave + 1 === c.waves.length) {
        this.outcome = 'clear';
        this.condition = Math.round(500 * p.hp / p.d.maxHp);
        this.timeBonus = Math.floor(20 * this.left / TICK_RATE);
        if (!('boss' in c)) w.events.push({ e: 'victory' });
      } else {
        this.breather = 80;
        w.shots = [];
        w.hazards = [];
        p.stamina = p.d.maxStamina;
        p.hp = Math.min(p.d.maxHp, p.hp + Math.round(p.d.maxHp * .15));
        p.meter = 100;
      }
    }
    if (!this.outcome && this.left === 0) this.outcome = 'expired';
  };
}
