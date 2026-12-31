import Phaser from 'phaser';
import { loadArenas } from '../arena/Arena';
import { ARENAS } from '../arena/arenas';
import { DEPTH, GAME_HEIGHT, GAME_WIDTH, GROUND_Y } from '../config';
import { seatsOf, sideOfSeat, type Seat, type Side } from '../online/OnlineMatch';
import { MODES, arenaOf, onlineDef } from '../online/rules';
import { online } from '../services/online';
import { audio } from '../systems/AudioManager';
import { textStyle } from '../ui/textStyles';
import { Showcase } from './showcase';

const CX = GAME_WIDTH / 2;
/** Long enough to read who is fighting. */
const HOLD_MS = 2600;

/** Both teams before an online match, while the arena is loaded. The fight is built next, and starts once both are there. */
export class OnlineVersusScene extends Phaser.Scene {
  private showcase!: Showcase;
  private elapsed = 0;
  private leaving = false;
  private status: Phaser.GameObjects.Text[] = [];

  constructor() {
    super('OnlineVersusScene');
  }

  init(): void {
    this.elapsed = 0;
    this.leaving = false;
    this.status = [];
  }

  preload(): void {
    const ls = online?.lockstep;
    if (ls) loadArenas(this, arenaOf(ls.setup.seed));
  }

  create(): void {
    const ls = online?.lockstep;
    if (!ls) return void this.scene.start('OnlineScene');
    const { setup } = ls;
    const mine = sideOfSeat(ls.seat);
    this.add.rectangle(0, 0, GAME_WIDTH, GAME_HEIGHT, 0x07040f).setOrigin(0).setDepth(DEPTH.bg);
    this.showcase = new Showcase(this, this.add.graphics().setDepth(DEPTH.shadow));
    for (const side of [0, 1] as const) this.buildSide(side, side === mine);
    const vs = this.add.text(CX, 330, 'VS', textStyle(150, '#ffd23f', { strokeRatio: 0.1 })).setOrigin(0.5).setDepth(DEPTH.hud + 1).setScale(3).setAlpha(0);
    this.tweens.add({ targets: vs, scale: 1, alpha: 1, delay: 350, duration: 240, ease: 'Back.easeOut', onComplete: () => audio.play('vs') });
    const line = `${MODES[setup.mode].name}  ·  ${ARENAS[arenaOf(setup.seed)].name.toUpperCase()}  ·  ${MODES[setup.mode].about}`;
    this.add.rectangle(0, GAME_HEIGHT - 40, GAME_WIDTH, 40, 0x000000, 0.85).setOrigin(0).setDepth(DEPTH.hud);
    this.add.text(CX, GAME_HEIGHT - 20, line, textStyle(16, '#ffcf9a', { italic: false, strokeRatio: 0.2 })).setOrigin(0.5).setDepth(DEPTH.hud + 1);
    this.cameras.main.fadeIn(250);
  }

  /** The people on a side. */
  private people(side: Side): Seat[] {
    return seatsOf(online!.names.length).filter((s) => sideOfSeat(s) === side);
  }

  private buildSide(side: Side, mine: boolean): void {
    const people = this.people(side);
    const four = people.length > 1;
    const team = online!.lockstep!.setup.teams[side];
    const left = side === 0;
    const mid = CX + (left ? -330 : 330);
    const lead = onlineDef(team[0]);
    const g = this.add.graphics().setDepth(DEPTH.bg + 1);
    const lean = 60;
    g.fillStyle(lead.ghostColor, 0.26).fillPoints(left ? [{ x: 0, y: 0 }, { x: CX + lean - 5, y: 0 }, { x: CX - lean - 5, y: GAME_HEIGHT }, { x: 0, y: GAME_HEIGHT }] : [{ x: GAME_WIDTH, y: 0 }, { x: CX + lean + 5, y: 0 }, { x: CX - lean + 5, y: GAME_HEIGHT }, { x: GAME_WIDTH, y: GAME_HEIGHT }], true);
    // The first fighter stands nearest the middle.
    const gap = team.length === 3 ? 170 : 220;
    team.forEach((id, i) => {
      const x = mid + (left ? -1 : 1) * (i - (team.length - 1) / 2) * gap;
      const def = onlineDef(id);
      const { fighter } = this.showcase.add(def, x, left ? 1 : -1, team.length === 1 ? 1.6 : i === 0 || four ? 1.25 : 1.08, i === 0 ? DEPTH.fighterFront : DEPTH.fighter);
      if (i === 0 || four) fighter.setState('intro');
      this.add.text(x, GROUND_Y + 24, `${team.length > 1 && !four ? `${i + 1}  ` : ''}${def.name}${four ? `  ·  ${online!.names[people[i]]}` : ''}`, textStyle(four ? 18 : 22, def.uiColor)).setOrigin(0.5).setDepth(DEPTH.hud);
    });
    const [x, o] = left ? [56, 0] : [GAME_WIDTH - 56, 1];
    this.add.text(x, 36, people.map((s) => online!.names[s]).join(' & '), textStyle(four ? 34 : 46, mine ? '#ffd23f' : '#ffffff')).setOrigin(o, 0).setDepth(DEPTH.hud);
    this.status.push(this.add.text(x, 98, '', textStyle(18, '#cfc6e0', { italic: false, strokeRatio: 0.25 })).setOrigin(o, 0).setDepth(DEPTH.hud));
  }

  update(_time: number, delta: number): void {
    if (this.leaving || !this.showcase) return;
    this.elapsed += delta;
    this.showcase.update(delta);
    const c = online!;
    this.status.forEach((t, s) => t.setText(this.people(s as Side).every((p) => c.loaded[p] || c.gone[p]) ? 'READY' : s === c.side && !c.loaded[c.seat] ? 'Loading the arena…' : 'Loading…'));
    // The room closed, or the match ended before it began.
    const gone = !c.lockstep || c.match === 'over';
    if (!gone && this.elapsed < HOLD_MS) return;
    this.leaving = true;
    this.scene.start(gone ? (c.summary ? 'OnlineResultScene' : 'OnlineScene') : 'OnlineFightScene');
  }
}
