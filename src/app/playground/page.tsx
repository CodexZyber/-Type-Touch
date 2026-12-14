import type { Metadata } from 'next';
import PracticeArena from './PracticeArena';

export const metadata: Metadata = {
  title: 'Typing Playground | Tensor School',
  description: 'Practice touch typing at your own pace with instant speed and accuracy feedback.',
};

export default function PlaygroundPage() {
  return (
    <div className="w-full max-w-5xl mx-auto px-4 sm:px-8 pt-6 sm:pt-12 pb-10">
      <div className="flex items-center justify-between gap-4 mb-6 sm:mb-8">
        <div>
          <h1 className="text-3xl sm:text-[2.5rem] sm:leading-tight font-extrabold tracking-tight">
            Typing Playground
          </h1>
          <p className="mt-2 text-sm sm:text-base text-slate-600">
            Practice at your own pace. Your scores stay off the leaderboard.
          </p>
        </div>
        <KeyboardArt />
      </div>
      <PracticeArena />
    </div>
  );
}

function KeyboardArt() {
  return (
    <svg aria-hidden="true" viewBox="0 0 220 100" className="hidden sm:block w-48 shrink-0">
      <path fill="#10b981" d="M18 30q2 11 12 12-10 1-12 12-2-11-12-12 10-1 12-12M199 53q1 8 8 9-7 1-8 9-1-8-8-9 7-1 8-9" />
      <path stroke="#818cf8" strokeWidth="3" strokeLinecap="round" d="m29 12 4 7m-15 0 7 5m172-2 11-5m-8 13 8 1" />
      <g transform="translate(34 25) rotate(-7 72 28)">
        <rect y="6" width="150" height="57" rx="10" fill="#4338ca" />
        <rect width="150" height="57" rx="10" fill="#c7d2fe" stroke="#6366f1" strokeWidth="2" />
        {[0, 1, 2].map(row => (
          <g key={row} transform={`translate(${row === 1 ? 15 : 7} ${7 + row * 15})`}>
            {Array.from({ length: row === 1 ? 8 : 9 }, (_, column) => {
              const space = row === 2 && column === 2;
              if (row === 2 && column > 2 && column < 7) return null;
              const accent = (row === 0 && column === 8) || (row === 1 && (column === 2 || column === 5));
              return (
                <g key={column} transform={`translate(${column * 15.25} 0)`}>
                  <rect y="2" width={space ? 73 : 12} height="11" rx="3" fill={space ? '#059669' : '#818cf8'} />
                  <rect width={space ? 73 : 12} height="11" rx="3" fill={space ? '#34d399' : accent ? '#4f46e5' : '#fff'} />
                </g>
              );
            })}
          </g>
        ))}
      </g>
    </svg>
  );
}
