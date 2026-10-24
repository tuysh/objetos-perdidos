// La mesa de Sol (docs/diseno-loop.md, secciones 3, 11 y 12): entregar los objetos perdidos, la nota
// del día, el álbum de fragmentos y el bote del refugio. El teléfono y el interruptor de las luces
// también están sobre la mesa, pero son del refugio: los pone World, que es quien llama a esto.
import { solNoteFragmentId } from 'common/shared/Fragments';
import * as Sfx from 'common/shared/Sfx';
import { DayNight } from 'game/server/cycle/DayNight';
import { PlayerData } from 'game/server/run/PlayerData';
import { Run } from 'game/server/run/Run';
import type { RefugeWorld } from 'game/server/world/World';
import * as RefugeLook from 'game/shared/appearances/Refuge';
import * as Config from 'game/shared/Config';
import { Remotes } from 'game/shared/Remotes';
import { SystemLines } from 'game/shared/story/SystemLines';
import { WorldCopy } from 'game/shared/story/WorldCopy';
import { addLabel, addPrompt, onFloor } from './RefugeKit';

const Copy = WorldCopy.refuge;

// La nota de hábitos del modo difícil. HardServer la asigna; en normal no hay nada.
let noteProvider: (() => string | undefined) | undefined;

export function setNoteProvider(provider: () => string | undefined) {
  noteProvider = provider;
}

// Entregar a Sol todo lo que cargues (uno por uno, en orden). Cada entrega paga, deja una nota
// de Sol (fragmento nota_N, para todos) y avisa a quien escuche World.delivered.
function deliverAll(world: RefugeWorld, solTable: RefugeLook.SolTable, player: Player) {
  const profile = PlayerData.get(player);
  if (!profile) {
    return;
  }
  if (profile.carried.size() === 0) {
    Remotes.Notify.fireClient(player, Copy.deliverNothing);
    return;
  }
  for (const lostId of [...profile.carried]) {
    const reward = Run.returnReward();
    const deliveryNumber = Run.deliver(lostId);
    PlayerData.drop(player, lostId);
    if (deliveryNumber === undefined) {
      continue;
    }
    PlayerData.addMoney(player, reward);
    const itemName = Config.getLostItem(lostId)?.name ?? lostId;
    Remotes.Notify.fireAll(
      SystemLines.delivered(player.DisplayName, itemName, deliveryNumber, Config.LOST_ITEMS.size()),
    );
    Remotes.Notify.fireClient(player, SystemLines.deliverReward(reward));
    // La nota de Sol es historia: el modo difícil no la tiene
    if (Run.rules().storyOn) {
      Run.fragment(solNoteFragmentId(deliveryNumber));
      Remotes.SolNote.fireAll(deliveryNumber);
    }
    Sfx.at(solTable.anchor, 'ui.deliver', { volume: 1.2, maxDistance: 140 });
    world.delivered.fire(player, lostId, deliveryNumber);
  }
}

// La nota del día: brilla de día; al amanecer (desde el día 2) avisa que hay una nueva.
function buildNote(world: RefugeWorld, solTable: RefugeLook.SolTable, folder: Folder) {
  const note = new Instance('Part');
  note.Name = 'Nota';
  note.Anchored = true;
  note.Size = new Vector3(1, 0.05, 1.4);
  note.CFrame = solTable.note.mul(new CFrame(0, 0.03, 0)).mul(CFrame.Angles(0, math.rad(12), 0));
  note.Color = Color3.fromRGB(245, 245, 240);
  note.Material = Enum.Material.SmoothPlastic;
  note.Parent = folder;
  addPrompt(note, Copy.noteAction, (player) => {
    Remotes.OpenNote.fireClient(player, {
      day: DayNight.getDay(),
      delivered: Run.deliveredCount(),
      warm: Run.rules().storyOn ? Run.isVictim() : false,
      text: noteProvider?.(),
    });
    world.noteRead.fire(player);
  });

  const glow = new Instance('PointLight');
  glow.Color = Color3.fromRGB(255, 240, 200);
  glow.Range = 6;
  glow.Brightness = 0.6;
  glow.Enabled = false;
  glow.Parent = note;
  DayNight.dayStarted.connect(() => {
    glow.Enabled = true;
    if (DayNight.getDay() >= 2) {
      Remotes.Notify.fireAll(SystemLines.newNote);
    }
  });
  DayNight.nightStarted.connect(() => {
    glow.Enabled = false;
  });
}

// Bote del refugio: el dinero es de cada quien, pero aquí se dona para comprar partes (Shop lo usa
// primero). Un prompt por monto: el chico con E, el grande con R.
function buildPot(solTable: RefugeLook.SolTable, folder: Folder) {
  const pot = RefugeLook.pot(solTable.pot, folder);
  for (const amount of Config.REFUGE_POT_STEPS) {
    const key = amount === Config.REFUGE_POT_STEPS[0] ? Enum.KeyCode.E : Enum.KeyCode.R;
    addPrompt(
      pot,
      Copy.potAction(amount),
      (player) => {
        const profile = PlayerData.get(player);
        if (!profile || profile.money < amount) {
          Remotes.Notify.fireClient(player, Copy.potPoor);
          return;
        }
        PlayerData.addMoney(player, -amount);
        Run.addPot(amount);
        Sfx.at(pot, 'ui.coin', { volume: 0.8, maxDistance: 40 });
        Remotes.Notify.fireAll(Copy.potDonated(player.DisplayName, amount, Run.pot()));
      },
      key,
    );
  }
}

// Arma la mesa con todo lo de Sol y la devuelve (World la publica como World.solTable).
export function buildSolTable(world: RefugeWorld, folder: Folder): RefugeLook.SolTable {
  const solTable = RefugeLook.solTable(onFloor(7, 13), folder);
  addLabel(solTable.anchor, Copy.tableLabel, Color3.fromRGB(255, 200, 225));
  const deliverPrompt = addPrompt(solTable.anchor, Copy.deliverAction, (player) =>
    deliverAll(world, solTable, player),
  );
  // Modo difícil, Fase 2: Sol murió y no queda nada que entregar
  Run.changed.connect(() => {
    deliverPrompt.Enabled = !Run.isSurvival();
  });
  buildNote(world, solTable, folder);
  const album = RefugeLook.album(solTable.album, folder);
  addPrompt(album, Copy.albumAction, (player) => Remotes.OpenAlbum.fireClient(player));
  buildPot(solTable, folder);
  return solTable;
}
