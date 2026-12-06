import React, { useEffect, useState } from 'react';
import { CheckCircle2, Circle, Plus, Trash2 } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { ManufacturingBatch, PotDesign, ProductionRecord } from '../types/ecogrow';

interface ManufacturingPageProps {
  onNotify: (type: 'success' | 'error', message: string) => void;
}

export function ManufacturingPage({ onNotify }: ManufacturingPageProps) {
  const { apiFetch } = useAuth();
  const [batches, setBatches] = useState<ManufacturingBatch[]>([]);
  const [designs, setDesigns] = useState<PotDesign[]>([]);
  const [selectedBatchId, setSelectedBatchId] = useState<number | null>(null);
  const [loading, setLoading] = useState(true);
  const [showNewForm, setShowNewForm] = useState(false);

  const [newBatch, setNewBatch] = useState({
    batchNumber: '',
    potDesignId: '',
    productionDate: new Date().toISOString().slice(0, 10),
    productionQuantity: '60',
    operatorName: 'Research Engineer',
    notes: '',
  });

  const loadData = async () => {
    setLoading(true);
    try {
      const [bList, dList] = await Promise.all([
        apiFetch<ManufacturingBatch[]>('/api/batches'),
        apiFetch<PotDesign[]>('/api/designs'),
      ]);
      setBatches(bList);
      setDesigns(dList);
      if (bList.length > 0 && !selectedBatchId) {
        setSelectedBatchId(bList[0].id);
      }
      if (dList.length > 0 && !newBatch.potDesignId) {
        setNewBatch((prev) => ({
          ...prev,
          potDesignId: String(dList[0].id),
          batchNumber: `BCH-2026-00${bList.length + 1}`,
        }));
      }
    } catch (err: any) {
      onNotify('error', err.message || 'Failed to load manufacturing batches.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const activeBatch = batches.find((b) => b.id === selectedBatchId) || batches[0] || null;

  const handleCreateBatch = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const created = await apiFetch<{ id: number }>('/api/batches', {
        method: 'POST',
        body: JSON.stringify({
          ...newBatch,
          potDesignId: Number(newBatch.potDesignId),
          productionQuantity: Number(newBatch.productionQuantity),
        }),
      });
      onNotify('success', `Batch ${newBatch.batchNumber} initiated with 10-step workflow.`);
      setShowNewForm(false);
      setSelectedBatchId(created.id);
      await loadData();
    } catch (err: any) {
      onNotify('error', err.message);
    }
  };

  const handleToggleStep = async (batch: ManufacturingBatch, step: ProductionRecord) => {
    try {
      const nextCompleted = !step.isCompleted;
      await apiFetch(`/api/batches/${batch.id}/steps/${step.stepNumber}`, {
        method: 'PUT',
        body: JSON.stringify({
          isCompleted: nextCompleted,
          durationMinutes: step.durationMinutes || 25,
          defectCount: step.defectCount || 0,
          remarks: nextCompleted ? step.remarks || 'Completed & verified.' : 'Reopened for rework.',
        }),
      });
      await loadData();
      onNotify('success', `Step ${step.stepNumber} (${step.stepName}) updated.`);
    } catch (err: any) {
      onNotify('error', err.message);
    }
  };

  const handleUpdateStepDetails = async (
    batch: ManufacturingBatch,
    step: ProductionRecord,
    durationMinutes: number,
    defectCount: number,
    remarks: string
  ) => {
    try {
      await apiFetch(`/api/batches/${batch.id}/steps/${step.stepNumber}`, {
        method: 'PUT',
        body: JSON.stringify({
          isCompleted: step.isCompleted,
          durationMinutes,
          defectCount,
          remarks,
        }),
      });
      await loadData();
      onNotify('success', `Saved log for Step ${step.stepNumber}.`);
    } catch (err: any) {
      onNotify('error', err.message);
    }
  };

  const handleDeleteBatch = async (batch: ManufacturingBatch) => {
    try {
      await apiFetch(`/api/batches/${batch.id}`, { method: 'DELETE' });
      onNotify('success', `Batch ${batch.batchNumber} deleted.`);
      setSelectedBatchId(null);
      await loadData();
    } catch (err: any) {
      onNotify('error', err.message);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="font-display text-xl font-bold text-slate-900">
            10-Step Fabrication Workflow Management
          </h2>
          <p className="text-sm text-slate-500">
            Track pulp preparation, natural fibre blending, hydraulic pressing, drying, and quality inspection per batch
          </p>
        </div>
        <button
          type="button"
          onClick={() => setShowNewForm((v) => !v)}
          className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-emerald-700 hover:bg-emerald-800 rounded-lg whitespace-nowrap shrink-0"
        >
          <Plus className="h-4 w-4" />
          <span>New Production Batch</span>
        </button>
      </div>

      {/* New Batch Form */}
      {showNewForm && (
        <form
          onSubmit={handleCreateBatch}
          className="bg-white border border-slate-200 rounded-xl p-5 space-y-4"
        >
          <div className="flex items-center justify-between border-b border-slate-100 pb-3">
            <h3 className="font-display text-base font-bold text-slate-900">
              Initialize Manufacturing Batch
            </h3>
            <button
              type="button"
              onClick={() => setShowNewForm(false)}
              className="text-xs font-semibold text-slate-500 hover:text-slate-900"
            >
              Cancel
            </button>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Batch Number</label>
              <input
                type="text"
                required
                value={newBatch.batchNumber}
                onChange={(e) => setNewBatch((s) => ({ ...s, batchNumber: e.target.value }))}
                className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-lg"
              />
            </div>
            <div className="lg:col-span-2">
              <label className="block text-xs font-medium text-slate-700 mb-1">Pot Design</label>
              <select
                value={newBatch.potDesignId}
                onChange={(e) => setNewBatch((s) => ({ ...s, potDesignId: e.target.value }))}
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
              <label className="block text-xs font-medium text-slate-700 mb-1">Production Date</label>
              <input
                type="date"
                required
                value={newBatch.productionDate}
                onChange={(e) => setNewBatch((s) => ({ ...s, productionDate: e.target.value }))}
                className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-lg"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Quantity (pots)</label>
              <input
                type="number"
                min={1}
                required
                value={newBatch.productionQuantity}
                onChange={(e) => setNewBatch((s) => ({ ...s, productionQuantity: e.target.value }))}
                className="w-full px-3 py-2 text-sm font-mono tabular-nums border border-slate-300 rounded-lg"
              />
            </div>
            <div className="sm:col-span-2">
              <label className="block text-xs font-medium text-slate-700 mb-1">Operator Name</label>
              <input
                type="text"
                required
                value={newBatch.operatorName}
                onChange={(e) => setNewBatch((s) => ({ ...s, operatorName: e.target.value }))}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
              />
            </div>
            <div className="sm:col-span-3">
              <label className="block text-xs font-medium text-slate-700 mb-1">Process Notes</label>
              <input
                type="text"
                value={newBatch.notes}
                onChange={(e) => setNewBatch((s) => ({ ...s, notes: e.target.value }))}
                placeholder="Press pressure, oven temp, slurry hydration..."
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
              />
            </div>
          </div>
          <div className="flex justify-end">
            <button
              type="submit"
              className="px-4 py-2 text-xs font-semibold text-white bg-emerald-700 hover:bg-emerald-800 rounded-lg"
            >
              Create Batch & Generate Steps
            </button>
          </div>
        </form>
      )}

      {/* Split Workspace: Batch List + 10-Step Checklist */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Batch Selector Column */}
        <div className="lg:col-span-4 space-y-3">
          {loading ? (
            <div className="h-40 bg-white border border-slate-200 rounded-xl animate-pulse" />
          ) : batches.length === 0 ? (
            <div className="bg-white border border-slate-200 rounded-xl p-6 text-sm text-slate-500">
              No manufacturing batches recorded yet. Create your first batch above.
            </div>
          ) : (
            batches.map((batch) => {
              const completedCount = batch.steps.filter((s) => s.isCompleted).length;
              const pct = Math.round((completedCount / 10) * 100);
              const isSelected = activeBatch?.id === batch.id;

              return (
                <div
                  key={batch.id}
                  onClick={() => setSelectedBatchId(batch.id)}
                  className={`cursor-pointer rounded-xl border p-4 transition-colors ${
                    isSelected
                      ? 'bg-emerald-50/70 border-emerald-600'
                      : 'bg-white border-slate-200 hover:border-slate-300'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="font-mono text-xs font-bold text-slate-900">
                        {batch.batchNumber}
                      </div>
                      <div className="text-sm font-semibold text-slate-800 mt-0.5">
                        {batch.designCode} · {batch.designName}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        handleDeleteBatch(batch);
                      }}
                      className="p-1 text-slate-400 hover:text-rose-600"
                      title="Delete batch"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>

                  <div className="mt-3 flex items-center justify-between text-xs text-slate-600">
                    <span className="font-mono tabular-nums">{batch.productionQuantity} pots</span>
                    <span className="font-mono tabular-nums">{batch.productionDate}</span>
                    <span
                      className={
                        batch.status === 'Completed'
                          ? 'text-emerald-700 font-semibold'
                          : 'text-amber-700 font-semibold'
                      }
                    >
                      {batch.status}
                    </span>
                  </div>

                  <div className="mt-2.5 h-1.5 bg-slate-200 rounded-full overflow-hidden">
                    <div
                      className="h-full bg-emerald-700 transition-all"
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                  <div className="mt-1 text-right text-[11px] font-mono tabular-nums text-slate-500">
                    {completedCount}/10 steps ({pct}%)
                  </div>
                </div>
              );
            })
          )}
        </div>

        {/* 10-Step Workflow Detail */}
        <div className="lg:col-span-8 bg-white border border-slate-200 rounded-xl overflow-hidden">
          {activeBatch ? (
            <div>
              <div className="px-5 py-4 border-b border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <div>
                  <h3 className="font-display text-base font-bold text-slate-900">
                    {activeBatch.batchNumber} — 10-Stage Fabrication Log
                  </h3>
                  <p className="text-xs text-slate-500">
                    Operator: {activeBatch.operatorName} · Qty: {activeBatch.productionQuantity} pots ·{' '}
                    {activeBatch.notes || 'Standard operating parameters'}
                  </p>
                </div>
                <span className="text-xs font-semibold text-emerald-700 whitespace-nowrap">
                  {activeBatch.status}
                </span>
              </div>

              <div className="divide-y divide-slate-100">
                {activeBatch.steps.map((step) => (
                  <StepRow
                    key={step.id}
                    step={step}
                    onToggle={() => handleToggleStep(activeBatch, step)}
                    onSave={(dur, def, rem) =>
                      handleUpdateStepDetails(activeBatch, step, dur, def, rem)
                    }
                  />
                ))}
              </div>
            </div>
          ) : (
            <div className="p-8 text-center text-sm text-slate-500">
              Select a batch to view and manage its 10-step fabrication workflow.
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

function StepRow({
  step,
  onToggle,
  onSave,
}: {
  step: ProductionRecord;
  onToggle: () => void;
  onSave: (durationMinutes: number, defectCount: number, remarks: string) => void;
}) {
  const [duration, setDuration] = useState(step.durationMinutes);
  const [defects, setDefects] = useState(step.defectCount);
  const [remarks, setRemarks] = useState(step.remarks);
  const [dirty, setDirty] = useState(false);

  useEffect(() => {
    setDuration(step.durationMinutes);
    setDefects(step.defectCount);
    setRemarks(step.remarks);
    setDirty(false);
  }, [step]);

  return (
    <div className="px-5 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-slate-50/70">
      <div className="flex items-start gap-3 min-w-0 flex-1">
        <button
          type="button"
          onClick={onToggle}
          className="mt-0.5 shrink-0 text-emerald-700 hover:text-emerald-800"
          aria-label={`Toggle step ${step.stepNumber}`}
        >
          {step.isCompleted ? (
            <CheckCircle2 className="h-5 w-5 text-emerald-700" />
          ) : (
            <Circle className="h-5 w-5 text-slate-300" />
          )}
        </button>
        <div className="min-w-0 flex-1">
          <div className="text-sm font-semibold text-slate-900">
            <span className="font-mono text-xs text-slate-400 mr-2">
              {String(step.stepNumber).padStart(2, '0')}.
            </span>
            {step.stepName}
          </div>
          <input
            type="text"
            value={remarks}
            onChange={(e) => {
              setRemarks(e.target.value);
              setDirty(true);
            }}
            placeholder="Step remarks or inspection notes..."
            className="mt-1 w-full text-xs text-slate-600 bg-transparent border-b border-transparent focus:border-slate-300 focus:outline-none py-0.5"
          />
        </div>
      </div>

      <div className="flex items-center gap-2 shrink-0 pl-8 sm:pl-0">
        <label className="text-[11px] text-slate-500 flex items-center gap-1">
          <span>Min:</span>
          <input
            type="number"
            min={0}
            value={duration}
            onChange={(e) => {
              setDuration(Number(e.target.value) || 0);
              setDirty(true);
            }}
            className="w-14 px-1.5 py-1 text-xs font-mono tabular-nums border border-slate-200 rounded bg-white text-right"
          />
        </label>
        <label className="text-[11px] text-slate-500 flex items-center gap-1">
          <span>Defects:</span>
          <input
            type="number"
            min={0}
            value={defects}
            onChange={(e) => {
              setDefects(Number(e.target.value) || 0);
              setDirty(true);
            }}
            className="w-14 px-1.5 py-1 text-xs font-mono tabular-nums border border-slate-200 rounded bg-white text-right"
          />
        </label>
        {dirty && (
          <button
            type="button"
            onClick={() => onSave(duration, defects, remarks)}
            className="px-2.5 py-1 text-xs font-semibold text-white bg-emerald-700 rounded hover:bg-emerald-800"
          >
            Save
          </button>
        )}
      </div>
    </div>
  );
}
