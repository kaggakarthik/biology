import { useEffect, useState } from 'react';
import { Download, Printer } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import {
  CostAnalysisRecord,
  ExperimentalTest,
  ManufacturingBatch,
  PlantTrial,
  PotDesign,
  RawMaterial,
} from '../types/ecogrow';

type ReportType = 'materials' | 'designs' | 'manufacturing' | 'testing' | 'growth' | 'costs' | 'schema';

const REPORT_TABS: Array<{ id: ReportType; label: string }> = [
  { id: 'materials', label: 'Material Selection' },
  { id: 'designs', label: 'Pot Fabrication' },
  { id: 'manufacturing', label: 'Manufacturing Process' },
  { id: 'testing', label: 'Experimental Testing' },
  { id: 'growth', label: 'Plant Growth' },
  { id: 'costs', label: 'Cost Analysis' },
  { id: 'schema', label: 'Database & Architecture' },
];

export function ReportsPage() {
  const { apiFetch } = useAuth();
  const [activeReport, setActiveReport] = useState<ReportType>('testing');
  const [loading, setLoading] = useState(true);

  const [materials, setMaterials] = useState<RawMaterial[]>([]);
  const [designs, setDesigns] = useState<PotDesign[]>([]);
  const [batches, setBatches] = useState<ManufacturingBatch[]>([]);
  const [tests, setTests] = useState<ExperimentalTest[]>([]);
  const [plants, setPlants] = useState<PlantTrial[]>([]);
  const [costs, setCosts] = useState<CostAnalysisRecord[]>([]);

  useEffect(() => {
    const loadAll = async () => {
      setLoading(true);
      try {
        const [m, d, b, t, p, c] = await Promise.all([
          apiFetch<RawMaterial[]>('/api/materials'),
          apiFetch<PotDesign[]>('/api/designs'),
          apiFetch<ManufacturingBatch[]>('/api/batches'),
          apiFetch<ExperimentalTest[]>('/api/tests'),
          apiFetch<PlantTrial[]>('/api/plants'),
          apiFetch<CostAnalysisRecord[]>('/api/costs'),
        ]);
        setMaterials(m);
        setDesigns(d);
        setBatches(b);
        setTests(t);
        setPlants(p);
        setCosts(c);
      } finally {
        setLoading(false);
      }
    };
    loadAll();
  }, []);

  const escapeCsv = (val: unknown) => {
    const str = String(val ?? '');
    if (str.includes(',') || str.includes('"') || str.includes('\n')) {
      return `"${str.replace(/"/g, '""')}"`;
    }
    return str;
  };

  const downloadCsv = () => {
    let headers: string[] = [];
    let rows: Array<Array<unknown>> = [];

    if (activeReport === 'materials') {
      headers = ['ID', 'Name', 'Category', 'Tensile MPa', 'Moisture %', 'Bio Days', 'Stock kg', 'Cost $/kg', 'Selected'];
      rows = materials.map((m) => [
        m.id,
        m.name,
        m.category,
        m.tensileStrengthMpa,
        m.moistureContentPct,
        m.biodegradabilityDays,
        m.availableStockKg,
        m.costPerKg,
        m.isSelectedForBlend ? 'Yes' : 'No',
      ]);
    } else if (activeReport === 'designs') {
      headers = ['Code', 'Name', 'Shape', 'Height mm', 'Diameter mm', 'Thickness mm', 'Dry Weight g', 'Material Cost $/pot', 'Composition'];
      rows = designs.map((d) => [
        d.designCode,
        d.name,
        d.shape,
        d.heightMm,
        d.diameterMm,
        d.thicknessMm,
        d.targetDryWeightG,
        d.estimatedMaterialCostPerPot,
        d.combinations.map((c) => `${c.materialName}:${c.percentage}%`).join(' | '),
      ]);
    } else if (activeReport === 'manufacturing') {
      headers = ['Batch Number', 'Design Code', 'Date', 'Quantity', 'Completed Steps', 'Status', 'Operator'];
      rows = batches.map((b) => [
        b.batchNumber,
        b.designCode,
        b.productionDate,
        b.productionQuantity,
        `${b.steps.filter((s) => s.isCompleted).length}/10`,
        b.status,
        b.operatorName,
      ]);
    } else if (activeReport === 'testing') {
      headers = [
        'Test Code',
        'Design Code',
        'Batch',
        'Date',
        'Water Absorption %',
        'Compressive Strength kPa',
        'Pot Weight g',
        'Moisture Retention %',
        '30d Biodegradation %',
        'Germination %',
        'Growth mm/day',
        'Status',
      ];
      rows = tests.map((t) => [
        t.testCode,
        t.designCode,
        t.batchNumber,
        t.testDate,
        t.waterAbsorptionPct,
        t.compressiveStrengthKpa,
        t.potWeightG,
        t.moistureRetentionPct,
        t.biodegradationRatePct30d,
        t.germinationPct,
        t.seedlingGrowthRateMmDay,
        t.status,
      ]);
    } else if (activeReport === 'growth') {
      headers = ['Plant Code', 'Plant Name', 'Seed Type', 'Pot Design', 'Planting Date', 'Initial Height mm', 'Latest Height mm', 'Leaves', 'Observations Count'];
      rows = plants.map((p) => [
        p.plantCode,
        p.plantName,
        p.seedType,
        p.designCode,
        p.plantingDate,
        p.initialHeightMm,
        p.latestHeightMm,
        p.latestLeafCount,
        p.observations.length,
      ]);
    } else if (activeReport === 'costs') {
      headers = [
        'Analysis Code',
        'Design Code',
        'Batch Qty',
        'Raw Material $',
        'Manufacturing $',
        'Labour $',
        'Total Cost $',
        'Cost/Pot $',
        'Waste Paper kg',
        'Natural Fibre kg',
        'Plastic Pots Replaced',
        'Plastic Saved kg',
      ];
      rows = costs.map((c) => [
        c.analysisCode,
        c.designCode,
        c.batchQuantity,
        c.rawMaterialExpense,
        c.manufacturingExpense,
        c.labourCost,
        c.totalProductionCost,
        c.costPerPot,
        c.wastePaperUtilizedKg,
        c.naturalFibreUtilizedKg,
        c.plasticPotsReplaced,
        c.plasticSavedKg,
      ]);
    } else {
      headers = ['Table Name', 'Purpose', 'Key Relations'];
      rows = [
        ['users', 'Researcher profile and unit preferences', 'PK: uid'],
        ['raw_materials', '7+ natural fibres, pulp, starch, water specs', 'PK: id'],
        ['pot_designs', 'Geometry and dry mass specs', 'FK: created_by_uid -> users.uid'],
        ['material_combinations', 'Fibre percentage breakdown per design', 'FK: pot_design_id, material_id'],
        ['manufacturing_batches', 'Production runs and status', 'FK: pot_design_id'],
        ['production_records', '10-step process tracking per batch', 'FK: batch_id'],
        ['experimental_tests', '7-parameter mechanical/bio evaluation', 'FK: pot_design_id, batch_id'],
        ['plant_details', 'Seedling nursery trials', 'FK: pot_design_id, batch_id'],
        ['growth_observations', 'Time-series height, leaves, watering', 'FK: plant_id'],
        ['cost_analysis', 'Economics & plastic offset metrics', 'FK: pot_design_id, batch_id'],
      ];
    }

    const csvContent = [
      headers.map(escapeCsv).join(','),
      ...rows.map((r) => r.map(escapeCsv).join(',')),
    ].join('\n');

    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `ecogrow_${activeReport}_report_${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 no-print">
        <div>
          <h2 className="font-display text-xl font-bold text-slate-900">
            Engineering Reports & Documentation
          </h2>
          <p className="text-sm text-slate-500">
            Generate printable laboratory reports and Excel-compatible CSV exports from live database records
          </p>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={downloadCsv}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-emerald-700 hover:bg-emerald-800 rounded-lg whitespace-nowrap"
          >
            <Download className="h-3.5 w-3.5" />
            <span>Export Excel / CSV</span>
          </button>
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 rounded-lg whitespace-nowrap"
          >
            <Printer className="h-3.5 w-3.5" />
            <span>Print Report</span>
          </button>
        </div>
      </div>

      {/* Report Type Selector */}
      <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg overflow-x-auto no-print">
        {REPORT_TABS.map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => setActiveReport(tab.id)}
            className={`px-3 py-2 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
              activeReport === tab.id
                ? 'bg-white text-slate-900 shadow-sm'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* Report Document Body */}
      <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
        <div className="border-b border-slate-200 pb-4 flex items-center justify-between">
          <div>
            <h3 className="font-display text-lg font-bold text-slate-900">
              EcoGrow — {REPORT_TABS.find((t) => t.id === activeReport)?.label} Report
            </h3>
            <p className="text-xs text-slate-500">
              Generated {new Date().toISOString().slice(0, 10)} · Design & Fabrication of a Biodegradable Seedling Pot Using Natural Fibres and Waste Paper
            </p>
          </div>
        </div>

        {loading ? (
          <div className="py-10 text-center text-sm text-slate-500">Compiling report dataset...</div>
        ) : activeReport === 'materials' ? (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-slate-500">
                  <th className="py-2.5 px-3">Material</th>
                  <th className="py-2.5 px-3">Category</th>
                  <th className="py-2.5 px-3 text-right">Tensile (MPa)</th>
                  <th className="py-2.5 px-3 text-right">Bio-Decay (d)</th>
                  <th className="py-2.5 px-3 text-right">Stock (kg)</th>
                  <th className="py-2.5 px-3 text-right">Unit Cost ($/kg)</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {materials.map((m) => (
                  <tr key={m.id}>
                    <td className="py-2.5 px-3 font-semibold text-slate-900">{m.name}</td>
                    <td className="py-2.5 px-3 text-slate-600">{m.category}</td>
                    <td className="py-2.5 px-3 font-mono tabular-nums text-right">{m.tensileStrengthMpa}</td>
                    <td className="py-2.5 px-3 font-mono tabular-nums text-right">{m.biodegradabilityDays}</td>
                    <td className="py-2.5 px-3 font-mono tabular-nums text-right">{m.availableStockKg}</td>
                    <td className="py-2.5 px-3 font-mono tabular-nums text-right">${m.costPerKg.toFixed(3)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : activeReport === 'designs' ? (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-slate-500">
                  <th className="py-2.5 px-3">Code</th>
                  <th className="py-2.5 px-3">Design Name</th>
                  <th className="py-2.5 px-3">Shape</th>
                  <th className="py-2.5 px-3 text-right">H × D × T (mm)</th>
                  <th className="py-2.5 px-3 text-right">Dry Mass</th>
                  <th className="py-2.5 px-3">Composition</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {designs.map((d) => (
                  <tr key={d.id}>
                    <td className="py-2.5 px-3 font-mono font-bold text-emerald-700">{d.designCode}</td>
                    <td className="py-2.5 px-3 font-semibold text-slate-900">{d.name}</td>
                    <td className="py-2.5 px-3 text-slate-600">{d.shape}</td>
                    <td className="py-2.5 px-3 font-mono tabular-nums text-right">
                      {d.heightMm}×{d.diameterMm}×{d.thicknessMm}
                    </td>
                    <td className="py-2.5 px-3 font-mono tabular-nums text-right">{d.targetDryWeightG} g</td>
                    <td className="py-2.5 px-3 text-slate-600">
                      {d.combinations.map((c) => `${c.materialName} ${c.percentage}%`).join(' · ')}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : activeReport === 'manufacturing' ? (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-slate-500">
                  <th className="py-2.5 px-3">Batch #</th>
                  <th className="py-2.5 px-3">Design</th>
                  <th className="py-2.5 px-3">Date</th>
                  <th className="py-2.5 px-3 text-right">Quantity</th>
                  <th className="py-2.5 px-3 text-right">Steps Completed</th>
                  <th className="py-2.5 px-3">Operator</th>
                  <th className="py-2.5 px-3">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {batches.map((b) => (
                  <tr key={b.id}>
                    <td className="py-2.5 px-3 font-mono font-bold text-slate-900">{b.batchNumber}</td>
                    <td className="py-2.5 px-3">{b.designCode} — {b.designName}</td>
                    <td className="py-2.5 px-3 font-mono">{b.productionDate}</td>
                    <td className="py-2.5 px-3 font-mono tabular-nums text-right">{b.productionQuantity}</td>
                    <td className="py-2.5 px-3 font-mono tabular-nums text-right">
                      {b.steps.filter((s) => s.isCompleted).length} / 10
                    </td>
                    <td className="py-2.5 px-3">{b.operatorName}</td>
                    <td className="py-2.5 px-3 font-semibold text-emerald-700">{b.status}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : activeReport === 'testing' ? (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-slate-500">
                  <th className="py-2.5 px-3">Test</th>
                  <th className="py-2.5 px-3">Design</th>
                  <th className="py-2.5 px-3 text-right">Water Abs %</th>
                  <th className="py-2.5 px-3 text-right">Strength kPa</th>
                  <th className="py-2.5 px-3 text-right">Moisture Ret %</th>
                  <th className="py-2.5 px-3 text-right">Bio 30d %</th>
                  <th className="py-2.5 px-3 text-right">Germ %</th>
                  <th className="py-2.5 px-3 text-right">Growth mm/d</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {tests.map((t) => (
                  <tr key={t.id}>
                    <td className="py-2.5 px-3 font-mono font-bold text-slate-900">{t.testCode}</td>
                    <td className="py-2.5 px-3">{t.designCode}</td>
                    <td className="py-2.5 px-3 font-mono tabular-nums text-right">{t.waterAbsorptionPct}</td>
                    <td className="py-2.5 px-3 font-mono tabular-nums text-right font-semibold">{t.compressiveStrengthKpa}</td>
                    <td className="py-2.5 px-3 font-mono tabular-nums text-right">{t.moistureRetentionPct}</td>
                    <td className="py-2.5 px-3 font-mono tabular-nums text-right">{t.biodegradationRatePct30d}</td>
                    <td className="py-2.5 px-3 font-mono tabular-nums text-right">{t.germinationPct}</td>
                    <td className="py-2.5 px-3 font-mono tabular-nums text-right">{t.seedlingGrowthRateMmDay}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : activeReport === 'growth' ? (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-slate-500">
                  <th className="py-2.5 px-3">Plant Code</th>
                  <th className="py-2.5 px-3">Species / Cultivar</th>
                  <th className="py-2.5 px-3">Pot Design</th>
                  <th className="py-2.5 px-3">Planted</th>
                  <th className="py-2.5 px-3 text-right">Initial (mm)</th>
                  <th className="py-2.5 px-3 text-right">Latest (mm)</th>
                  <th className="py-2.5 px-3 text-right">Leaves</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {plants.map((p) => (
                  <tr key={p.id}>
                    <td className="py-2.5 px-3 font-mono font-bold text-slate-900">{p.plantCode}</td>
                    <td className="py-2.5 px-3">{p.plantName} ({p.seedType})</td>
                    <td className="py-2.5 px-3 font-mono">{p.designCode}</td>
                    <td className="py-2.5 px-3 font-mono">{p.plantingDate}</td>
                    <td className="py-2.5 px-3 font-mono tabular-nums text-right">{p.initialHeightMm}</td>
                    <td className="py-2.5 px-3 font-mono tabular-nums text-right font-semibold text-emerald-700">{p.latestHeightMm}</td>
                    <td className="py-2.5 px-3 font-mono tabular-nums text-right">{p.latestLeafCount}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : activeReport === 'costs' ? (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-slate-500">
                  <th className="py-2.5 px-3">Analysis</th>
                  <th className="py-2.5 px-3">Design</th>
                  <th className="py-2.5 px-3 text-right">Qty</th>
                  <th className="py-2.5 px-3 text-right">Total Cost ($)</th>
                  <th className="py-2.5 px-3 text-right">Cost / Pot ($)</th>
                  <th className="py-2.5 px-3 text-right">Waste Paper (kg)</th>
                  <th className="py-2.5 px-3 text-right">Plastic Saved (kg)</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {costs.map((c) => (
                  <tr key={c.id}>
                    <td className="py-2.5 px-3 font-mono font-bold text-slate-900">{c.analysisCode}</td>
                    <td className="py-2.5 px-3 font-mono">{c.designCode}</td>
                    <td className="py-2.5 px-3 font-mono tabular-nums text-right">{c.batchQuantity}</td>
                    <td className="py-2.5 px-3 font-mono tabular-nums text-right">${c.totalProductionCost.toFixed(2)}</td>
                    <td className="py-2.5 px-3 font-mono tabular-nums text-right font-semibold text-emerald-700">${c.costPerPot.toFixed(3)}</td>
                    <td className="py-2.5 px-3 font-mono tabular-nums text-right">{c.wastePaperUtilizedKg}</td>
                    <td className="py-2.5 px-3 font-mono tabular-nums text-right">{c.plasticSavedKg}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="space-y-4 text-xs text-slate-700 leading-relaxed">
            <p>
              EcoGrow persists all laboratory data in a normalized Cloud SQL PostgreSQL relational schema managed via Drizzle ORM (`src/db/schema.ts`), secured behind Firebase Authentication token verification on Express REST endpoints (`server.ts`).
            </p>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3 font-mono text-[11px] bg-slate-50 border border-slate-200 rounded-lg p-4">
              <div>1. users (id, uid PK, email, display_name, role, institution)</div>
              <div>2. raw_materials (id PK, name, category, tensile_strength_mpa, cost_per_kg)</div>
              <div>3. pot_designs (id PK, design_code, shape, height_mm, diameter_mm, thickness_mm)</div>
              <div>4. material_combinations (id PK, pot_design_id FK, material_id FK, percentage)</div>
              <div>5. manufacturing_batches (id PK, batch_number, pot_design_id FK, current_step, status)</div>
              <div>6. production_records (id PK, batch_id FK, step_number 1..10, is_completed)</div>
              <div>7. experimental_tests (id PK, pot_design_id FK, batch_id FK, 7 lab parameters)</div>
              <div>8. plant_details (id PK, plant_code, plant_name, seed_type, pot_design_id FK)</div>
              <div>9. growth_observations (id PK, plant_id FK, day_number, current_height_mm, watering_ml)</div>
              <div>10. cost_analysis (id PK, pot_design_id FK, cost_per_pot, plastic_saved_kg)</div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
