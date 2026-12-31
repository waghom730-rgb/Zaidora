import Phaser from 'phaser';
import './styles/main.css';
import { GAME_HEIGHT, GAME_WIDTH } from './config';
import { AccountScene } from './scenes/AccountScene';
import { BootScene } from './scenes/BootScene';
import { CharacterSelectScene } from './scenes/CharacterSelectScene';
import { DojoScene } from './scenes/DojoScene';
import { EncounterScene } from './scenes/EncounterScene';
import { FightScene } from './scenes/FightScene';
import { HeroSelectScene } from './scenes/HeroSelectScene';
import { JourneyScene } from './scenes/JourneyScene';
import { WalkScene } from './scenes/WalkScene';
import { ChallengeScene } from './scenes/ChallengeScene';
import { MenuScene } from './scenes/MenuScene';
import { OnlineFightScene } from './scenes/OnlineFightScene';
import { OnlineResultScene } from './scenes/OnlineResultScene';
import { OnlineScene } from './scenes/OnlineScene';
import { OnlineVersusScene } from './scenes/OnlineVersusScene';
import { ProfileScene } from './scenes/ProfileScene';
import { ResultScene } from './scenes/ResultScene';
import { RoadScene } from './scenes/RoadScene';
import { TalesScene } from './scenes/TalesScene';
import { StoryScene } from './scenes/StoryScene';
import { VersusScene } from './scenes/VersusScene';
import { online } from './services/online';
import { profile } from './services/profile';
import { audio, sceneMusic } from './systems/AudioManager';
import { installPadMenus } from './systems/padKeys';
import { saveMuteSetting } from './ui/AudioPanel';
import { installTouchControls } from './ui/TouchControls';

const game = new Phaser.Game({
  type: Phaser.AUTO, // WebGL, with Canvas fallback
  parent: 'game',
  // HTML overlay for the login form (Phaser has no text input of its own).
  dom: { createContainer: true },
  width: GAME_WIDTH,
  height: GAME_HEIGHT,
  backgroundColor: '#07060c',
  scale: {
    mode: Phaser.Scale.FIT,
    autoCenter: Phaser.Scale.CENTER_BOTH,
  },
  render: {
    antialias: true,
    powerPreference: 'high-performance',
  },
  fps: { target: 60 },
  // All sound goes through our own AudioManager; Phaser's audio system isn't used.
  audio: { noAudio: true },
  scene: [BootScene, AccountScene, MenuScene, JourneyScene, ChallengeScene, WalkScene, CharacterSelectScene, VersusScene, FightScene, ResultScene, DojoScene, ProfileScene, HeroSelectScene, StoryScene, RoadScene, TalesScene, EncounterScene, OnlineScene, OnlineVersusScene, OnlineFightScene, OnlineResultScene],
});

// Audio: unlock on the first key/click, M mutes anywhere (saved with the account), quiet when hidden.
audio.install(saveMuteSetting);
// Each scene's music starts when the scene does; its fight sounds stop when it ends.
game.events.once(Phaser.Core.Events.READY, () => {
  for (const scene of game.scene.scenes) {
    scene.events.on(Phaser.Scenes.Events.CREATE, () => {
      const track = sceneMusic(scene.scene.key, scene.sys.settings.data);
      if (track !== undefined) audio.music(track);
    });
    scene.events.on(Phaser.Scenes.Events.SHUTDOWN, () => audio.sceneEnded());
  }
});

// When a phone turns, Phaser fits the picture to the old screen size, notes the new one, and then sees
// nothing left to do: the game would stay tiny. Fitting it again puts that right.
game.scale.on(Phaser.Scale.Events.RESIZE, () => {
  const { parentSize, displaySize } = game.scale;
  const fits = Math.min(parentSize.width, (parentSize.height * GAME_WIDTH) / GAME_HEIGHT);
  if (Math.abs(displaySize.width - fits) > 1) setTimeout(() => game.scale.refresh());
});

// The connection to the match server, in every scene: it notices silence and comes back by itself.
if (online) game.events.on(Phaser.Core.Events.PRE_STEP, () => online!.poll());

// A controller works the menus and the pause screen by standing in for keys.
installPadMenus(game);
// On a phone or tablet: a stick, attack buttons, and buttons for each screen.
installTouchControls(game);

// Open the game with ?perf in the address to measure this computer's speed.
if (new URLSearchParams(location.search).has('perf')) void import('./systems/PerfTest').then((m) => m.runPerfTest(game));

if (import.meta.env.DEV) {
  // Handy for poking at state from the browser console during development.
  Object.assign(window, { game, zaikora: { profile, audio, online } });
}
