interface SparklineProps {
  data: { date: string; value: number }[];
  color: string;
  height?: number;
}

export function Sparkline({ data, color, height = 38 }: SparklineProps) {
  if (!data || data.length < 2) {
    return <div style={{ height }} className="w-full rounded bg-slate-50" />;
  }

  const width = 160;
  const pad = 4;
  const values = data.map((d) => d.value);
  const min = Math.min(...values);
  const max = Math.max(...values);
  const span = max - min || 1;

  const points = values.map((v, idx) => {
    const x = pad + (idx / (values.length - 1)) * (width - pad * 2);
    const y = pad + (1 - (v - min) / span) * (height - pad * 2);
    return `${x.toFixed(1)},${y.toFixed(1)}`;
  });

  const areaPoints = `${pad},${height - pad} ${points.join(' ')} ${width - pad},${height - pad}`;
  const lastPt = points[points.length - 1].split(',');

  return (
    <svg
      viewBox={`0 0 ${width} ${height}`}
      className="w-full overflow-visible"
      style={{ height }}
      aria-hidden="true"
    >
      <polygon points={areaPoints} fill={color} fillOpacity={0.1} />
      <polyline
        fill="none"
        stroke={color}
        strokeWidth={2}
        strokeLinecap="round"
        strokeLinejoin="round"
        points={points.join(' ')}
      />
      <circle cx={lastPt[0]} cy={lastPt[1]} r={3} fill={color} />
    </svg>
  );
}
