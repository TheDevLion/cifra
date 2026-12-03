import { useEffect, useRef, useState } from "react";
import { createGuitar, type Guitar } from "../audio/guitar.ts";
import { CHORD_GROUPS, chordByName, chords, type ChordGroup } from "../../shared/chords.ts";
import { Fretboard } from "./Fretboard.tsx";
import {
  addLine,
  addToBoard,
  addWords,
  placeChord,
  createSong,
  loadLibrary,
  removeFromBoard,
  removeLastWord,
  removeLine,
  replaceWord,
  saveLibrary,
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

export function SheetPage() {
  const [library, setLibrary] = useState<Library>(() => loadLibrary());
  const song = library.songs.find((item) => item.id === library.currentId) ?? library.songs[0];
  const [shape, setShape] = useState<string | null>(null);
  const [listOpen, setListOpen] = useState(false);
  const guitar = useRef<Guitar | null>(null);
  const dialogRef = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (listOpen && !dialog.open) dialog.showModal();
    if (!listOpen && dialog.open) dialog.close();
  }, [listOpen]);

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

  function choose(name: string) {
    update((current) => addToBoard(current, name));
    setShape(name);
  }

  function freshSong() {
    const next = createSong();
    commit({ songs: [...library.songs, next], currentId: next.id });
    setShape(null);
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
    if (id === song.id) setShape(null);
  }

  const shown = shape ? chordByName(shape) : undefined;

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
        </div>
      </header>

      <main className="sheet">
        <section className="stage" aria-label="área dos acordes">
          {song.board.length === 0 ? (
            <p className="hint">Escolhe um acorde embaixo. Ele vira um botão. Toca nele no seu tempo.</p>
          ) : (
            <div className="stage-row">
              {song.board.map((name, index) => (
                <div className="pad" key={`${name}-${index}`}>
                  <button
                    type="button"
                    className="hit"
                    aria-label={`tocar ${name}`}
                    onClick={() => {
                      setShape(name);
                      hear(name);
                    }}
                  >
                    {name}
                  </button>
                  <button
                    type="button"
                    className="pad-x"
                    aria-label={`tirar ${name}`}
                    onClick={() => update((current) => removeFromBoard(current, index))}
                  >
                    tirar
                  </button>
                </div>
              ))}
            </div>
          )}
        </section>

        <p className="group-label lyrics-label">letra</p>
        {shape ? (
          <p className="hint">Toque acima da palavra, no ponto onde entra {shape}. No mesmo ponto, tira.</p>
        ) : null}
        {song.lines.map((line) => (
          <LineRow
            key={line.id}
            line={line}
            armed={shape}
            canRemove={song.lines.length > 1 || line.segments.length > 0}
            onPlace={(index, at) => {
              if (!shape) {
                const currentChord = line.segments[index]?.chord;
                if (currentChord) hear(currentChord);
                return;
              }
              const segment = line.segments[index];
              const sameSpot = segment?.chord === shape && segment.at === at;
              update((current) => placeChord(current, line.id, index, shape, at));
              if (!sameSpot) hear(shape);
            }}
            onAddWords={(words) => update((current) => addWords(current, line.id, words))}
            onReplace={(index, text) => update((current) => replaceWord(current, line.id, index, text))}
            onRemoveLast={() => update((current) => removeLastWord(current, line.id))}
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
          {shown ? (
            <>
              <Fretboard frets={shown.frets} label={`${shown.name}, ${shown.frets.join(" ")}`} />
              <div>
                <strong>{shown.name}</strong>
                <p>Sobe pra área. Toque acima da palavra pra pôr na letra.</p>
              </div>
            </>
          ) : (
            <p>Escolhe um acorde pra ele subir.</p>
          )}
        </div>
        <div className="chord-scroll">
          {CHORD_GROUPS.map((group) => (
            <span key={group} className="group">
              <span className="group-label">{GROUP_LABEL[group]}</span>
              {chords
                .filter((chord) => chord.group === group)
                .map((chord) => (
                  <button key={chord.name} type="button" className="key" onClick={() => choose(chord.name)}>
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
                  setShape(null);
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

function letterIndex(host: HTMLElement, clientX: number): number {
  const text = host.querySelector(".mark-ghost")?.firstChild;
  if (!text || text.nodeType !== Node.TEXT_NODE) return 0;
  const length = text.textContent?.length ?? 0;
  if (length <= 1) return 0;
  const range = document.createRange();
  let best = 0;
  let bestDist = Infinity;
  for (let index = 0; index < length; index += 1) {
    range.setStart(text, index);
    range.setEnd(text, index + 1);
    const rect = range.getBoundingClientRect();
    const mid = (rect.left + rect.right) / 2;
    const dist = Math.abs(clientX - mid);
    if (dist < bestDist) {
      bestDist = dist;
      best = index;
    }
  }
  return best;
}

function LineRow({
  line,
  armed,
  canRemove,
  onPlace,
  onAddWords,
  onReplace,
  onRemoveLast,
  onRemoveLine,
}: {
  line: Line;
  armed: string | null;
  canRemove: boolean;
  onPlace: (index: number, at: number) => void;
  onAddWords: (words: string[]) => void;
  onReplace: (index: number, text: string) => void;
  onRemoveLast: () => void;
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
        {line.segments.map((segment, index) => (
          <span key={`${segment.word}-${index}`} className="cell">
            <button
              type="button"
              className="mark"
              aria-label={
                segment.chord
                  ? `${segment.chord} em ${segment.word}, letra ${segment.at + 1}`
                  : `colocar ${armed ?? "acorde"} em ${segment.word}`
              }
              onClick={(event) => onPlace(index, letterIndex(event.currentTarget, event.clientX))}
            >
              <span className="mark-ghost" aria-hidden="true">{segment.word}</span>
              {segment.chord ? (
                <span className="mark-name">
                  <span className="mark-pad" aria-hidden="true">{segment.word.slice(0, segment.at)}</span>
                  {segment.chord}
                </span>
              ) : null}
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
        ))}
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
