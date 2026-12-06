import { useEffect, useState } from 'react';
import { Bar } from 'react-chartjs-2';
import { Award, RefreshCw } from 'lucide-react';
import '../lib/chartSetup';
import { useAuth } from '../context/AuthContext';
import { ComparisonPayload } from '../types/ecogrow';

export function ComparisonPage() {
  const { apiFetch } = useAuth();
  const [data, setData] = useState<ComparisonPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadComparison = async () => {
    setLoading(true);
    setError(null);
    try {
      const payload = await apiFetch<ComparisonPayload>('/api/comparison');
      setData(payload);
    } catch (err: any) {
      setError(err.message || 'Failed to compute material optimization comparison.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadComparison();
  }, []);

  if (loading) {
    return <div className="h-64 bg-white border border-slate-200 rounded-xl animate-pulse" />;
  }

  if (error || !data) {
    return (
      <div className="bg-white border border-rose-200 rounded-xl p-6 text-sm text-rose-800">
        {error || 'No comparison data available.'}
      </div>
    );
  }

  const { evaluated, ranked, leaders } = data;

  const barChartData = {
    labels: evaluated.map((e) => e.designCode),
    datasets: [
      {
        label: 'Compressive Strength (kPa)',
        data: evaluated.map((e) => e.metrics.avgStrengthKpa || 0),
        backgroundColor: '#15803D',
        borderRadius: 4,
      },
      {
        label: 'Water Absorption (%)',
        data: evaluated.map((e) => e.metrics.avgWaterAbsorptionPct || 0),
        backgroundColor: '#0D9488',
        borderRadius: 4,
      },
      {
        label: '30d Biodegradation (%)',
        data: evaluated.map((e) => e.metrics.avgBiodegradationPct30d || 0),
        backgroundColor: '#D97706',
        borderRadius: 4,
      },
    ],
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="font-display text-xl font-bold text-slate-900">
            Empirical Material Optimization & Comparison
          </h2>
          <p className="text-sm text-slate-500">
            Rankings and category leaders computed directly from recorded laboratory tests and batch cost entries
          </p>
        </div>
        <button
          type="button"
          onClick={loadComparison}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 rounded-lg whitespace-nowrap shrink-0"
        >
          <RefreshCw className="h-3.5 w-3.5" />
          <span>Recalculate</span>
        </button>
      </div>

      {/* Empirical Leaders Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white border border-emerald-200 rounded-xl p-5">
          <div className="flex items-center justify-between text-xs font-medium text-emerald-700">
            <span>Balanced Optimal Blend</span>
            <Award className="h-4 w-4" />
          </div>
          <div className="mt-2 font-mono text-xl font-bold text-slate-900">
            {leaders.bestOverall ? leaders.bestOverall.designCode : 'Insufficient Tests'}
          </div>
          <div className="mt-1 text-xs text-slate-600 truncate">
            {leaders.bestOverall
              ? `${leaders.bestOverall.name} (Index: ${leaders.bestOverall.compositeIndex})`
              : 'Record experimental tests to rank'}
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <div className="text-xs font-medium text-slate-500">Highest Compressive Strength</div>
          <div className="mt-2 font-mono text-xl font-bold text-slate-900">
            {leaders.strongestPot ? `${leaders.strongestPot.designCode}` : '-'}
          </div>
          <div className="mt-1 text-xs font-mono tabular-nums text-slate-600">
            {leaders.strongestPot?.value ? `${leaders.strongestPot.value} kPa mean load` : 'No test data'}
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <div className="text-xs font-medium text-slate-500">Fastest 30-Day Biodegradation</div>
          <div className="mt-2 font-mono text-xl font-bold text-slate-900">
            {leaders.fastestDegrading ? `${leaders.fastestDegrading.designCode}` : '-'}
          </div>
          <div className="mt-1 text-xs font-mono tabular-nums text-slate-600">
            {leaders.fastestDegrading?.value
              ? `${leaders.fastestDegrading.value}% mass loss in soil`
              : 'No test data'}
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <div className="text-xs font-medium text-slate-500">Lowest Unit Production Cost</div>
          <div className="mt-2 font-mono text-xl font-bold text-slate-900">
            {leaders.lowestCost ? `${leaders.lowestCost.designCode}` : '-'}
          </div>
          <div className="mt-1 text-xs font-mono tabular-nums text-slate-600">
            {leaders.lowestCost ? `$${leaders.lowestCost.value.toFixed(3)} / pot` : '-'}
          </div>
        </div>
      </div>

      {/* Chart + Composite Index Ranking */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-7 bg-white border border-slate-200 rounded-xl p-5">
          <h3 className="font-display text-base font-semibold text-slate-900 mb-1">
            Fibre Composition Performance Chart
          </h3>
          <p className="text-xs text-slate-500 mb-4">
            Empirical averages calculated from all recorded lab tests per pot design
          </p>
          <div className="h-72">
            <Bar
              data={barChartData}
              options={{
                responsive: true,
                maintainAspectRatio: false,
                scales: { y: { beginAtZero: true } },
              }}
            />
          </div>
        </div>

        <div className="lg:col-span-5 bg-white border border-slate-200 rounded-xl p-5 space-y-4">
          <div>
            <h3 className="font-display text-base font-semibold text-slate-900">
              Empirical Weighted Ranking
            </h3>
            <p className="text-xs text-slate-500">
              Weighted across Strength (30%), Germination (25%), Moisture Retention (20%), Bio-Decay (15%), and Cost Efficiency (10%)
            </p>
          </div>

          <div className="space-y-3">
            {ranked.length === 0 ? (
              <p className="text-xs text-slate-500 py-4">
                No experimental test records found for ranking.
              </p>
            ) : (
              ranked.map((item, idx) => (
                <div
                  key={item.designId}
                  className="border border-slate-200 rounded-lg p-3.5 space-y-2"
                >
                  <div className="flex items-center justify-between">
                    <div className="text-sm font-semibold text-slate-900">
                      <span className="font-mono text-xs text-emerald-700 mr-2">#{idx + 1}</span>
                      {item.designCode} · {item.name}
                    </div>
                    <span className="font-mono tabular-nums text-sm font-bold text-emerald-700">
                      {item.compositeIndex} pts
                    </span>
                  </div>
                  <div className="h-1.5 bg-slate-100 rounded-full overflow-hidden">
                    <div
                      className="h-full bg-emerald-700"
                      style={{ width: `${Math.min(100, item.compositeIndex)}%` }}
                    />
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      </div>

      {/* Full Side-by-Side Comparison Matrix */}
      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200">
          <h3 className="font-display text-base font-bold text-slate-900">
            Composition & Performance Matrix
          </h3>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-xs font-medium text-slate-500">
                <th className="py-3 px-4">Pot Design</th>
                <th className="py-3 px-4">Fibre & Pulp Fractions</th>
                <th className="py-3 px-4 text-right">Tests</th>
                <th className="py-3 px-4 text-right">Strength</th>
                <th className="py-3 px-4 text-right">Water Abs.</th>
                <th className="py-3 px-4 text-right">Moisture Ret.</th>
                <th className="py-3 px-4 text-right">Bio 30d</th>
                <th className="py-3 px-4 text-right">Germination</th>
                <th className="py-3 px-4 text-right">Unit Cost</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-xs">
              {evaluated.map((row) => (
                <tr key={row.designId} className="hover:bg-slate-50/70">
                  <td className="py-3.5 px-4">
                    <div className="font-mono font-bold text-emerald-700">{row.designCode}</div>
                    <div className="font-semibold text-slate-900">{row.name}</div>
                  </td>
                  <td className="py-3.5 px-4 text-slate-600 max-w-xs">
                    {row.combinations.map((c) => `${c.materialName} (${c.percentage}%)`).join(' · ')}
                  </td>
                  <td className="py-3.5 px-4 font-mono tabular-nums text-right text-slate-700">
                    {row.testCount}
                  </td>
                  <td className="py-3.5 px-4 font-mono tabular-nums text-right font-semibold text-slate-900">
                    {row.metrics.avgStrengthKpa !== null ? `${row.metrics.avgStrengthKpa} kPa` : '—'}
                  </td>
                  <td className="py-3.5 px-4 font-mono tabular-nums text-right text-slate-700">
                    {row.metrics.avgWaterAbsorptionPct !== null ? `${row.metrics.avgWaterAbsorptionPct}%` : '—'}
                  </td>
                  <td className="py-3.5 px-4 font-mono tabular-nums text-right text-slate-700">
                    {row.metrics.avgMoistureRetentionPct !== null ? `${row.metrics.avgMoistureRetentionPct}%` : '—'}
                  </td>
                  <td className="py-3.5 px-4 font-mono tabular-nums text-right text-slate-700">
                    {row.metrics.avgBiodegradationPct30d !== null ? `${row.metrics.avgBiodegradationPct30d}%` : '—'}
                  </td>
                  <td className="py-3.5 px-4 font-mono tabular-nums text-right text-slate-700">
                    {row.metrics.avgGerminationPct !== null ? `${row.metrics.avgGerminationPct}%` : '—'}
                  </td>
                  <td className="py-3.5 px-4 font-mono tabular-nums text-right font-semibold text-slate-900">
                    ${row.metrics.avgCostPerPot.toFixed(3)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
