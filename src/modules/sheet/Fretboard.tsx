import { barreOf } from "../../shared/chords.ts";

const STRING_X = [18, 30, 42, 54, 66, 78];
const GAP = 18;

type Props = { frets: readonly number[]; label: string };

export function Fretboard({ frets, label }: Props) {
  const positive = frets.filter((fret) => fret > 0);
  const min = positive.length > 0 ? Math.min(...positive) : 1;
  const max = positive.length > 0 ? Math.max(...positive) : 1;
  const usesNut = frets.some((fret) => fret === 0) || min <= 1;
  const start = usesNut ? 1 : min;
  const span = Math.max(4, max - start + 1);
  const boardTop = 26;
  const boardBottom = boardTop + span * GAP;
  const barre = barreOf(frets);
  const center = (STRING_X[0] + STRING_X[5]) / 2;

  return (
    <svg className="neck" viewBox={`0 0 96 ${boardBottom + 10}`} role="img" aria-label={label}>
      <rect x="12" y={boardTop} width="72" height={boardBottom - boardTop} rx="4" fill="#4a2c1c" />
      {usesNut ? (
        <rect x="12" y={boardTop - 4} width="72" height="5" rx="1" fill="#f3ead7" />
      ) : (
        <text x="4" y={boardTop + GAP * 0.72} fill="#6f5b45" fontSize="11" fontFamily="Atkinson Hyperlegible, sans-serif">
          {start}
        </text>
      )}
      {Array.from({ length: span + 1 }, (_, index) => (
        <line
          key={index}
          x1="12"
          x2="84"
          y1={boardTop + index * GAP}
          y2={boardTop + index * GAP}
          stroke="#c6a36a"
          strokeWidth={index === 0 && !usesNut ? 2 : 1}
        />
      ))}
      {[3, 5, 7, 9].map((fret) => {
        if (fret < start || fret >= start + span) return null;
        return (
          <circle
            key={fret}
            cx={center}
            cy={boardTop + (fret - start + 0.5) * GAP}
            r="2.4"
            fill="rgba(247, 241, 230, 0.35)"
          />
        );
      })}
      {STRING_X.map((x, index) => (
        <line
          key={x}
          x1={x}
          x2={x}
          y1={boardTop - (usesNut ? 4 : 0)}
          y2={boardBottom}
          stroke="rgba(244, 236, 221, 0.8)"
          strokeWidth={1.7 - index * 0.16}
        />
      ))}
      {barre ? (
        <rect
          x={STRING_X[barre.from] - 6}
          y={boardTop + (barre.fret - start) * GAP + 4}
          width={STRING_X[barre.to] - STRING_X[barre.from] + 12}
          height="10"
          rx="5"
          fill="#f7f1e6"
        />
      ) : null}
      {frets.map((fret, index) => {
        const x = STRING_X[index];
        if (fret < 0) {
          return (
            <text key={index} x={x} y="14" textAnchor="middle" fill="#2c2118" fontSize="12" fontFamily="Atkinson Hyperlegible, sans-serif">
              ×
            </text>
          );
        }
        if (fret === 0) {
          return <circle key={index} cx={x} cy="10" r="4" fill="none" stroke="#2c2118" strokeWidth="1.4" />;
        }
        return (
          <circle
            key={index}
            cx={x}
            cy={boardTop + (fret - start + 0.5) * GAP}
            r="5"
            fill="#f7f1e6"
          />
        );
      })}
    </svg>
  );
}
