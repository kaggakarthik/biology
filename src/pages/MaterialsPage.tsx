import React, { useEffect, useMemo, useState } from 'react';
import { Check, Edit3, Plus, Search, Trash2 } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { RawMaterial } from '../types/ecogrow';
import { SpecimenImage } from '../components/SpecimenImage';

interface MaterialsPageProps {
  onNotify: (type: 'success' | 'error', message: string) => void;
}

export function MaterialsPage({ onNotify }: MaterialsPageProps) {
  const { apiFetch } = useAuth();
  const [materials, setMaterials] = useState<RawMaterial[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<string>('All');
  const [batchQuantities, setBatchQuantities] = useState<Record<number, number>>({});
  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState<number | null>(null);

  const [formState, setFormState] = useState({
    name: '',
    category: 'Natural Fibre',
    description: '',
    tensileStrengthMpa: '120',
    moistureContentPct: '9.5',
    biodegradabilityDays: '45',
    densityKgM3: '900',
    availableStockKg: '50',
    costPerKg: '0.65',
    sustainabilityScore: '92',
  });

  const loadMaterials = async () => {
    setLoading(true);
    try {
      const data = await apiFetch<RawMaterial[]>('/api/materials');
      setMaterials(data);
      setBatchQuantities((prev) => {
        const next = { ...prev };
        data.forEach((m) => {
          if (next[m.id] === undefined) {
            next[m.id] = m.isSelectedForBlend ? (m.name === 'Waste paper' ? 5 : m.name === 'Water' ? 2 : 1.5) : 0;
          }
        });
        return next;
      });
    } catch (err: any) {
      onNotify('error', err.message || 'Failed to load materials.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadMaterials();
  }, []);

  const filtered = useMemo(() => {
    return materials.filter((m) => {
      const matchesCat = categoryFilter === 'All' || m.category === categoryFilter;
      const matchesQuery =
        !search.trim() ||
        m.name.toLowerCase().includes(search.toLowerCase()) ||
        m.description.toLowerCase().includes(search.toLowerCase());
      return matchesCat && matchesQuery;
    });
  }, [materials, categoryFilter, search]);

  const toggleBlendSelection = async (material: RawMaterial) => {
    try {
      const nextVal = !material.isSelectedForBlend;
      const updated = await apiFetch<RawMaterial>(`/api/materials/${material.id}`, {
        method: 'PUT',
        body: JSON.stringify({ isSelectedForBlend: nextVal }),
      });
      setMaterials((prev) => prev.map((m) => (m.id === material.id ? updated : m)));
      if (!nextVal) {
        setBatchQuantities((prev) => ({ ...prev, [material.id]: 0 }));
      } else if ((batchQuantities[material.id] || 0) === 0) {
        setBatchQuantities((prev) => ({ ...prev, [material.id]: 1.0 }));
      }
      onNotify('success', `${material.name} ${nextVal ? 'included in' : 'removed from'} active material blend.`);
    } catch (err: any) {
      onNotify('error', err.message);
    }
  };

  const openEdit = (m: RawMaterial) => {
    setEditingId(m.id);
    setFormState({
      name: m.name,
      category: m.category,
      description: m.description,
      tensileStrengthMpa: String(m.tensileStrengthMpa),
      moistureContentPct: String(m.moistureContentPct),
      biodegradabilityDays: String(m.biodegradabilityDays),
      densityKgM3: String(m.densityKgM3),
      availableStockKg: String(m.availableStockKg),
      costPerKg: String(m.costPerKg),
      sustainabilityScore: String(m.sustainabilityScore),
    });
    setShowForm(true);
  };

  const openCreate = () => {
    setEditingId(null);
    setFormState({
      name: '',
      category: 'Natural Fibre',
      description: '',
      tensileStrengthMpa: '120',
      moistureContentPct: '9.5',
      biodegradabilityDays: '45',
      densityKgM3: '900',
      availableStockKg: '25',
      costPerKg: '0.65',
      sustainabilityScore: '92',
    });
    setShowForm(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const payload = {
        name: formState.name,
        category: formState.category,
        description: formState.description,
        tensileStrengthMpa: Number(formState.tensileStrengthMpa),
        moistureContentPct: Number(formState.moistureContentPct),
        biodegradabilityDays: Number(formState.biodegradabilityDays),
        densityKgM3: Number(formState.densityKgM3),
        availableStockKg: Number(formState.availableStockKg),
        costPerKg: Number(formState.costPerKg),
        sustainabilityScore: Number(formState.sustainabilityScore),
      };

      if (editingId) {
        await apiFetch(`/api/materials/${editingId}`, {
          method: 'PUT',
          body: JSON.stringify(payload),
        });
        onNotify('success', 'Raw material specification updated.');
      } else {
        await apiFetch('/api/materials', {
          method: 'POST',
          body: JSON.stringify(payload),
        });
        onNotify('success', 'New raw material added to inventory.');
      }
      setShowForm(false);
      await loadMaterials();
    } catch (err: any) {
      onNotify('error', err.message);
    }
  };

  const handleDelete = async (m: RawMaterial) => {
    try {
      await apiFetch(`/api/materials/${m.id}`, { method: 'DELETE' });
      onNotify('success', `${m.name} removed from material library.`);
      await loadMaterials();
    } catch (err: any) {
      onNotify('error', err.message);
    }
  };

  // Real-time material combination calculator
  const calcSummary = useMemo(() => {
    const active = materials.filter((m) => m.isSelectedForBlend);
    let totalMassKg = 0;
    let totalCost = 0;
    let weightedBioDays = 0;
    let stockInsufficient = false;

    for (const m of active) {
      const qty = Math.max(0, batchQuantities[m.id] || 0);
      totalMassKg += qty;
      totalCost += qty * m.costPerKg;
      weightedBioDays += qty * m.biodegradabilityDays;
      if (qty > m.availableStockKg) stockInsufficient = true;
    }

    const avgBioDays = totalMassKg > 0 ? weightedBioDays / totalMassKg : 0;
    const costPerKg = totalMassKg > 0 ? totalCost / totalMassKg : 0;

    return {
      activeCount: active.length,
      totalMassKg,
      totalCost,
      avgBioDays,
      costPerKg,
      stockInsufficient,
    };
  }, [materials, batchQuantities]);

  const categories = ['All', 'Pulp Base', 'Natural Fibre', 'Binder', 'Solvent'];

  return (
    <div className="space-y-6">
      {/* Top Split: Specimen Visual + Live Blend Calculator */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        <div className="lg:col-span-5">
          <SpecimenImage
            src="/src/assets/images/ecogrow_raw_fibres_1796551302781.jpg"
            alt="Raw waste paper pulp, coconut coir, banana fibre, jute, and rice husk specimens"
            caption="Laboratory Raw Material Feedstock: Waste Paper, Coconut Coir, Banana Fibre, Jute & Rice Husk"
            className="h-full min-h-[260px]"
          />
        </div>

        <div className="lg:col-span-7 bg-white border border-slate-200 rounded-xl p-5 flex flex-col justify-between gap-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-100 pb-3">
            <div>
              <h2 className="font-display text-lg font-bold text-slate-900">
                Material Combination & Batch Cost Calculator
              </h2>
              <p className="text-xs text-slate-500">
                Select feedstocks below and enter trial batch quantities (kg) to calculate blend cost and availability
              </p>
            </div>
            <button
              type="button"
              onClick={openCreate}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-emerald-700 hover:bg-emerald-800 rounded-lg transition-colors whitespace-nowrap shrink-0"
            >
              <Plus className="h-3.5 w-3.5" />
              <span>Add Material</span>
            </button>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div className="p-3 bg-slate-50 rounded-lg border border-slate-200/80">
              <div className="text-xs text-slate-500">Selected Materials</div>
              <div className="text-xl font-bold font-mono tabular-nums text-slate-900 mt-1">
                {calcSummary.activeCount}
              </div>
            </div>
            <div className="p-3 bg-slate-50 rounded-lg border border-slate-200/80">
              <div className="text-xs text-slate-500">Total Blend Mass</div>
              <div className="text-xl font-bold font-mono tabular-nums text-slate-900 mt-1">
                {calcSummary.totalMassKg.toFixed(2)} <span className="text-xs font-normal text-slate-500">kg</span>
              </div>
            </div>
            <div className="p-3 bg-slate-50 rounded-lg border border-slate-200/80">
              <div className="text-xs text-slate-500">Estimated Batch Cost</div>
              <div className="text-xl font-bold font-mono tabular-nums text-emerald-700 mt-1">
                ${calcSummary.totalCost.toFixed(2)}
              </div>
            </div>
            <div className="p-3 bg-slate-50 rounded-lg border border-slate-200/80">
              <div className="text-xs text-slate-500">Weighted Bio-Decay</div>
              <div className="text-xl font-bold font-mono tabular-nums text-slate-900 mt-1">
                {calcSummary.avgBioDays.toFixed(0)} <span className="text-xs font-normal text-slate-500">days</span>
              </div>
            </div>
          </div>

          <div className="text-xs flex flex-wrap items-center justify-between gap-2 pt-1">
            <span className="text-slate-600">
              Blended Unit Rate:{' '}
              <strong className="font-mono tabular-nums text-slate-900">
                ${calcSummary.costPerKg.toFixed(3)} / kg
              </strong>
            </span>
            <span
              className={
                calcSummary.stockInsufficient ? 'text-rose-700 font-semibold' : 'text-emerald-700 font-medium'
              }
            >
              {calcSummary.stockInsufficient
                ? '▲ Requested quantity exceeds available lab stock for one or more materials'
                : '● All selected quantities available in laboratory inventory'}
            </span>
          </div>
        </div>
      </div>

      {/* Add / Edit Modal Form */}
      {showForm && (
        <form
          onSubmit={handleSave}
          className="bg-white border border-slate-200 rounded-xl p-5 space-y-4"
        >
          <div className="flex items-center justify-between border-b border-slate-100 pb-3">
            <h3 className="font-display text-base font-bold text-slate-900">
              {editingId ? 'Edit Material Specification' : 'Register New Raw Material'}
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
              <label className="block text-xs font-medium text-slate-700 mb-1">Material Name</label>
              <input
                type="text"
                required
                value={formState.name}
                onChange={(e) => setFormState((s) => ({ ...s, name: e.target.value }))}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:border-emerald-700"
                placeholder="e.g. Sugarcane Bagasse"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Category</label>
              <select
                value={formState.category}
                onChange={(e) => setFormState((s) => ({ ...s, category: e.target.value }))}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:border-emerald-700"
              >
                <option value="Pulp Base">Pulp Base</option>
                <option value="Natural Fibre">Natural Fibre</option>
                <option value="Binder">Binder</option>
                <option value="Solvent">Solvent</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Tensile Strength (MPa)</label>
              <input
                type="number"
                step="0.1"
                required
                value={formState.tensileStrengthMpa}
                onChange={(e) => setFormState((s) => ({ ...s, tensileStrengthMpa: e.target.value }))}
                className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-lg focus:outline-none focus:border-emerald-700"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Moisture Content (%)</label>
              <input
                type="number"
                step="0.1"
                required
                value={formState.moistureContentPct}
                onChange={(e) => setFormState((s) => ({ ...s, moistureContentPct: e.target.value }))}
                className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-lg focus:outline-none focus:border-emerald-700"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Biodegradability (days)</label>
              <input
                type="number"
                required
                value={formState.biodegradabilityDays}
                onChange={(e) => setFormState((s) => ({ ...s, biodegradabilityDays: e.target.value }))}
                className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-lg focus:outline-none focus:border-emerald-700"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Available Stock (kg)</label>
              <input
                type="number"
                step="0.1"
                required
                value={formState.availableStockKg}
                onChange={(e) => setFormState((s) => ({ ...s, availableStockKg: e.target.value }))}
                className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-lg focus:outline-none focus:border-emerald-700"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Cost ($ / kg)</label>
              <input
                type="number"
                step="0.001"
                required
                value={formState.costPerKg}
                onChange={(e) => setFormState((s) => ({ ...s, costPerKg: e.target.value }))}
                className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-lg focus:outline-none focus:border-emerald-700"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Density (kg/m³)</label>
              <input
                type="number"
                required
                value={formState.densityKgM3}
                onChange={(e) => setFormState((s) => ({ ...s, densityKgM3: e.target.value }))}
                className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-lg focus:outline-none focus:border-emerald-700"
              />
            </div>
            <div className="sm:col-span-2 lg:col-span-4">
              <label className="block text-xs font-medium text-slate-700 mb-1">Engineering Description</label>
              <input
                type="text"
                required
                value={formState.description}
                onChange={(e) => setFormState((s) => ({ ...s, description: e.target.value }))}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:border-emerald-700"
              />
            </div>
          </div>

          <div className="flex justify-end gap-2">
            <button
              type="submit"
              className="px-4 py-2 text-xs font-semibold text-white bg-emerald-700 hover:bg-emerald-800 rounded-lg"
            >
              {editingId ? 'Save Changes' : 'Create Material'}
            </button>
          </div>
        </form>
      )}

      {/* Search & Category Segmented Filter */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg overflow-x-auto">
          {categories.map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => setCategoryFilter(cat)}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                categoryFilter === cat
                  ? 'bg-white text-slate-900 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {cat}
            </button>
          ))}
        </div>

        <div className="relative w-full md:w-72">
          <Search className="h-4 w-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Filter raw materials..."
            className="w-full pl-9 pr-3 py-2 text-sm bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-emerald-700"
          />
        </div>
      </div>

      {/* Materials Engineering Table */}
      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-xs font-medium text-slate-500">
                <th className="py-3 px-4">Blend</th>
                <th className="py-3 px-4">Material & Properties</th>
                <th className="py-3 px-4 text-right">Tensile (MPa)</th>
                <th className="py-3 px-4 text-right">Bio-Decay (d)</th>
                <th className="py-3 px-4 text-right">Stock (kg)</th>
                <th className="py-3 px-4 text-right">Rate ($/kg)</th>
                <th className="py-3 px-4 text-right">Trial Qty (kg)</th>
                <th className="py-3 px-4 text-right">Line Cost</th>
                <th className="py-3 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-sm">
              {loading ? (
                <tr>
                  <td colSpan={9} className="py-8 text-center text-slate-500 text-sm">
                    Loading raw material inventory...
                  </td>
                </tr>
              ) : filtered.length === 0 ? (
                <tr>
                  <td colSpan={9} className="py-8 text-center text-slate-500 text-sm">
                    No raw materials match your filter.
                  </td>
                </tr>
              ) : (
                filtered.map((m) => {
                  const qty = batchQuantities[m.id] || 0;
                  const lineCost = qty * m.costPerKg;
                  const overStock = qty > m.availableStockKg;

                  return (
                    <tr key={m.id} className="hover:bg-slate-50/70 transition-colors">
                      <td className="py-3.5 px-4">
                        <button
                          type="button"
                          onClick={() => toggleBlendSelection(m)}
                          className={`h-6 w-6 rounded-md border flex items-center justify-center transition-colors ${
                            m.isSelectedForBlend
                              ? 'bg-emerald-700 border-emerald-700 text-white'
                              : 'bg-white border-slate-300 text-transparent hover:border-slate-400'
                          }`}
                          aria-label={`Select ${m.name}`}
                        >
                          <Check className="h-3.5 w-3.5" />
                        </button>
                      </td>
                      <td className="py-3.5 px-4 max-w-md">
                        <div className="font-semibold text-slate-900">
                          {m.name}{' '}
                          <span className="text-xs font-normal text-slate-500 ml-1">
                            · {m.category}
                          </span>
                        </div>
                        <p className="text-xs text-slate-500 mt-0.5 line-clamp-2">
                          {m.description}
                        </p>
                      </td>
                      <td className="py-3.5 px-4 font-mono tabular-nums text-right text-slate-800">
                        {m.tensileStrengthMpa.toFixed(1)}
                      </td>
                      <td className="py-3.5 px-4 font-mono tabular-nums text-right text-slate-800">
                        {m.biodegradabilityDays}
                      </td>
                      <td className="py-3.5 px-4 font-mono tabular-nums text-right">
                        <span className={overStock ? 'text-rose-700 font-semibold' : 'text-slate-800'}>
                          {m.availableStockKg.toFixed(1)}
                        </span>
                      </td>
                      <td className="py-3.5 px-4 font-mono tabular-nums text-right text-slate-800">
                        ${m.costPerKg.toFixed(3)}
                      </td>
                      <td className="py-3.5 px-4 text-right">
                        <input
                          type="number"
                          min={0}
                          step="0.5"
                          disabled={!m.isSelectedForBlend}
                          value={qty}
                          onChange={(e) =>
                            setBatchQuantities((prev) => ({
                              ...prev,
                              [m.id]: Math.max(0, Number(e.target.value) || 0),
                            }))
                          }
                          className="w-20 px-2 py-1 text-right font-mono tabular-nums text-xs border border-slate-300 rounded-md disabled:bg-slate-100 disabled:text-slate-400"
                        />
                      </td>
                      <td className="py-3.5 px-4 font-mono tabular-nums text-right font-semibold text-slate-900">
                        ${lineCost.toFixed(2)}
                      </td>
                      <td className="py-3.5 px-4 text-right">
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => openEdit(m)}
                            className="p-1.5 text-slate-500 hover:text-emerald-700 rounded-md hover:bg-slate-100"
                            title="Edit material"
                          >
                            <Edit3 className="h-4 w-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDelete(m)}
                            className="p-1.5 text-slate-500 hover:text-rose-600 rounded-md hover:bg-slate-100"
                            title="Delete material"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
