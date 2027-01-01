import { describe, expect, it } from 'vitest';
import { KITS } from '../src/combat/abilities';
import { MOVES } from '../src/combat/moves';
import { WEAPON_MOVES } from '../src/combat/weapons';
import { PAINTED_PLACES } from '../src/arena/painted';
import { AETHERA } from '../src/systems/audio/aethera';
import { AMBIENCE, aroundOf } from '../src/systems/audio/ambience';
import { REGIONS } from '../src/road';
import { PLACES } from '../src/road/places';
import { FIGHTERS } from '../src/entities/fighterDefs';
import { DEFAULT_SETTINGS, VoiceGate, parseSettings, sceneMusic, volumeToGain } from '../src/systems/AudioManager';
import { LATE, SPECIAL_THEMES, STEPS_PER_BAR, SequenceCursor, TRACKS, themeSeconds, chordNotes, stepSeconds, type Track } from '../src/systems/audio/music';
import { CORE_SFX, ECHO_SFX, SFX, SFX_NAMES, abilitySfx, busOf, fightSfx, footSfx, guardSfx, hurtSfx, impactSfx, priorityOf, swingRate, swingSfx, throwSfx, wrestles } from '../src/systems/audio/sfx';
import { noteToMidi } from '../src/systems/audio/synth';

const ROAD_FOES = REGIONS.flatMap((r) => [...r.masters, r.boss]);

describe('audio settings', () => {
  it('falls back to the defaults when nothing (or garbage) is saved', () => {
    expect(parseSettings(null)).toEqual(DEFAULT_SETTINGS);
    expect(parseSettings('{not json')).toEqual(DEFAULT_SETTINGS);
    expect(parseSettings('"a string"')).toEqual(DEFAULT_SETTINGS);
  });

  it('keeps valid values, clamps out-of-range ones and ignores the wrong types', () => {
    expect(parseSettings(JSON.stringify({ master: 0.5, music: 0, sfx: 1, muted: true }))).toEqual({ master: 0.5, music: 0, sfx: 1, voice: 1, ambience: DEFAULT_SETTINGS.ambience, muted: true });
    const s = parseSettings(JSON.stringify({ master: 7, music: -1, sfx: 'loud', muted: 'yes' }));
    expect(s).toEqual({ master: 1, music: 0, sfx: DEFAULT_SETTINGS.sfx, voice: DEFAULT_SETTINGS.voice, ambience: DEFAULT_SETTINGS.ambience, muted: false });
  });

  it('maps slider positions to gain on a squared curve', () => {
    expect(volumeToGain(0)).toBe(0);
    expect(volumeToGain(1)).toBe(1);
    expect(volumeToGain(0.5)).toBeCloseTo(0.25);
    for (let v = 0.1; v <= 1; v += 0.1) expect(volumeToGain(v)).toBeGreaterThan(volumeToGain(v - 0.1));
  });
});

describe('duplicate protection', () => {
  it('drops a repeat of the same sound inside its minimum gap, and allows it after', () => {
    const g = new VoiceGate();
    expect(g.admit('punchLight', 1, 0.2, 30, 4)).toBe(true);
    expect(g.admit('punchLight', 1.01, 0.2, 30, 4)).toBe(false);
    expect(g.admit('kickLight', 1.01, 0.2, 30, 4)).toBe(true);
    expect(g.admit('punchLight', 1.04, 0.2, 30, 4)).toBe(true);
  });

  it('caps copies of one sound while they play, and frees them when they end', () => {
    const g = new VoiceGate();
    expect(g.admit('ko', 0, 2, 0, 1)).toBe(true);
    expect(g.admit('ko', 1, 2, 0, 1)).toBe(false);
    expect(g.admit('ko', 2.5, 2, 0, 1)).toBe(true);
  });

  it('caps the total number of voices', () => {
    const g = new VoiceGate(4);
    for (let i = 0; i < 4; i++) expect(g.admit(`s${i}`, 0, 1, 0, 9)).toBe(true);
    expect(g.admit('s9', 0, 1, 0, 9)).toBe(false);
    expect(g.active).toBe(4);
    g.clear();
    expect(g.admit('s9', 0, 1, 0, 9)).toBe(true);
  });
});

describe('importance', () => {
  it('stops a footstep to make room for a K.O., and never the other way round', () => {
    const stopped: number[] = [];
    const g = new VoiceGate(3, (id) => stopped.push(id));
    g.admit('hit', 0, 1, 0, 9, 1);
    g.admit('step', 0, 1, 0, 9, 0);
    const step = g.id;
    g.admit('hit2', 0, 1, 0, 9, 1);
    expect(g.admit('land', 0.1, 1, 0, 9, 0)).toBe(false);
    expect(stopped).toEqual([]);
    expect(g.admit('ko', 0.1, 1, 0, 9, 2)).toBe(true);
    expect(stopped).toEqual([step]);
    expect(g.active).toBe(3);
  });

  it('ranks what decides a fight above blows, and blows above feet', () => {
    for (const n of ['ko', 'parry', 'guardBreak', 'ultImpact'] as const) expect(priorityOf(n), n).toBe(2);
    for (const n of ['punchHeavy', 'block', 'throwSlam'] as const) expect(priorityOf(n), n).toBe(1);
    for (const n of ['step', 'land', 'punchSwing'] as const) expect(priorityOf(n), n).toBe(0);
  });
});

describe('what a fight needs', () => {
  const who = (id: string, kit: readonly { id: string }[] = [], armed: unknown = null, style = '', artKey?: string) => ({ def: { id, style, artKey }, kit, armed });

  it('has every ability, throw, landing and ultimate of the heroes in it', () => {
    for (const hero of ['kai', 'mira', 'ren'] as const) {
      const ready = new Set([...CORE_SFX, ...fightSfx([who(hero), who('kaen')])]);
      for (const a of KITS[hero]) {
        for (const n of [abilitySfx(a.id), throwSfx(a.id), impactSfx(a.move, a.move.heavy, true), swingSfx(a.move)]) if (n) expect(ready.has(n), `${hero} ${a.id} ${n}`).toBe(true);
      }
    }
    // A master who fights with a hero's abilities.
    expect(fightSfx([who('road', KITS.ren)])).toContain('ultNorth');
    expect(fightSfx([who('kaen'), who('yoru')])).toEqual(['hitKaen', 'hitYoru']);
    // A master who only has Kaen's build has none of his fire, and a wrestler has the sounds of the belt.
    expect(fightSfx([who('kaen', [], null, 'MUAY THAI', 'road:thailand')])).toEqual([]);
    expect(fightSfx([who('kaen', [], null, 'BÖKH', 'road:mongolia')])).toEqual(['gripCloth', 'slamHeavy']);
  });

  it('knows every wrestler on the road by the name of their art', () => {
    const arts = ROAD_FOES.map((f) => f.art);
    for (const art of ['BÖKH', 'KURASH', 'YAĞLI GÜREŞ', 'SCHWINGEN', 'SAMBO', 'CHIDAOBA', 'GLÍMA', 'CATCH WRESTLING', 'LUCHA LIBRE', 'LAAMB', 'PANKRATION', 'VARZESH-E BASTANI']) {
      expect(arts, art).toContain(art);
      expect(wrestles(who('kaen', [], null, art)), art).toBe(true);
    }
    expect(wrestles(who('kaen', [], null, 'MUAY THAI'))).toBe(false);
  });

  it('does not keep the echoes ready in every fight', () => {
    expect(ECHO_SFX.length).toBe(5);
    for (const n of ECHO_SFX) expect(CORE_SFX).not.toContain(n);
  });

  it('has the swords in a weapon duel', () => {
    const ready = new Set(fightSfx([who('kai', [], {}), who('india', [], {})]));
    for (const m of Object.values(WEAPON_MOVES)) for (const n of [swingSfx(m), impactSfx(m, m.heavy, false)]) expect(ready.has(n), `${m.id} ${n}`).toBe(true);
  });
});

describe('who and what is heard', () => {
  it('gives every build its own voice', () => {
    const voices = ['kaen', 'yoru', 'kai', 'mira', 'ren', 'masterKarate', 'stranger'].map(hurtSfx);
    expect(new Set(voices).size).toBe(7);
    for (const v of voices) expect(busOf(v)).toBe('voice');
  });

  it('keeps Shadow Dash for the one who dashes through shadow', () => {
    expect(Object.values(MOVES).filter((m) => swingSfx(m) === 'dash').map((m) => m.id)).toEqual(['shadowDash']);
  });

  it('no longer has one sound for too many attacks', () => {
    const count = new Map<string, number>();
    for (const m of [...Object.values(MOVES), ...Object.values(WEAPON_MOVES)]) count.set(swingSfx(m), (count.get(swingSfx(m)) ?? 0) + 1);
    // The ultimates are among the heavy swings; their pictures have sounds of their own.
    expect(Math.max(...count.values())).toBeLessThanOrEqual(9);
  });

  it('tells a heavy blow on the guard from a light one, and a shield that strikes from one that holds', () => {
    expect(guardSfx(MOVES.jab, false)).toBe('block');
    expect(guardSfx(MOVES.roundhouse, false)).toBe('guardHeavy');
    expect(guardSfx(MOVES.fireball, true)).toBe('shotBlock');
    expect(guardSfx(WEAPON_MOVES.vpBash, false)).toBe('shieldBlock');
    expect(impactSfx(WEAPON_MOVES.vpBash, false, false)).toBe('bashHit');
    expect(impactSfx(WEAPON_MOVES.vpAgni, true, false)).toBe('agniHit');
  });

  it('makes a quick cut sound higher than a slow one', () => {
    expect(swingRate(WEAPON_MOVES.vpCrescent)).toBeGreaterThan(swingRate(WEAPON_MOVES.vpRising));
    expect(swingRate(WEAPON_MOVES.vpTurning)).toBeGreaterThan(swingRate(WEAPON_MOVES.vpFalling));
    expect(swingRate(MOVES.jab)).toBe(1);
  });

  it('has a footstep for every floor there is', () => {
    for (const p of Object.values(PLACES)) expect(SFX_NAMES, p.floor.kind).toContain(footSfx(p.floor.kind));
  });
});

describe('the places', () => {
  it('every painted arena has something around it, and nothing else is listed', () => {
    // Aethera's pictures join the list when its chapter does.
    expect(Object.keys(AMBIENCE).sort()).toEqual(PAINTED_PLACES.filter((p) => !(p in AETHERA)).sort());
    for (const p of PAINTED_PLACES) expect(aroundOf(p), p).not.toBeNull();
    expect(aroundOf('nowhere')).toBeNull();
  });

  it('no two of them are the same', () => {
    const all = Object.values({ ...AMBIENCE, ...AETHERA });
    expect(new Set(all.map((a) => JSON.stringify([a.beds, a.now.map(([n]) => n)]))).size).toBe(all.length);
  });

  it('an instrument is heard only where its own martial art is', () => {
    const home = { berimbau: ['roda'], zarb: ['road:iran'], sarama: ['road:thailand'], sabar: ['road:senegal'], davul: ['road:turkey'], doli: ['road:georgia'], kalangu: ['road:nigeria'], kendang: ['road:indonesia'], gendang: ['road:malaysia'], hsaing: ['road:myanmar'], alphorn: ['road:switzerland'] };
    for (const [name, where] of Object.entries(home)) {
      expect(Object.entries({ ...AMBIENCE, ...AETHERA }).filter(([, a]) => a.now.some(([n]) => n === name)).map(([id]) => id), name).toEqual(where);
    }
  });

  it('leaves room to breathe between one thing and the next', () => {
    for (const [id, a] of Object.entries({ ...AMBIENCE, ...AETHERA })) {
      expect(a.beds.length, id).toBeGreaterThan(0);
      expect(a.beds.length, id).toBeLessThanOrEqual(3);
      for (const [n, least, most] of a.now) {
        expect(most, `${id} ${n}`).toBeGreaterThan(least);
        expect(least, `${id} ${n}`).toBeGreaterThanOrEqual(3);
      }
    }
  });
});

describe('scene music', () => {
  it('gives every scene the right track', () => {
    for (const s of ['AccountScene', 'MenuScene', 'DojoScene', 'ProfileScene']) expect(sceneMusic(s)).toBe('menu');
    expect(sceneMusic('CharacterSelectScene')).toBe('select');
    expect(sceneMusic('VersusScene')).toBeNull();
    expect(sceneMusic('FightScene')).toBe('battle');
    expect(sceneMusic('FightScene', { road: 'japan' })).toBe('battle');
    expect(sceneMusic('FightScene', { road: 'sovereign' })).toBe('commander');
    for (const road of ['veyr', 'veyrUnbroken']) expect(sceneMusic('FightScene', { road })).toBe('guardian');
    expect(sceneMusic('ResultScene', { outcome: 'win' })).toBe('victory');
    expect(sceneMusic('ResultScene', { outcome: 'lose' })).toBe('defeat');
    expect(sceneMusic('ResultScene', { outcome: 'draw' })).toBe('menu');
    expect(sceneMusic('BootScene')).toBeUndefined();
  });
});

describe('music', () => {
  it('reads note and chord names', () => {
    expect(noteToMidi('D4')).toBe(62);
    expect(noteToMidi('Bb3')).toBe(58);
    expect(noteToMidi('F#5')).toBe(78);
    expect(() => noteToMidi('H2')).toThrow();
    expect(chordNotes('Dm', 4)).toEqual([62, 65, 69]);
    expect(chordNotes('Bb', 4)).toEqual([58, 62, 65]); // rooted above F: one octave down
    expect(chordNotes('A5', 2, false)).toEqual([45, 52, 57]);
  });

  const RANGE: Record<string, [number, number]> = { flute: [60, 84], koto: [48, 90], bass: [28, 60], pad: [45, 72] };
  const sections = (t: Track) => [t.intro, t.loop].filter((s) => s !== undefined);

  for (const track of Object.values(TRACKS)) {
    describe(`"${track.title}" (${track.name})`, () => {
      const events = sections(track).flatMap((s) => s.events);

      it('stays in its key, and its melodies stay in their scale', () => {
        const outOfKey = events.flatMap((e) => e.notes.filter((n) => !track.scale.includes(n % 12)).map((n) => `${e.inst}@${e.step}:${n}`));
        expect(outOfKey).toEqual([]);
        const outOfScale = events.filter((e) => e.lead).flatMap((e) => e.notes.filter((n) => !track.lead.includes(n % 12)).map((n) => `${e.inst}@${e.step}:${n}`));
        expect(outOfScale).toEqual([]);
      });

      it('keeps every instrument in a playable range', () => {
        const outOfRange = events.flatMap((e) => {
          const r = RANGE[e.inst];
          return r ? e.notes.filter((n) => n < r[0] || n > r[1]).map((n) => `${e.inst}:${n}`) : [];
        });
        expect(outOfRange).toEqual([]);
      });

      it('fits its events inside whole bars, in time order', () => {
        for (const s of sections(track)) {
          expect(s.events.length).toBeGreaterThan(0);
          for (let i = 0; i < s.events.length; i++) {
            const e = s.events[i];
            expect(e.step).toBeGreaterThanOrEqual(0);
            expect(e.step).toBeLessThan(s.bars * STEPS_PER_BAR);
            expect(e.len).toBeGreaterThan(0);
            expect(e.vel).toBeGreaterThan(0);
            expect(e.vel).toBeLessThanOrEqual(1);
            if (i) expect(e.step).toBeGreaterThanOrEqual(s.events[i - 1].step);
          }
        }
      });

      it('loops for long enough not to feel repetitive', () => {
        const loopSeconds = track.loop.bars * STEPS_PER_BAR * stepSeconds(track.bpm);
        expect(loopSeconds).toBeGreaterThanOrEqual(13);
        expect(loopSeconds).toBeLessThanOrEqual(60);
        expect(new Set(events.map((e) => e.inst)).size).toBeGreaterThanOrEqual(3);
      });
    });
  }

  it("the guardian's music is whole at every step of the fight, and each step adds to it", () => {
    const { events } = TRACKS.guardian.loop;
    const heard = [0, 1, 2, 3].map((n) => events.filter((e) => (e.layer ?? 0) <= n));
    expect(new Set(heard[0].map((e) => e.inst)).size).toBeGreaterThanOrEqual(3);
    for (const n of [1, 2, 3]) expect(heard[n].length, `${n}`).toBeGreaterThan(heard[n - 1].length + 60);
    // The theme of the echoes, A D E, is what it opens with.
    expect(TRACKS.guardian.intro!.events.filter((e) => e.lead).slice(0, 3).map((e) => e.notes[0] % 12)).toEqual([9, 2, 4]);
    for (const t of Object.values(TRACKS)) if (t.name !== 'guardian') expect(sections(t).flatMap((s) => s.events).every((e) => !e.layer), t.name).toBe(true);
  });

  it('the battle theme is the fastest, the defeat theme the slowest', () => {
    const bpms = Object.values(TRACKS).map((t) => t.bpm);
    expect(TRACKS.battle.bpm).toBe(Math.max(...bpms));
    expect(TRACKS.defeat.bpm).toBe(Math.min(...bpms));
  });
});

describe('special-move themes', () => {
  for (const theme of Object.values(SPECIAL_THEMES)) {
    it(`"${theme.title}" fits over the battle theme and lands its big chord as the move fires`, () => {
      expect(theme.bpm).toBe(TRACKS.battle.bpm);
      const { events } = theme.loop;
      const bad = events.flatMap((e) => e.notes.filter((n) => !(e.lead ? theme.lead : TRACKS.battle.scale).includes(n % 12)).map((n) => `${e.inst}@${e.step}:${n}`));
      expect(bad).toEqual([]);
      expect(themeSeconds(theme)).toBeLessThan(4);
      const first = events.find((e) => e.inst === 'brass');
      const lands = (first?.step ?? 0) * stepSeconds(theme.bpm);
      const fires = MOVES[FIGHTERS[theme.name].special].startup / 60;
      expect(Math.abs(lands - fires)).toBeLessThan(0.05);
    });
  }
});

describe('music sequencing', () => {
  const track = TRACKS.battle;
  const step = stepSeconds(track.bpm);
  const introLen = (track.intro?.bars ?? 0) * STEPS_PER_BAR * step;
  const loopLen = track.loop.bars * STEPS_PER_BAR * step;

  /** Every event start from t0 up to `until`, worked out directly. */
  function expected(t0: number, until: number): number[] {
    const out = (track.intro?.events ?? []).map((e) => t0 + e.step * step);
    for (let k = 0; t0 + introLen + k * loopLen < until; k++) {
      for (const e of track.loop.events) out.push(t0 + introLen + k * loopLen + e.step * step);
    }
    return out.filter((t) => t < until);
  }

  it('plays the intro once, then the loop, with no gaps or repeats however irregular the ticks are', () => {
    const cursor = new SequenceCursor(track, 1);
    const got: number[] = [];
    let seed = 7;
    const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
    // 100 s of ticks every 5–60 ms, each scheduling 0.2 s ahead (as the live player does).
    for (let now = 1; now < 101; now += 0.005 + rnd() * 0.055) for (const s of cursor.take(now + 0.2, now)) got.push(s.time);
    const until = got[got.length - 1] + 1e-9;
    const want = expected(1, until);
    expect(got.length).toBe(want.length);
    got.forEach((t, i) => expect(t).toBeCloseTo(want[i], 9));
    expect(cursor.loops).toBe(Math.floor((until - 1 - introLen) / loopLen));
  });

  it('after a stall, drops what it missed instead of playing it all at once', () => {
    const cursor = new SequenceCursor(track, 0);
    cursor.take(1, 0);
    // The main thread froze for 30 s; the audio clock kept going.
    const now = 31;
    const due = cursor.take(now + 0.2, now);
    expect(due.length).toBeGreaterThan(0);
    for (const s of due) {
      expect(s.time).toBeGreaterThanOrEqual(now - LATE);
      expect(s.time).toBeLessThan(now + 0.2);
    }
    expect(cursor.loops).toBe(Math.floor((now - introLen) / loopLen));
  });
});

describe('sound effects', () => {
  it('every effect has a usable recipe', () => {
    expect(SFX_NAMES.length).toBeGreaterThanOrEqual(34);
    for (const name of SFX_NAMES) {
      const s = SFX[name];
      expect(s.dur, name).toBeGreaterThan(0);
      expect(s.level, name).toBeGreaterThan(0);
      expect(s.level, name).toBeLessThanOrEqual(1);
      expect(s.variants, name).toBeGreaterThanOrEqual(1);
      expect(s.max, name).toBeGreaterThanOrEqual(1);
      expect(typeof s.render).toBe('function');
    }
  });

  it('replaces every placeholder sound', () => {
    // Placeholder name → what plays now.
    const replaced: Record<string, string> = {
      whoosh: 'punchSwing',
      hitLight: 'punchLight',
      hitHeavy: 'punchHeavy',
      block: 'block',
      jump: 'jump',
      land: 'land',
      thud: 'thud',
      ko: 'ko',
      select: 'select',
      confirm: 'confirm',
      round: 'round',
      count: 'count',
      fight: 'fight',
      powerup: 'powerup',
      fireball: 'fireball',
      dash: 'dash',
      step: 'step',
      parry: 'parry',
      counter: 'counter',
      denied: 'denied',
    };
    expect(Object.keys(replaced)).toHaveLength(20);
    for (const now of Object.values(replaced)) expect(SFX_NAMES).toContain(now);
  });

  it('gives each move the swing and impact for its limb and weight', () => {
    expect(swingSfx(MOVES.jab)).toBe('punchSwing');
    expect(swingSfx(MOVES.frontKick)).toBe('kickSwing');
    expect(swingSfx(MOVES.roundhouse)).toBe('heavySwing');
    expect(swingSfx(MOVES.shadowDash)).toBe('dash');
    expect(impactSfx(MOVES.jab, false, false)).toBe('punchLight');
    expect(impactSfx(MOVES.cross, true, false)).toBe('punchHeavy');
    expect(impactSfx(MOVES.airKick, false, false)).toBe('kickLight');
    expect(impactSfx(MOVES.roundhouse, true, false)).toBe('kickHeavy');
    expect(impactSfx(MOVES.fireball, true, true)).toBe('fireballImpact');
    expect(hurtSfx('kaen')).toBe('hurtKaen');
    expect(hurtSfx('yoru')).toBe('hurtYoru');
    for (const m of Object.values(MOVES)) {
      expect(SFX_NAMES).toContain(swingSfx(m));
      expect(SFX_NAMES).toContain(impactSfx(m, m.heavy, false));
    }
  });
});
