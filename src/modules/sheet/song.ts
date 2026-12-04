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

const CHORD = /^[A-G](#|b)?(m|min|maj|dim|aug|sus|add|°|\+)?\d{0,2}(M|maj)?(\([^)]{0,8}\))?(\/[A-G](#|b)?)?$/;

function isChordToken(token: string): boolean {
  return token.length <= 16 && CHORD.test(token);
}

function chordName(token: string): string {
  const bare = token.replace(/\*+$/g, "");
  const aliases: Record<string, string> = {
    G7M: "Gmaj7",
    C7M: "Cmaj7",
    A7M: "Amaj7",
    D4: "Dsus4",
    A4: "Asus4",
    E4: "Esus4",
  };
  return (aliases[bare] ?? bare).slice(0, 16);
}

function normalizeCifra(text: string): string {
  return text
    .replace(/\t/g, "    ")
    .replace(/\r\n?/g, "\n")
    .replace(/\p{Cf}/gu, "")
    .normalize("NFKC")
    .slice(0, 20000);
}

// shortcut: one chord per word. Split the word when a line needs two on the same word.
export function importCifra(text: string): Song | null {
  const body = normalizeCifra(text);
  if (/^https?:\/\//i.test(body.trim())) return null;
  if (looksLikeChordPro(body)) return parseChordPro(body);
  const source = body.split("\n");
  const lines: Line[] = [];
  const board: string[] = [];
  let title = "";
  const remember = (name: string) => {
    if (!board.includes(name)) board.push(name);
  };
  for (let index = 0; index < source.length; index += 1) {
    const line = source[index];
    if (line.trim() === "" || isMeta(line)) continue;
    const dir = directive(line);
    if (dir) {
      if ((dir.key === "title" || dir.key === "t") && dir.value && !title) title = dir.value.slice(0, 80);
      if ((dir.key === "comment" || dir.key === "c") && dir.value) {
        lines.push({ id: id(), segments: [{ word: dir.value.slice(0, 40), chord: null, at: 0 }] });
      }
      continue;
    }
    if (/^\{[a-z_]+\}$/i.test(line.trim()) || line.trim().startsWith("#")) continue;
    const labels = labelWords(line);
    if (labels) {
      lines.push({ id: id(), segments: labels.map((word) => ({ word, chord: null, at: 0 })) });
      continue;
    }
    const marks = chordMarks(line);
    const lyricAt = nextContent(source, index);
    const next = source[lyricAt];
    if (marks && next && !isMeta(next) && !chordMarks(next) && !labelWords(next) && !directive(next)) {
      const segments = alignChords(marks, next, remember);
      if (segments.length > 0) lines.push({ id: id(), segments });
      index = lyricAt;
      continue;
    }
    if (marks) {
      for (const mark of marks) remember(chordName(mark.name));
      continue;
    }
    const segments = wordsOf(line).map((word) => ({ word, chord: null, at: 0 }));
    if (segments.length > 0) lines.push({ id: id(), segments });
  }
  if (!lines.some((line) => line.segments.length > 0)) return null;
  return { ...createSong(), title, lines, board };
}

function looksLikeChordPro(body: string): boolean {
  if (hasColumnPair(body)) return false;
  if (/\{(?:title|t|subtitle|st|artist|comment|c|soc|start_of_chorus)\s*:/i.test(body)) return true;
  return [...body.matchAll(/\[([^\]]+)\]\S/g)].some((match) => isChordToken(match[1].trim()));
}

function hasColumnPair(body: string): boolean {
  const source = body.split("\n");
  for (let index = 0; index < source.length; index += 1) {
    if (!chordMarks(source[index])) continue;
    const lyricAt = nextContent(source, index);
    const next = source[lyricAt];
    if (next && !isMeta(next) && !chordMarks(next) && !labelWords(next) && !directive(next)) return true;
  }
  return false;
}

function nextContent(source: string[], index: number): number {
  let next = index + 1;
  while (next < source.length && source[next].trim() === "") next += 1;
  return next;
}

function directive(line: string): { key: string; value: string } | null {
  const match = /^\{([a-z_]+)\s*:\s*(.*?)\s*\}$/i.exec(line.trim());
  if (!match) return null;
  return { key: match[1].toLowerCase(), value: match[2].trim() };
}

function parseChordPro(body: string): Song | null {
  const lines: Line[] = [];
  const board: string[] = [];
  const remember = (name: string) => {
    if (!board.includes(name)) board.push(name);
  };
  let title = "";
  for (const raw of body.split("\n")) {
    const trimmed = raw.trim();
    if (trimmed === "" || trimmed.startsWith("#")) continue;
    const directive = /^\{([a-z_]+)\s*:\s*(.*?)\s*\}$/i.exec(trimmed);
    if (directive) {
      const key = directive[1].toLowerCase();
      const value = directive[2].trim();
      if ((key === "title" || key === "t") && value && !title) title = value.slice(0, 80);
      if ((key === "comment" || key === "c") && value) {
        lines.push({ id: id(), segments: [{ word: value.slice(0, 40), chord: null, at: 0 }] });
      }
      continue;
    }
    if (/^\{[a-z_]+\}$/i.test(trimmed)) continue;
    const segments = chordProLine(raw, remember);
    if (segments.length > 0) lines.push({ id: id(), segments });
  }
  if (!lines.some((line) => line.segments.length > 0)) return null;
  return { ...createSong(), title, lines, board };
}

function chordProLine(line: string, remember: (name: string) => void): Segment[] {
  const segments: Segment[] = [];
  let pending: string | null = null;
  let index = 0;
  while (index < line.length) {
    if (/\s/.test(line[index])) {
      index += 1;
      continue;
    }
    if (line[index] === "[") {
      const end = line.indexOf("]", index + 1);
      if (end < 0) break;
      const inside = line.slice(index + 1, end).trim();
      if (isChordToken(inside)) {
        pending = chordName(inside);
        remember(pending);
      } else if (inside) {
        segments.push({ word: inside.slice(0, 40), chord: pending, at: 0 });
        pending = null;
      }
      index = end + 1;
      continue;
    }
    let end = index;
    while (end < line.length && line[end] !== "[" && !/\s/.test(line[end])) end += 1;
    const word = line.slice(index, end).slice(0, 40);
    if (word) {
      segments.push({ word, chord: pending, at: 0 });
      pending = null;
    }
    index = end;
  }
  return segments;
}

function isMeta(line: string): boolean {
  return /^(tom|capo|capotraste|afina(?:c|ç)(?:a|ã)o)\b/i.test(line.trim());
}

function wordsOf(line: string): string[] {
  return line.trim().split(/\s+/).filter(Boolean).map((word) => word.slice(0, 40));
}

function labelWords(line: string): string[] | null {
  const trimmed = line.trim();
  if (!/^(?:\[[^\]]+\]\s*)+$/.test(trimmed)) return null;
  return [...trimmed.matchAll(/\[([^\]]+)\]/g)]
    .map((match) => match[1].trim().slice(0, 40))
    .filter(Boolean);
}

function chordMarks(line: string): { name: string; col: number }[] | null {
  const marks: { name: string; col: number }[] = [];
  for (const match of line.matchAll(/\S+/g)) {
    if (/^\[.+\]$/.test(match[0])) continue;
    if (!isChordToken(match[0].replace(/\*+$/g, ""))) return null;
    marks.push({ name: match[0], col: match.index ?? 0 });
  }
  return marks.length > 0 ? marks : null;
}

function alignChords(
  marks: { name: string; col: number }[],
  lyric: string,
  remember: (name: string) => void,
): Segment[] {
  const slots: { word: string; start: number; chord: string | null; at: number }[] = [...lyric.matchAll(/\S+/g)].map((match) => ({
    word: match[0].slice(0, 40),
    start: match.index ?? 0,
    chord: null,
    at: 0,
  }));
  let prevEnd = -1;
  for (const mark of marks) {
    const name = chordName(mark.name);
    remember(name);
    const gap = prevEnd < 0 ? 99 : mark.col - prevEnd;
    prevEnd = mark.col + mark.name.length;
    const inside = slots.findIndex((item) => mark.col >= item.start && mark.col < item.start + item.word.length);
    if (inside >= 0) {
      const slot = slots[inside];
      const at = clampAt(mark.col - slot.start, slot.word.length);
      if (!slot.chord) {
        slot.chord = name;
        slot.at = at;
        continue;
      }
      if (gap > 1 && at > slot.at && at < slot.word.length) {
        const left = slot.word.slice(0, at);
        const right = slot.word.slice(at);
        if (left && right) {
          slots.splice(
            inside,
            1,
            { word: left, start: slot.start, chord: slot.chord, at: slot.at },
            { word: right, start: slot.start + at, chord: name, at: 0 },
          );
        }
        continue;
      }
      const later = slots.find((item) => item.start > slot.start && !item.chord);
      if (later) {
        later.chord = name;
        later.at = 0;
      }
      continue;
    }
    const next = slots.find((item) => item.start > mark.col && !item.chord) ?? [...slots].reverse().find((item) => !item.chord);
    if (!next) continue;
    next.chord = name;
    next.at = 0;
  }
  return slots.map(({ word, chord, at }) => ({ word, chord, at }));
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
