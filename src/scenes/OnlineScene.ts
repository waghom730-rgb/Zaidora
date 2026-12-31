import Phaser from 'phaser';
import { Arena } from '../arena/Arena';
import { DEPTH, GAME_HEIGHT, GAME_WIDTH, GROUND_Y } from '../config';
import { MOVES } from '../combat/moves';
import { sideOfSeat, type Seat } from '../online/OnlineMatch';
import { sendInvite, takeInvite } from '../services/invite';
import { online, playerName } from '../services/online';
import { CODE_LENGTH, CODE_LETTERS, type PlayerView, type RoomView } from '../online/protocol';
import { MODES, MODE_IDS, ONLINE_FIGHTERS, kitOf, onlineDef, type OnlineFighterId } from '../online/rules';
import { ART_RES, headKey } from '../render/CharacterArt';
import { audio } from '../systems/AudioManager';
import { keyFor } from '../systems/bindings';
import { onKeyPress } from '../systems/InputManager';
import { isTouch, type TouchKey, type TouchScene } from '../systems/touch';
import { ButtonGrid, type GridButton } from '../ui/ButtonGrid';
import { textStyle } from '../ui/textStyles';
import { Showcase } from './showcase';

const CX = GAME_WIDTH / 2;
const PLAIN = { italic: false, strokeRatio: 0.25 };
/** Five fighters side by side. */
const COL = 226;
const colX = (i: number): number => CX + (i - 2) * COL;

type Page = 'home' | 'join' | 'leave';

/** Everything before an online match: making or joining a room, the mode, the teams, and both agreeing to it. */
export class OnlineScene extends Phaser.Scene implements TouchScene {
  private page: Page = 'home';
  private code = '';
  /** The team so far, in fighting order. */
  private picks: OnlineFighterId[] = [];
  private grid!: ButtonGrid;
  private shown = '';
  private things: Phaser.GameObjects.GameObject[] = [];
  private figures!: Showcase;
  private shadows!: Phaser.GameObjects.Graphics;
  private pings: Phaser.GameObjects.Text | null = null;
  private seenFocus = -1;
  private about: Phaser.GameObjects.Text | null = null;
  private noted: Phaser.GameObjects.Text | null = null;
  private going = false;
  /** Goes back to the match this tab was in before the page was loaded again. */
  private returning = false;

  constructor() {
    super('OnlineScene');
  }

  init(): void {
    this.page = 'home';
    this.code = '';
    this.picks = [];
    this.shown = '';
    this.things = [];
    this.pings = this.about = this.noted = null;
    this.going = false;
    this.returning = false;
  }

  create(): void {
    new Arena(this);
    this.add.rectangle(0, 0, GAME_WIDTH, GAME_HEIGHT, 0x07040f, 0.68).setOrigin(0).setDepth(DEPTH.dim);
    this.shadows = this.add.graphics().setDepth(DEPTH.shadow);
    this.figures = new Showcase(this, this.shadows);
    ONLINE_FIGHTERS.forEach((id, i) => this.figures.add(onlineDef(id), colX(i), 1, 1.05, DEPTH.fighter));
    this.showFigures(false);
    this.grid = new ButtonGrid(this, DEPTH.hud);
    onKeyPress(this, (e) => this.onKey(e));
    const off = online!.onChange(() => this.refresh());
    audio.typing = () => this.stage === 'join';
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      off();
      audio.typing = () => false;
    });
    const invite = takeInvite();
    if (invite) {
      // If it can't be joined, the code stays on the screen together with the reason.
      this.page = 'join';
      this.code = invite;
      online!.join(playerName(), invite);
    } else if (online!.canResume) {
      this.returning = true;
      online!.comeBack();
    }
    this.refresh();
    this.cameras.main.fadeIn(300);
  }

  update(_time: number, delta: number): void {
    const team = this.stage === 'teams';
    if (team) this.figures.update(delta);
    this.showPings();
    if (team && this.about && this.grid.focused !== this.seenFocus) this.describe();
  }

  /** What is on the screen. */
  private get stage(): 'home' | 'join' | 'busy' | 'waiting' | 'mode' | 'teams' | 'ready' | 'leave' {
    const { room, link } = online!;
    if (this.page === 'leave') return 'leave';
    if (link === 'connecting' || link === 'lost') return 'busy';
    if (!room) return this.page === 'join' ? 'join' : 'home';
    switch (room.state) {
      case 'TEAM_SELECT':
        return 'teams';
      case 'READY_CHECK':
        return 'ready';
      case 'CONNECTED':
      case 'MODE_SELECT':
        return 'mode';
      case 'CREATED':
      case 'WAITING':
        return 'waiting';
      default:
        return 'busy';
    }
  }

  private refresh(): void {
    if (this.going) return;
    const c = online!;
    if (c.lockstep && c.match !== 'none' && c.match !== 'over') return this.go(c.match === 'loading' && c.lockstep.have === 0 && !this.returning && !c.again ? 'OnlineVersusScene' : 'OnlineFightScene');
    if (c.match === 'over' && c.summary) return this.go('OnlineResultScene');
    const mine = c.room?.players[c.seat];
    // A new choice of teams starts empty, or with the one the server already has.
    if (c.room?.state !== 'TEAM_SELECT') this.picks = mine?.team ? [...mine.team] : [];
    const now = JSON.stringify([this.stage, c.link, c.error, c.room && { ...c.room, players: c.room.players.map((p) => p && { ...p, ping: 0 }) }, this.code, this.picks, isTouch()]);
    if (now === this.shown) return;
    this.shown = now;
    this.build();
  }

  // ------------------------------------------------------------------ the pages

  private text(x: number, y: number, s: string, size: number, color = '#ffffff', plain = true): Phaser.GameObjects.Text {
    const t = this.add.text(x, y, s, textStyle(size, color, plain ? PLAIN : {})).setOrigin(0.5).setAlign('center').setDepth(DEPTH.hud);
    this.things.push(t);
    return t;
  }

  private build(): void {
    for (const t of this.things) t.destroy();
    this.things = [];
    this.pings = this.about = this.noted = null;
    this.seenFocus = -1;
    const { stage } = this;
    this.showFigures(stage === 'teams');
    const { room, error } = online!;
    switch (stage) {
      case 'home':
        this.home();
        break;
      case 'join':
        this.join();
        break;
      case 'busy':
        this.title(this.returning ? 'BACK TO YOUR MATCH' : 'ONLINE');
        this.text(CX, 330, online!.link === 'lost' ? 'The connection was lost. Trying again…' : 'Connecting…', 28);
        this.grid.set([{ x: CX, y: 470, w: 260, h: 64, label: 'CANCEL', onPick: () => this.leaveRoom() }]);
        break;
      case 'waiting':
        this.waiting(room!);
        break;
      case 'mode':
        this.mode(room!);
        break;
      case 'teams':
        this.teams(room!);
        break;
      case 'ready':
        this.ready(room!);
        break;
      case 'leave':
        this.title('LEAVE THE ROOM?');
        this.text(CX, 300, room && room.you === room.host ? (room.players.length > 2 && room.players.filter(Boolean).length > 1 ? 'The others keep the room without you.' : 'You made this room. It closes for both of you.') : 'You can come back with the same code while the room is open.', 22);
        this.grid.set([
          { x: CX - 160, y: 430, w: 290, h: 70, label: 'STAY', main: true, onPick: () => this.turn('home') },
          { x: CX + 160, y: 430, w: 290, h: 70, label: 'LEAVE', onPick: () => this.leaveRoom() },
        ]);
        break;
    }
    if (error && stage !== 'busy' && stage !== 'leave') this.text(CX, stage === 'teams' ? 664 : 600, error.message, stage === 'teams' ? 17 : 21, '#ff9a8a');
    if (!isTouch()) this.text(CX, 706, stage === 'join' ? 'Type the code      ARROWS  choose      ENTER  confirm      ESC  back' : 'ARROWS / WASD  choose      ENTER  confirm      ESC  back', 14, '#cfc6e0');
  }

  private title(s: string, y = 90): void {
    this.text(CX, y, s, 52, '#ffd23f', false);
  }

  private home(): void {
    this.title('ONLINE', 130);
    this.text(CX, 196, 'Play with friends: one against one, tag teams, or four people two against two.', 20, '#ffe0b8');
    this.text(CX, 236, `You play as ${playerName()}. Online matches change nothing in your story, level or coins.`, 17, '#cfc6e0');
    this.grid.set([
      { x: CX, y: 330, w: 460, h: 86, label: 'MAKE A ROOM', size: 34, main: true, onPick: () => this.ask(() => online!.create(playerName())) },
      { x: CX, y: 434, w: 460, h: 76, label: 'ENTER A CODE', size: 28, onPick: () => this.turn('join') },
      { x: CX, y: 526, w: 260, h: 60, label: 'BACK', size: 22, onPick: () => this.toMenu() },
    ]);
  }

  private join(): void {
    this.title('ENTER THE ROOM CODE', 66);
    const box = this.add.graphics().setDepth(DEPTH.hud);
    this.things.push(box);
    for (let i = 0; i < CODE_LENGTH; i++) {
      const x = CX + (i - (CODE_LENGTH - 1) / 2) * 84;
      box.fillStyle(0x0c0a12, 0.92).fillRoundedRect(x - 36, 118, 72, 84, 12);
      box.lineStyle(3, i === this.code.length ? 0xffd23f : 0xc8b6ff, i === this.code.length ? 1 : 0.5).strokeRoundedRect(x - 36, 118, 72, 84, 12);
      if (this.code[i]) this.text(x, 160, this.code[i], 50, '#ffffff');
    }
    const keys: GridButton[] = [...CODE_LETTERS].map((l, i) => ({
      x: CX + ((i % 9) - 4) * 96, y: 262 + Math.floor(i / 9) * 82, w: 86, h: 72, label: l, size: 32, onPick: () => this.type(l),
    }));
    keys.push({ x: CX + 3.5 * 96, y: 262 + 2 * 82, w: 182, h: 72, label: 'DELETE', size: 22, onPick: () => this.type(null) });
    const full = this.code.length === CODE_LENGTH;
    keys.push({ x: CX - 160, y: 530, w: 290, h: 72, label: 'JOIN', size: 30, main: true, off: !full, onPick: () => this.ask(() => online!.join(playerName(), this.code)) });
    keys.push({ x: CX + 160, y: 530, w: 290, h: 72, label: 'BACK', size: 24, onPick: () => this.turn('home') });
    this.grid.set(keys, full ? keys.length - 2 : undefined);
  }

  private type(letter: string | null): void {
    if (letter === null) this.code = this.code.slice(0, -1);
    else if (this.code.length < CODE_LENGTH) this.code += letter;
    else return;
    online!.clearError();
    audio.play('select');
    this.refresh();
  }

  private waiting(room: RoomView): void {
    this.title('YOUR ROOM', 110);
    this.text(CX, 180, 'Send a friend the invitation, or tell them this code', 22, '#ffe0b8');
    const g = this.add.graphics().setDepth(DEPTH.hud - 1);
    g.fillStyle(0x0c0a12, 0.92).fillRoundedRect(CX - 260, 216, 520, 130, 18).lineStyle(3, 0xffd23f, 0.9).strokeRoundedRect(CX - 260, 216, 520, 130, 18);
    this.things.push(g);
    this.text(CX, 282, [...room.code].join(' '), 84, '#ffd23f');
    const four = room.players.length === 4;
    this.text(CX, 368, four ? 'Waiting for three friends…' : 'Waiting for the other player…', 22);
    this.text(CX, 618, 'An unused room closes after ten minutes', 15, '#cfc6e0');
    const places = (n: number, x: number): GridButton => ({
      x, y: 412, w: 224, h: 46, label: `${n} PLAYERS`, size: 19, on: four === (n === 4),
      onPick: () => this.send(() => online!.setMode(n === 4 ? '4p' : '1v1')),
    });
    this.grid.set([
      { x: CX, y: 484, w: 460, h: 76, label: four ? 'INVITE FRIENDS' : 'INVITE A FRIEND', size: 30, main: true, onPick: () => this.invite(room.code) },
      { x: CX - 118, y: 572, w: 224, h: 60, label: 'COPY THE CODE', size: 19, onPick: () => this.copy(room.code) },
      { x: CX + 118, y: 572, w: 224, h: 60, label: 'LEAVE', size: 19, onPick: () => this.turn('leave') },
      places(2, CX - 118),
      places(4, CX + 118),
    ]);
  }

  private invite(code: string): void {
    audio.play('confirm');
    void sendInvite(code, isTouch()).then((r) => {
      if (r === 'shared') this.note('Sent. Stay here or come back: the room waits for you', true);
      if (r === 'copied') this.note('Link copied. Paste it to your friend', true);
      if (r === 'failed') this.note('This browser does not allow it. Tell your friend the code', false);
    });
  }

  private copy(code: string): void {
    audio.play('confirm');
    if (!navigator.clipboard) return this.note('This browser does not allow copying', false);
    navigator.clipboard.writeText(code).then(() => this.note('Code copied', true), () => this.note('This browser does not allow copying', false));
  }

  /** One line under the buttons of the waiting room. */
  private note(s: string, ok: boolean): void {
    if (!this.sys.isActive() || (this.stage !== 'waiting' && this.stage !== 'mode')) return;
    this.noted?.destroy();
    this.noted = this.text(CX, 654, s, 18, ok ? '#7dffb0' : '#ff9a8a');
  }

  /** Four places: each side's two under each other. */
  private fourSlots(room: RoomView, y: number, line: (p: PlayerView, i: number) => string): void {
    const g = this.add.graphics().setDepth(DEPTH.hud - 1);
    this.things.push(g);
    room.players.forEach((p, i) => {
      const x = CX + (sideOfSeat(i as Seat) === 0 ? -290 : 290);
      const at = y + (i < 2 ? -31 : 31);
      const me = i === room.you;
      g.fillStyle(0x0c0a12, 0.88).fillRoundedRect(x - 260, at - 27, 520, 54, 12);
      g.lineStyle(2, p?.connected === false ? 0xff5a4a : me ? 0xffd23f : 0xc8b6ff, p ? 0.85 : 0.35).strokeRoundedRect(x - 260, at - 27, 520, 54, 12);
      this.text(x - 240, at, p ? `${p.name}${me ? '  ·  YOU' : ''}` : 'FREE PLACE', 21, me ? '#ffd23f' : p ? '#ffffff' : '#9a90b0').setOrigin(0, 0.5);
      if (p) this.text(x + 240, at, p.connected ? line(p, i) : 'Lost the connection', 14, p.connected ? '#cfc6e0' : '#ff9a8a').setOrigin(1, 0.5);
    });
    this.text(CX, y - 14, 'VS', 26, '#ffd23f', false);
    this.pings = this.text(CX, y + 22, '', 13, '#9fd8ff');
  }

  /** Both places, side by side: who is there, and how good the connection is. */
  private slots(room: RoomView, y: number, line: (p: PlayerView, i: number) => string): void {
    if (room.players.length === 4) return this.fourSlots(room, y, line);
    const g = this.add.graphics().setDepth(DEPTH.hud - 1);
    this.things.push(g);
    room.players.forEach((p, i) => {
      const x = CX + (i === 0 ? -290 : 290);
      const me = i === room.you;
      g.fillStyle(0x0c0a12, 0.88).fillRoundedRect(x - 260, y - 46, 520, 92, 14);
      g.lineStyle(2, p?.connected === false ? 0xff5a4a : me ? 0xffd23f : 0xc8b6ff, 0.85).strokeRoundedRect(x - 260, y - 46, 520, 92, 14);
      this.text(x, y - 18, p ? `${p.name}${me ? '  ·  YOU' : ''}` : 'EMPTY', 26, me ? '#ffd23f' : '#ffffff');
      this.text(x, y + 20, p ? (p.connected ? line(p, i) : 'Lost the connection. Their place is kept for a moment') : '', 16, p?.connected === false ? '#ff9a8a' : '#cfc6e0');
    });
    this.pings = this.text(CX, y, '', 14, '#9fd8ff');
  }

  private showPings(): void {
    const { ping, room } = online!;
    this.pings?.setText(room && ping !== null ? `${ping} ms` : '');
  }

  private mode(room: RoomView): void {
    const host = room.you === room.host;
    const four = room.players.length === 4;
    const here = room.players.filter(Boolean).length;
    const full = here === room.players.length;
    this.title(`ROOM ${room.code}`, 66);
    this.slots(room, 160, (_, i) => (i === room.host ? (four ? 'Runs the room' : 'Made the room and chooses the mode') : 'Joined'));
    this.text(CX, 252, host ? 'Choose the mode' : `${room.players[room.host]?.name ?? 'The other player'} chooses the mode`, 22, '#ffe0b8');
    const modes: GridButton[] = MODE_IDS.map((m, i) => ({
      x: CX + (i - 1.5) * 288, y: 336, w: 272, h: 100, label: MODES[m].name, size: MODES[m].size > 1 ? 30 : 40, on: room.mode === m, off: room.mode !== m && (!host || here > MODES[m].people),
      onPick: () => {
        if (!host) return audio.play('denied');
        audio.play('select');
        online!.setMode(m);
      },
    }));
    this.text(CX, 420, MODES[room.mode].about, 20);
    if (four) this.text(CX, 450, full ? 'The two on the left play together, against the two on the right' : `${here} of 4 are here. Invite the others`, 17, '#ffe0b8');
    this.grid.set([
      ...modes,
      { x: CX - 160, y: 520, w: 290, h: 72, label: !host ? 'WAITING…' : !four ? 'CHOOSE TEAMS' : full ? 'CHOOSE FIGHTERS' : `${here} OF 4 ARE HERE`, size: 24, main: host, off: !host || !full, onPick: () => this.send(online!.next) },
      ...(four && !full ? [{ x: CX - (host ? 160 : 0), y: 604, w: 290, h: 60, label: 'INVITE FRIENDS', size: 20, main: true, onPick: () => this.invite(room.code) }] : []),
      ...(four && host ? [{ x: CX + (full ? 0 : 160), y: 604, w: 290, h: 60, label: 'CHANGE PARTNERS', size: 20, onPick: () => this.send(online!.partners) }] : []),
      { x: CX + 160, y: 520, w: 290, h: 72, label: 'LEAVE', size: 22, onPick: () => this.turn('leave') },
    ]);
  }

  private showFigures(on: boolean): void {
    for (const r of this.figures.rigs) r.setAlpha(on ? 1 : 0);
    if (!on) this.shadows.clear();
  }

  private teams(room: RoomView): void {
    const { size } = MODES[room.mode];
    const me = room.players[room.you]!;
    const others = room.players.filter((_, i) => i !== room.you);
    const foe = others[0];
    const four = room.players.length === 4;
    const { picks } = this;
    this.title(size === 1 ? 'CHOOSE YOUR FIGHTER' : `CHOOSE YOUR TEAM OF ${size}`, 48);
    const theirs = four ? `${room.players.filter((p) => p?.locked).length} of 4 have chosen. You all may choose the same` : !foe ? 'The other player left' : !foe.connected ? `${foe.name} lost the connection` : foe.locked ? `${foe.name} has chosen` : `${foe.name} is choosing…`;
    this.text(CX, 94, me.locked ? `${size > 1 ? 'Your team is' : 'You are'} set.  ${theirs}` : `${size > 1 ? 'The first one starts, then this is the order they come in.  ' : ''}${theirs}`, 18, '#ffe0b8');
    this.about = this.text(CX, 172, '', 17, '#ffffff').setLineSpacing(5);
    ONLINE_FIGHTERS.forEach((id, i) => {
      const def = onlineDef(id);
      const at = picks.indexOf(id);
      this.figures.rigs[i].setDimmed(at < 0 && (me.locked || picks.length === size));
      this.text(colX(i), 276, def.name, 30, def.uiColor, false);
      this.text(colX(i), 304, def.style.toUpperCase(), 13);
      if (at >= 0) this.text(colX(i) + 82, 276, String(at + 1), 34, '#ffd23f', false);
    });
    const cards: GridButton[] = ONLINE_FIGHTERS.map((id, i) => ({
      x: colX(i), y: GROUND_Y - 24, w: COL - 26, h: 40, size: 17, on: picks.includes(id),
      label: me.locked ? (picks.includes(id) ? 'IN YOUR TEAM' : '—') : picks.includes(id) ? 'REMOVE' : 'CHOOSE',
      off: me.locked || (!picks.includes(id) && picks.length === size), onPick: () => this.toggle(id, size),
    }));
    const done = picks.length === size;
    this.grid.set([
      ...cards,
      me.locked
        ? { x: CX - 140, y: 667, w: 260, h: 44, label: 'CHANGE', size: 20, onPick: () => this.send(online!.unlock) }
        : { x: CX - 140, y: 667, w: 260, h: 44, label: done ? 'CONFIRM' : `${picks.length} OF ${size}`, size: 20, main: done, off: !done, onPick: () => this.confirm() },
      room.you === room.host
        ? { x: CX + 140, y: 667, w: 260, h: 44, label: 'CHANGE MODE', size: 18, onPick: () => this.send(online!.back) }
        : { x: CX + 140, y: 667, w: 260, h: 44, label: 'LEAVE', size: 18, onPick: () => this.turn('leave') },
    ], done && !me.locked ? cards.length : this.grid.labels.length === cards.length + 2 ? Math.min(this.grid.focused, cards.length) : 0);
    this.describe();
  }

  private toggle(id: OnlineFighterId, size: number): void {
    const at = this.picks.indexOf(id);
    if (at >= 0) this.picks.splice(at, 1);
    else if (this.picks.length < size) this.picks.push(id);
    const f = this.figures.fighters[ONLINE_FIGHTERS.indexOf(id)];
    f.setState(at >= 0 ? 'idle' : 'intro');
    this.time.delayedCall(1100, () => f.state === 'intro' && f.setState('idle'));
    audio.play('select');
    online!.clearError();
    this.refresh();
  }

  private confirm(): void {
    audio.play('confirm');
    online!.chooseTeam(this.picks);
  }

  /** What the fighter under the cursor can do. */
  private describe(): void {
    this.seenFocus = this.grid.focused;
    const id = ONLINE_FIGHTERS[Math.min(this.seenFocus, ONLINE_FIGHTERS.length - 1)];
    const def = onlineDef(id);
    const kit = kitOf(id);
    const moves = [`Special: ${def.specialName}`, def.ultimate && `Ultimate: ${MOVES[def.ultimate].name}`].filter(Boolean).join('      ');
    this.about?.setText([`${def.name}:  ${def.blurb.join('  ·  ')}`, moves, kit ? kit.map((a) => a.name).join('  ·  ') : 'No abilities or style changes: strong basics and a cheap special'].join('\n'));
  }

  private ready(room: RoomView): void {
    const me = room.players[room.you]!;
    this.title(`${MODES[room.mode].name}  ·  ALL SET?`, 66);
    this.slots(room, 156, (p) => (p.ready ? 'READY' : 'Not ready yet'));
    const four = room.players.length === 4;
    room.players.forEach((p, seat) => {
      const team = p?.team ?? [];
      const side = sideOfSeat(seat as Seat);
      const mid = CX + (side === 0 ? -1 : 1) * (four ? 410 - (seat >> 1) * 230 : 290);
      team.forEach((id, i) => {
        const x = mid + (i - (team.length - 1) / 2) * 168;
        const def = onlineDef(id);
        this.things.push(this.add.image(x, 300, headKey(def.artKey ?? def.id, 'normal')).setScale(1.9 / ART_RES).setFlipX(side === 1).setDepth(DEPTH.hud));
        this.text(x, 384, `${team.length > 1 ? `${i + 1}  ` : ''}${def.name}`, 24, def.uiColor, false);
        if (four) this.text(x, 410, p!.name, 15, seat === room.you ? '#ffd23f' : '#cfc6e0');
      });
    });
    this.text(CX, 300, 'VS', 54, '#ffd23f', false);
    this.text(CX, 440, MODES[room.mode].about, 19);
    const swap = four ? `You can't hurt your partner. ${isTouch() ? 'The turn button' : keyFor('swap')} turns you to the other opponent. ` : room.mode === '1v1' ? '' : `${keyFor('swap')} swaps. Whoever waits slowly gets back half of what they lost. `;
    this.text(CX, 470, `${swap}If time runs out, the most health left wins.`, 17, '#cfc6e0');
    this.grid.set([
      { x: CX - 160, y: 540, w: 290, h: 74, label: me.ready ? 'WAITING…' : 'READY', size: 28, main: true, off: me.ready, onPick: () => this.send(() => online!.ready()) },
      { x: CX + 160, y: 540, w: 290, h: 74, label: size1(room) ? 'CHANGE FIGHTER' : 'CHANGE TEAM', size: 20, onPick: () => this.send(online!.unlock) },
    ]);
  }

  // ------------------------------------------------------------------ going places

  private send(what: () => void): void {
    audio.play('confirm');
    online!.clearError();
    what();
  }

  private ask(what: () => void): void {
    audio.play('confirm');
    what();
    this.refresh();
  }

  private turn(page: Page): void {
    audio.play(page === 'home' ? 'back' : 'confirm');
    this.page = page;
    online!.clearError();
    this.refresh();
  }

  private leaveRoom(): void {
    audio.play('back');
    this.page = 'home';
    this.returning = false;
    online!.leave();
    this.refresh();
  }

  private toMenu(): void {
    if (this.going) return;
    this.going = true;
    audio.play('back');
    this.cameras.main.fadeOut(250, 0, 0, 0);
    this.cameras.main.once(Phaser.Cameras.Scene2D.Events.FADE_OUT_COMPLETE, () => this.scene.start('MenuScene'));
  }

  private go(scene: string): void {
    this.going = true;
    this.scene.start(scene);
  }

  touchKeys(): TouchKey[] {
    return [];
  }

  private onKey(e: KeyboardEvent): void {
    audio.unlock();
    if (this.going) return;
    const { stage } = this;
    if (stage === 'join') {
      if (e.code === 'Backspace') return this.type(null);
      const l = e.key.length === 1 ? e.key.toUpperCase() : '';
      if (l && !e.ctrlKey && !e.metaKey && CODE_LETTERS.includes(l)) return this.type(l);
    }
    if (e.code !== 'Escape') return void (!e.repeat || e.code.startsWith('Arrow') ? this.grid.key(e.code, stage === 'join') : false);
    if (stage === 'home') return this.toMenu();
    if (stage === 'busy') return this.leaveRoom();
    this.turn(stage === 'join' || stage === 'leave' ? 'home' : 'leave');
  }
}

const size1 = (room: RoomView): boolean => MODES[room.mode].size === 1;
