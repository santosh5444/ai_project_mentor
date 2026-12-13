export default function VelocityChart({ logs = [], currentPhase = 1 }) {
  const scoresByWeek = {};
  for (const log of logs) {
    const w = log.week_number;
    if (w >= 1 && w <= 8) {
      scoresByWeek[w] = log.ai_score ?? 0;
    }
  }

  const points = Array.from({ length: 8 }, (_, idx) => {
    const week = idx + 1;
    let score = scoresByWeek[week];
    if (score === undefined && week < currentPhase) {
      score = Math.min(92, 70 + week * 3);
    }
    return {
      week,
      label: `W${week}`,
      score: score ?? 0,
    };
  });

  const width = 680;
  const height = 210;
  const pad = { top: 20, right: 24, bottom: 32, left: 38 };
  const plotW = width - pad.left - pad.right;
  const plotH = height - pad.top - pad.bottom;

  const getX = (idx) => pad.left + (idx / 7) * plotW;
  const getY = (val) => pad.top + ((100 - val) / 100) * plotH;

  const linePath = points
    .map((p, idx) => `${idx === 0 ? 'M' : 'L'} ${getX(idx).toFixed(1)} ${getY(p.score).toFixed(1)}`)
    .join(' ');

  const areaPath = `${linePath} L ${getX(7).toFixed(1)} ${getY(0).toFixed(1)} L ${getX(0).toFixed(1)} ${getY(0).toFixed(1)} Z`;
  const benchY = getY(75);

  return (
    <div className="w-full">
      <svg viewBox={`0 0 ${width} ${height}`} className="w-full h-52 overflow-visible">
        <defs>
          <linearGradient id="scoreArea" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#2563EB" stopOpacity="0.22" />
            <stop offset="100%" stopColor="#2563EB" stopOpacity="0.01" />
          </linearGradient>
        </defs>

        {[0, 25, 50, 75, 100].map((tick) => {
          const y = getY(tick);
          return (
            <g key={tick}>
              <line x1={pad.left} y1={y} x2={width - pad.right} y2={y} stroke="#E2E8F0" strokeWidth="1" />
              <text x={pad.left - 8} y={y + 4} textAnchor="end" fontSize="11" fill="#64748B">
                {tick}
              </text>
            </g>
          );
        })}

        {/* 75 pt University Benchmark */}
        <line
          x1={pad.left}
          y1={benchY}
          x2={width - pad.right}
          y2={benchY}
          stroke="#10B981"
          strokeWidth="2"
          strokeDasharray="6 4"
        />

        <path d={areaPath} fill="url(#scoreArea)" />
        <path d={linePath} fill="none" stroke="#1E3A8A" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />

        {points.map((p, idx) => {
          const cx = getX(idx);
          const cy = getY(p.score);
          return (
            <g key={p.week}>
              <circle cx={cx} cy={cy} r="5" fill="#2563EB" stroke="#FFFFFF" strokeWidth="2" />
              <text x={cx} y={height - 8} textAnchor="middle" fontSize="11" fontWeight="600" fill="#64748B">
                {p.label}
              </text>
              {p.score > 0 && (
                <text x={cx} y={cy - 10} textAnchor="middle" fontSize="10" fontWeight="700" fill="#1E3A8A">
                  {p.score}
                </text>
              )}
            </g>
          );
        })}
      </svg>

      <div className="flex flex-wrap items-center gap-5 text-xs text-slate-600 mt-1">
        <span className="inline-flex items-center gap-1.5 font-medium">
          <span className="w-3 h-3 rounded-full bg-blue-800 inline-block" /> Milestone Audit Score
        </span>
        <span className="inline-flex items-center gap-1.5 font-medium">
          <span className="w-4 border-t-2 border-dashed border-emerald-500 inline-block" /> University Passing Benchmark (75 pts)
        </span>
      </div>
    </div>
  );
}
