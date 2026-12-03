export type Segment = { word: string; chord: string | null; at: number };

export type Line = { id: string; segments: Segment[] };

export type Song = {
  id: string;
  title: string;
  bpm: number;
  beats: number;
  lines: Line[];
  board: string[];
};

export type PlacedChord = { lineId: string; index: number; name: string };

export type Store = {
  getItem: (key: string) => string | null;
  setItem: (key: string, value: string) => void;
};

const KEY = "cifra.songs.v1";

function id(): string {
  return crypto.randomUUID();
}

export function createSong(): Song {
  return {
    id: id(),
    title: "",
    bpm: 92,
    beats: 4,
    lines: [{ id: id(), segments: [] }],
    board: [],
  };
}

function clampBpm(value: number): number {
  if (!Number.isFinite(value)) return 92;
  return Math.min(208, Math.max(40, Math.round(value)));
}

function clampBeats(value: number): number {
  if (!Number.isFinite(value)) return 4;
  return Math.min(8, Math.max(1, Math.round(value)));
}

function mapLine(song: Song, lineId: string, change: (line: Line) => Line): Song {
  return {
    ...song,
    lines: song.lines.map((line) => (line.id === lineId ? change(line) : line)),
  };
}

export function setTitle(song: Song, title: string): Song {
  return { ...song, title: title.slice(0, 80) };
}

export function setBpm(song: Song, bpm: number): Song {
  return { ...song, bpm: clampBpm(bpm) };
}

export function setBeats(song: Song, beats: number): Song {
  return { ...song, beats: clampBeats(beats) };
}

export function addWords(song: Song, lineId: string, words: readonly string[]): Song {
  const segments = words
    .map((word) => word.trim())
    .filter((word) => word.length > 0)
    .map((word) => ({ word: word.slice(0, 40), chord: null, at: 0 }));
  if (segments.length === 0) return song;
  return mapLine(song, lineId, (line) => ({
    ...line,
    segments: [...line.segments, ...segments],
  }));
}

export function replaceWord(song: Song, lineId: string, index: number, text: string): Song {
  const words = text
    .trim()
    .split(/\s+/)
    .filter((word) => word.length > 0)
    .map((word) => word.slice(0, 40));
  return mapLine(song, lineId, (line) => {
    if (index < 0 || index >= line.segments.length) return line;
    const segments = [...line.segments];
    if (words.length === 0) {
      segments.splice(index, 1);
      return { ...line, segments };
    }
    const [first, ...rest] = words;
    segments[index] = { ...segments[index], word: first, at: clampAt(segments[index].at, first.length) };
    segments.splice(
      index + 1,
      0,
      ...rest.map((word) => ({ word, chord: null, at: 0 })),
    );
    return { ...line, segments };
  });
}

export function removeWord(song: Song, lineId: string, index: number): Song {
  return mapLine(song, lineId, (line) => ({
    ...line,
    segments: line.segments.filter((_, segmentIndex) => segmentIndex !== index),
  }));
}

export function removeLastWord(song: Song, lineId: string): Song {
  return mapLine(song, lineId, (line) => ({
    ...line,
    segments: line.segments.slice(0, -1),
  }));
}

function clampAt(at: number, length: number): number {
  if (!Number.isFinite(at) || length <= 1) return 0;
  return Math.min(length - 1, Math.max(0, Math.round(at)));
}

export function placeChord(song: Song, lineId: string, index: number, name: string, at = 0): Song {
  return mapLine(song, lineId, (line) => ({
    ...line,
    segments: line.segments.map((segment, segmentIndex) => {
      if (segmentIndex !== index) return segment;
      const spot = clampAt(at, segment.word.length);
      if (segment.chord === name && segment.at === spot) return { ...segment, chord: null, at: 0 };
      return { ...segment, chord: name, at: spot };
    }),
  }));
}

export function clearChord(song: Song, lineId: string, index: number): Song {
  return mapLine(song, lineId, (line) => ({
    ...line,
    segments: line.segments.map((segment, segmentIndex) =>
      segmentIndex === index ? { ...segment, chord: null } : segment,
    ),
  }));
}

export function addLine(song: Song): Song {
  return { ...song, lines: [...song.lines, { id: id(), segments: [] }] };
}

export function removeLine(song: Song, lineId: string): Song {
  if (song.lines.length === 1) {
    return { ...song, lines: [{ id: song.lines[0].id, segments: [] }] };
  }
  return { ...song, lines: song.lines.filter((line) => line.id !== lineId) };
}

export function addToBoard(song: Song, name: string): Song {
  return { ...song, board: [...song.board, name] };
}

export function removeFromBoard(song: Song, index: number): Song {
  return { ...song, board: song.board.filter((_, item) => item !== index) };
}

export function placedChords(song: Song): PlacedChord[] {
  const placed: PlacedChord[] = [];
  for (const line of song.lines) {
    line.segments.forEach((segment, index) => {
      if (segment.chord) placed.push({ lineId: line.id, index, name: segment.chord });
    });
  }
  return placed;
}

function isSegment(value: unknown): value is Segment {
  if (!value || typeof value !== "object") return false;
  const segment = value as { word?: unknown; chord?: unknown };
  return (
    typeof segment.word === "string" &&
    segment.word.length > 0 &&
    segment.word.length <= 40 &&
    (segment.chord === null || (typeof segment.chord === "string" && segment.chord.length <= 16))
  );
}

function isSong(value: unknown): value is Song {
  if (!value || typeof value !== "object") return false;
  const song = value as {
    id?: unknown;
    title?: unknown;
    bpm?: unknown;
    beats?: unknown;
    lines?: unknown;
  };
  if (typeof song.id !== "string" || typeof song.title !== "string") return false;
  if (!Array.isArray(song.lines) || song.lines.length === 0) return false;
  return song.lines.every((line) => {
    if (!line || typeof line !== "object") return false;
    const row = line as { id?: unknown; segments?: unknown };
    return (
      typeof row.id === "string" &&
      Array.isArray(row.segments) &&
      row.segments.every(isSegment)
    );
  });
}

export type Library = { songs: Song[]; currentId: string };

function boardFrom(item: Song): string[] {
  const raw = (item as { board?: unknown }).board;
  if (Array.isArray(raw)) {
    return raw.filter((name): name is string => typeof name === "string" && name.length > 0 && name.length <= 16);
  }
  return placedChords(item).map((placed) => placed.name);
}

function normalizeSegment(segment: Segment): Segment {
  const at = (segment as { at?: unknown }).at;
  return { ...segment, at: clampAt(typeof at === "number" ? at : 0, segment.word.length) };
}

function normalizeSong(item: Song): Song {
  return {
    ...item,
    title: item.title.slice(0, 80),
    bpm: clampBpm(item.bpm),
    beats: clampBeats(item.beats),
    board: boardFrom(item),
    lines: item.lines.map((line) => ({
      ...line,
      segments: line.segments.map(normalizeSegment),
    })),
  };
}

export function parseLibrary(raw: unknown): Library | null {
  if (!raw || typeof raw !== "object" || !Array.isArray((raw as { songs?: unknown }).songs)) return null;
  const body = raw as { songs: unknown[]; currentId?: unknown };
  const songs: Song[] = [];
  for (const item of body.songs) {
    if (!isSong(item)) return null;
    songs.push(normalizeSong(item));
  }
  if (songs.length === 0) return null;
  const currentId = typeof body.currentId === "string" && songs.some((song) => song.id === body.currentId)
    ? body.currentId
    : songs[0].id;
  return { songs, currentId };
}

function freshLibrary(): Library {
  const song = createSong();
  return { songs: [song], currentId: song.id };
}

export function loadLibrary(store: Store = localStorage): Library {
  try {
    const raw = store.getItem(KEY);
    if (!raw) return freshLibrary();
    return parseLibrary(JSON.parse(raw) as unknown) ?? freshLibrary();
  } catch {
    return freshLibrary();
  }
}

export function saveLibrary(library: Library, store: Store = localStorage): void {
  const currentId = library.songs.some((song) => song.id === library.currentId)
    ? library.currentId
    : library.songs[0].id;
  store.setItem(KEY, JSON.stringify({ songs: library.songs, currentId }));
}
