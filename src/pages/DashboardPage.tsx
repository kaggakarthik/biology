import { useEffect, useState } from 'react';
import { Bar, Doughnut, Line } from 'react-chartjs-2';
import { ArrowUpRight, RefreshCw } from 'lucide-react';
import '../lib/chartSetup';
import { useAuth } from '../context/AuthContext';
import { DashboardPayload, NavPageId } from '../types/ecogrow';

interface DashboardPageProps {
  onNavigate: (page: NavPageId) => void;
}

export function DashboardPage({ onNavigate }: DashboardPageProps) {
  const { apiFetch } = useAuth();
  const [data, setData] = useState<DashboardPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadDashboard = async () => {
    setLoading(true);
    setError(null);
    try {
      const payload = await apiFetch<DashboardPayload>('/api/dashboard');
      setData(payload);
    } catch (err: any) {
      setError(err.message || 'Unable to load dashboard telemetry.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadDashboard();
  }, []);

  if (loading) {
    return (
      <div className="space-y-6">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
          {Array.from({ length: 5 }).map((_, i) => (
            <div key={i} className="h-28 bg-white border border-slate-200 rounded-xl animate-pulse" />
          ))}
        </div>
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div className="h-80 bg-white border border-slate-200 rounded-xl animate-pulse" />
          <div className="h-80 bg-white border border-slate-200 rounded-xl animate-pulse" />
        </div>
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className="bg-white border border-rose-200 rounded-xl p-6 text-sm text-rose-800 flex items-center justify-between">
        <span>{error || 'No dashboard data available.'}</span>
        <button
          type="button"
          onClick={loadDashboard}
          className="px-4 py-2 bg-rose-700 text-white rounded-lg text-xs font-semibold"
        >
          Retry
        </button>
      </div>
    );
  }

  const { stats, testingStatus, latestBatches, compositionComparison, seedlingGrowthSeries, productionPerformance } =
    data;

  // Chart 1: Composition Comparison
  const compChartData = {
    labels: compositionComparison.map((c) => c.designCode),
    datasets: [
      {
        label: 'Compressive Strength (kPa)',
        data: compositionComparison.map((c) => c.avgStrength),
        backgroundColor: '#15803D',
        borderRadius: 4,
      },
      {
        label: 'Germination (%)',
        data: compositionComparison.map((c) => c.avgGermination),
        backgroundColor: '#0D9488',
        borderRadius: 4,
      },
      {
        label: '30d Biodegradation (%)',
        data: compositionComparison.map((c) => c.avgBio),
        backgroundColor: '#D97706',
        borderRadius: 4,
      },
    ],
  };

  // Chart 2: Seedling Growth Analysis
  const allDays = Array.from(
    new Set(seedlingGrowthSeries.flatMap((s) => s.observations.map((o) => o.dayNumber)))
  ).sort((a, b) => a - b);

  const lineColors = ['#15803D', '#2563EB', '#D97706', '#0D9488'];
  const growthChartData = {
    labels: allDays.map((d) => `Day ${d}`),
    datasets: seedlingGrowthSeries.map((plant, idx) => ({
      label: `${plant.plantName} (${plant.designCode})`,
      data: allDays.map((day) => {
        const match = plant.observations.find((o) => o.dayNumber === day);
        return match ? match.heightMm : null;
      }),
      borderColor: lineColors[idx % lineColors.length],
      backgroundColor: lineColors[idx % lineColors.length],
      tension: 0.25,
      spanGaps: true,
      pointRadius: 4,
    })),
  };

  // Chart 3: Production Performance
  const productionChartData = {
    labels: productionPerformance.map((p) => p.batchNumber),
    datasets: [
      {
        label: 'Pots Manufactured (qty)',
        data: productionPerformance.map((p) => p.quantity),
        backgroundColor: '#166534',
        borderRadius: 4,
      },
    ],
  };

  // Chart 4: Experimental Testing Status Doughnut
  const testingDoughnutData = {
    labels: ['Verified', 'Pending Review', 'Retest Required'],
    datasets: [
      {
        data: [testingStatus.verified, testingStatus.pending, testingStatus.retest],
        backgroundColor: ['#15803D', '#D97706', '#DC2626'],
        borderWidth: 0,
      },
    ],
  };

  return (
    <div className="space-y-6">
      {/* Header Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="font-display text-xl font-bold text-slate-900">
            Production & Experimental Overview
          </h2>
          <p className="text-sm text-slate-500">
            Live engineering telemetry aggregated from fabrication batches, lab tests, and seedling trials
          </p>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={loadDashboard}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 rounded-lg transition-colors whitespace-nowrap"
          >
            <RefreshCw className="h-3.5 w-3.5" />
            <span>Refresh Data</span>
          </button>
          <button
            type="button"
            onClick={() => onNavigate('designs')}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-emerald-700 hover:bg-emerald-800 rounded-lg transition-colors whitespace-nowrap"
          >
            <span>New Pot Design</span>
            <ArrowUpRight className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>

      {/* 5 Primary KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <div className="text-xs font-medium text-slate-500">Total Pots Manufactured</div>
          <div className="mt-2 flex items-baseline gap-1.5">
            <span className="text-2xl font-bold font-mono tabular-nums text-slate-900">
              {stats.totalPotsManufactured}
            </span>
            <span className="text-xs font-mono text-slate-400">units</span>
          </div>
          <div className="mt-2 text-xs text-emerald-700">
            {stats.totalPlasticReplaced} plastic pots displaced
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <div className="text-xs font-medium text-slate-500">Experimental Batches</div>
          <div className="mt-2 flex items-baseline gap-1.5">
            <span className="text-2xl font-bold font-mono tabular-nums text-slate-900">
              {stats.totalBatches}
            </span>
            <span className="text-xs font-mono text-slate-400">batches</span>
          </div>
          <div className="mt-2 text-xs text-slate-500">
            10-stage fabrication workflow
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <div className="text-xs font-medium text-slate-500">Total Materials Used</div>
          <div className="mt-2 flex items-baseline gap-1.5">
            <span className="text-2xl font-bold font-mono tabular-nums text-slate-900">
              {stats.totalMaterialsUsedKg.toFixed(2)}
            </span>
            <span className="text-xs font-mono text-slate-400">kg</span>
          </div>
          <div className="mt-2 text-xs text-slate-500">
            {stats.totalPlasticSavedKg.toFixed(2)} kg HDPE avoided
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <div className="text-xs font-medium text-slate-500">Plants Monitored</div>
          <div className="mt-2 flex items-baseline gap-1.5">
            <span className="text-2xl font-bold font-mono tabular-nums text-slate-900">
              {stats.totalPlantsMonitored}
            </span>
            <span className="text-xs font-mono text-slate-400">specimens</span>
          </div>
          <div className="mt-2 text-xs text-slate-500">
            Active greenhouse trials
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <div className="text-xs font-medium text-slate-500">Avg. Manufacturing Cost</div>
          <div className="mt-2 flex items-baseline gap-1.5">
            <span className="text-2xl font-bold font-mono tabular-nums text-slate-900">
              ${stats.avgManufacturingCost.toFixed(3)}
            </span>
            <span className="text-xs font-mono text-slate-400">/ pot</span>
          </div>
          <div className="mt-2 text-xs text-slate-500">
            Material + press + labour
          </div>
        </div>
      </div>

      {/* Primary Charts Row */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h3 className="font-display text-base font-semibold text-slate-900">
                Pot Composition Comparison
              </h3>
              <p className="text-xs text-slate-500">
                Measured mechanical strength, germination, and 30-day biodegradation
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('comparison')}
              className="text-xs font-semibold text-emerald-700 hover:underline whitespace-nowrap"
            >
              Full Matrix
            </button>
          </div>
          <div className="h-72">
            <Bar
              data={compChartData}
              options={{
                responsive: true,
                maintainAspectRatio: false,
                scales: { y: { beginAtZero: true } },
              }}
            />
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h3 className="font-display text-base font-semibold text-slate-900">
                Seedling Growth Analysis
              </h3>
              <p className="text-xs text-slate-500">
                Shoot height progression (mm) across biodegradable pot formulations
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('growth')}
              className="text-xs font-semibold text-emerald-700 hover:underline whitespace-nowrap"
            >
              Log Observation
            </button>
          </div>
          <div className="h-72">
            <Line
              data={growthChartData}
              options={{
                responsive: true,
                maintainAspectRatio: false,
                scales: {
                  y: {
                    beginAtZero: true,
                    title: { display: true, text: 'Height (mm)' },
                  },
                },
              }}
            />
          </div>
        </div>
      </div>

      {/* Secondary Row: Production Performance + Testing Status */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 bg-white border border-slate-200 rounded-xl p-5">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h3 className="font-display text-base font-semibold text-slate-900">
                Production Performance by Batch
              </h3>
              <p className="text-xs text-slate-500">
                Fabricated pot output across recorded manufacturing runs
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('manufacturing')}
              className="text-xs font-semibold text-emerald-700 hover:underline whitespace-nowrap"
            >
              Manage Batches
            </button>
          </div>
          <div className="h-64">
            <Bar
              data={productionChartData}
              options={{
                responsive: true,
                maintainAspectRatio: false,
                scales: { y: { beginAtZero: true } },
              }}
            />
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-5 flex flex-col justify-between">
          <div className="flex items-center justify-between mb-2">
            <div>
              <h3 className="font-display text-base font-semibold text-slate-900">
                Experimental Testing Status
              </h3>
              <p className="text-xs text-slate-500">
                {testingStatus.total} recorded lab test evaluations
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('testing')}
              className="text-xs font-semibold text-emerald-700 hover:underline whitespace-nowrap"
            >
              View Tests
            </button>
          </div>

          <div className="h-44 my-2 flex items-center justify-center">
            <Doughnut
              data={testingDoughnutData}
              options={{
                responsive: true,
                maintainAspectRatio: false,
                cutout: '64%',
              }}
            />
          </div>

          <div className="grid grid-cols-3 gap-2 pt-3 border-t border-slate-100 text-center">
            <div>
              <div className="text-lg font-bold font-mono tabular-nums text-emerald-700">
                {testingStatus.verified}
              </div>
              <div className="text-xs text-slate-500">Verified</div>
            </div>
            <div>
              <div className="text-lg font-bold font-mono tabular-nums text-amber-600">
                {testingStatus.pending}
              </div>
              <div className="text-xs text-slate-500">Pending</div>
            </div>
            <div>
              <div className="text-lg font-bold font-mono tabular-nums text-rose-600">
                {testingStatus.retest}
              </div>
              <div className="text-xs text-slate-500">Retest</div>
            </div>
          </div>
        </div>
      </div>

      {/* Latest Manufacturing Activities Table */}
      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
          <div>
            <h3 className="font-display text-base font-semibold text-slate-900">
              Latest Manufacturing Activities
            </h3>
            <p className="text-xs text-slate-500">
              Recent fabrication batches and 10-step progress status
            </p>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('manufacturing')}
            className="text-xs font-semibold text-emerald-700 hover:underline"
          >
            Open Workflow
          </button>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-xs font-medium text-slate-500">
                <th className="py-3 px-4">Batch Number</th>
                <th className="py-3 px-4">Pot Design</th>
                <th className="py-3 px-4">Production Date</th>
                <th className="py-3 px-4 text-right">Quantity</th>
                <th className="py-3 px-4 text-right">Workflow Step</th>
                <th className="py-3 px-4">Operator</th>
                <th className="py-3 px-4">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-sm">
              {latestBatches.map((batch) => (
                <tr key={batch.id} className="hover:bg-slate-50/80 transition-colors">
                  <td className="py-3 px-4 font-mono text-xs font-semibold text-slate-900">
                    {batch.batchNumber}
                  </td>
                  <td className="py-3 px-4 text-slate-700">
                    <span className="font-mono text-xs text-slate-500 mr-1.5">{batch.designCode}</span>
                    <span>{batch.designName}</span>
                  </td>
                  <td className="py-3 px-4 font-mono tabular-nums text-xs text-slate-600">
                    {batch.productionDate}
                  </td>
                  <td className="py-3 px-4 font-mono tabular-nums text-right text-slate-900">
                    {batch.productionQuantity}
                  </td>
                  <td className="py-3 px-4 font-mono tabular-nums text-right text-slate-700">
                    {batch.currentStep} / 10
                  </td>
                  <td className="py-3 px-4 text-slate-600">{batch.operatorName}</td>
                  <td className="py-3 px-4 text-xs font-medium">
                    <span
                      className={
                        batch.status === 'Completed'
                          ? 'text-emerald-700'
                          : batch.status === 'Drying'
                          ? 'text-amber-700'
                          : 'text-slate-700'
                      }
                    >
                      {batch.status === 'Completed'
                        ? '● Completed'
                        : batch.status === 'Drying'
                        ? '◐ Drying'
                        : `◐ ${batch.status}`}
                    </span>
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
