import { expect, test } from 'vitest';
import { startChapter } from '../src/client/chapter.ts';
import { mergeCampaign } from '../src/client/save.ts';
import { cleanCampaign } from '../src/net/protocol.ts';
import { FIRST, STAGES, type StageId } from '../src/sim/stages.ts';
import type { World } from '../src/sim/types.ts';
import { act, createWorld } from '../src/sim/world.ts';
import { edit } from '../src/story/edit.ts';
import { ENTRANCES, ENTRANCE_IDS } from '../src/story/entrances.ts';
import { filmAct, unlockedReels } from '../src/story/films.ts';
import { SIGNAL } from '../src/story/passage.ts';
import { recording } from '../src/story/records.ts';
import { sceneOf } from '../src/story/scenes.ts';
import { party, run } from './helpers.ts';

function extract(w: World) {
  const stage = STAGES[w.stage];
  const exit = stage.exits.find(x => x.secret === undefined)!;
  w.done = (1 << stage.rooms.length) - 1;
  w.complete = true;
  if (stage.recovery) w.recovery = stage.recovery.ticks + stage.recovery.approach;
  for (const p of w.players) Object.assign(p, { x: exit.x, y: exit.y });
  run(w, 1);
}

function advance(w: World) {
  for (const p of w.players) act(w, p.id, {a:'ready', scene:w.scene!.id, order:'surge'});
  run(w, 1);
}

for (const id of ENTRANCE_IDS) {
  const cue = ENTRANCES[id];
  const prior: StageId[] = id === 'actTwo' ? [...FIRST] : [...FIRST, 'moon', 'jupiter'];
  const finished = [...prior, cue.from];
  const outro = STAGES[cue.from].outro!;

  test(cue.from + ' keeps its ending, crew vote and the full next opening in order', () => {
    const {w, ps} = party(cue.from, ['kaito','juno'], {done:prior});
    extract(w);
    expect(w.scene).toMatchObject({id:outro, queue:['rollCall',id], next:'orihime'});
    expect(w.campaign.pendingAct).toBe(id);
    expect(unlockedReels(w.campaign)).not.toContain(id);
    const interrupted = createWorld(15,cleanCampaign(w.campaign));
    expect(interrupted.scene).toMatchObject({id:outro, queue:[id]});
    expect(interrupted.campaign.records).toEqual({[cue.from]:expect.objectContaining({clears:1})});
    advance(w);
    expect(w.scene?.id).toBe('rollCall');
    advance(w);
    expect(w.campaign.order).toBe('surge');
    expect(w.scene).toMatchObject({id, ready:[], queue:[], t:0});
    act(w, ps[0]!.id, {a:'ready', scene:id});
    act(w, ps[1]!.id, {a:'ready', scene:'rollCall'});
    run(w, 1);
    expect(w.scene?.ready).toEqual([ps[0]!.id]);
    advance(w);
    expect(w.scene).toBeNull();
    expect(w.stage).toBe('orihime');
    expect(w.campaign.pendingAct).toBeUndefined();
    expect(w.campaign.seen).toEqual([outro,'rollCall',id]);
    expect(w.campaign.order).toBe('surge');
    expect(unlockedReels(w.campaign).filter(f=>f===id)).toHaveLength(1);
    expect(createWorld(1,cleanCampaign(w.campaign)).scene).toBeNull();
  });

  test(id + ' resumes only during an unfinished handoff, including for guests', () => {
    const log = cleanCampaign({done:finished, seen:[outro], pendingAct:id, order:'salvo'});
    const resumed = createWorld(15,log);
    expect(resumed.scene).toMatchObject({id, next:'orihime', t:0});
    expect(resumed.campaign.order).toBe('salvo');
    for (const done of [prior, [...finished, cue.act.missions[0]]]) {
      expect(cleanCampaign({...log,done}).pendingAct).toBeUndefined();
    }
    expect(cleanCampaign({...log,pendingAct:'saturn'}).pendingAct).toBeUndefined();
    const before = cleanCampaign({done:prior});
    const guest = mergeCampaign(before,log);
    expect(guest.pendingAct).toBe(id);
    expect(mergeCampaign(guest,before).pendingAct).toBe(id);
    const after = cleanCampaign({done:finished, seen:[outro,id]});
    expect(mergeCampaign(guest,after).pendingAct).toBeUndefined();
    expect(mergeCampaign(after,log).pendingAct).toBeUndefined();
  });

  test(cue.from + ' legacy logs and second visits unlock the reel without replaying it', () => {
    const log = cleanCampaign({done:finished,seen:[outro]});
    expect(unlockedReels(log)).toContain(id);
    expect(log.seen).toEqual([outro]);
    expect(createWorld(15,log).scene).toBeNull();
    const {w} = party(cue.from, ['mira'], log);
    extract(w);
    expect(w.scene?.queue).toEqual(['rollCall']);
    expect(w.campaign.pendingAct).toBeUndefined();
    const freshLoop = party(cue.from, ['mira'], {done:prior, seen:[outro,id], loop:1}).w;
    extract(freshLoop);
    expect(freshLoop.scene?.queue).toEqual(['rollCall',id]);
  });

  test(id + ' opens its own act with two shots and a complete instrumental cue', () => {
    const film = sceneOf(id);
    const {starts,cues,effects,total} = edit(id);
    expect(filmAct(id)).toBe(cue.act);
    expect(starts).toEqual([0,cue.cut]);
    expect(cues).toEqual([]);
    expect(film.segue).toBe(STAGES.orihime.music);
    expect(total).toBe(cue.end);
    expect(recording(film.music)).toMatchObject({seconds:Math.round(total),sleeve:'films/'+id});
    expect(cue.accent - cue.cut).toBeGreaterThan(4);
    expect(cue.release - cue.accent).toBeGreaterThan(4);
    expect(cue.end - cue.release).toBeGreaterThan(2);
    if (id === 'actThree') {
      const knocks = effects.filter(e => e.name === 'rap' || e.name === 'reply_rap');
      expect(knocks.map(e=>e.from)).toEqual([SIGNAL.ember-SIGNAL.lead, SIGNAL.ember+SIGNAL.gap-SIGNAL.lead]);
    }
  });
}

test('standalone Nightforge and the actual end of the voyage have no next-act opening', () => {
  const {w} = party('nightforge',['kaito'],{done:[...FIRST,'moon','jupiter']});
  startChapter(w,'duel');
  extract(w);
  expect(w.scene?.queue).toEqual(['rollCall']);
  expect(w.campaign.pendingAct).toBeUndefined();
  const end = party('gate',['kaito']).w;
  extract(end);
  expect(end.scene?.queue).toEqual(['crossing','afterglow','rollCall']);
  expect(end.campaign.pendingAct).toBeUndefined();
});
