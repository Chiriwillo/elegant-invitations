import { useMemo, useState } from "react";
import {
  ResponsiveContainer,
  ComposedChart,
  Area,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
} from "recharts";

type RrdPayload = {
  meta: {
    start: number;
    step: number;
  };
  data: Array<Array<number | null>>;
};

type GraphPoint = {
  time: string;
  rxIn: number | null;
  rxOut: number | null;
};

const SAMPLE_JSON = `{
  "about": "RRDtool graph JSON output",
  "meta": {
    "start": 1777402200,
    "end": 1777488600,
    "step": 600,
    "legend": ["Rx", "Rx", "", "", "", "", "", ""]
  },
  "data": [
    [null, null, null, null, null, null, null, null],
    [66980.8, 213843.1, 280823.9, 280823.9, -220529.5, -60183.7, -280713.2, -280713.2],
    [92229.9, 301056.2, 393286.2, 393286.2, -307733.9, -85893.1, -393627.1, -393627.1],
    [84868.6, 281617.5, 366486.2, 366486.2, -288518.6, -78233.8, -366752.6, -366752.6]
  ]
}`;

const compact = new Intl.NumberFormat("es-MX", {
  notation: "compact",
  maximumFractionDigits: 2,
});

const formatBits = (value: number | null) => {
  if (value === null) return "-";
  return `${compact.format(value)} bps`;
};

const Index = () => {
  const [rawJson, setRawJson] = useState(SAMPLE_JSON);
  const [error, setError] = useState<string | null>(null);

  const chartData = useMemo<GraphPoint[]>(() => {
    try {
      const parsed = JSON.parse(rawJson) as RrdPayload;
      if (!parsed?.meta?.start || !parsed?.meta?.step || !Array.isArray(parsed?.data)) {
        throw new Error("Falta meta.start, meta.step o data[].");
      }

      const points = parsed.data.map((row, index) => {
        const timestamp = (parsed.meta.start + index * parsed.meta.step) * 1000;
        const date = new Date(timestamp);

        return {
          time: `${date.getUTCHours().toString().padStart(2, "0")}:${date
            .getUTCMinutes()
            .toString()
            .padStart(2, "0")}`,
          rxIn: row?.[0] ?? null,
          rxOut: row?.[4] ? Math.abs(row[4]) : null,
        };
      });

      setError(null);
      return points;
    } catch (parseError) {
      setError(parseError instanceof Error ? parseError.message : "JSON inválido.");
      return [];
    }
  }, [rawJson]);

  const stats = useMemo(() => {
    const inValues = chartData.map((point) => point.rxIn).filter((v): v is number => v !== null);
    const outValues = chartData.map((point) => point.rxOut).filter((v): v is number => v !== null);

    const avg = (values: number[]) =>
      values.length ? values.reduce((acc, n) => acc + n, 0) / values.length : null;

    return {
      maxIn: inValues.length ? Math.max(...inValues) : null,
      maxOut: outValues.length ? Math.max(...outValues) : null,
      avgIn: avg(inValues),
      avgOut: avg(outValues),
    };
  }, [chartData]);

  return (
    <main className="min-h-screen bg-slate-950 text-slate-100 p-4 md:p-8">
      <div className="mx-auto max-w-7xl grid gap-6 lg:grid-cols-2">
        <section className="rounded-xl border border-slate-700 bg-slate-900 p-4">
          <h1 className="text-2xl font-semibold mb-2">Traductor RRDtool → Gráficas</h1>
          <p className="text-sm text-slate-400 mb-4">
            Pega el JSON exportado por RRDtool. Se grafica Rx entrada (columna 0) y Rx salida
            absoluta (columna 4).
          </p>
          <textarea
            className="w-full h-[70vh] rounded-md bg-slate-950 border border-slate-700 p-3 font-mono text-xs"
            value={rawJson}
            onChange={(event) => setRawJson(event.target.value)}
            spellCheck={false}
          />
          {error && <p className="text-rose-400 text-sm mt-3">Error: {error}</p>}
        </section>

        <section className="rounded-xl border border-slate-700 bg-slate-900 p-4 flex flex-col gap-4">
          <div className="grid grid-cols-2 gap-3 text-sm">
            <div className="rounded-lg bg-slate-950 p-3 border border-slate-700">
              <p className="text-slate-400">Promedio Rx In</p>
              <p className="text-lg font-semibold">{formatBits(stats.avgIn)}</p>
            </div>
            <div className="rounded-lg bg-slate-950 p-3 border border-slate-700">
              <p className="text-slate-400">Máximo Rx In</p>
              <p className="text-lg font-semibold">{formatBits(stats.maxIn)}</p>
            </div>
            <div className="rounded-lg bg-slate-950 p-3 border border-slate-700">
              <p className="text-slate-400">Promedio Rx Out</p>
              <p className="text-lg font-semibold">{formatBits(stats.avgOut)}</p>
            </div>
            <div className="rounded-lg bg-slate-950 p-3 border border-slate-700">
              <p className="text-slate-400">Máximo Rx Out</p>
              <p className="text-lg font-semibold">{formatBits(stats.maxOut)}</p>
            </div>
          </div>

          <div className="h-[55vh] rounded-lg bg-slate-950 p-2 border border-slate-700">
            <ResponsiveContainer width="100%" height="100%">
              <ComposedChart data={chartData}>
                <CartesianGrid strokeDasharray="3 3" stroke="#334155" />
                <XAxis dataKey="time" stroke="#94a3b8" minTickGap={24} />
                <YAxis stroke="#94a3b8" tickFormatter={(value) => compact.format(value)} />
                <Tooltip
                  formatter={(value: number) => formatBits(value)}
                  contentStyle={{ background: "#020617", border: "1px solid #334155" }}
                />
                <Legend />
                <Area
                  type="monotone"
                  dataKey="rxIn"
                  fill="#0ea5e9"
                  stroke="#38bdf8"
                  fillOpacity={0.25}
                  name="Rx In"
                />
                <Line
                  type="monotone"
                  dataKey="rxOut"
                  stroke="#f97316"
                  dot={false}
                  strokeWidth={2}
                  name="Rx Out"
                />
              </ComposedChart>
            </ResponsiveContainer>
          </div>
        </section>
      </div>
    </main>
  );
};

export default Index;
