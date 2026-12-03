import { useEffect, useRef, useState } from "react";
import { createGuitar, type Guitar } from "../audio/guitar.ts";
import { CHORD_GROUPS, chordByName, chords, type ChordGroup } from "../../shared/chords.ts";
import { Fretboard } from "./Fretboard.tsx";
import {
  addLine,
  addWords,
  clearChord,
  createSong,
  loadLibrary,
  placeChord,
  placedChords,
  removeLastWord,
  removeLine,
  replaceWord,
  saveLibrary,
  setBeats,
  setBpm,
  setTitle,
  type Library,
  type Line,
  type Song,
} from "./song.ts";

const GROUP_LABEL: Record<ChordGroup, string> = {
  maiores: "maiores",
  menores: "menores",
  sete: "com 7",
  suspensos: "sus",
};

type Cursor = { lineId: string; index: number };

export function SheetPage() {
  const [library, setLibrary] = useState<Library>(() => loadLibrary());
  const song = library.songs.find((item) => item.id === library.currentId) ?? library.songs[0];
  const [armed, setArmed] = useState<string | null>(null);
  const [playing, setPlaying] = useState(false);
  const [cursor, setCursor] = useState<Cursor | null>(null);
  const [listOpen, setListOpen] = useState(false);
  const guitar = useRef<Guitar | null>(null);
  const playToken = useRef(0);
  const dialogRef = useRef<HTMLDialogElement>(null);

  useEffect(() => () => {
    playToken.current += 1;
  }, []);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (listOpen && !dialog.open) dialog.showModal();
    if (!listOpen && dialog.open) dialog.close();
  }, [listOpen]);

  useEffect(() => {
    if (!cursor) return;
    const node = document.getElementById(`cell-${cursor.lineId}-${cursor.index}`);
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    node?.scrollIntoView({ block: "nearest", behavior: reduce ? "auto" : "smooth" });
  }, [cursor]);

  if (!song) return null;

  function commit(next: Library) {
    const currentId = next.songs.some((item) => item.id === next.currentId)
      ? next.currentId
      : next.songs[0].id;
    const safe = { ...next, currentId };
    saveLibrary(safe);
    setLibrary(safe);
  }

  function update(recipe: (current: Song) => Song) {
    commit({
      ...library,
      songs: library.songs.map((item) => (item.id === song.id ? recipe(item) : item)),
    });
  }

  function guitarOf(): Guitar {
    if (!guitar.current) guitar.current = createGuitar();
    void guitar.current.resume();
    return guitar.current;
  }

  function hear(name: string) {
    const chord = chordByName(name);
    if (!chord) return;
    guitarOf().strum(chord.frets);
  }

  function arm(name: string) {
    setArmed(name);
    hear(name);
  }

  function stop() {
    playToken.current += 1;
    setPlaying(false);
    setCursor(null);
  }

  function togglePlay() {
    if (playing) {
      stop();
      return;
    }
    const events = placedChords(song);
    if (events.length === 0) return;
    const token = playToken.current + 1;
    playToken.current = token;
    const beatMs = (60 / song.bpm) * 1000;
    const beats = song.beats;
    setPlaying(true);
    let beat = 0;
    const run = () => {
      if (playToken.current !== token) return;
      if (beat >= events.length * beats) {
        setPlaying(false);
        setCursor(null);
        return;
      }
      const event = events[Math.floor(beat / beats)];
      setCursor({ lineId: event.lineId, index: event.index });
      const chord = chordByName(event.name);
      if (chord) guitarOf().strum(chord.frets);
      beat += 1;
      window.setTimeout(run, beatMs);
    };
    run();
  }

  function freshSong() {
    const next = createSong();
    commit({ songs: [...library.songs, next], currentId: next.id });
    stop();
    setListOpen(false);
  }

  function deleteSong(id: string) {
    if (!window.confirm("Apagar essa cifra?")) return;
    const rest = library.songs.filter((item) => item.id !== id);
    const songs = rest.length > 0 ? rest : [createSong()];
    commit({
      songs,
      currentId: id === song.id ? songs[0].id : library.currentId,
    });
    if (id === song.id) stop();
  }

  const armedChord = armed ? chordByName(armed) : undefined;
  const hasChord = placedChords(song).length > 0;

  return (
    <div className="shell">
      <header className="top">
        <input
          className="title"
          aria-label="título"
          placeholder="sem título"
          value={song.title}
          onChange={(event) => update((current) => setTitle(current, event.target.value))}
        />
        <div className="transport">
          <button type="button" className="ghost" onClick={() => setListOpen(true)}>
            cifras
          </button>
          <Stepper
            label="bpm"
            value={song.bpm}
            minusLabel="diminuir bpm"
            plusLabel="aumentar bpm"
            onMinus={() => update((current) => setBpm(current, current.bpm - 4))}
            onPlus={() => update((current) => setBpm(current, current.bpm + 4))}
          />
          <Stepper
            label="tempos"
            value={song.beats}
            minusLabel="menos tempos"
            plusLabel="mais tempos"
            onMinus={() => update((current) => setBeats(current, current.beats - 1))}
            onPlus={() => update((current) => setBeats(current, current.beats + 1))}
          />
          <button
            type="button"
            className="play"
            onClick={togglePlay}
            disabled={!hasChord}
            aria-pressed={playing}
            title={hasChord ? undefined : "coloca um acorde na frase"}
          >
            {playing ? "parar" : "tocar"}
          </button>
        </div>
      </header>

      <main className="sheet">
        {!hasChord ? (
          <p className="hint">Escolhe um acorde embaixo. Ele soa. Aí toca no ponto acima da palavra.</p>
        ) : null}
        {song.lines.map((line) => (
          <LineRow
            key={line.id}
            line={line}
            cursor={cursor}
            canRemove={song.lines.length > 1 || line.segments.length > 0}
            onAddWords={(words) => update((current) => addWords(current, line.id, words))}
            onReplace={(index, text) => update((current) => replaceWord(current, line.id, index, text))}
            onRemoveLast={() => update((current) => removeLastWord(current, line.id))}
            onMark={(index) => {
              const currentChord = line.segments[index]?.chord ?? null;
              if (!armed) {
                if (currentChord) hear(currentChord);
                return;
              }
              if (currentChord === armed) {
                update((current) => clearChord(current, line.id, index));
                return;
              }
              update((current) => placeChord(current, line.id, index, armed));
              hear(armed);
            }}
            onRemoveLine={() => {
              if (line.segments.length > 0 && !window.confirm("Apagar essa linha?")) return;
              update((current) => removeLine(current, line.id));
            }}
          />
        ))}
        <button type="button" className="ghost" onClick={() => update(addLine)}>
          nova linha
        </button>
      </main>

      <aside className="rail">
        <p className="stamp">cifra</p>
        <div className="armed">
          {armedChord ? (
            <>
              <Fretboard frets={armedChord.frets} label={`${armedChord.name}, ${armedChord.frets.join(" ")}`} />
              <div>
                <strong>{armedChord.name}</strong>
                <p>Toque no ponto acima da palavra. De novo no mesmo, tira.</p>
                <button type="button" className="ghost" onClick={() => hear(armedChord.name)}>
                  ouvir de novo
                </button>
              </div>
            </>
          ) : (
            <p>Toca um acorde para ouvir.</p>
          )}
        </div>
        <div className="chord-scroll">
          {CHORD_GROUPS.map((group) => (
            <span key={group} className="group">
              <span className="group-label">{GROUP_LABEL[group]}</span>
              {chords
                .filter((chord) => chord.group === group)
                .map((chord) => (
                  <button
                    key={chord.name}
                    type="button"
                    className="key"
                    aria-pressed={armed === chord.name}
                    onClick={() => arm(chord.name)}
                  >
                    {chord.name}
                  </button>
                ))}
            </span>
          ))}
        </div>
      </aside>

      <dialog ref={dialogRef} className="list" onClose={() => setListOpen(false)}>
        <header className="list-head">
          <h2>Cifras</h2>
          <button type="button" className="ghost" onClick={() => setListOpen(false)}>
            fechar
          </button>
        </header>
        <button type="button" className="play list-new" onClick={freshSong}>
          nova cifra
        </button>
        <ul>
          {library.songs.map((item) => (
            <li key={item.id}>
              <button
                type="button"
                className="song"
                aria-current={item.id === song.id ? "true" : undefined}
                onClick={() => {
                  commit({ ...library, currentId: item.id });
                  stop();
                  setListOpen(false);
                }}
              >
                {item.title.trim() || "sem título"}
              </button>
              <button type="button" className="ghost danger" onClick={() => deleteSong(item.id)}>
                apagar
              </button>
            </li>
          ))}
        </ul>
      </dialog>
    </div>
  );
}

function Stepper({
  label,
  value,
  minusLabel,
  plusLabel,
  onMinus,
  onPlus,
}: {
  label: string;
  value: number;
  minusLabel: string;
  plusLabel: string;
  onMinus: () => void;
  onPlus: () => void;
}) {
  return (
    <div className="stepper">
      <button type="button" aria-label={minusLabel} onClick={onMinus}>
        −
      </button>
      <span>
        {value}
        <small>{label}</small>
      </span>
      <button type="button" aria-label={plusLabel} onClick={onPlus}>
        +
      </button>
    </div>
  );
}

function LineRow({
  line,
  cursor,
  canRemove,
  onAddWords,
  onReplace,
  onRemoveLast,
  onMark,
  onRemoveLine,
}: {
  line: Line;
  cursor: Cursor | null;
  canRemove: boolean;
  onAddWords: (words: string[]) => void;
  onReplace: (index: number, text: string) => void;
  onRemoveLast: () => void;
  onMark: (index: number) => void;
  onRemoveLine: () => void;
}) {
  const [draft, setDraft] = useState("");
  const [editing, setEditing] = useState<number | null>(null);
  const inputId = `line-${line.id}`;

  function absorb(text: string) {
    if (!/[\s\n]/.test(text)) {
      setDraft(text);
      return;
    }
    const trailing = /\s$/.test(text);
    const parts = text.trim().split(/\s+/).filter(Boolean);
    const pending = trailing ? "" : (parts.pop() ?? "");
    if (parts.length > 0) onAddWords(parts);
    setDraft(pending);
  }

  return (
    <section className="phrase">
      <div className="line">
        {line.segments.map((segment, index) => {
          const active = cursor?.lineId === line.id && cursor.index === index;
          const markLabel = segment.chord
            ? `${segment.chord} em ${segment.word}`
            : `colocar acorde em ${segment.word}`;
          return (
            <span
              key={`${segment.word}-${index}`}
              id={`cell-${line.id}-${index}`}
              className="cell"
              data-active={active ? "true" : "false"}
            >
              <button type="button" className="mark" aria-label={markLabel} onClick={() => onMark(index)}>
                {segment.chord ?? "·"}
              </button>
              {editing === index ? (
                <input
                  className="word-edit"
                  aria-label={`editar ${segment.word}`}
                  defaultValue={segment.word}
                  autoFocus
                  onBlur={(event) => {
                    if (event.currentTarget.dataset.skip !== "1") onReplace(index, event.target.value);
                    setEditing(null);
                  }}
                  onKeyDown={(event) => {
                    if (event.key === "Enter") event.currentTarget.blur();
                    if (event.key === "Escape") {
                      event.currentTarget.dataset.skip = "1";
                      event.currentTarget.blur();
                    }
                  }}
                />
              ) : (
                <button type="button" className="word" onClick={() => setEditing(index)}>
                  {segment.word}
                </button>
              )}
            </span>
          );
        })}
        <form
          className="adder"
          onSubmit={(event) => {
            event.preventDefault();
            const word = draft.trim();
            if (word) onAddWords([word]);
            setDraft("");
          }}
        >
          <label className="sr-only" htmlFor={inputId}>
            palavras da linha
          </label>
          <input
            id={inputId}
            value={draft}
            placeholder="palavra"
            enterKeyHint="next"
            autoCapitalize="none"
            autoCorrect="off"
            spellCheck={false}
            onChange={(event) => absorb(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === "Backspace" && draft === "") {
                event.preventDefault();
                onRemoveLast();
              }
            }}
          />
        </form>
      </div>
      {canRemove ? (
        <button type="button" className="ghost" onClick={onRemoveLine}>
          apagar linha
        </button>
      ) : null}
    </section>
  );
}
