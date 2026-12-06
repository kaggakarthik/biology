import React, { useEffect, useMemo, useState } from 'react';
import { Bar, Doughnut } from 'react-chartjs-2';
import { Plus, Trash2 } from 'lucide-react';
import '../lib/chartSetup';
import { useAuth } from '../context/AuthContext';
import { CostAnalysisRecord, ManufacturingBatch, PotDesign } from '../types/ecogrow';

interface CostAnalysisPageProps {
  onNotify: (type: 'success' | 'error', message: string) => void;
}

export function CostAnalysisPage({ onNotify }: CostAnalysisPageProps) {
  const { apiFetch } = useAuth();
  const [costs, setCosts] = useState<CostAnalysisRecord[]>([]);
  const [designs, setDesigns] = useState<PotDesign[]>([]);
  const [batches, setBatches] = useState<ManufacturingBatch[]>([]);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);

  const [formState, setFormState] = useState({
    analysisCode: '',
    potDesignId: '',
    batchId: '',
    batchQuantity: '100',
    manufacturingExpense: '3.50',
    labourCost: '7.50',
    analysisDate: new Date().toISOString().slice(0, 10),
  });

  const loadData = async () => {
    setLoading(true);
    try {
      const [cList, dList, bList] = await Promise.all([
        apiFetch<CostAnalysisRecord[]>('/api/costs'),
        apiFetch<PotDesign[]>('/api/designs'),
        apiFetch<ManufacturingBatch[]>('/api/batches'),
      ]);
      setCosts(cList);
      setDesigns(dList);
      setBatches(bList);
      if (dList.length > 0 && !formState.potDesignId) {
        setFormState((s) => ({
          ...s,
          potDesignId: String(dList[0].id),
          batchId: bList[0] ? String(bList[0].id) : '',
          analysisCode: `CST-2026-${String(cList.length + 1).padStart(3, '0')}`,
        }));
      }
    } catch (err: any) {
      onNotify('error', err.message || 'Failed to load cost analyses.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const totals = useMemo(() => {
    return costs.reduce(
      (acc, c) => ({
        raw: acc.raw + c.rawMaterialExpense,
        mfg: acc.mfg + c.manufacturingExpense,
        lab: acc.lab + c.labourCost,
        total: acc.total + c.totalProductionCost,
        wastePaperKg: acc.wastePaperKg + c.wastePaperUtilizedKg,
        naturalFibreKg: acc.naturalFibreKg + c.naturalFibreUtilizedKg,
        plasticReplaced: acc.plasticReplaced + c.plasticPotsReplaced,
        plasticSavedKg: acc.plasticSavedKg + c.plasticSavedKg,
      }),
      {
        raw: 0,
        mfg: 0,
        lab: 0,
        total: 0,
        wastePaperKg: 0,
        naturalFibreKg: 0,
        plasticReplaced: 0,
        plasticSavedKg: 0,
      }
    );
  }, [costs]);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await apiFetch('/api/costs', {
        method: 'POST',
        body: JSON.stringify({
          ...formState,
          potDesignId: Number(formState.potDesignId),
          batchId: formState.batchId ? Number(formState.batchId) : null,
          batchQuantity: Number(formState.batchQuantity),
          manufacturingExpense: Number(formState.manufacturingExpense),
          labourCost: Number(formState.labourCost),
        }),
      });
      onNotify('success', `Cost & sustainability analysis ${formState.analysisCode} calculated and saved.`);
      setShowForm(false);
      await loadData();
    } catch (err: any) {
      onNotify('error', err.message);
    }
  };

  const handleDelete = async (c: CostAnalysisRecord) => {
    try {
      await apiFetch(`/api/costs/${c.id}`, { method: 'DELETE' });
      onNotify('success', `Analysis ${c.analysisCode} deleted.`);
      await loadData();
    } catch (err: any) {
      onNotify('error', err.message);
    }
  };

  const stackedBarData = {
    labels: costs.map((c) => `${c.analysisCode} (${c.designCode})`),
    datasets: [
      {
        label: 'Raw Material ($)',
        data: costs.map((c) => c.rawMaterialExpense),
        backgroundColor: '#15803D',
      },
      {
        label: 'Manufacturing ($)',
        data: costs.map((c) => c.manufacturingExpense),
        backgroundColor: '#0D9488',
      },
      {
        label: 'Labour ($)',
        data: costs.map((c) => c.labourCost),
        backgroundColor: '#D97706',
      },
    ],
  };

  const doughnutData = {
    labels: ['Waste Paper Utilized (kg)', 'Natural Fibre Utilized (kg)', 'Plastic Waste Displaced (kg)'],
    datasets: [
      {
        data: [
          Number(totals.wastePaperKg.toFixed(2)),
          Number(totals.naturalFibreKg.toFixed(2)),
          Number(totals.plasticSavedKg.toFixed(2)),
        ],
        backgroundColor: ['#15803D', '#0D9488', '#2563EB'],
        borderWidth: 0,
      },
    ],
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="font-display text-xl font-bold text-slate-900">
            Production Cost & Sustainability Analysis
          </h2>
          <p className="text-sm text-slate-500">
            Evaluate unit fabrication economics, waste-paper recovery, natural fibre utilization, and HDPE plastic pot replacement
          </p>
        </div>
        <button
          type="button"
          onClick={() => setShowForm((v) => !v)}
          className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-emerald-700 hover:bg-emerald-800 rounded-lg whitespace-nowrap shrink-0"
        >
          <Plus className="h-4 w-4" />
          <span>New Cost Calculation</span>
        </button>
      </div>

      {showForm && (
        <form
          onSubmit={handleCreate}
          className="bg-white border border-slate-200 rounded-xl p-5 space-y-4"
        >
          <div className="flex items-center justify-between border-b border-slate-100 pb-3">
            <h3 className="font-display text-base font-bold text-slate-900">
              Auto-Calculate Batch Cost & Plastic Replacement
            </h3>
            <button
              type="button"
              onClick={() => setShowForm(false)}
              className="text-xs font-semibold text-slate-500 hover:text-slate-900"
            >
              Cancel
            </button>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Analysis Code</label>
              <input
                type="text"
                required
                value={formState.analysisCode}
                onChange={(e) => setFormState((s) => ({ ...s, analysisCode: e.target.value }))}
                className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-lg"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Pot Design</label>
              <select
                value={formState.potDesignId}
                onChange={(e) => setFormState((s) => ({ ...s, potDesignId: e.target.value }))}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
              >
                {designs.map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.designCode} — {d.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Linked Batch</label>
              <select
                value={formState.batchId}
                onChange={(e) => setFormState((s) => ({ ...s, batchId: e.target.value }))}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
              >
                <option value="">Standalone Projection</option>
                {batches.map((b) => (
                  <option key={b.id} value={b.id}>
                    {b.batchNumber} ({b.productionQuantity} pots)
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Batch Quantity (pots)</label>
              <input
                type="number"
                min={1}
                required
                value={formState.batchQuantity}
                onChange={(e) => setFormState((s) => ({ ...s, batchQuantity: e.target.value }))}
                className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-lg"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Manufacturing Overhead ($ power/steam/mould)
              </label>
              <input
                type="number"
                step="0.01"
                required
                value={formState.manufacturingExpense}
                onChange={(e) => setFormState((s) => ({ ...s, manufacturingExpense: e.target.value }))}
                className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-lg"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Labour Cost ($)</label>
              <input
                type="number"
                step="0.01"
                required
                value={formState.labourCost}
                onChange={(e) => setFormState((s) => ({ ...s, labourCost: e.target.value }))}
                className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-lg"
              />
            </div>
          </div>
          <p className="text-xs text-slate-500">
            Raw material expense, waste paper utilization, natural fibre consumption, and plastic replacement (18g standard HDPE nursery pot equivalent) are computed automatically from the selected Pot Design formulation.
          </p>
          <div className="flex justify-end">
            <button
              type="submit"
              className="px-4 py-2 text-xs font-semibold text-white bg-emerald-700 hover:bg-emerald-800 rounded-lg"
            >
              Compute & Save Cost Analysis
            </button>
          </div>
        </form>
      )}

      {/* Sustainability & Cost Summary Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <div className="text-xs font-medium text-slate-500">Total Production Spend</div>
          <div className="mt-2 font-mono tabular-nums text-2xl font-bold text-slate-900">
            ${totals.total.toFixed(2)}
          </div>
          <div className="mt-1 text-xs text-slate-500">
            Raw: ${totals.raw.toFixed(2)} · Lab: ${totals.lab.toFixed(2)}
          </div>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <div className="text-xs font-medium text-slate-500">Waste Paper Diverted</div>
          <div className="mt-2 font-mono tabular-nums text-2xl font-bold text-emerald-700">
            {totals.wastePaperKg.toFixed(2)} <span className="text-xs font-normal text-slate-400">kg</span>
          </div>
          <div className="mt-1 text-xs text-slate-500">Post-consumer cellulosic pulp</div>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <div className="text-xs font-medium text-slate-500">Natural Fibres Utilized</div>
          <div className="mt-2 font-mono tabular-nums text-2xl font-bold text-slate-900">
            {totals.naturalFibreKg.toFixed(2)} <span className="text-xs font-normal text-slate-400">kg</span>
          </div>
          <div className="mt-1 text-xs text-slate-500">Coir, banana, jute & rice husk</div>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <div className="text-xs font-medium text-slate-500">Plastic Pots Replaced</div>
          <div className="mt-2 font-mono tabular-nums text-2xl font-bold text-emerald-700">
            {totals.plasticReplaced}
          </div>
          <div className="mt-1 text-xs text-slate-500">
            {totals.plasticSavedKg.toFixed(2)} kg HDPE avoided
          </div>
        </div>
      </div>

      {/* Charts */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-7 bg-white border border-slate-200 rounded-xl p-5">
          <h3 className="font-display text-base font-semibold text-slate-900 mb-1">
            Cost Breakdown by Fabrication Batch
          </h3>
          <p className="text-xs text-slate-500 mb-4">
            Stacked distribution of raw material, manufacturing energy, and labour expenses
          </p>
          <div className="h-72">
            <Bar
              data={stackedBarData}
              options={{
                responsive: true,
                maintainAspectRatio: false,
                scales: {
                  x: { stacked: true },
                  y: { stacked: true, beginAtZero: true },
                },
              }}
            />
          </div>
        </div>

        <div className="lg:col-span-5 bg-white border border-slate-200 rounded-xl p-5">
          <h3 className="font-display text-base font-semibold text-slate-900 mb-1">
            Circular Material & Plastic Offset Ratio
          </h3>
          <p className="text-xs text-slate-500 mb-4">
            Mass balance of reclaimed feedstock vs. displaced single-use plastic
          </p>
          <div className="h-72 flex items-center justify-center">
            <Doughnut
              data={doughnutData}
              options={{
                responsive: true,
                maintainAspectRatio: false,
                cutout: '60%',
              }}
            />
          </div>
        </div>
      </div>

      {/* Table */}
      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200">
          <h3 className="font-display text-base font-bold text-slate-900">
            Cost & Sustainability Ledger ({costs.length})
          </h3>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-xs font-medium text-slate-500">
                <th className="py-3 px-4">Code</th>
                <th className="py-3 px-4">Design / Batch</th>
                <th className="py-3 px-4 text-right">Qty</th>
                <th className="py-3 px-4 text-right">Material ($)</th>
                <th className="py-3 px-4 text-right">Mfg ($)</th>
                <th className="py-3 px-4 text-right">Labour ($)</th>
                <th className="py-3 px-4 text-right">Total ($)</th>
                <th className="py-3 px-4 text-right">Cost / Pot</th>
                <th className="py-3 px-4 text-right">Paper / Fibre</th>
                <th className="py-3 px-4 text-right">Plastic Saved</th>
                <th className="py-3 px-4 text-right"></th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-xs">
              {loading ? (
                <tr>
                  <td colSpan={11} className="py-8 text-center text-slate-500">
                    Loading cost records...
                  </td>
                </tr>
              ) : (
                costs.map((c) => (
                  <tr key={c.id} className="hover:bg-slate-50/70">
                    <td className="py-3 px-4 font-mono font-bold text-slate-900">{c.analysisCode}</td>
                    <td className="py-3 px-4">
                      <span className="font-semibold text-slate-800">{c.designCode}</span>
                      <span className="text-slate-400 ml-1.5">· {c.batchNumber}</span>
                    </td>
                    <td className="py-3 px-4 font-mono tabular-nums text-right">{c.batchQuantity}</td>
                    <td className="py-3 px-4 font-mono tabular-nums text-right">${c.rawMaterialExpense.toFixed(2)}</td>
                    <td className="py-3 px-4 font-mono tabular-nums text-right">${c.manufacturingExpense.toFixed(2)}</td>
                    <td className="py-3 px-4 font-mono tabular-nums text-right">${c.labourCost.toFixed(2)}</td>
                    <td className="py-3 px-4 font-mono tabular-nums text-right font-semibold text-slate-900">
                      ${c.totalProductionCost.toFixed(2)}
                    </td>
                    <td className="py-3 px-4 font-mono tabular-nums text-right font-bold text-emerald-700">
                      ${c.costPerPot.toFixed(3)}
                    </td>
                    <td className="py-3 px-4 font-mono tabular-nums text-right text-slate-600">
                      {c.wastePaperUtilizedKg} / {c.naturalFibreUtilizedKg} kg
                    </td>
                    <td className="py-3 px-4 font-mono tabular-nums text-right text-emerald-700">
                      {c.plasticSavedKg} kg
                    </td>
                    <td className="py-3 px-4 text-right">
                      <button
                        type="button"
                        onClick={() => handleDelete(c)}
                        className="p-1 text-slate-400 hover:text-rose-600"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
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
