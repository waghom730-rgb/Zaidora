import { expect, it } from 'vitest';
import { FIGHTERS, HEROES, OUTFIT_LOOKS, PLAIN_KAEN, PLAIN_YORU, withOutfit } from '../src/entities/fighterDefs';
import { FOES, foeDef } from '../src/road';

it('only Kaen and Yoru, in any outfit, wear the new costumes', () => {
  for (const f of Object.values(FIGHTERS)) expect(f.look.rival, f.id).toBe(true);
  for (const [outfit, o] of Object.entries(OUTFIT_LOOKS)) expect(withOutfit(FIGHTERS[o.fighter], outfit).look.rival, outfit).toBe(true);
  for (const f of Object.values(HEROES)) expect(f.look.rival, f.id).toBeUndefined();
  for (const f of FOES.values()) expect(foeDef(f).look.rival, f.id).toBeUndefined();
});

it('the costume changes nothing but the look', () => {
  for (const [now, plain] of [[FIGHTERS.kaen, PLAIN_KAEN], [FIGHTERS.yoru, PLAIN_YORU]] as const) expect({ ...now, look: 0 }).toEqual({ ...plain, look: 0 });
});
