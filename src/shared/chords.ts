export const OPEN_STRINGS = [
  82.4069, 110, 146.8324, 195.9977, 246.9417, 329.6276,
] as const;

export type ChordGroup = "maiores" | "menores" | "sete" | "suspensos";

export type Chord = {
  name: string;
  group: ChordGroup;
  frets: readonly [number, number, number, number, number, number];
};

// shortcut: shapes for the chords that show up in most songs. Add a row when one is missing.
const SHAPES: readonly Chord[] = [
  { name: "C", group: "maiores", frets: [-1, 3, 2, 0, 1, 0] },
  { name: "D", group: "maiores", frets: [-1, -1, 0, 2, 3, 2] },
  { name: "E", group: "maiores", frets: [0, 2, 2, 1, 0, 0] },
  { name: "G", group: "maiores", frets: [3, 2, 0, 0, 0, 3] },
  { name: "A", group: "maiores", frets: [-1, 0, 2, 2, 2, 0] },
  { name: "F", group: "maiores", frets: [1, 3, 3, 2, 1, 1] },
  { name: "Bb", group: "maiores", frets: [-1, 1, 3, 3, 3, 1] },
  { name: "B", group: "maiores", frets: [-1, 2, 4, 4, 4, 2] },
  { name: "D/F#", group: "maiores", frets: [2, -1, 0, 2, 3, 2] },
  { name: "G/B", group: "maiores", frets: [-1, 2, 0, 0, 0, 3] },
  { name: "C/G", group: "maiores", frets: [3, 3, 2, 0, 1, 0] },
  { name: "Am", group: "menores", frets: [-1, 0, 2, 2, 1, 0] },
  { name: "Dm", group: "menores", frets: [-1, -1, 0, 2, 3, 1] },
  { name: "Em", group: "menores", frets: [0, 2, 2, 0, 0, 0] },
  { name: "Bm", group: "menores", frets: [-1, 2, 4, 4, 3, 2] },
  { name: "F#m", group: "menores", frets: [2, 4, 4, 2, 2, 2] },
  { name: "C#m", group: "menores", frets: [-1, 4, 6, 6, 5, 4] },
  { name: "Cm", group: "menores", frets: [-1, 3, 5, 5, 4, 3] },
  { name: "Fm", group: "menores", frets: [1, 3, 3, 1, 1, 1] },
  { name: "G7", group: "sete", frets: [3, 2, 0, 0, 0, 1] },
  { name: "D7", group: "sete", frets: [-1, -1, 0, 2, 1, 2] },
  { name: "A7", group: "sete", frets: [-1, 0, 2, 0, 2, 0] },
  { name: "E7", group: "sete", frets: [0, 2, 0, 1, 0, 0] },
  { name: "C7", group: "sete", frets: [-1, 3, 2, 3, 1, 0] },
  { name: "B7", group: "sete", frets: [-1, 2, 1, 2, 0, 2] },
  { name: "Am7", group: "sete", frets: [-1, 0, 2, 0, 1, 0] },
  { name: "Dm7", group: "sete", frets: [-1, -1, 0, 2, 1, 1] },
  { name: "Em7", group: "sete", frets: [0, 2, 0, 0, 0, 0] },
  { name: "Bm7", group: "sete", frets: [-1, 2, 4, 2, 3, 2] },
  { name: "Cmaj7", group: "sete", frets: [-1, 3, 2, 0, 0, 0] },
  { name: "Gmaj7", group: "sete", frets: [3, 2, 0, 0, 0, 2] },
  { name: "Amaj7", group: "sete", frets: [-1, 0, 2, 1, 2, 0] },
  { name: "Dsus4", group: "suspensos", frets: [-1, -1, 0, 2, 3, 3] },
  { name: "Asus4", group: "suspensos", frets: [-1, 0, 2, 2, 3, 0] },
  { name: "Esus4", group: "suspensos", frets: [0, 2, 2, 2, 0, 0] },
];

export const CHORD_GROUPS: readonly ChordGroup[] = [
  "maiores",
  "menores",
  "sete",
  "suspensos",
];

export const chords: readonly Chord[] = SHAPES;

const byName = new Map(SHAPES.map((chord) => [chord.name, chord]));

export function chordByName(name: string): Chord | undefined {
  return byName.get(name);
}

export function stringFrequencies(frets: readonly number[]): number[] {
  const notes: number[] = [];
  frets.forEach((fret, index) => {
    if (fret >= 0) notes.push(OPEN_STRINGS[index] * 2 ** (fret / 12));
  });
  return notes;
}

export function barreOf(
  frets: readonly number[],
): { from: number; to: number; fret: number } | null {
  const bass = frets.findIndex((fret) => fret > 0);
  if (bass < 0) return null;
  const fret = frets[bass];
  let to = bass;
  for (let index = bass; index < frets.length; index += 1) {
    if (frets[index] === fret) to = index;
  }
  if (to - bass < 3) return null;
  for (let index = bass; index <= to; index += 1) {
    if (frets[index] < fret) return null;
  }
  return { from: bass, to, fret };
}
