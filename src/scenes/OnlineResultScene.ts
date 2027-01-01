import Phaser from 'phaser';
import { Arena } from '../arena/Arena';
import { DEPTH, GAME_HEIGHT, GAME_WIDTH } from '../config';
import type { MatchSummary } from '../online/protocol';
import { MODES, onlineDef } from '../online/rules';
import { online } from '../services/online';
import type { Side } from '../online/OnlineMatch';
import { faceCard } from '../render/faces';
import { burst, glowBehind, pop, shine, type Placed } from '../render/faceShow';
import { reducedEffects } from '../systems/effectsSetting';
import { audio } from '../systems/AudioManager';
import { onKeyPress } from '../systems/InputManager';
import { isTouch, type TouchKey, type TouchScene } from '../systems/touch';
import { ButtonGrid, type GridButton } from '../ui/ButtonGrid';
import { textStyle } from '../ui/textStyles';

const CX = GAME_WIDTH / 2;
const PLAIN = { italic: false, strokeRatio: 0.25 };
/** Keys still being pressed for the fight must not pick anything here. */
const DEAF_MS = 900;

/** How an online match went. Nothing here is saved, and nothing is earned. */
export class OnlineResultScene extends Phaser.Scene implements TouchScene {
  private s!: MatchSummary;
  private mine: Side = 0;
  private grid!: ButtonGrid;
  private note!: Phaser.GameObjects.Text;
  private shown = '';
  private since = 0;
  private leaving = false;

  constructor() {
    super('OnlineResultScene');
  }

  init(): void {
    this.shown = '';
    this.since = 0;
    this.leaving = false;
    this.s = online!.summary!;
    this.mine = online!.lockstep?.side ?? online!.side;
  }

  create(): void {
    const { s, mine } = this;
    if (!s) return void this.scene.start('OnlineScene');
    new Arena(this);
    this.add.rectangle(0, 0, GAME_WIDTH, GAME_HEIGHT, 0x07040f, 0.74).setOrigin(0).setDepth(DEPTH.dim);
    const text = (x: number, y: number, t: string, size: number, color = '#ffffff', style: object = PLAIN) => this.add.text(x, y, t, textStyle(size, color, style)).setOrigin(0.5).setAlign('center').setDepth(DEPTH.hud);

    const word = s.winner === null ? (s.by === 'draw' ? 'DRAW' : 'NO RESULT') : s.winner === mine ? 'VICTORY' : 'DEFEAT';
    text(CX, 64, word, 82, word === 'VICTORY' ? '#ffd23f' : word === 'DEFEAT' ? '#ff4d6d' : '#ffffff', {});
    text(CX, 122, this.how(), 20, '#ffe0b8');

    for (const side of [0, 1] as const) {
      const mid = CX + (side === 0 ? -380 : 380);
      const team = s.teams[side];
      text(mid, 172, `${s.names[side]}${side === mine ? '  ·  YOU' : ''}`, 26, side === mine ? '#ffd23f' : '#ffffff');
      team.forEach((id, i) => {
        const def = onlineDef(id);
        const x = mid + (i - (team.length - 1) / 2) * 120;
        const lost = s.winner !== null && s.winner !== side;
        const card = faceCard(this, def, x, 241, 92, { mood: lost ? 'hurt' : 'normal', dim: lost, flip: side === 1, depth: DEPTH.hud });
        const placed: Placed = { card, def, x, y: 241, size: 92, depth: DEPTH.hud };
        if (s.winner === side) {
          glowBehind(this, placed, 300 + i * 140);
          shine(this, placed, 1300 + i * 140);
          this.time.delayedCall(350 + i * 140, () => {
            pop(this, placed);
            burst(this, placed, true);
          });
        } else if (lost && !reducedEffects()) {
          // The beaten drop into place.
          for (const o of card) {
            const y = o.y;
            o.y = y - 46;
            this.tweens.add({ targets: o, y, delay: 200 + i * 120, duration: 520, ease: 'Bounce.easeOut' });
          }
        }
        text(x, 306, def.name, 17, def.uiColor);
      });
    }
    this.table(text);
    this.note = text(CX, 566, '', 19, '#cfc6e0');
    this.grid = new ButtonGrid(this, DEPTH.hud);
    onKeyPress(this, (e) => this.onKey(e));
    const off = online!.onChange(() => this.refresh());
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, off);
    this.refresh();
    this.cameras.main.fadeIn(350);
  }

  private how(): string {
    const { s } = this;
    const name = (side: Side): string => s.names[side];
    const minutes = `${Math.floor(s.seconds / 60)}:${String(s.seconds % 60).padStart(2, '0')}`;
    const why =
      s.forfeit !== null ? (s.by === 'left' ? `${name(s.forfeit)} left the match` : `${name(s.forfeit)} did not come back in time`)
      : s.by === 'interrupted' ? 'Both connections were lost'
      : s.by === 'mismatch' ? 'The two games no longer agreed, so nobody wins'
      : s.by === 'time' ? 'On time, by health left'
      : s.by === 'suddenDeath' ? 'In sudden death'
      : s.by === 'draw' ? 'Nobody came out ahead'
      : 'By knockout';
    return `${s.mode.toUpperCase()}  ·  ${why}  ·  ${minutes}`;
  }

  private table(text: (x: number, y: number, t: string, size: number, color?: string) => Phaser.GameObjects.Text): void {
    const { s } = this;
    const [a, b] = s.stats;
    const rows: Array<[string, number, number]> = [
      ...(MODES[s.mode].wins > 1 ? [['ROUNDS WON', s.rounds[0], s.rounds[1]] as [string, number, number]] : []),
      ['DAMAGE', a.damage, b.damage],
      ['HITS LANDED', a.hits, b.hits],
      ['LONGEST COMBO', a.maxCombo, b.maxCombo],
      ['BLOCKS', a.blocks, b.blocks],
      ['PARRIES', a.parries, b.parries],
      ...(MODES[s.mode].size > 1 ? [['SWAPS', a.swaps, b.swaps] as [string, number, number]] : []),
    ];
    const g = this.add.graphics().setDepth(DEPTH.hud - 1);
    g.fillStyle(0x0c0a12, 0.85).fillRoundedRect(CX - 250, 334, 500, 204, 14);
    rows.forEach(([label, x, y], i) => {
      const at = 354 + i * 28;
      text(CX, at, label, 16, '#cfc6e0');
      text(CX - 180, at, String(x), 20, x > y ? '#ffd23f' : '#ffffff');
      text(CX + 180, at, String(y), 20, y > x ? '#ffd23f' : '#ffffff');
    });
  }

  private refresh(): void {
    if (this.leaving) return;
    const { room } = online!;
    // Both want to go on, or the one who made the room chose another mode.
    if (room && room.state !== 'RESULTS') return this.go('OnlineScene');
    const foe = room?.players[room.you === 0 ? 1 : 0] ?? null;
    const me = room?.players[room.you];
    const now = JSON.stringify([!!room, foe?.again, foe?.connected, me?.again, isTouch()]);
    if (now === this.shown) return;
    this.shown = now;
    this.note.setText(!room ? 'The room is closed' : !foe ? 'The other player has left' : !foe.connected ? `${foe.name} lost the connection` : foe.again ? `${foe.name} wants to fight again` : me?.again ? `Waiting for ${foe.name}…` : 'New teams can be chosen before a rematch');
    const buttons: GridButton[] = [];
    if (room && foe) buttons.push({ x: 0, y: 636, w: 290, h: 72, label: me?.again ? 'WAITING…' : 'REMATCH', size: 28, main: true, off: me?.again, onPick: () => this.act(online!.rematch) });
    if (room?.you === 0) buttons.push({ x: 0, y: 636, w: 290, h: 72, label: foe ? 'CHANGE MODE' : 'KEEP THE ROOM', size: 22, onPick: () => this.act(online!.back) });
    buttons.push({ x: 0, y: 636, w: 290, h: 72, label: room ? 'LEAVE' : 'BACK', size: 22, onPick: () => this.leave() });
    buttons.forEach((b, i) => (b.x = CX + (i - (buttons.length - 1) / 2) * 316));
    this.grid.set(buttons);
  }

  update(_time: number, delta: number): void {
    this.since += delta;
  }

  private act(what: () => void): void {
    if (this.since < DEAF_MS) return;
    audio.play('confirm');
    what();
  }

  private leave(): void {
    if (this.since < DEAF_MS || this.leaving) return;
    audio.play('back');
    this.leaving = true;
    online!.leave();
    this.scene.start('OnlineScene');
  }

  private go(scene: string): void {
    this.leaving = true;
    this.scene.start(scene);
  }

  touchKeys(): TouchKey[] {
    return [];
  }

  private onKey(e: KeyboardEvent): void {
    audio.unlock();
    if (e.repeat || this.leaving || this.since < DEAF_MS) return;
    if (e.code === 'Escape') return this.leave();
    // Only Enter picks: Space and J are for fighting.
    if (e.code !== 'Space' && e.code !== 'KeyJ') this.grid.key(e.code);
  }
}
