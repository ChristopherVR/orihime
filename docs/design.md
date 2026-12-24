# Silk: design

**Pitch.** Two to four sewing-box heroes fight oversized haberdashery in a lost 1930s cartoon. Bosses are learned the Souls way; the thread between players is what makes it a co-op game rather than a game with extra players.

The original reference was a post on r/aigamedev that could not be opened from the build environment, so this design follows the brief instead: top-down action RPG, co-op first, Cuphead-era look, soulslike bosses, TypeScript in the browser, online and couch.

## Pillars

1. **Together or not at all.** Every system asks what it does with two players. Loot is shared, revives are risky, the best openings need a partner.
2. **Fair and fierce.** Every attack is telegraphed by a drawing. Attacks commit you. Death costs something you can win back.
3. **It moves like a cartoon.** Readable silhouettes, bounce, squash and stretch. Style never hides a hitbox.

## Combat

- Stamina gates attacks, rolls and parries. Any stamina lets you act; emptying it delays recovery.
- Roll has invulnerable frames. Pink attacks and pins can be parried for meter and boss poise damage.
- Breaking poise staggers a boss for a big damage window.
- **Thread**: two players holding Thread pull a taut line. Bosses caught on it lose poise and slow down; a boss that rolls into it is floored outright.
- Downed players crawl until revived or until they unravel. A full party wipe returns to the lamp and drops everyone's buttons where they fell.
- Bosses gain health, poise and tempo per extra player.

## RPG layer

Buttons are both currency and experience. Rest at a lamp to heal, refill oil, respawn lint and spend buttons on Vigor (health), Grit (stamina) or Edge (damage). Characters are saved in the browser, per hero.

## In the build now

Two heroes, one mob, one two-phase boss with seven attacks, the lamp room and arena, levelling, corpse runs, a harder repeat of the boss after each win, online rooms, up to four players, synthesised sound.

## Next, in suggested order

1. Play it with a second person and tune feel: roll distance, hit pause, boss tempo.
2. A co-op attack that needs answering: the Baron pins one player to the floor and a partner must pull the needle.
3. Second mob (ranged) and a second boss, which will show what the boss code should share.
4. Loot: thread colours and needles with trade-offs, dropped per player.
5. A world map linking zones, with zones moved from code to data files.
6. Recorded music and hand-drawn sheets for the heroes.
7. Hosting, reconnect after a dropped connection, and saves on the server. Until then saves can be edited by their owner.
