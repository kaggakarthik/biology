import React, { useEffect, useState } from 'react';
import { Line } from 'react-chartjs-2';
import { Droplets, Plus, Sprout, Trash2 } from 'lucide-react';
import '../lib/chartSetup';
import { useAuth } from '../context/AuthContext';
import { ManufacturingBatch, PlantTrial, PotDesign } from '../types/ecogrow';
import { SpecimenImage } from '../components/SpecimenImage';

interface PlantGrowthPageProps {
  onNotify: (type: 'success' | 'error', message: string) => void;
}

const COMMON_PLANTS = [
  'Roma Tomato',
  'French Marigold',
  'Sweet Bell Pepper',
  'Okra (Abelmoschus esculentus)',
  'Genovese Basil',
  'Chilli Pepper',
];

export function PlantGrowthPage({ onNotify }: PlantGrowthPageProps) {
  const { apiFetch } = useAuth();
  const [plants, setPlants] = useState<PlantTrial[]>([]);
  const [designs, setDesigns] = useState<PotDesign[]>([]);
  const [batches, setBatches] = useState<ManufacturingBatch[]>([]);
  const [selectedPlantId, setSelectedPlantId] = useState<number | null>(null);
  const [loading, setLoading] = useState(true);
  const [showNewPlant, setShowNewPlant] = useState(false);

  const [newPlant, setNewPlant] = useState({
    plantCode: '',
    plantName: 'Roma Tomato',
    seedType: 'Solanum lycopersicum',
    plantingDate: new Date().toISOString().slice(0, 10),
    potDesignId: '',
    batchId: '',
    initialHeightMm: '10',
  });

  const [obsForm, setObsForm] = useState({
    observationDate: new Date().toISOString().slice(0, 10),
    dayNumber: '12',
    currentHeightMm: '75',
    leafCount: '8',
    wateringMl: '35',
    soilMoisturePct: '66',
    observationNotes: '',
  });

  const loadData = async () => {
    setLoading(true);
    try {
      const [pList, dList, bList] = await Promise.all([
        apiFetch<PlantTrial[]>('/api/plants'),
        apiFetch<PotDesign[]>('/api/designs'),
        apiFetch<ManufacturingBatch[]>('/api/batches'),
      ]);
      setPlants(pList);
      setDesigns(dList);
      setBatches(bList);
      if (pList.length > 0 && !selectedPlantId) {
        setSelectedPlantId(pList[0].id);
      }
      if (dList.length > 0 && !newPlant.potDesignId) {
        setNewPlant((prev) => ({
          ...prev,
          potDesignId: String(dList[0].id),
          batchId: bList[0] ? String(bList[0].id) : '',
          plantCode: `PLT-${String(pList.length + 1).padStart(3, '0')}`,
        }));
      }
    } catch (err: any) {
      onNotify('error', err.message || 'Failed to load plant trials.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const activePlant = plants.find((p) => p.id === selectedPlantId) || plants[0] || null;

  const handleCreatePlant = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const created = await apiFetch<{ id: number }>('/api/plants', {
        method: 'POST',
        body: JSON.stringify({
          ...newPlant,
          potDesignId: Number(newPlant.potDesignId),
          batchId: newPlant.batchId ? Number(newPlant.batchId) : null,
          initialHeightMm: Number(newPlant.initialHeightMm),
        }),
      });
      onNotify('success', `Plant trial ${newPlant.plantCode} registered.`);
      setShowNewPlant(false);
      setSelectedPlantId(created.id);
      await loadData();
    } catch (err: any) {
      onNotify('error', err.message);
    }
  };

  const handleLogObservation = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activePlant) return;
    try {
      await apiFetch(`/api/plants/${activePlant.id}/observations`, {
        method: 'POST',
        body: JSON.stringify({
          ...obsForm,
          dayNumber: Number(obsForm.dayNumber),
          currentHeightMm: Number(obsForm.currentHeightMm),
          leafCount: Number(obsForm.leafCount),
          wateringMl: Number(obsForm.wateringMl),
          soilMoisturePct: Number(obsForm.soilMoisturePct),
        }),
      });
      onNotify('success', `Logged Day ${obsForm.dayNumber} observation for ${activePlant.plantCode}.`);
      setObsForm((s) => ({ ...s, observationNotes: '' }));
      await loadData();
    } catch (err: any) {
      onNotify('error', err.message);
    }
  };

  const handleDeletePlant = async (p: PlantTrial) => {
    try {
      await apiFetch(`/api/plants/${p.id}`, { method: 'DELETE' });
      onNotify('success', `Plant trial ${p.plantCode} removed.`);
      setSelectedPlantId(null);
      await loadData();
    } catch (err: any) {
      onNotify('error', err.message);
    }
  };

  const handleDeleteObs = async (obsId: number) => {
    try {
      await apiFetch(`/api/observations/${obsId}`, { method: 'DELETE' });
      onNotify('success', 'Observation removed.');
      await loadData();
    } catch (err: any) {
      onNotify('error', err.message);
    }
  };

  // Multi-plant comparison line chart
  const allDays = Array.from(
    new Set(plants.flatMap((p) => p.observations.map((o) => o.dayNumber)))
  ).sort((a, b) => a - b);

  const lineColors = ['#15803D', '#2563EB', '#D97706', '#0D9488'];
  const heightChartData = {
    labels: allDays.map((d) => `Day ${d}`),
    datasets: plants.map((p, idx) => ({
      label: `${p.plantName} (${p.designCode})`,
      data: allDays.map((day) => {
        const match = p.observations.find((o) => o.dayNumber === day);
        return match ? match.currentHeightMm : null;
      }),
      borderColor: lineColors[idx % lineColors.length],
      backgroundColor: lineColors[idx % lineColors.length],
      tension: 0.25,
      spanGaps: true,
      pointRadius: 4,
    })),
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="font-display text-xl font-bold text-slate-900">
            Plant Growth & Nursery Observation
          </h2>
          <p className="text-sm text-slate-500">
            Monitor seedling height, leaf development, watering logs, and root-pot interaction across compositions
          </p>
        </div>
        <button
          type="button"
          onClick={() => setShowNewPlant((v) => !v)}
          className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-emerald-700 hover:bg-emerald-800 rounded-lg whitespace-nowrap shrink-0"
        >
          <Plus className="h-4 w-4" />
          <span>Register Plant Trial</span>
        </button>
      </div>

      {showNewPlant && (
        <form
          onSubmit={handleCreatePlant}
          className="bg-white border border-slate-200 rounded-xl p-5 space-y-4"
        >
          <div className="flex items-center justify-between border-b border-slate-100 pb-3">
            <h3 className="font-display text-base font-bold text-slate-900">
              New Seedling Growth Trial
            </h3>
            <button
              type="button"
              onClick={() => setShowNewPlant(false)}
              className="text-xs font-semibold text-slate-500 hover:text-slate-900"
            >
              Cancel
            </button>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Plant Code</label>
              <input
                type="text"
                required
                value={newPlant.plantCode}
                onChange={(e) => setNewPlant((s) => ({ ...s, plantCode: e.target.value }))}
                className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-lg"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Plant Name</label>
              <select
                value={newPlant.plantName}
                onChange={(e) => setNewPlant((s) => ({ ...s, plantName: e.target.value }))}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
              >
                {COMMON_PLANTS.map((name) => (
                  <option key={name} value={name}>
                    {name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Seed Type / Cultivar</label>
              <input
                type="text"
                required
                value={newPlant.seedType}
                onChange={(e) => setNewPlant((s) => ({ ...s, seedType: e.target.value }))}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Planting Date</label>
              <input
                type="date"
                required
                value={newPlant.plantingDate}
                onChange={(e) => setNewPlant((s) => ({ ...s, plantingDate: e.target.value }))}
                className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-lg"
              />
            </div>
            <div className="sm:col-span-2">
              <label className="block text-xs font-medium text-slate-700 mb-1">Pot Composition</label>
              <select
                value={newPlant.potDesignId}
                onChange={(e) => setNewPlant((s) => ({ ...s, potDesignId: e.target.value }))}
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
              <label className="block text-xs font-medium text-slate-700 mb-1">Batch (Optional)</label>
              <select
                value={newPlant.batchId}
                onChange={(e) => setNewPlant((s) => ({ ...s, batchId: e.target.value }))}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
              >
                <option value="">None</option>
                {batches.map((b) => (
                  <option key={b.id} value={b.id}>
                    {b.batchNumber}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Initial Height (mm)</label>
              <input
                type="number"
                step="0.5"
                required
                value={newPlant.initialHeightMm}
                onChange={(e) => setNewPlant((s) => ({ ...s, initialHeightMm: e.target.value }))}
                className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-lg"
              />
            </div>
          </div>
          <div className="flex justify-end">
            <button
              type="submit"
              className="px-4 py-2 text-xs font-semibold text-white bg-emerald-700 hover:bg-emerald-800 rounded-lg"
            >
              Register Plant Specimen
            </button>
          </div>
        </form>
      )}

      {/* Top Split: Growth Trajectory Chart + Specimen Photo */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        <div className="lg:col-span-8 bg-white border border-slate-200 rounded-xl p-5">
          <h3 className="font-display text-base font-semibold text-slate-900 mb-1">
            Seedling Height Comparison Across Pot Formulations
          </h3>
          <p className="text-xs text-slate-500 mb-4">
            Time-series shoot elongation (mm) logged during greenhouse trials
          </p>
          <div className="h-72">
            <Line
              data={heightChartData}
              options={{
                responsive: true,
                maintainAspectRatio: false,
                scales: {
                  y: { beginAtZero: true, title: { display: true, text: 'Height (mm)' } },
                },
              }}
            />
          </div>
        </div>

        <div className="lg:col-span-4">
          <SpecimenImage
            src="/src/assets/images/ecogrow_seedling_trial_1796551312789.jpg"
            alt="Greenhouse seedling growing inside biodegradable pot"
            caption="Active Greenhouse Trial: Direct Soil-to-Field Transplant Readiness"
            className="h-full min-h-[260px]"
          />
        </div>
      </div>

      {/* Bottom Split: Specimen Cards + Active Specimen Observations & Watering Log */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-4 space-y-3">
          {loading ? (
            <div className="h-32 bg-white border border-slate-200 rounded-xl animate-pulse" />
          ) : (
            plants.map((p) => {
              const isSelected = activePlant?.id === p.id;
              const growthDelta = Number((p.latestHeightMm - p.initialHeightMm).toFixed(1));
              const progressPct = Math.min(100, Math.round((p.latestHeightMm / 120) * 100));
              return (
                <div
                  key={p.id}
                  onClick={() => setSelectedPlantId(p.id)}
                  className={`cursor-pointer rounded-xl border p-4 transition-colors ${
                    isSelected
                      ? 'bg-emerald-50/70 border-emerald-600'
                      : 'bg-white border-slate-200 hover:border-slate-300'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="font-mono text-xs font-bold text-emerald-700">
                        {p.plantCode} · {p.designCode}
                      </div>
                      <div className="text-sm font-semibold text-slate-900 mt-0.5">
                        {p.plantName}
                      </div>
                      <div className="text-xs text-slate-500 italic">{p.seedType}</div>
                    </div>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        handleDeletePlant(p);
                      }}
                      className="p-1 text-slate-400 hover:text-rose-600"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>

                  <div className="mt-3 grid grid-cols-3 gap-2 text-xs">
                    <div>
                      <span className="text-slate-400 block">Current</span>
                      <span className="font-mono tabular-nums font-semibold text-slate-900">
                        {p.latestHeightMm} mm
                      </span>
                    </div>
                    <div>
                      <span className="text-slate-400 block">Gain</span>
                      <span className="font-mono tabular-nums font-semibold text-emerald-700">
                        +{growthDelta} mm
                      </span>
                    </div>
                    <div>
                      <span className="text-slate-400 block">Leaves</span>
                      <span className="font-mono tabular-nums font-semibold text-slate-900">
                        {p.latestLeafCount}
                      </span>
                    </div>
                  </div>

                  <div className="mt-2.5 h-1.5 bg-slate-200 rounded-full overflow-hidden">
                    <div
                      className="h-full bg-emerald-700"
                      style={{ width: `${progressPct}%` }}
                    />
                  </div>
                </div>
              );
            })
          )}
        </div>

        <div className="lg:col-span-8 bg-white border border-slate-200 rounded-xl overflow-hidden">
          {activePlant ? (
            <div>
              <div className="px-5 py-4 border-b border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Sprout className="h-5 w-5 text-emerald-700" />
                  <div>
                    <h3 className="font-display text-base font-bold text-slate-900">
                      {activePlant.plantName} ({activePlant.plantCode}) — Watering & Growth Log
                    </h3>
                    <p className="text-xs text-slate-500">
                      Planted {activePlant.plantingDate} · Pot: {activePlant.designName} · Initial:{' '}
                      {activePlant.initialHeightMm} mm
                    </p>
                  </div>
                </div>
              </div>

              {/* Log Observation Inline Form */}
              <form
                onSubmit={handleLogObservation}
                className="p-4 bg-slate-50 border-b border-slate-200 grid grid-cols-2 sm:grid-cols-7 gap-2 items-end"
              >
                <div>
                  <label className="block text-[11px] font-medium text-slate-600 mb-1">Date</label>
                  <input
                    type="date"
                    required
                    value={obsForm.observationDate}
                    onChange={(e) => setObsForm((s) => ({ ...s, observationDate: e.target.value }))}
                    className="w-full px-2 py-1.5 text-xs font-mono bg-white border border-slate-300 rounded"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-medium text-slate-600 mb-1">Day #</label>
                  <input
                    type="number"
                    required
                    value={obsForm.dayNumber}
                    onChange={(e) => setObsForm((s) => ({ ...s, dayNumber: e.target.value }))}
                    className="w-full px-2 py-1.5 text-xs font-mono bg-white border border-slate-300 rounded"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-medium text-slate-600 mb-1">Height (mm)</label>
                  <input
                    type="number"
                    step="0.5"
                    required
                    value={obsForm.currentHeightMm}
                    onChange={(e) => setObsForm((s) => ({ ...s, currentHeightMm: e.target.value }))}
                    className="w-full px-2 py-1.5 text-xs font-mono bg-white border border-slate-300 rounded"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-medium text-slate-600 mb-1">Leaves</label>
                  <input
                    type="number"
                    required
                    value={obsForm.leafCount}
                    onChange={(e) => setObsForm((s) => ({ ...s, leafCount: e.target.value }))}
                    className="w-full px-2 py-1.5 text-xs font-mono bg-white border border-slate-300 rounded"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-medium text-slate-600 mb-1">Water (ml)</label>
                  <input
                    type="number"
                    required
                    value={obsForm.wateringMl}
                    onChange={(e) => setObsForm((s) => ({ ...s, wateringMl: e.target.value }))}
                    className="w-full px-2 py-1.5 text-xs font-mono bg-white border border-slate-300 rounded"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-medium text-slate-600 mb-1">Notes</label>
                  <input
                    type="text"
                    value={obsForm.observationNotes}
                    onChange={(e) => setObsForm((s) => ({ ...s, observationNotes: e.target.value }))}
                    placeholder="Root/leaf note"
                    className="w-full px-2 py-1.5 text-xs bg-white border border-slate-300 rounded"
                  />
                </div>
                <button
                  type="submit"
                  className="px-3 py-1.5 text-xs font-semibold text-white bg-emerald-700 hover:bg-emerald-800 rounded whitespace-nowrap"
                >
                  Log Entry
                </button>
              </form>

              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-slate-200 bg-white text-xs font-medium text-slate-500">
                      <th className="py-2.5 px-4">Day / Date</th>
                      <th className="py-2.5 px-4 text-right">Height</th>
                      <th className="py-2.5 px-4 text-right">Leaves</th>
                      <th className="py-2.5 px-4 text-right">Watering</th>
                      <th className="py-2.5 px-4 text-right">Moisture</th>
                      <th className="py-2.5 px-4">Observation Notes</th>
                      <th className="py-2.5 px-4 text-right"></th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 text-xs">
                    {activePlant.observations.map((obs) => (
                      <tr key={obs.id} className="hover:bg-slate-50/70">
                        <td className="py-2.5 px-4 font-mono">
                          <span className="font-semibold text-slate-900">Day {obs.dayNumber}</span>
                          <span className="text-slate-400 ml-2">{obs.observationDate}</span>
                        </td>
                        <td className="py-2.5 px-4 font-mono tabular-nums text-right font-semibold text-slate-900">
                          {obs.currentHeightMm} mm
                        </td>
                        <td className="py-2.5 px-4 font-mono tabular-nums text-right text-slate-700">
                          {obs.leafCount}
                        </td>
                        <td className="py-2.5 px-4 font-mono tabular-nums text-right text-sky-700">
                          <span className="inline-flex items-center gap-1">
                            <Droplets className="h-3 w-3" />
                            {obs.wateringMl} ml
                          </span>
                        </td>
                        <td className="py-2.5 px-4 font-mono tabular-nums text-right text-slate-700">
                          {obs.soilMoisturePct}%
                        </td>
                        <td className="py-2.5 px-4 text-slate-600">{obs.observationNotes}</td>
                        <td className="py-2.5 px-4 text-right">
                          <button
                            type="button"
                            onClick={() => handleDeleteObs(obs.id)}
                            className="p-1 text-slate-400 hover:text-rose-600"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          ) : (
            <div className="p-8 text-center text-sm text-slate-500">
              Select a plant trial to view observations.
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
