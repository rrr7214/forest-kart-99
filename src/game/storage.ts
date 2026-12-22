import { CcClass, ControlScheme, PlayerSlot, StorageData, TrackBestRecord } from '../types';

const STORAGE_KEY = 'forest_kart_99_save_v1';

const DEFAULT_PLAYERS: PlayerSlot[] = [
  {
    id: 'slot_1',
    name: 'PLAYER 1',
    characterId: 'blue_cat',
    ccClass: '80cc',
    wins: 0,
    bestLaps: {},
  },
];

function createDefaultStorage(): StorageData {
  return {
    players: [...DEFAULT_PLAYERS],
    selectedPlayerId: 'slot_1',
    trackBests: {},
    controlScheme: 'keyboard',
    muted: false,
    timeAttackLaps: 10,
  };
}

export function loadStorage(): StorageData {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return createDefaultStorage();
    const parsed = JSON.parse(raw) as Partial<StorageData>;
    const players = Array.isArray(parsed.players) && parsed.players.length > 0
      ? parsed.players.slice(0, 8)
      : [...DEFAULT_PLAYERS];
    const selectedPlayerId = players.some((p) => p.id === parsed.selectedPlayerId)
      ? (parsed.selectedPlayerId as string)
      : players[0].id;
    return {
      players,
      selectedPlayerId,
      trackBests: parsed.trackBests ?? {},
      controlScheme: parsed.controlScheme === 'mouse' ? 'mouse' : 'keyboard',
      muted: Boolean(parsed.muted),
      timeAttackLaps: parsed.timeAttackLaps === 5 ? 5 : 10,
    };
  } catch {
    return createDefaultStorage();
  }
}

export function saveStorage(data: StorageData): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
  } catch {
    // Ignore storage quota errors
  }
}

export function getSelectedPlayer(data: StorageData): PlayerSlot {
  return data.players.find((p) => p.id === data.selectedPlayerId) ?? data.players[0];
}

export function createPlayerSlot(
  data: StorageData,
  name: string,
  characterId: string,
  ccClass: CcClass,
): PlayerSlot | null {
  if (data.players.length >= 8) return null;
  const trimmed = name.trim().slice(0, 10) || `RACER ${data.players.length + 1}`;
  const slot: PlayerSlot = {
    id: `slot_${Date.now()}_${Math.floor(Math.random() * 1000)}`,
    name: trimmed,
    characterId,
    ccClass,
    wins: 0,
    bestLaps: {},
  };
  data.players.push(slot);
  data.selectedPlayerId = slot.id;
  saveStorage(data);
  return slot;
}

export function updatePlayerSlot(
  data: StorageData,
  slotId: string,
  patch: Partial<Pick<PlayerSlot, 'name' | 'characterId' | 'ccClass' | 'wins'>>,
): void {
  const slot = data.players.find((p) => p.id === slotId);
  if (!slot) return;
  if (patch.name !== undefined) slot.name = patch.name.trim().slice(0, 10) || slot.name;
  if (patch.characterId !== undefined) slot.characterId = patch.characterId;
  if (patch.ccClass !== undefined) slot.ccClass = patch.ccClass;
  if (patch.wins !== undefined) slot.wins = patch.wins;
  saveStorage(data);
}

export function deletePlayerSlot(data: StorageData, slotId: string): void {
  if (data.players.length <= 1) return;
  data.players = data.players.filter((p) => p.id !== slotId);
  if (data.selectedPlayerId === slotId) {
    data.selectedPlayerId = data.players[0].id;
  }
  saveStorage(data);
}

export function recordLapBest(
  data: StorageData,
  trackId: string,
  timeMs: number,
  player: PlayerSlot,
): { isNewTrackBest: boolean; isNewPlayerBest: boolean } {
  let isNewPlayerBest = false;
  const prevPlayerBest = player.bestLaps[trackId];
  if (prevPlayerBest === undefined || timeMs < prevPlayerBest) {
    player.bestLaps[trackId] = timeMs;
    isNewPlayerBest = true;
  }

  let isNewTrackBest = false;
  const prevTrackBest: TrackBestRecord | undefined = data.trackBests[trackId];
  if (!prevTrackBest || timeMs < prevTrackBest.timeMs) {
    data.trackBests[trackId] = {
      timeMs,
      playerName: player.name,
      characterId: player.characterId,
      ccClass: player.ccClass,
    };
    isNewTrackBest = true;
  }

  if (isNewPlayerBest || isNewTrackBest) {
    saveStorage(data);
  }

  return { isNewTrackBest, isNewPlayerBest };
}

export function setControlScheme(data: StorageData, scheme: ControlScheme): void {
  data.controlScheme = scheme;
  saveStorage(data);
}
