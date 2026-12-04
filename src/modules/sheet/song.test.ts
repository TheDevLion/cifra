import assert from "node:assert/strict";
import { test } from "node:test";
import { barreOf, chordByName, chords, stringFrequencies } from "../../shared/chords.ts";
import {
  addLine,
  addToBoard,
  addWords,
  clearChord,
  createSong,
  loadLibrary,
  importCifra,
  placeChord,
  placedChords,
  removeFromBoard,
  removeLine,
  replaceWord,
  saveLibrary,
  setBpm,
  type Store,
} from "./song.ts";

function memoryStore(): Store {
  const map = new Map<string, string>();
  return {
    getItem: (key) => map.get(key) ?? null,
    setItem: (key, value) => {
      map.set(key, value);
    },
  };
}

test("chord shapes are playable and unique", () => {
  const names = new Set<string>();
  for (const chord of chords) {
    assert.equal(chord.frets.length, 6);
    assert.equal(names.has(chord.name), false);
    names.add(chord.name);
    const sounding = chord.frets.filter((fret) => fret >= 0);
    assert.ok(sounding.length >= 3);
    for (const fret of chord.frets) assert.ok(fret >= -1 && fret <= 12);
  }
});

test("C major rings the open shape", () => {
  const chord = chordByName("C");
  assert.ok(chord);
  const notes = stringFrequencies(chord.frets);
  assert.equal(notes.length, 5);
  assert.ok(Math.abs(notes[0] - 130.81) < 0.05);
  assert.ok(Math.abs(notes[2] - 195.9977) < 0.01);
});

test("barre spans the finger, not an open string in the middle", () => {
  const f = chordByName("F");
  const b7 = chordByName("B7");
  const c = chordByName("C");
  assert.ok(f && b7 && c);
  assert.deepEqual(barreOf(f.frets), { from: 0, to: 5, fret: 1 });
  assert.equal(barreOf(b7.frets), null);
  assert.equal(barreOf(c.frets), null);
});

test("words keep the chord on the same index", () => {
  const fresh = createSong();
  const lineId = fresh.lines[0].id;
  const withWords = addWords(fresh, lineId, ["hoje", "eu", "vou"]);
  const marked = placeChord(withWords, lineId, 1, "G");
  assert.equal(marked.lines[0].segments[1].chord, "G");
  const edited = replaceWord(marked, lineId, 1, "a gente");
  assert.equal(edited.lines[0].segments[1].word, "a");
  assert.equal(edited.lines[0].segments[1].chord, "G");
  assert.equal(edited.lines[0].segments[2].word, "gente");
  assert.equal(edited.lines[0].segments[2].chord, null);
  const cleared = clearChord(edited, lineId, 1);
  assert.deepEqual(
    placedChords(cleared).map((item) => item.name),
    [],
  );
});

test("a chord sticks to the letter you tap, including the middle of the word", () => {
  const fresh = createSong();
  const lineId = fresh.lines[0].id;
  const mid = placeChord(addWords(fresh, lineId, ["embora"]), lineId, 0, "Am", 3);
  assert.equal(mid.lines[0].segments[0].chord, "Am");
  assert.equal(mid.lines[0].segments[0].at, 3);
  const shorter = replaceWord(mid, lineId, 0, "eu");
  assert.equal(shorter.lines[0].segments[0].chord, "Am");
  assert.equal(shorter.lines[0].segments[0].at, 1);
  assert.equal(placeChord(mid, lineId, 0, "Am", 3).lines[0].segments[0].chord, null);
});

test("a pasted cifra puts each chord on the letter under it", () => {
  const lyric = "casa grande";
  const at = 4;
  const column = lyric.indexOf("grande") + at;
  const chordLine = `C${" ".repeat(column - 1)}G`;
  const song = importCifra(`Tom: G\n[Refrão]\n${chordLine}\n${lyric}\nAm\neu vou`);
  assert.ok(song);
  assert.deepEqual(
    song.lines.map((line) => line.segments.map((segment) => [segment.word, segment.chord, segment.at])),
    [
      [["Refrão", null, 0]],
      [["casa", "C", 0], ["grande", "G", 4]],
      [["eu", "Am", 0], ["vou", null, 0]],
    ],
  );
  assert.deepEqual(song.board, ["C", "G", "Am"]);
  assert.equal(importCifra("https://example.com/song"), null);
});

test("a copied cifra keeps the chord on the word under it", () => {
  const lyric = "casa grande longe";
  const column = lyric.indexOf("longe");
  const chordLine = `G${"\u200b"}${" ".repeat(column - 1)}D\u200b`;
  const song = importCifra(`[Parte alta]\n\n${chordLine}\n\n ${lyric}\nE*\ncedo`);
  assert.ok(song);
  assert.deepEqual(
    song.lines.map((line) => line.segments.map((segment) => [segment.word, segment.chord, segment.at])),
    [
      [["Parte alta", null, 0]],
      [["casa", "G", 0], ["grande", null, 0], ["longe", "D", 0]],
      [["cedo", "E", 0]],
    ],
  );
  assert.deepEqual(song.board, ["G", "D", "E"]);
});

test("two chords in one word split the word", () => {
  const song = importCifra("C   G\npalavra");
  assert.ok(song);
  assert.deepEqual(
    song.lines[0].segments.map((segment) => [segment.word, segment.chord]),
    [
      ["pala", "C"],
      ["vra", "G"],
    ],
  );
});

test("a ChordPro file keeps the title and the chord on each word", () => {
  const song = importCifra("{title: ensaio}\n[G]casa [D]grande\n{c: Refrão}\n[Am]eu vou");
  assert.ok(song);
  assert.equal(song.title, "ensaio");
  assert.deepEqual(
    song.lines.map((line) => line.segments.map((segment) => [segment.word, segment.chord])),
    [
      [["casa", "G"], ["grande", "D"]],
      [["Refrão", null]],
      [["eu", "Am"], ["vou", null]],
    ],
  );
  assert.deepEqual(song.board, ["G", "D", "Am"]);
});

test("chosen chords stay on the board until removed", () => {
  const song = addToBoard(addToBoard(createSong(), "C"), "G");
  assert.deepEqual(song.board, ["C", "G"]);
  assert.deepEqual(removeFromBoard(song, 0).board, ["G"]);
});

test("a cifra saved before the board keeps the chords from the words", () => {
  const fresh = createSong();
  const marked = placeChord(addWords(fresh, fresh.lines[0].id, ["hoje"]), fresh.lines[0].id, 0, "C");
  const legacy = { ...marked, board: undefined };
  const store = memoryStore();
  saveLibrary({ songs: [legacy as unknown as ReturnType<typeof createSong>], currentId: marked.id }, store);
  assert.deepEqual(loadLibrary(store).songs[0].board, ["C"]);
});

test("playback order follows the page", () => {
  let song = createSong();
  const first = song.lines[0].id;
  song = addWords(song, first, ["hoje"]);
  song = placeChord(song, first, 0, "C");
  song = addLine(song);
  const second = song.lines[1].id;
  song = addWords(song, second, ["vou", "embora"]);
  song = placeChord(song, second, 1, "Am");
  assert.deepEqual(
    placedChords(song).map((item) => item.name),
    ["C", "Am"],
  );
});

test("the last line stays, and junk storage starts clean", () => {
  const song = createSong();
  const emptied = removeLine(song, song.lines[0].id);
  assert.equal(emptied.lines.length, 1);
  assert.equal(emptied.lines[0].segments.length, 0);
  const store = memoryStore();
  store.setItem("cifra.songs.v1", "{");
  assert.equal(loadLibrary(store).songs.length, 1);
  const kept = setBpm(addWords(song, song.lines[0].id, ["oi"]), 400);
  saveLibrary({ songs: [kept, createSong()], currentId: kept.id }, store);
  const loaded = loadLibrary(store);
  assert.equal(loaded.currentId, kept.id);
  assert.equal(loaded.songs[0].bpm, 208);
  assert.equal(loaded.songs[0].lines[0].segments[0].word, "oi");
});
