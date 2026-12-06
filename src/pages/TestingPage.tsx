import React, { useEffect, useMemo, useState } from 'react';
import { Bar, Radar } from 'react-chartjs-2';
import { Edit3, Plus, Search, Trash2 } from 'lucide-react';
import '../lib/chartSetup';
import { useAuth } from '../context/AuthContext';
import { ExperimentalTest, ManufacturingBatch, PotDesign } from '../types/ecogrow';

interface TestingPageProps {
  onNotify: (type: 'success' | 'error', message: string) => void;
}

export function TestingPage({ onNotify }: TestingPageProps) {
  const { apiFetch } = useAuth();
  const [tests, setTests] = useState<ExperimentalTest[]>([]);
  const [designs, setDesigns] = useState<PotDesign[]>([]);
  const [batches, setBatches] = useState<ManufacturingBatch[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState<number | null>(null);

  const [formState, setFormState] = useState({
    testCode: '',
    potDesignId: '',
    batchId: '',
    testDate: new Date().toISOString().slice(0, 10),
    waterAbsorptionPct: '140',
    compressiveStrengthKpa: '185',
    potWeightG: '28',
    moistureRetentionPct: '66',
    biodegradationRatePct30d: '50',
    germinationPct: '92',
    seedlingGrowthRateMmDay: '4.9',
    status: 'Verified',
    testerNotes: '',
  });

  const loadData = async () => {
    setLoading(true);
    try {
      const [tList, dList, bList] = await Promise.all([
        apiFetch<ExperimentalTest[]>('/api/tests'),
        apiFetch<PotDesign[]>('/api/designs'),
        apiFetch<ManufacturingBatch[]>('/api/batches'),
      ]);
      setTests(tList);
      setDesigns(dList);
      setBatches(bList);
      if (dList.length > 0 && !formState.potDesignId) {
        setFormState((s) => ({
          ...s,
          potDesignId: String(dList[0].id),
          batchId: bList[0] ? String(bList[0].id) : '',
          testCode: `EXP-${String(tList.length + 1).padStart(3, '0')}`,
        }));
      }
    } catch (err: any) {
      onNotify('error', err.message || 'Failed to load experimental tests.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const filtered = useMemo(() => {
    if (!search.trim()) return tests;
    const q = search.toLowerCase();
    return tests.filter(
      (t) =>
        t.testCode.toLowerCase().includes(q) ||
        t.designCode.toLowerCase().includes(q) ||
        t.designName.toLowerCase().includes(q)
    );
  }, [tests, search]);

  const openCreate = () => {
    setEditingId(null);
    setFormState({
      testCode: `EXP-${String(tests.length + 1).padStart(3, '0')}`,
      potDesignId: designs[0] ? String(designs[0].id) : '',
      batchId: batches[0] ? String(batches[0].id) : '',
      testDate: new Date().toISOString().slice(0, 10),
      waterAbsorptionPct: '140',
      compressiveStrengthKpa: '185',
      potWeightG: '28',
      moistureRetentionPct: '66',
      biodegradationRatePct30d: '50',
      germinationPct: '92',
      seedlingGrowthRateMmDay: '4.9',
      status: 'Verified',
      testerNotes: '',
    });
    setShowForm(true);
  };

  const openEdit = (t: ExperimentalTest) => {
    setEditingId(t.id);
    setFormState({
      testCode: t.testCode,
      potDesignId: String(t.potDesignId),
      batchId: t.batchId ? String(t.batchId) : '',
      testDate: t.testDate,
      waterAbsorptionPct: String(t.waterAbsorptionPct),
      compressiveStrengthKpa: String(t.compressiveStrengthKpa),
      potWeightG: String(t.potWeightG),
      moistureRetentionPct: String(t.moistureRetentionPct),
      biodegradationRatePct30d: String(t.biodegradationRatePct30d),
      germinationPct: String(t.germinationPct),
      seedlingGrowthRateMmDay: String(t.seedlingGrowthRateMmDay),
      status: t.status,
      testerNotes: t.testerNotes,
    });
    setShowForm(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const payload = {
        ...formState,
        potDesignId: Number(formState.potDesignId),
        batchId: formState.batchId ? Number(formState.batchId) : null,
        waterAbsorptionPct: Number(formState.waterAbsorptionPct),
        compressiveStrengthKpa: Number(formState.compressiveStrengthKpa),
        potWeightG: Number(formState.potWeightG),
        moistureRetentionPct: Number(formState.moistureRetentionPct),
        biodegradationRatePct30d: Number(formState.biodegradationRatePct30d),
        germinationPct: Number(formState.germinationPct),
        seedlingGrowthRateMmDay: Number(formState.seedlingGrowthRateMmDay),
      };

      if (editingId) {
        await apiFetch(`/api/tests/${editingId}`, {
          method: 'PUT',
          body: JSON.stringify(payload),
        });
        onNotify('success', `Test record ${formState.testCode} updated.`);
      } else {
        await apiFetch('/api/tests', {
          method: 'POST',
          body: JSON.stringify(payload),
        });
        onNotify('success', `Test record ${formState.testCode} recorded.`);
      }
      setShowForm(false);
      await loadData();
    } catch (err: any) {
      onNotify('error', err.message);
    }
  };

  const handleDelete = async (t: ExperimentalTest) => {
    try {
      await apiFetch(`/api/tests/${t.id}`, { method: 'DELETE' });
      onNotify('success', `Test ${t.testCode} deleted.`);
      await loadData();
    } catch (err: any) {
      onNotify('error', err.message);
    }
  };

  const barData = {
    labels: tests.map((t) => `${t.testCode} (${t.designCode})`),
    datasets: [
      {
        label: 'Compressive Strength (kPa)',
        data: tests.map((t) => t.compressiveStrengthKpa),
        backgroundColor: '#15803D',
        borderRadius: 4,
      },
      {
        label: 'Water Absorption (%)',
        data: tests.map((t) => t.waterAbsorptionPct),
        backgroundColor: '#0D9488',
        borderRadius: 4,
      },
    ],
  };

  const palette = [
    { border: '#15803D', bg: 'rgba(21, 128, 61, 0.16)' },
    { border: '#2563EB', bg: 'rgba(37, 99, 235, 0.16)' },
    { border: '#D97706', bg: 'rgba(217, 119, 6, 0.16)' },
  ];

  const radarData = {
    labels: [
      'Strength (kPa/2.5)',
      'Moisture Retention (%)',
      '30d Bio-Decay (%)',
      'Germination (%)',
      'Growth Rate (mm/d × 15)',
    ],
    datasets: tests.slice(0, 3).map((t, i) => ({
      label: `${t.designCode} (${t.testCode})`,
      data: [
        Math.min(100, Number((t.compressiveStrengthKpa / 2.5).toFixed(1))),
        t.moistureRetentionPct,
        t.biodegradationRatePct30d,
        t.germinationPct,
        Math.min(100, Number((t.seedlingGrowthRateMmDay * 15).toFixed(1))),
      ],
      borderColor: palette[i % palette.length].border,
      backgroundColor: palette[i % palette.length].bg,
      borderWidth: 2,
    })),
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="font-display text-xl font-bold text-slate-900">
            Experimental Testing & Laboratory Evaluation
          </h2>
          <p className="text-sm text-slate-500">
            Log mechanical compression, water absorption, moisture retention, soil biodegradation, and germination trials
          </p>
        </div>
        <button
          type="button"
          onClick={openCreate}
          className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-emerald-700 hover:bg-emerald-800 rounded-lg whitespace-nowrap shrink-0"
        >
          <Plus className="h-4 w-4" />
          <span>Record Lab Test</span>
        </button>
      </div>

      {/* Entry / Edit Form */}
      {showForm && (
        <form
          onSubmit={handleSave}
          className="bg-white border border-slate-200 rounded-xl p-5 space-y-4"
        >
          <div className="flex items-center justify-between border-b border-slate-100 pb-3">
            <h3 className="font-display text-base font-bold text-slate-900">
              {editingId ? `Edit Experimental Test: ${formState.testCode}` : 'Enter Experimental Test Results'}
            </h3>
            <button
              type="button"
              onClick={() => setShowForm(false)}
              className="text-xs font-semibold text-slate-500 hover:text-slate-900"
            >
              Cancel
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Test Code</label>
              <input
                type="text"
                required
                disabled={Boolean(editingId)}
                value={formState.testCode}
                onChange={(e) => setFormState((s) => ({ ...s, testCode: e.target.value }))}
                className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-lg disabled:bg-slate-100"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Pot Design</label>
              <select
                disabled={Boolean(editingId)}
                value={formState.potDesignId}
                onChange={(e) => setFormState((s) => ({ ...s, potDesignId: e.target.value }))}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg disabled:bg-slate-100"
              >
                {designs.map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.designCode} — {d.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Source Batch</label>
              <select
                disabled={Boolean(editingId)}
                value={formState.batchId}
                onChange={(e) => setFormState((s) => ({ ...s, batchId: e.target.value }))}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg disabled:bg-slate-100"
              >
                <option value="">Unlinked / Lab Specimen</option>
                {batches.map((b) => (
                  <option key={b.id} value={b.id}>
                    {b.batchNumber}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Test Status</label>
              <select
                value={formState.status}
                onChange={(e) => setFormState((s) => ({ ...s, status: e.target.value }))}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
              >
                <option value="Verified">Verified</option>
                <option value="Pending Review">Pending Review</option>
                <option value="Retest Required">Retest Required</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Water Absorption (%)</label>
              <input
                type="number"
                step="0.1"
                required
                value={formState.waterAbsorptionPct}
                onChange={(e) => setFormState((s) => ({ ...s, waterAbsorptionPct: e.target.value }))}
                className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-lg"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Compressive Strength (kPa)</label>
              <input
                type="number"
                step="0.1"
                required
                value={formState.compressiveStrengthKpa}
                onChange={(e) => setFormState((s) => ({ ...s, compressiveStrengthKpa: e.target.value }))}
                className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-lg"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Pot Weight (g)</label>
              <input
                type="number"
                step="0.1"
                required
                value={formState.potWeightG}
                onChange={(e) => setFormState((s) => ({ ...s, potWeightG: e.target.value }))}
                className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-lg"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Moisture Retention (%)</label>
              <input
                type="number"
                step="0.1"
                required
                value={formState.moistureRetentionPct}
                onChange={(e) => setFormState((s) => ({ ...s, moistureRetentionPct: e.target.value }))}
                className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-lg"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Biodegradation Rate (30d %)</label>
              <input
                type="number"
                step="0.1"
                required
                value={formState.biodegradationRatePct30d}
                onChange={(e) => setFormState((s) => ({ ...s, biodegradationRatePct30d: e.target.value }))}
                className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-lg"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Germination (%)</label>
              <input
                type="number"
                step="0.1"
                required
                value={formState.germinationPct}
                onChange={(e) => setFormState((s) => ({ ...s, germinationPct: e.target.value }))}
                className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-lg"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Seedling Growth (mm/day)</label>
              <input
                type="number"
                step="0.1"
                required
                value={formState.seedlingGrowthRateMmDay}
                onChange={(e) => setFormState((s) => ({ ...s, seedlingGrowthRateMmDay: e.target.value }))}
                className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-lg"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Test Date</label>
              <input
                type="date"
                required
                value={formState.testDate}
                onChange={(e) => setFormState((s) => ({ ...s, testDate: e.target.value }))}
                className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-lg"
              />
            </div>
            <div className="sm:col-span-2 lg:col-span-4">
              <label className="block text-xs font-medium text-slate-700 mb-1">Tester Observations</label>
              <input
                type="text"
                value={formState.testerNotes}
                onChange={(e) => setFormState((s) => ({ ...s, testerNotes: e.target.value }))}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
              />
            </div>
          </div>

          <div className="flex justify-end">
            <button
              type="submit"
              className="px-4 py-2 text-xs font-semibold text-white bg-emerald-700 hover:bg-emerald-800 rounded-lg"
            >
              {editingId ? 'Save Test Updates' : 'Submit Test Results'}
            </button>
          </div>
        </form>
      )}

      {/* Charts Row */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <h3 className="font-display text-base font-semibold text-slate-900 mb-1">
            Strength vs. Water Absorption
          </h3>
          <p className="text-xs text-slate-500 mb-4">
            Empirical mechanical load resistance and saturation behavior across tested samples
          </p>
          <div className="h-72">
            <Bar
              data={barData}
              options={{
                responsive: true,
                maintainAspectRatio: false,
                scales: { y: { beginAtZero: true } },
              }}
            />
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <h3 className="font-display text-base font-semibold text-slate-900 mb-1">
            Multi-Parameter Performance Profile
          </h3>
          <p className="text-xs text-slate-500 mb-4">
            Normalized comparison of mechanical, moisture, degradation, and agronomy parameters
          </p>
          <div className="h-72 flex items-center justify-center">
            <Radar
              data={radarData}
              options={{
                responsive: true,
                maintainAspectRatio: false,
                scales: { r: { beginAtZero: true, max: 100 } },
              }}
            />
          </div>
        </div>
      </div>

      {/* Search & Table */}
      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <h3 className="font-display text-base font-bold text-slate-900">
            Recorded Experimental Test Logs ({filtered.length})
          </h3>
          <div className="relative w-full sm:w-64">
            <Search className="h-4 w-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search test code or design..."
              className="w-full pl-9 pr-3 py-1.5 text-xs border border-slate-300 rounded-lg"
            />
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-xs font-medium text-slate-500">
                <th className="py-3 px-4">Test Code</th>
                <th className="py-3 px-4">Design / Batch</th>
                <th className="py-3 px-4 text-right">Water Abs.</th>
                <th className="py-3 px-4 text-right">Strength</th>
                <th className="py-3 px-4 text-right">Weight</th>
                <th className="py-3 px-4 text-right">Moisture Ret.</th>
                <th className="py-3 px-4 text-right">Bio 30d</th>
                <th className="py-3 px-4 text-right">Germ.</th>
                <th className="py-3 px-4 text-right">Growth</th>
                <th className="py-3 px-4">Status</th>
                <th className="py-3 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-sm">
              {loading ? (
                <tr>
                  <td colSpan={11} className="py-8 text-center text-slate-500">
                    Loading experimental data...
                  </td>
                </tr>
              ) : (
                filtered.map((t) => (
                  <tr key={t.id} className="hover:bg-slate-50/70">
                    <td className="py-3 px-4 font-mono text-xs font-bold text-slate-900">
                      {t.testCode}
                      <div className="text-[11px] font-normal text-slate-400">{t.testDate}</div>
                    </td>
                    <td className="py-3 px-4 text-xs">
                      <div className="font-semibold text-slate-800">{t.designCode}</div>
                      <div className="text-slate-500">{t.batchNumber}</div>
                    </td>
                    <td className="py-3 px-4 font-mono tabular-nums text-right text-xs">
                      {t.waterAbsorptionPct.toFixed(1)}%
                    </td>
                    <td className="py-3 px-4 font-mono tabular-nums text-right text-xs font-semibold text-slate-900">
                      {t.compressiveStrengthKpa.toFixed(1)} kPa
                    </td>
                    <td className="py-3 px-4 font-mono tabular-nums text-right text-xs">
                      {t.potWeightG.toFixed(1)} g
                    </td>
                    <td className="py-3 px-4 font-mono tabular-nums text-right text-xs">
                      {t.moistureRetentionPct.toFixed(1)}%
                    </td>
                    <td className="py-3 px-4 font-mono tabular-nums text-right text-xs">
                      {t.biodegradationRatePct30d.toFixed(1)}%
                    </td>
                    <td className="py-3 px-4 font-mono tabular-nums text-right text-xs">
                      {t.germinationPct.toFixed(1)}%
                    </td>
                    <td className="py-3 px-4 font-mono tabular-nums text-right text-xs">
                      {t.seedlingGrowthRateMmDay.toFixed(1)} mm/d
                    </td>
                    <td className="py-3 px-4 text-xs font-medium">
                      <span
                        className={
                          t.status === 'Verified'
                            ? 'text-emerald-700'
                            : t.status === 'Pending Review'
                            ? 'text-amber-700'
                            : 'text-rose-700'
                        }
                      >
                        {t.status}
                      </span>
                    </td>
                    <td className="py-3 px-4 text-right">
                      <div className="inline-flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => openEdit(t)}
                          className="p-1.5 text-slate-500 hover:text-emerald-700 rounded"
                        >
                          <Edit3 className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDelete(t)}
                          className="p-1.5 text-slate-400 hover:text-rose-600 rounded"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
