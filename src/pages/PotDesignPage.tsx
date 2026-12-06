import React, { useEffect, useMemo, useState } from 'react';
import { Edit3, Plus, Save, Trash2 } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { PotDesign, RawMaterial } from '../types/ecogrow';
import { SpecimenImage } from '../components/SpecimenImage';

interface PotDesignPageProps {
  onNotify: (type: 'success' | 'error', message: string) => void;
}

const POT_SHAPES = ['Tapered Cylinder', 'Square Tapered', 'Hexagonal Cell', 'Truncated Cone'];

export function PotDesignPage({ onNotify }: PotDesignPageProps) {
  const { apiFetch } = useAuth();
  const [designs, setDesigns] = useState<PotDesign[]>([]);
  const [materials, setMaterials] = useState<RawMaterial[]>([]);
  const [loading, setLoading] = useState(true);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [batchProjectionQty, setBatchProjectionQty] = useState(100);

  const [designCode, setDesignCode] = useState('ECO-D4');
  const [name, setName] = useState('Custom Coir-Banana Hybrid 90mm');
  const [shape, setShape] = useState('Tapered Cylinder');
  const [heightMm, setHeightMm] = useState(90);
  const [diameterMm, setDiameterMm] = useState(85);
  const [thicknessMm, setThicknessMm] = useState(3.0);
  const [targetDryWeightG, setTargetDryWeightG] = useState(28);
  const [notes, setNotes] = useState('');
  const [comboRows, setComboRows] = useState<Array<{ materialId: number; percentage: number }>>([]);

  const loadData = async () => {
    setLoading(true);
    try {
      const [dList, mList] = await Promise.all([
        apiFetch<PotDesign[]>('/api/designs'),
        apiFetch<RawMaterial[]>('/api/materials'),
      ]);
      setDesigns(dList);
      setMaterials(mList);

      if (comboRows.length === 0 && mList.length >= 4) {
        const paper = mList.find((m) => m.name === 'Waste paper') || mList[0];
        const coir = mList.find((m) => m.name === 'Coconut coir') || mList[1];
        const starch = mList.find((m) => m.name === 'Natural starch') || mList[2];
        const water = mList.find((m) => m.name === 'Water') || mList[3];
        setComboRows([
          { materialId: paper.id, percentage: 50 },
          { materialId: coir.id, percentage: 30 },
          { materialId: starch.id, percentage: 10 },
          { materialId: water.id, percentage: 10 },
        ]);
      }
    } catch (err: any) {
      onNotify('error', err.message || 'Failed to load pot designs.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const totalPct = useMemo(
    () => comboRows.reduce((s, r) => s + (Number(r.percentage) || 0), 0),
    [comboRows]
  );

  const isCompositionValid = Math.abs(totalPct - 100) <= 0.1;

  // Approximate geometric shell volume in cm³
  const shellVolumeCm3 = useMemo(() => {
    const rOuter = diameterMm / 20; // cm
    const rInner = Math.max(0.2, (diameterMm - 2 * thicknessMm) / 20);
    const hCm = heightMm / 10;
    const taperFactor = shape === 'Square Tapered' ? 1.15 : shape === 'Hexagonal Cell' ? 0.92 : 0.85;
    const vol = Math.PI * (rOuter * rOuter - rInner * rInner) * hCm * taperFactor + Math.PI * rInner * rInner * (thicknessMm / 10);
    return Number(Math.max(5, vol).toFixed(1));
  }, [diameterMm, heightMm, thicknessMm, shape]);

  const estimatedCostPerPot = useMemo(() => {
    return comboRows.reduce((sum, row) => {
      const mat = materials.find((m) => m.id === row.materialId);
      const grams = (targetDryWeightG * row.percentage) / 100;
      return sum + (mat ? (grams / 1000) * mat.costPerKg : 0);
    }, 0);
  }, [comboRows, materials, targetDryWeightG]);

  const loadIntoEditor = (d: PotDesign) => {
    setEditingId(d.id);
    setDesignCode(d.designCode);
    setName(d.name);
    setShape(d.shape);
    setHeightMm(d.heightMm);
    setDiameterMm(d.diameterMm);
    setThicknessMm(d.thicknessMm);
    setTargetDryWeightG(d.targetDryWeightG);
    setNotes(d.notes);
    setComboRows(
      d.combinations.map((c) => ({
        materialId: c.materialId,
        percentage: c.percentage,
      }))
    );
  };

  const resetToNew = () => {
    setEditingId(null);
    setDesignCode(`ECO-D${designs.length + 1}`);
    setName('New Biodegradable Formulation');
    setShape('Tapered Cylinder');
    setHeightMm(90);
    setDiameterMm(85);
    setThicknessMm(3.0);
    setTargetDryWeightG(28);
    setNotes('');
  };

  const addComboRow = () => {
    if (materials.length === 0) return;
    const unused = materials.find((m) => !comboRows.some((r) => r.materialId === m.id)) || materials[0];
    setComboRows((prev) => [...prev, { materialId: unused.id, percentage: 0 }]);
  };

  const removeComboRow = (idx: number) => {
    setComboRows((prev) => prev.filter((_, i) => i !== idx));
  };

  const handleSaveDesign = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isCompositionValid) {
      onNotify('error', `Total composition must equal 100% (currently ${totalPct.toFixed(1)}%).`);
      return;
    }

    try {
      const payload = {
        designCode,
        name,
        shape,
        heightMm: Number(heightMm),
        diameterMm: Number(diameterMm),
        thicknessMm: Number(thicknessMm),
        targetDryWeightG: Number(targetDryWeightG),
        notes,
        combinations: comboRows,
      };

      if (editingId) {
        await apiFetch(`/api/designs/${editingId}`, {
          method: 'PUT',
          body: JSON.stringify(payload),
        });
        onNotify('success', `Pot design ${designCode} updated in database.`);
      } else {
        await apiFetch('/api/designs', {
          method: 'POST',
          body: JSON.stringify(payload),
        });
        onNotify('success', `New pot design ${designCode} created.`);
      }
      resetToNew();
      await loadData();
    } catch (err: any) {
      onNotify('error', err.message);
    }
  };

  const handleDeleteDesign = async (d: PotDesign) => {
    try {
      await apiFetch(`/api/designs/${d.id}`, { method: 'DELETE' });
      onNotify('success', `Pot design ${d.designCode} deleted.`);
      if (editingId === d.id) resetToNew();
      await loadData();
    } catch (err: any) {
      onNotify('error', err.message);
    }
  };

  return (
    <div className="space-y-6">
      {/* Interactive Parametric Designer + Live SVG Cross-Section */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Left: Designer Form */}
        <form
          onSubmit={handleSaveDesign}
          className="lg:col-span-8 bg-white border border-slate-200 rounded-xl p-5 space-y-5"
        >
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-slate-100 pb-3">
            <div>
              <h2 className="font-display text-lg font-bold text-slate-900">
                {editingId ? `Editing Composition: ${designCode}` : 'Smart Pot Geometry & Composition Designer'}
              </h2>
              <p className="text-xs text-slate-500">
                Configure dimensions, select mould geometry, and balance natural fibre percentages to 100%
              </p>
            </div>
            {editingId && (
              <button
                type="button"
                onClick={resetToNew}
                className="text-xs font-semibold text-slate-600 hover:text-slate-900 underline whitespace-nowrap"
              >
                Create New Instead
              </button>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Design Code</label>
              <input
                type="text"
                required
                disabled={Boolean(editingId)}
                value={designCode}
                onChange={(e) => setDesignCode(e.target.value)}
                className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-lg disabled:bg-slate-100"
              />
            </div>
            <div className="sm:col-span-2">
              <label className="block text-xs font-medium text-slate-700 mb-1">Formulation Name</label>
              <input
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
            <div className="col-span-2 sm:col-span-1">
              <label className="block text-xs font-medium text-slate-700 mb-1">Pot Shape</label>
              <select
                value={shape}
                onChange={(e) => setShape(e.target.value)}
                className="w-full px-2.5 py-2 text-xs border border-slate-300 rounded-lg"
              >
                {POT_SHAPES.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Height (mm)</label>
              <input
                type="number"
                min={30}
                max={300}
                value={heightMm}
                onChange={(e) => setHeightMm(Number(e.target.value) || 30)}
                className="w-full px-3 py-2 text-sm font-mono tabular-nums border border-slate-300 rounded-lg"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Diameter (mm)</label>
              <input
                type="number"
                min={30}
                max={300}
                value={diameterMm}
                onChange={(e) => setDiameterMm(Number(e.target.value) || 30)}
                className="w-full px-3 py-2 text-sm font-mono tabular-nums border border-slate-300 rounded-lg"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Wall (mm)</label>
              <input
                type="number"
                step="0.2"
                min={1}
                max={15}
                value={thicknessMm}
                onChange={(e) => setThicknessMm(Number(e.target.value) || 1)}
                className="w-full px-3 py-2 text-sm font-mono tabular-nums border border-slate-300 rounded-lg"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Dry Mass (g)</label>
              <input
                type="number"
                min={5}
                max={200}
                value={targetDryWeightG}
                onChange={(e) => setTargetDryWeightG(Number(e.target.value) || 10)}
                className="w-full px-3 py-2 text-sm font-mono tabular-nums border border-slate-300 rounded-lg"
              />
            </div>
          </div>

          {/* Fibre Composition Builder */}
          <div className="border-t border-slate-100 pt-4 space-y-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-3">
                <h3 className="text-sm font-semibold text-slate-900">Material Composition Breakdown</h3>
                <span
                  className={`text-xs font-mono tabular-nums font-semibold ${
                    isCompositionValid ? 'text-emerald-700' : 'text-rose-700'
                  }`}
                >
                  Total: {totalPct.toFixed(1)}% {isCompositionValid ? '(Valid)' : '(Must equal 100%)'}
                </span>
              </div>
              <button
                type="button"
                onClick={addComboRow}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-semibold text-emerald-700 bg-emerald-50 hover:bg-emerald-100 rounded-md"
              >
                <Plus className="h-3.5 w-3.5" />
                <span>Add Material</span>
              </button>
            </div>

            <div className="space-y-2">
              {comboRows.map((row, idx) => {
                const grams = (targetDryWeightG * row.percentage) / 100;
                const batchKg = (grams * batchProjectionQty) / 1000;
                return (
                  <div
                    key={idx}
                    className="grid grid-cols-12 gap-2 items-center bg-slate-50 border border-slate-200/80 rounded-lg px-3 py-2"
                  >
                    <div className="col-span-5">
                      <select
                        value={row.materialId}
                        onChange={(e) => {
                          const matId = Number(e.target.value);
                          setComboRows((prev) =>
                            prev.map((item, i) => (i === idx ? { ...item, materialId: matId } : item))
                          );
                        }}
                        className="w-full px-2 py-1.5 text-xs bg-white border border-slate-300 rounded-md"
                      >
                        {materials.map((m) => (
                          <option key={m.id} value={m.id}>
                            {m.name} ({m.category})
                          </option>
                        ))}
                      </select>
                    </div>
                    <div className="col-span-3 flex items-center gap-1">
                      <input
                        type="number"
                        min={0}
                        max={100}
                        step="1"
                        value={row.percentage}
                        onChange={(e) => {
                          const val = Math.max(0, Math.min(100, Number(e.target.value) || 0));
                          setComboRows((prev) =>
                            prev.map((item, i) => (i === idx ? { ...item, percentage: val } : item))
                          );
                        }}
                        className="w-full px-2 py-1.5 text-xs font-mono tabular-nums text-right bg-white border border-slate-300 rounded-md"
                      />
                      <span className="text-xs font-mono text-slate-500">%</span>
                    </div>
                    <div className="col-span-3 text-right font-mono tabular-nums text-xs text-slate-600">
                      {grams.toFixed(1)} g · {batchKg.toFixed(2)} kg/{batchProjectionQty}
                    </div>
                    <div className="col-span-1 text-right">
                      <button
                        type="button"
                        onClick={() => removeComboRow(idx)}
                        disabled={comboRows.length <= 1}
                        className="p-1 text-slate-400 hover:text-rose-600 disabled:opacity-30"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-1">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Engineering Notes</label>
              <input
                type="text"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Curing temperature, press pressure, or surface notes..."
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
              />
            </div>
            <div className="flex items-end justify-between gap-3">
              <div className="text-xs text-slate-600">
                Est. Material Cost:{' '}
                <strong className="font-mono tabular-nums text-emerald-700 text-sm">
                  ${estimatedCostPerPot.toFixed(4)} / pot
                </strong>
              </div>
              <button
                type="submit"
                disabled={!isCompositionValid}
                className="inline-flex items-center gap-1.5 px-4 py-2.5 text-xs font-semibold text-white bg-emerald-700 hover:bg-emerald-800 rounded-lg disabled:opacity-50 whitespace-nowrap"
              >
                <Save className="h-3.5 w-3.5" />
                <span>{editingId ? 'Update Design' : 'Save Pot Design'}</span>
              </button>
            </div>
          </div>
        </form>

        {/* Right: Parametric Blueprint + Prototype Photo */}
        <div className="lg:col-span-4 flex flex-col gap-4">
          <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="font-display text-sm font-bold text-slate-900">
                Parametric Mould Cross-Section
              </h3>
              <span className="text-xs font-mono text-slate-500">{shape}</span>
            </div>

            <div className="bg-slate-50 border border-slate-200 rounded-lg p-4 flex items-center justify-center">
              <svg viewBox="0 0 240 170" className="w-full max-w-[230px] h-40">
                {/* Outer Pot Trapezoid */}
                <polygon
                  points={
                    shape === 'Square Tapered'
                      ? '55,25 185,25 170,135 70,135'
                      : '48,25 192,25 164,135 76,135'
                  }
                  fill="#DCFCE7"
                  stroke="#15803D"
                  strokeWidth="2.5"
                />
                {/* Inner Wall */}
                <polygon
                  points="62,25 178,25 156,125 84,125"
                  fill="#F8FAFC"
                  stroke="#0F172A"
                  strokeWidth="1"
                  strokeDasharray="3 3"
                />
                {/* Dimension Lines */}
                <line x1="48" y1="15" x2="192" y2="15" stroke="#475569" strokeWidth="1" />
                <text x="120" y="12" textAnchor="middle" fontSize="10" fill="#0F172A" fontFamily="IBM Plex Mono">
                  Ø {diameterMm} mm
                </text>
                <line x1="205" y1="25" x2="205" y2="135" stroke="#475569" strokeWidth="1" />
                <text x="210" y="83" fontSize="10" fill="#0F172A" fontFamily="IBM Plex Mono">
                  {heightMm}mm
                </text>
                <text x="120" y="154" textAnchor="middle" fontSize="10" fill="#475569" fontFamily="IBM Plex Mono">
                  Wall: {thicknessMm.toFixed(1)} mm · Vol: {shellVolumeCm3} cm³
                </text>
              </svg>
            </div>

            <div className="flex items-center justify-between text-xs border-t border-slate-100 pt-3">
              <span className="text-slate-600">Batch Requirement Scaling:</span>
              <select
                value={batchProjectionQty}
                onChange={(e) => setBatchProjectionQty(Number(e.target.value))}
                className="px-2 py-1 text-xs font-mono border border-slate-300 rounded-md bg-white"
              >
                <option value={50}>50 pots</option>
                <option value={100}>100 pots</option>
                <option value={500}>500 pots</option>
                <option value={1000}>1000 pots</option>
              </select>
            </div>
          </div>

          <SpecimenImage
            src="/src/assets/images/ecogrow_pot_prototype_1796551303004.jpg"
            alt="Fabricated biodegradable seedling pot prototype"
            caption="Reference Prototype: Moulded Coir & Recycled Pulp Wall"
            className="flex-1 min-h-[180px]"
          />
        </div>
      </div>

      {/* Saved & Sample Experimental Compositions Table */}
      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
          <div>
            <h3 className="font-display text-base font-bold text-slate-900">
              Experimental & Custom Pot Compositions ({designs.length})
            </h3>
            <p className="text-xs text-slate-500">
              Includes 3 editable experimental baselines (ECO-C1, ECO-B2, ECO-R3) and custom lab formulations
            </p>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-xs font-medium text-slate-500">
                <th className="py-3 px-4">Code & Name</th>
                <th className="py-3 px-4">Geometry</th>
                <th className="py-3 px-4 text-right">Dimensions (H×D×T mm)</th>
                <th className="py-3 px-4 text-right">Dry Mass</th>
                <th className="py-3 px-4">Composition Mix</th>
                <th className="py-3 px-4 text-right">Material Cost</th>
                <th className="py-3 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-sm">
              {loading ? (
                <tr>
                  <td colSpan={7} className="py-8 text-center text-slate-500">
                    Loading pot designs...
                  </td>
                </tr>
              ) : (
                designs.map((d) => (
                  <tr key={d.id} className="hover:bg-slate-50/70">
                    <td className="py-3.5 px-4">
                      <div className="font-mono text-xs font-bold text-emerald-700">{d.designCode}</div>
                      <div className="font-semibold text-slate-900">{d.name}</div>
                      {d.isSamplePreset && (
                        <div className="text-xs text-slate-400">Sample Experimental Preset</div>
                      )}
                    </td>
                    <td className="py-3.5 px-4 text-slate-700 text-xs">{d.shape}</td>
                    <td className="py-3.5 px-4 font-mono tabular-nums text-right text-xs text-slate-800">
                      {d.heightMm} × {d.diameterMm} × {d.thicknessMm}
                    </td>
                    <td className="py-3.5 px-4 font-mono tabular-nums text-right text-slate-900">
                      {d.targetDryWeightG} g
                    </td>
                    <td className="py-3.5 px-4 text-xs text-slate-600 max-w-xs">
                      {d.combinations
                        .map((c) => `${c.materialName} ${c.percentage}%`)
                        .join(' · ')}
                    </td>
                    <td className="py-3.5 px-4 font-mono tabular-nums text-right font-semibold text-slate-900">
                      ${d.estimatedMaterialCostPerPot.toFixed(4)}
                    </td>
                    <td className="py-3.5 px-4 text-right">
                      <div className="inline-flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => loadIntoEditor(d)}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-emerald-700 hover:bg-emerald-50 rounded-md"
                        >
                          <Edit3 className="h-3.5 w-3.5" />
                          <span>Edit</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeleteDesign(d)}
                          className="p-1.5 text-slate-400 hover:text-rose-600 rounded-md"
                          title="Delete design"
                        >
                          <Trash2 className="h-4 w-4" />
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
