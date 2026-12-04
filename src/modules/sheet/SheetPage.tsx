import { useEffect, useRef, useState, type FormEvent } from "react";
import { createGuitar, type Guitar } from "../audio/guitar.ts";
import { CHORD_GROUPS, chordByName, chords, type ChordGroup } from "../../shared/chords.ts";
import { Fretboard } from "./Fretboard.tsx";
import {
  addLine,
  addToBoard,
  addWords,
  importCifra,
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
  maiores: "maior",
  menores: "menor",
  sete: "com 7",
  suspensos: "sus",
};

export function SheetPage() {
  const [library, setLibrary] = useState<Library>(() => loadLibrary());
  const song = library.songs.find((item) => item.id === library.currentId) ?? library.songs[0];
  const [shape, setShape] = useState<string | null>(null);
  const [group, setGroup] = useState<ChordGroup>("maiores");
  const [listOpen, setListOpen] = useState(false);
  const [pasting, setPasting] = useState(false);
  const [paste, setPaste] = useState("");
  const [pasteNote, setPasteNote] = useState<string | null>(null);
  const guitar = useRef<Guitar | null>(null);
  const backRef = useRef<HTMLButtonElement>(null);
  const cifrasRef = useRef<HTMLButtonElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const listWasOpen = useRef(false);

  useEffect(() => {
    if (!listOpen) {
      if (listWasOpen.current) cifrasRef.current?.focus();
      return;
    }
    listWasOpen.current = true;
    backRef.current?.focus();
    function onKey(event: KeyboardEvent) {
      if (event.key === "Escape") setListOpen(false);
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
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

  function arm(name: string) {
    setShape(name);
    const found = chordByName(name);
    if (found) setGroup(found.group);
  }

  function choose(name: string) {
    update((current) => addToBoard(current, name));
    arm(name);
  }

  function openBrought(brought: Song[]) {
    if (brought.length === 0) {
      setPasteNote("Não achei letra nessa cifra.");
      return;
    }
    commit({ songs: [...library.songs, ...brought], currentId: brought[0].id });
    const first = brought[0].board[0] ?? null;
    setShape(first);
    const found = first ? chordByName(first) : undefined;
    if (found) setGroup(found.group);
    setListOpen(false);
    setPasting(false);
    setPaste("");
    setPasteNote(null);
  }

  function songFromText(text: string, fallbackTitle = ""): Song | null {
    if (/^https?:\/\//i.test(text.trim())) return null;
    const next = importCifra(text);
    if (!next) return null;
    return next.title.trim() ? next : setTitle(next, fallbackTitle);
  }

  function bringPaste(event: FormEvent) {
    event.preventDefault();
    if (/^https?:\/\//i.test(paste.trim())) {
      setPasteNote("Cola o texto ou abre um arquivo. O link eu não puxo.");
      return;
    }
    const next = songFromText(paste);
    openBrought(next ? [next] : []);
  }

  async function bringFiles(files: FileList | null) {
    const brought: Song[] = [];
    for (const file of [...(files ?? [])]) {
      const stem = file.name.replace(/\.[^.]+$/, "").replace(/[_-]+/g, " ").trim();
      const next = songFromText(await file.text(), stem);
      if (next) brought.push(next);
    }
    openBrought(brought);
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
  const hasWords = song.lines.some((line) => line.segments.length > 0);

  return (
    <div className={listOpen ? "shell is-index" : "shell"}>
      <header className="top">
        {listOpen ? (
          <>
            <button ref={backRef} type="button" className="icon-btn" aria-label="voltar" onClick={() => setListOpen(false)}>
              <Icon name="back" />
            </button>
            <h1 className="title">Cifras</h1>
          </>
        ) : (
          <>
            <input
              className="title"
              aria-label="título"
              placeholder="sem título"
              value={song.title}
              onChange={(event) => update((current) => setTitle(current, event.target.value))}
            />
            <button ref={cifrasRef} type="button" className="text-btn sheets" aria-label="cifras" onClick={() => setListOpen(true)}>
              <Icon name="sheets" />
              cifras
            </button>
          </>
        )}
      </header>
      {listOpen ? (
        <main className="index">
          <button type="button" className="play" onClick={freshSong}>
            <Icon name="plus" />
            nova cifra
          </button>
          <div className="index-actions">
            <input
              ref={fileRef}
              className="sr-only"
              type="file"
              accept=".txt,.cho,.pro,.crd,.chopro,text/plain"
              multiple
              onChange={(event) => {
                void bringFiles(event.target.files);
                event.target.value = "";
              }}
            />
            <button type="button" className="text-btn" onClick={() => fileRef.current?.click()}>
              abrir arquivo
            </button>
            {pasting ? null : (
              <button type="button" className="text-btn" onClick={() => setPasting(true)}>
                colar cifra
              </button>
            )}
          </div>
          {pasting ? (
            <form className="paste-form" onSubmit={bringPaste}>
              <label className="sr-only" htmlFor="paste-cifra">texto da cifra</label>
              <textarea
                id="paste-cifra"
                className="paste"
                value={paste}
                placeholder={"G              D\nhoje eu vou embora"}
                autoFocus
                spellCheck={false}
                onChange={(event) => {
                  setPaste(event.target.value);
                  setPasteNote(null);
                }}
              />
              <p className="hint">{pasteNote ?? "Acorde na linha de cima, letra embaixo."}</p>
              <button type="submit" className="ink-btn">trazer</button>
            </form>
          ) : (
            <button type="button" className="text-btn" onClick={() => setPasting(true)}>
              colar cifra
            </button>
          )}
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
                <button
                  type="button"
                  className="icon-btn danger"
                  aria-label={`apagar ${item.title.trim() || "cifra"}`}
                  onClick={() => deleteSong(item.id)}
                >
                  <Icon name="trash" />
                </button>
              </li>
            ))}
          </ul>
        </main>
      ) : null}
      {listOpen ? null : (
      <>
      <main className="sheet">
        <section className="stage" aria-label="área dos acordes">
          {song.board.length === 0 ? (
            <p className="hint">Escolhe um acorde embaixo. Ele vira o botão do ritmo.</p>
          ) : (
            <div className="stage-row">
              {song.board.map((name, index) => (
                <div className="pad" key={`${name}-${index}`}>
                  <button
                    type="button"
                    className="hit"
                    aria-pressed={name === shape}
                    aria-label={`tocar ${name}`}
                    onClick={() => {
                      arm(name);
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
                    <Icon name="x" />
                  </button>
                </div>
              ))}
            </div>
          )}
        </section>

        <p className="kicker">letra</p>
        {shape && hasWords ? (
          <p className="hint">Toque na linha, no ponto onde entra {shape}.</p>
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
        <button type="button" className="text-btn" onClick={() => update(addLine)}>
          <Icon name="plus" />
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
                <p className="kicker">braço</p>
                <strong>{shown.name}</strong>
              </div>
            </>
          ) : (
            <p className="armed-empty">Escolhe um acorde pra ver a forma.</p>
          )}
        </div>
        <div className="groups" role="group" aria-label="tipos de acorde">
          {CHORD_GROUPS.map((item) => (
            <button
              key={item}
              type="button"
              className="chip"
              aria-pressed={item === group}
              onClick={() => setGroup(item)}
            >
              {GROUP_LABEL[item]}
            </button>
          ))}
        </div>
        <div className="chord-grid">
          {chords
            .filter((chord) => chord.group === group)
            .map((chord) => (
              <button
                key={chord.name}
                type="button"
                className="key"
                aria-pressed={chord.name === shape}
                onClick={() => choose(chord.name)}
              >
                {chord.name}
              </button>
            ))}
        </div>
      </aside>
      </>
      )}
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
              className={`mark${segment.chord ? " is-on" : ""}${!segment.chord && armed ? " is-armed" : ""}`}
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
        {canRemove ? (
          <button type="button" className="icon-btn danger line-x" aria-label="apagar linha" onClick={onRemoveLine}>
            <Icon name="trash" />
          </button>
        ) : null}
      </div>
    </section>
  );
}

function Icon({ name }: { name: "sheets" | "plus" | "x" | "trash" | "back" }) {
  return (
    <svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round">
      {name === "sheets" ? (
        <>
          <rect x="7.5" y="3.5" width="11" height="13.5" rx="1.6" />
          <rect x="4" y="7.5" width="11" height="13" rx="1.6" />
          <path d="M7 12h5M7 15.5h5" />
        </>
      ) : null}
      {name === "back" ? <path d="M15 6L8 12l7 6" /> : null}
      {name === "plus" ? <path d="M12 5v14M5 12h14" /> : null}
      {name === "x" ? <path d="M7 7l10 10M17 7L7 17" /> : null}
      {name === "trash" ? (
        <>
          <path d="M5 7h14" />
          <path d="M9 7V5.5A1.5 1.5 0 0 1 10.5 4h3A1.5 1.5 0 0 1 15 5.5V7" />
          <path d="M7.2 7l.7 12a1.5 1.5 0 0 0 1.5 1.4h5.2a1.5 1.5 0 0 0 1.5-1.4l.7-12" />
          <path d="M10 11v6M14 11v6" />
        </>
      ) : null}
    </svg>
  );
}
