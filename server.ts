import 'dotenv/config';
import express, { Request, Response } from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import { asc, desc, eq } from 'drizzle-orm';
import { db } from './src/db/index.ts';
import {
  costAnalyses,
  experimentalTests,
  growthObservations,
  manufacturingBatches,
  materialCombinations,
  plants,
  potDesigns,
  productionRecords,
  rawMaterials,
  users,
} from './src/db/schema.ts';
import { ensureSeeded, MANUFACTURING_STEPS } from './src/db/seed.ts';
import { AuthRequest, requireAuth } from './src/middleware/auth.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const PORT = Number(process.env.PORT) || 3000;

app.use(express.json({ limit: '1mb' }));

// Public health check (no database query)
app.get('/api/health', (_req: Request, res: Response) => {
  res.json({ status: 'ok', service: 'EcoGrow Engineering API' });
});

// Helper to parse positive integer route params safely
function parseId(raw: string | string[] | undefined): number | null {
  const str = Array.isArray(raw) ? raw[0] : raw;
  if (!str) return null;
  const n = Number(str);
  if (!Number.isInteger(n) || n <= 0) return null;
  return n;
}

function toFiniteNumber(val: unknown, fallback = 0): number {
  const n = Number(val);
  return Number.isFinite(n) ? n : fallback;
}

// Bootstrap authenticated session & seed demo dataset if DB is empty
app.post('/api/bootstrap', requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    const uid = req.user!.uid;
    await ensureSeeded(uid);
    const [profile] = await db.select().from(users).where(eq(users.uid, uid)).limit(1);
    res.json({ profile });
  } catch (error) {
    console.error('Bootstrap error:', error);
    res.status(500).json({ error: 'Failed to initialize EcoGrow workspace.' });
  }
});

// User Profile / Settings (Page 11)
app.get('/api/user/profile', requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    const [profile] = await db
      .select()
      .from(users)
      .where(eq(users.uid, req.user!.uid))
      .limit(1);
    res.json({ profile });
  } catch (error) {
    console.error('Fetch profile error:', error);
    res.status(500).json({ error: 'Failed to load researcher settings.' });
  }
});

app.put('/api/user/profile', requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    const { displayName, role, institution, preferredUnit, defaultBatchSize } = req.body;
    const cleanName = typeof displayName === 'string' && displayName.trim() ? displayName.trim().slice(0, 80) : undefined;
    const cleanRole = typeof role === 'string' && role.trim() ? role.trim().slice(0, 80) : undefined;
    const cleanInstitution = typeof institution === 'string' && institution.trim() ? institution.trim().slice(0, 120) : undefined;
    const cleanUnit = preferredUnit === 'imperial' ? 'imperial' : 'metric';
    const cleanBatchSize = Math.max(1, Math.min(10000, Math.round(toFiniteNumber(defaultBatchSize, 50))));

    const [updated] = await db
      .update(users)
      .set({
        ...(cleanName ? { displayName: cleanName } : {}),
        ...(cleanRole ? { role: cleanRole } : {}),
        ...(cleanInstitution ? { institution: cleanInstitution } : {}),
        preferredUnit: cleanUnit,
        defaultBatchSize: cleanBatchSize,
      })
      .where(eq(users.uid, req.user!.uid))
      .returning();

    res.json({ profile: updated });
  } catch (error) {
    console.error('Update profile error:', error);
    res.status(500).json({ error: 'Failed to update researcher settings.' });
  }
});

// Dashboard Aggregations (Page 2)
app.get('/api/dashboard', requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    await ensureSeeded(req.user!.uid);

    const [allDesigns, allBatches, allTests, allPlants, allObservations, allCosts, allMaterials, allCombos] =
      await Promise.all([
        db.select().from(potDesigns).orderBy(asc(potDesigns.id)),
        db.select().from(manufacturingBatches).orderBy(desc(manufacturingBatches.id)),
        db.select().from(experimentalTests).orderBy(desc(experimentalTests.id)),
        db.select().from(plants).orderBy(asc(plants.id)),
        db.select().from(growthObservations).orderBy(asc(growthObservations.dayNumber)),
        db.select().from(costAnalyses).orderBy(desc(costAnalyses.id)),
        db.select().from(rawMaterials).orderBy(asc(rawMaterials.id)),
        db.select().from(materialCombinations),
      ]);

    const designMap = new Map(allDesigns.map((d) => [d.id, d]));

    const totalPotsManufactured = allBatches.reduce((sum, b) => sum + b.productionQuantity, 0);
    const totalBatches = allBatches.length;
    const totalPlantsMonitored = allPlants.length;

    const totalMaterialsUsedKg = Number(
      allBatches
        .reduce((sum, b) => {
          const d = designMap.get(b.potDesignId);
          return sum + (d ? (d.targetDryWeightG * b.productionQuantity) / 1000 : 0);
        }, 0)
        .toFixed(2)
    );

    const avgManufacturingCost =
      allCosts.length > 0
        ? Number(
            (allCosts.reduce((s, c) => s + c.costPerPot, 0) / allCosts.length).toFixed(3)
          )
        : 0;

    const testingStatus = {
      total: allTests.length,
      verified: allTests.filter((t) => t.status === 'Verified').length,
      pending: allTests.filter((t) => t.status === 'Pending Review').length,
      retest: allTests.filter((t) => t.status === 'Retest Required').length,
    };

    const latestBatches = allBatches.slice(0, 6).map((b) => ({
      ...b,
      designName: designMap.get(b.potDesignId)?.name || 'Unknown Design',
      designCode: designMap.get(b.potDesignId)?.designCode || '-',
    }));

    const compositionComparison = allDesigns.map((d) => {
      const tests = allTests.filter((t) => t.potDesignId === d.id);
      const combos = allCombos
        .filter((c) => c.potDesignId === d.id)
        .map((c) => {
          const mat = allMaterials.find((m) => m.id === c.materialId);
          return {
            materialName: mat?.name || 'Material',
            percentage: c.percentage,
          };
        });
      const avgStrength =
        tests.length > 0
          ? Number((tests.reduce((s, t) => s + t.compressiveStrengthKpa, 0) / tests.length).toFixed(1))
          : 0;
      const avgWaterAbs =
        tests.length > 0
          ? Number((tests.reduce((s, t) => s + t.waterAbsorptionPct, 0) / tests.length).toFixed(1))
          : 0;
      const avgBio =
        tests.length > 0
          ? Number((tests.reduce((s, t) => s + t.biodegradationRatePct30d, 0) / tests.length).toFixed(1))
          : 0;
      const avgGermination =
        tests.length > 0
          ? Number((tests.reduce((s, t) => s + t.germinationPct, 0) / tests.length).toFixed(1))
          : 0;
      return {
        id: d.id,
        designCode: d.designCode,
        name: d.name,
        avgStrength,
        avgWaterAbs,
        avgBio,
        avgGermination,
        combos,
      };
    });

    const seedlingGrowthSeries = allPlants.map((p) => {
      const obs = allObservations.filter((o) => o.plantId === p.id);
      const d = designMap.get(p.potDesignId);
      return {
        id: p.id,
        plantCode: p.plantCode,
        plantName: p.plantName,
        designCode: d?.designCode || '-',
        observations: obs.map((o) => ({
          dayNumber: o.dayNumber,
          heightMm: o.currentHeightMm,
          leafCount: o.leafCount,
        })),
      };
    });

    const productionPerformance = allBatches.map((b) => ({
      batchNumber: b.batchNumber,
      quantity: b.productionQuantity,
      stepProgressPct: Math.round((b.currentStep / 10) * 100),
      status: b.status,
      designCode: designMap.get(b.potDesignId)?.designCode || '-',
    }));

    const totalPlasticReplaced = allCosts.reduce((s, c) => s + c.plasticPotsReplaced, 0);
    const totalPlasticSavedKg = Number(
      allCosts.reduce((s, c) => s + c.plasticSavedKg, 0).toFixed(2)
    );

    res.json({
      stats: {
        totalPotsManufactured,
        totalBatches,
        totalMaterialsUsedKg,
        totalPlantsMonitored,
        avgManufacturingCost,
        totalPlasticReplaced,
        totalPlasticSavedKg,
      },
      testingStatus,
      latestBatches,
      compositionComparison,
      seedlingGrowthSeries,
      productionPerformance,
    });
  } catch (error) {
    console.error('Dashboard error:', error);
    res.status(500).json({ error: 'Failed to load dashboard metrics.' });
  }
});

// MODULE 1: Raw Materials CRUD
app.get('/api/materials', requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    await ensureSeeded(req.user!.uid);
    const rows = await db.select().from(rawMaterials).orderBy(asc(rawMaterials.id));
    res.json(rows);
  } catch (error) {
    console.error('GET materials error:', error);
    res.status(500).json({ error: 'Failed to fetch raw materials.' });
  }
});

app.post('/api/materials', requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    const {
      name,
      category,
      description,
      tensileStrengthMpa,
      moistureContentPct,
      biodegradabilityDays,
      densityKgM3,
      availableStockKg,
      costPerKg,
      sustainabilityScore,
      isSelectedForBlend,
    } = req.body;

    if (!name || typeof name !== 'string' || !name.trim()) {
      return res.status(400).json({ error: 'Material name is required.' });
    }

    const [created] = await db
      .insert(rawMaterials)
      .values({
        name: name.trim().slice(0, 80),
        category: typeof category === 'string' && category.trim() ? category.trim() : 'Natural Fibre',
        description: typeof description === 'string' ? description.trim().slice(0, 400) : '',
        tensileStrengthMpa: Math.max(0, toFiniteNumber(tensileStrengthMpa, 0)),
        moistureContentPct: Math.max(0, Math.min(100, toFiniteNumber(moistureContentPct, 10))),
        biodegradabilityDays: Math.max(1, Math.round(toFiniteNumber(biodegradabilityDays, 45))),
        densityKgM3: Math.max(1, toFiniteNumber(densityKgM3, 500)),
        availableStockKg: Math.max(0, toFiniteNumber(availableStockKg, 10)),
        costPerKg: Math.max(0, toFiniteNumber(costPerKg, 0.5)),
        sustainabilityScore: Math.max(1, Math.min(100, Math.round(toFiniteNumber(sustainabilityScore, 90)))),
        isSelectedForBlend: Boolean(isSelectedForBlend ?? true),
      })
      .returning();

    res.status(201).json(created);
  } catch (error) {
    console.error('POST material error:', error);
    res.status(500).json({ error: 'Failed to create raw material.' });
  }
});

app.put('/api/materials/:id', requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    const id = parseId(req.params.id);
    if (!id) return res.status(400).json({ error: 'Invalid material ID.' });

    const {
      name,
      category,
      description,
      tensileStrengthMpa,
      moistureContentPct,
      biodegradabilityDays,
      densityKgM3,
      availableStockKg,
      costPerKg,
      sustainabilityScore,
      isSelectedForBlend,
    } = req.body;

    const [updated] = await db
      .update(rawMaterials)
      .set({
        ...(typeof name === 'string' && name.trim() ? { name: name.trim().slice(0, 80) } : {}),
        ...(typeof category === 'string' && category.trim() ? { category: category.trim() } : {}),
        ...(typeof description === 'string' ? { description: description.trim().slice(0, 400) } : {}),
        ...(tensileStrengthMpa !== undefined ? { tensileStrengthMpa: Math.max(0, toFiniteNumber(tensileStrengthMpa)) } : {}),
        ...(moistureContentPct !== undefined ? { moistureContentPct: Math.max(0, Math.min(100, toFiniteNumber(moistureContentPct))) } : {}),
        ...(biodegradabilityDays !== undefined ? { biodegradabilityDays: Math.max(1, Math.round(toFiniteNumber(biodegradabilityDays))) } : {}),
        ...(densityKgM3 !== undefined ? { densityKgM3: Math.max(1, toFiniteNumber(densityKgM3)) } : {}),
        ...(availableStockKg !== undefined ? { availableStockKg: Math.max(0, toFiniteNumber(availableStockKg)) } : {}),
        ...(costPerKg !== undefined ? { costPerKg: Math.max(0, toFiniteNumber(costPerKg)) } : {}),
        ...(sustainabilityScore !== undefined ? { sustainabilityScore: Math.max(1, Math.min(100, Math.round(toFiniteNumber(sustainabilityScore)))) } : {}),
        ...(isSelectedForBlend !== undefined ? { isSelectedForBlend: Boolean(isSelectedForBlend) } : {}),
      })
      .where(eq(rawMaterials.id, id))
      .returning();

    if (!updated) return res.status(404).json({ error: 'Material not found.' });
    res.json(updated);
  } catch (error) {
    console.error('PUT material error:', error);
    res.status(500).json({ error: 'Failed to update material.' });
  }
});

app.delete('/api/materials/:id', requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    const id = parseId(req.params.id);
    if (!id) return res.status(400).json({ error: 'Invalid material ID.' });
    await db.delete(rawMaterials).where(eq(rawMaterials.id, id));
    res.json({ deleted: true });
  } catch (error) {
    console.error('DELETE material error:', error);
    res.status(500).json({ error: 'Failed to delete material.' });
  }
});

// MODULE 2: Pot Designs & Compositions CRUD
app.get('/api/designs', requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    await ensureSeeded(req.user!.uid);
    const [designs, combos, materials] = await Promise.all([
      db.select().from(potDesigns).orderBy(asc(potDesigns.id)),
      db.select().from(materialCombinations).orderBy(asc(materialCombinations.id)),
      db.select().from(rawMaterials),
    ]);
    const matMap = new Map(materials.map((m) => [m.id, m]));

    const enriched = designs.map((d) => {
      const items = combos
        .filter((c) => c.potDesignId === d.id)
        .map((c) => {
          const mat = matMap.get(c.materialId);
          return {
            ...c,
            materialName: mat?.name || 'Unknown',
            category: mat?.category || '',
            costPerKg: mat?.costPerKg || 0,
          };
        });
      const estimatedMaterialCostPerPot = Number(
        items.reduce((s, item) => s + (item.gramsPerPot / 1000) * item.costPerKg, 0).toFixed(4)
      );
      return {
        ...d,
        combinations: items,
        estimatedMaterialCostPerPot,
      };
    });

    res.json(enriched);
  } catch (error) {
    console.error('GET designs error:', error);
    res.status(500).json({ error: 'Failed to fetch pot designs.' });
  }
});

app.post('/api/designs', requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    const {
      designCode,
      name,
      shape,
      heightMm,
      diameterMm,
      thicknessMm,
      targetDryWeightG,
      notes,
      combinations,
    } = req.body;

    if (!designCode || !name || !Array.isArray(combinations) || combinations.length === 0) {
      return res.status(400).json({ error: 'Design code, name, and at least one material are required.' });
    }

    const totalPct = combinations.reduce((s: number, c: any) => s + toFiniteNumber(c.percentage, 0), 0);
    if (Math.abs(totalPct - 100) > 0.5) {
      return res.status(400).json({ error: `Material composition must total 100% (currently ${totalPct.toFixed(1)}%).` });
    }

    const weightG = Math.max(5, toFiniteNumber(targetDryWeightG, 28));

    const [created] = await db
      .insert(potDesigns)
      .values({
        designCode: String(designCode).trim().toUpperCase().slice(0, 24),
        name: String(name).trim().slice(0, 100),
        shape: typeof shape === 'string' && shape.trim() ? shape.trim() : 'Tapered Cylinder',
        heightMm: Math.max(20, toFiniteNumber(heightMm, 90)),
        diameterMm: Math.max(20, toFiniteNumber(diameterMm, 85)),
        thicknessMm: Math.max(1, toFiniteNumber(thicknessMm, 3.0)),
        targetDryWeightG: weightG,
        isSamplePreset: false,
        notes: typeof notes === 'string' ? notes.trim().slice(0, 400) : '',
        createdByUid: req.user!.uid,
      })
      .returning();

    const comboValues = combinations.map((c: any) => {
      const pct = Math.max(0, toFiniteNumber(c.percentage, 0));
      return {
        potDesignId: created.id,
        materialId: Number(c.materialId),
        percentage: pct,
        gramsPerPot: Number(((weightG * pct) / 100).toFixed(2)),
      };
    });

    await db.insert(materialCombinations).values(comboValues);
    res.status(201).json(created);
  } catch (error) {
    console.error('POST design error:', error);
    res.status(500).json({ error: 'Failed to create pot design (ensure design code is unique).' });
  }
});

app.put('/api/designs/:id', requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    const id = parseId(req.params.id);
    if (!id) return res.status(400).json({ error: 'Invalid design ID.' });

    const {
      name,
      shape,
      heightMm,
      diameterMm,
      thicknessMm,
      targetDryWeightG,
      notes,
      combinations,
    } = req.body;

    if (Array.isArray(combinations)) {
      const totalPct = combinations.reduce((s: number, c: any) => s + toFiniteNumber(c.percentage, 0), 0);
      if (Math.abs(totalPct - 100) > 0.5) {
        return res.status(400).json({ error: `Material percentages must sum to 100% (currently ${totalPct.toFixed(1)}%).` });
      }
    }

    const weightG = Math.max(5, toFiniteNumber(targetDryWeightG, 28));

    const [updated] = await db
      .update(potDesigns)
      .set({
        ...(typeof name === 'string' && name.trim() ? { name: name.trim().slice(0, 100) } : {}),
        ...(typeof shape === 'string' && shape.trim() ? { shape: shape.trim() } : {}),
        heightMm: Math.max(20, toFiniteNumber(heightMm, 90)),
        diameterMm: Math.max(20, toFiniteNumber(diameterMm, 85)),
        thicknessMm: Math.max(1, toFiniteNumber(thicknessMm, 3.0)),
        targetDryWeightG: weightG,
        notes: typeof notes === 'string' ? notes.trim().slice(0, 400) : '',
      })
      .where(eq(potDesigns.id, id))
      .returning();

    if (!updated) return res.status(404).json({ error: 'Pot design not found.' });

    if (Array.isArray(combinations) && combinations.length > 0) {
      await db.delete(materialCombinations).where(eq(materialCombinations.potDesignId, id));
      await db.insert(materialCombinations).values(
        combinations.map((c: any) => {
          const pct = Math.max(0, toFiniteNumber(c.percentage, 0));
          return {
            potDesignId: id,
            materialId: Number(c.materialId),
            percentage: pct,
            gramsPerPot: Number(((weightG * pct) / 100).toFixed(2)),
          };
        })
      );
    }

    res.json(updated);
  } catch (error) {
    console.error('PUT design error:', error);
    res.status(500).json({ error: 'Failed to update pot design.' });
  }
});

app.delete('/api/designs/:id', requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    const id = parseId(req.params.id);
    if (!id) return res.status(400).json({ error: 'Invalid design ID.' });
    await db.delete(potDesigns).where(eq(potDesigns.id, id));
    res.json({ deleted: true });
  } catch (error) {
    console.error('DELETE design error:', error);
    res.status(500).json({ error: 'Failed to delete pot design.' });
  }
});

// MODULE 3: Manufacturing Process Batches & 10-Step Workflow
app.get('/api/batches', requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    await ensureSeeded(req.user!.uid);
    const [batches, records, designs] = await Promise.all([
      db.select().from(manufacturingBatches).orderBy(desc(manufacturingBatches.id)),
      db.select().from(productionRecords).orderBy(asc(productionRecords.stepNumber)),
      db.select().from(potDesigns),
    ]);
    const designMap = new Map(designs.map((d) => [d.id, d]));

    const result = batches.map((b) => ({
      ...b,
      designName: designMap.get(b.potDesignId)?.name || 'Unknown',
      designCode: designMap.get(b.potDesignId)?.designCode || '-',
      steps: records.filter((r) => r.batchId === b.id),
    }));

    res.json(result);
  } catch (error) {
    console.error('GET batches error:', error);
    res.status(500).json({ error: 'Failed to fetch manufacturing batches.' });
  }
});

app.post('/api/batches', requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    const { batchNumber, potDesignId, productionDate, productionQuantity, operatorName, notes } = req.body;
    const designId = Number(potDesignId);
    if (!batchNumber || !Number.isInteger(designId) || designId <= 0) {
      return res.status(400).json({ error: 'Valid batch number and pot design are required.' });
    }

    const [created] = await db
      .insert(manufacturingBatches)
      .values({
        batchNumber: String(batchNumber).trim().toUpperCase().slice(0, 32),
        potDesignId: designId,
        productionDate: typeof productionDate === 'string' && productionDate ? productionDate : new Date().toISOString().slice(0, 10),
        productionQuantity: Math.max(1, Math.round(toFiniteNumber(productionQuantity, 50))),
        currentStep: 1,
        status: 'In Progress',
        operatorName: typeof operatorName === 'string' && operatorName.trim() ? operatorName.trim().slice(0, 60) : 'Lab Operator',
        notes: typeof notes === 'string' ? notes.trim().slice(0, 300) : '',
      })
      .returning();

    await db.insert(productionRecords).values(
      MANUFACTURING_STEPS.map((s) => ({
        batchId: created.id,
        stepNumber: s.stepNumber,
        stepName: s.stepName,
        isCompleted: false,
        completedAt: '',
        durationMinutes: 0,
        defectCount: 0,
        remarks: '',
      }))
    );

    res.status(201).json(created);
  } catch (error) {
    console.error('POST batch error:', error);
    res.status(500).json({ error: 'Failed to create manufacturing batch (ensure batch number is unique).' });
  }
});

app.put('/api/batches/:id', requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    const id = parseId(req.params.id);
    if (!id) return res.status(400).json({ error: 'Invalid batch ID.' });
    const { productionQuantity, status, operatorName, notes, productionDate } = req.body;

    const [updated] = await db
      .update(manufacturingBatches)
      .set({
        ...(productionQuantity !== undefined ? { productionQuantity: Math.max(1, Math.round(toFiniteNumber(productionQuantity, 50))) } : {}),
        ...(typeof status === 'string' && status ? { status } : {}),
        ...(typeof operatorName === 'string' && operatorName.trim() ? { operatorName: operatorName.trim() } : {}),
        ...(typeof notes === 'string' ? { notes: notes.trim() } : {}),
        ...(typeof productionDate === 'string' && productionDate ? { productionDate } : {}),
      })
      .where(eq(manufacturingBatches.id, id))
      .returning();

    res.json(updated);
  } catch (error) {
    console.error('PUT batch error:', error);
    res.status(500).json({ error: 'Failed to update batch.' });
  }
});

app.put('/api/batches/:batchId/steps/:stepNumber', requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    const batchId = parseId(req.params.batchId);
    const stepNumber = parseId(req.params.stepNumber);
    if (!batchId || !stepNumber || stepNumber > 10) {
      return res.status(400).json({ error: 'Invalid batch ID or step number.' });
    }

    const { isCompleted, durationMinutes, defectCount, remarks } = req.body;
    const records = await db
      .select()
      .from(productionRecords)
      .where(eq(productionRecords.batchId, batchId))
      .orderBy(asc(productionRecords.stepNumber));

    const target = records.find((r) => r.stepNumber === stepNumber);
    if (!target) return res.status(404).json({ error: 'Production step record not found.' });

    const completedFlag = Boolean(isCompleted);
    await db
      .update(productionRecords)
      .set({
        isCompleted: completedFlag,
        completedAt: completedFlag ? new Date().toISOString().slice(0, 10) : '',
        durationMinutes: Math.max(0, Math.round(toFiniteNumber(durationMinutes, target.durationMinutes))),
        defectCount: Math.max(0, Math.round(toFiniteNumber(defectCount, target.defectCount))),
        remarks: typeof remarks === 'string' ? remarks.trim().slice(0, 250) : target.remarks,
      })
      .where(eq(productionRecords.id, target.id));

    const updatedRecords = await db
      .select()
      .from(productionRecords)
      .where(eq(productionRecords.batchId, batchId))
      .orderBy(asc(productionRecords.stepNumber));

    const completedSteps = updatedRecords.filter((r) => r.isCompleted).map((r) => r.stepNumber);
    const highestStep = completedSteps.length > 0 ? Math.max(...completedSteps) : 1;

    let nextStatus = 'In Progress';
    if (completedSteps.length === 10) nextStatus = 'Completed';
    else if (highestStep === 10 || highestStep === 9) nextStatus = 'Quality Inspection';
    else if (highestStep === 8) nextStatus = 'Drying';

    await db
      .update(manufacturingBatches)
      .set({ currentStep: highestStep, status: nextStatus })
      .where(eq(manufacturingBatches.id, batchId));

    res.json({ updated: true, currentStep: highestStep, status: nextStatus });
  } catch (error) {
    console.error('PUT batch step error:', error);
    res.status(500).json({ error: 'Failed to update manufacturing step.' });
  }
});

app.delete('/api/batches/:id', requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    const id = parseId(req.params.id);
    if (!id) return res.status(400).json({ error: 'Invalid batch ID.' });
    await db.delete(manufacturingBatches).where(eq(manufacturingBatches.id, id));
    res.json({ deleted: true });
  } catch (error) {
    console.error('DELETE batch error:', error);
    res.status(500).json({ error: 'Failed to delete batch.' });
  }
});

// MODULE 4: Experimental Testing CRUD
app.get('/api/tests', requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    await ensureSeeded(req.user!.uid);
    const [tests, designs, batches] = await Promise.all([
      db.select().from(experimentalTests).orderBy(desc(experimentalTests.id)),
      db.select().from(potDesigns),
      db.select().from(manufacturingBatches),
    ]);
    const designMap = new Map(designs.map((d) => [d.id, d]));
    const batchMap = new Map(batches.map((b) => [b.id, b]));

    res.json(
      tests.map((t) => ({
        ...t,
        designName: designMap.get(t.potDesignId)?.name || 'Unknown',
        designCode: designMap.get(t.potDesignId)?.designCode || '-',
        batchNumber: t.batchId ? batchMap.get(t.batchId)?.batchNumber || '-' : '-',
      }))
    );
  } catch (error) {
    console.error('GET tests error:', error);
    res.status(500).json({ error: 'Failed to fetch experimental tests.' });
  }
});

app.post('/api/tests', requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    const {
      testCode,
      potDesignId,
      batchId,
      testDate,
      waterAbsorptionPct,
      compressiveStrengthKpa,
      potWeightG,
      moistureRetentionPct,
      biodegradationRatePct30d,
      germinationPct,
      seedlingGrowthRateMmDay,
      status,
      testerNotes,
    } = req.body;

    const designId = Number(potDesignId);
    if (!testCode || !Number.isInteger(designId) || designId <= 0) {
      return res.status(400).json({ error: 'Test code and pot design are required.' });
    }

    const [created] = await db
      .insert(experimentalTests)
      .values({
        testCode: String(testCode).trim().toUpperCase().slice(0, 32),
        potDesignId: designId,
        batchId: batchId ? Number(batchId) : null,
        testDate: typeof testDate === 'string' && testDate ? testDate : new Date().toISOString().slice(0, 10),
        waterAbsorptionPct: Math.max(0, toFiniteNumber(waterAbsorptionPct, 140)),
        compressiveStrengthKpa: Math.max(0, toFiniteNumber(compressiveStrengthKpa, 175)),
        potWeightG: Math.max(1, toFiniteNumber(potWeightG, 28)),
        moistureRetentionPct: Math.max(0, Math.min(100, toFiniteNumber(moistureRetentionPct, 65))),
        biodegradationRatePct30d: Math.max(0, Math.min(100, toFiniteNumber(biodegradationRatePct30d, 50))),
        germinationPct: Math.max(0, Math.min(100, toFiniteNumber(germinationPct, 90))),
        seedlingGrowthRateMmDay: Math.max(0, toFiniteNumber(seedlingGrowthRateMmDay, 4.5)),
        status: typeof status === 'string' && status ? status : 'Verified',
        testerNotes: typeof testerNotes === 'string' ? testerNotes.trim().slice(0, 400) : '',
      })
      .returning();

    res.status(201).json(created);
  } catch (error) {
    console.error('POST test error:', error);
    res.status(500).json({ error: 'Failed to save experimental test (ensure test code is unique).' });
  }
});

app.put('/api/tests/:id', requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    const id = parseId(req.params.id);
    if (!id) return res.status(400).json({ error: 'Invalid test ID.' });
    const body = req.body;

    const [updated] = await db
      .update(experimentalTests)
      .set({
        waterAbsorptionPct: Math.max(0, toFiniteNumber(body.waterAbsorptionPct)),
        compressiveStrengthKpa: Math.max(0, toFiniteNumber(body.compressiveStrengthKpa)),
        potWeightG: Math.max(1, toFiniteNumber(body.potWeightG)),
        moistureRetentionPct: Math.max(0, Math.min(100, toFiniteNumber(body.moistureRetentionPct))),
        biodegradationRatePct30d: Math.max(0, Math.min(100, toFiniteNumber(body.biodegradationRatePct30d))),
        germinationPct: Math.max(0, Math.min(100, toFiniteNumber(body.germinationPct))),
        seedlingGrowthRateMmDay: Math.max(0, toFiniteNumber(body.seedlingGrowthRateMmDay)),
        status: typeof body.status === 'string' && body.status ? body.status : 'Verified',
        testerNotes: typeof body.testerNotes === 'string' ? body.testerNotes.trim().slice(0, 400) : '',
      })
      .where(eq(experimentalTests.id, id))
      .returning();

    res.json(updated);
  } catch (error) {
    console.error('PUT test error:', error);
    res.status(500).json({ error: 'Failed to update experimental test.' });
  }
});

app.delete('/api/tests/:id', requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    const id = parseId(req.params.id);
    if (!id) return res.status(400).json({ error: 'Invalid test ID.' });
    await db.delete(experimentalTests).where(eq(experimentalTests.id, id));
    res.json({ deleted: true });
  } catch (error) {
    console.error('DELETE test error:', error);
    res.status(500).json({ error: 'Failed to delete experimental test.' });
  }
});

// MODULE 5: Plant Growth Observation CRUD
app.get('/api/plants', requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    await ensureSeeded(req.user!.uid);
    const [allPlants, allObs, designs] = await Promise.all([
      db.select().from(plants).orderBy(desc(plants.id)),
      db.select().from(growthObservations).orderBy(asc(growthObservations.dayNumber)),
      db.select().from(potDesigns),
    ]);
    const designMap = new Map(designs.map((d) => [d.id, d]));

    res.json(
      allPlants.map((p) => {
        const observations = allObs.filter((o) => o.plantId === p.id);
        const latest = observations[observations.length - 1];
        return {
          ...p,
          designName: designMap.get(p.potDesignId)?.name || 'Unknown',
          designCode: designMap.get(p.potDesignId)?.designCode || '-',
          latestHeightMm: latest ? latest.currentHeightMm : p.initialHeightMm,
          latestLeafCount: latest ? latest.leafCount : 0,
          observations,
        };
      })
    );
  } catch (error) {
    console.error('GET plants error:', error);
    res.status(500).json({ error: 'Failed to fetch plant trials.' });
  }
});

app.post('/api/plants', requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    const { plantCode, plantName, seedType, plantingDate, potDesignId, batchId, initialHeightMm } = req.body;
    const designId = Number(potDesignId);
    if (!plantCode || !plantName || !seedType || !Number.isInteger(designId) || designId <= 0) {
      return res.status(400).json({ error: 'Plant code, name, seed type, and pot design are required.' });
    }

    const [created] = await db
      .insert(plants)
      .values({
        plantCode: String(plantCode).trim().toUpperCase().slice(0, 32),
        plantName: String(plantName).trim().slice(0, 80),
        seedType: String(seedType).trim().slice(0, 80),
        plantingDate: typeof plantingDate === 'string' && plantingDate ? plantingDate : new Date().toISOString().slice(0, 10),
        potDesignId: designId,
        batchId: batchId ? Number(batchId) : null,
        initialHeightMm: Math.max(0, toFiniteNumber(initialHeightMm, 10)),
        status: 'Active',
      })
      .returning();

    res.status(201).json(created);
  } catch (error) {
    console.error('POST plant error:', error);
    res.status(500).json({ error: 'Failed to register plant specimen (ensure plant code is unique).' });
  }
});

app.put('/api/plants/:id', requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    const id = parseId(req.params.id);
    if (!id) return res.status(400).json({ error: 'Invalid plant ID.' });
    const { status } = req.body;
    const [updated] = await db
      .update(plants)
      .set({ status: typeof status === 'string' && status ? status : 'Active' })
      .where(eq(plants.id, id))
      .returning();
    res.json(updated);
  } catch (error) {
    console.error('PUT plant error:', error);
    res.status(500).json({ error: 'Failed to update plant status.' });
  }
});

app.delete('/api/plants/:id', requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    const id = parseId(req.params.id);
    if (!id) return res.status(400).json({ error: 'Invalid plant ID.' });
    await db.delete(plants).where(eq(plants.id, id));
    res.json({ deleted: true });
  } catch (error) {
    console.error('DELETE plant error:', error);
    res.status(500).json({ error: 'Failed to delete plant trial.' });
  }
});

app.post('/api/plants/:plantId/observations', requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    const plantId = parseId(req.params.plantId);
    if (!plantId) return res.status(400).json({ error: 'Invalid plant ID.' });
    const { observationDate, dayNumber, currentHeightMm, leafCount, wateringMl, soilMoisturePct, observationNotes } =
      req.body;

    const [created] = await db
      .insert(growthObservations)
      .values({
        plantId,
        observationDate:
          typeof observationDate === 'string' && observationDate
            ? observationDate
            : new Date().toISOString().slice(0, 10),
        dayNumber: Math.max(0, Math.round(toFiniteNumber(dayNumber, 1))),
        currentHeightMm: Math.max(0, toFiniteNumber(currentHeightMm, 15)),
        leafCount: Math.max(0, Math.round(toFiniteNumber(leafCount, 2))),
        wateringMl: Math.max(0, toFiniteNumber(wateringMl, 25)),
        soilMoisturePct: Math.max(0, Math.min(100, toFiniteNumber(soilMoisturePct, 65))),
        observationNotes: typeof observationNotes === 'string' ? observationNotes.trim().slice(0, 300) : '',
      })
      .returning();

    res.status(201).json(created);
  } catch (error) {
    console.error('POST observation error:', error);
    res.status(500).json({ error: 'Failed to log growth observation.' });
  }
});

app.delete('/api/observations/:id', requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    const id = parseId(req.params.id);
    if (!id) return res.status(400).json({ error: 'Invalid observation ID.' });
    await db.delete(growthObservations).where(eq(growthObservations.id, id));
    res.json({ deleted: true });
  } catch (error) {
    console.error('DELETE observation error:', error);
    res.status(500).json({ error: 'Failed to delete observation.' });
  }
});

// MODULE 6: Empirical Material Optimization & Comparison (Calculated strictly from DB rows)
app.get('/api/comparison', requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    await ensureSeeded(req.user!.uid);
    const [designs, combos, materials, tests, costs] = await Promise.all([
      db.select().from(potDesigns).orderBy(asc(potDesigns.id)),
      db.select().from(materialCombinations),
      db.select().from(rawMaterials),
      db.select().from(experimentalTests),
      db.select().from(costAnalyses),
    ]);

    const matMap = new Map(materials.map((m) => [m.id, m]));

    const evaluated = designs.map((d) => {
      const designTests = tests.filter((t) => t.potDesignId === d.id);
      const designCosts = costs.filter((c) => c.potDesignId === d.id);
      const designCombos = combos
        .filter((c) => c.potDesignId === d.id)
        .map((c) => ({
          materialName: matMap.get(c.materialId)?.name || 'Unknown',
          category: matMap.get(c.materialId)?.category || '',
          percentage: c.percentage,
          gramsPerPot: c.gramsPerPot,
          costPerKg: matMap.get(c.materialId)?.costPerKg || 0,
        }));

      const testCount = designTests.length;
      const avg = (fn: (t: typeof experimentalTests.$inferSelect) => number) =>
        testCount > 0 ? Number((designTests.reduce((s, t) => s + fn(t), 0) / testCount).toFixed(2)) : null;

      const avgStrengthKpa = avg((t) => t.compressiveStrengthKpa);
      const avgWaterAbsorptionPct = avg((t) => t.waterAbsorptionPct);
      const avgMoistureRetentionPct = avg((t) => t.moistureRetentionPct);
      const avgBiodegradationPct30d = avg((t) => t.biodegradationRatePct30d);
      const avgGerminationPct = avg((t) => t.germinationPct);
      const avgGrowthRateMmDay = avg((t) => t.seedlingGrowthRateMmDay);

      const estimatedMaterialCostPerPot = Number(
        designCombos.reduce((s, c) => s + (c.gramsPerPot / 1000) * c.costPerKg, 0).toFixed(4)
      );
      const avgCostPerPot =
        designCosts.length > 0
          ? Number((designCosts.reduce((s, c) => s + c.costPerPot, 0) / designCosts.length).toFixed(3))
          : estimatedMaterialCostPerPot;

      return {
        designId: d.id,
        designCode: d.designCode,
        name: d.name,
        shape: d.shape,
        testCount,
        combinations: designCombos,
        metrics: {
          avgStrengthKpa,
          avgWaterAbsorptionPct,
          avgMoistureRetentionPct,
          avgBiodegradationPct30d,
          avgGerminationPct,
          avgGrowthRateMmDay,
          avgCostPerPot,
        },
      };
    });

    // Compute empirical winners strictly from recorded data
    const testedOnly = evaluated.filter((e) => e.testCount > 0);
    const maxStrength = Math.max(...testedOnly.map((e) => e.metrics.avgStrengthKpa || 0), 1);
    const maxBio = Math.max(...testedOnly.map((e) => e.metrics.avgBiodegradationPct30d || 0), 1);
    const maxRetention = Math.max(...testedOnly.map((e) => e.metrics.avgMoistureRetentionPct || 0), 1);
    const maxGermination = Math.max(...testedOnly.map((e) => e.metrics.avgGerminationPct || 0), 1);
    const minCost = Math.min(...testedOnly.map((e) => e.metrics.avgCostPerPot || 1), 1);

    const ranked = testedOnly
      .map((e) => {
        const sNorm = ((e.metrics.avgStrengthKpa || 0) / maxStrength) * 30;
        const gNorm = ((e.metrics.avgGerminationPct || 0) / maxGermination) * 25;
        const rNorm = ((e.metrics.avgMoistureRetentionPct || 0) / maxRetention) * 20;
        const bNorm = ((e.metrics.avgBiodegradationPct30d || 0) / maxBio) * 15;
        const cNorm = e.metrics.avgCostPerPot > 0 ? (minCost / e.metrics.avgCostPerPot) * 10 : 0;
        const compositeIndex = Number((sNorm + gNorm + rNorm + bNorm + cNorm).toFixed(1));
        return { ...e, compositeIndex };
      })
      .sort((a, b) => b.compositeIndex - a.compositeIndex);

    const bestOverall = ranked[0] || null;
    const strongestPot =
      [...testedOnly].sort((a, b) => (b.metrics.avgStrengthKpa || 0) - (a.metrics.avgStrengthKpa || 0))[0] || null;
    const fastestDegrading =
      [...testedOnly].sort((a, b) => (b.metrics.avgBiodegradationPct30d || 0) - (a.metrics.avgBiodegradationPct30d || 0))[0] || null;
    const lowestCost =
      [...evaluated].sort((a, b) => a.metrics.avgCostPerPot - b.metrics.avgCostPerPot)[0] || null;

    res.json({
      evaluated,
      ranked,
      leaders: {
        bestOverall: bestOverall ? { designCode: bestOverall.designCode, name: bestOverall.name, compositeIndex: bestOverall.compositeIndex } : null,
        strongestPot: strongestPot ? { designCode: strongestPot.designCode, name: strongestPot.name, value: strongestPot.metrics.avgStrengthKpa } : null,
        fastestDegrading: fastestDegrading ? { designCode: fastestDegrading.designCode, name: fastestDegrading.name, value: fastestDegrading.metrics.avgBiodegradationPct30d } : null,
        lowestCost: lowestCost ? { designCode: lowestCost.designCode, name: lowestCost.name, value: lowestCost.metrics.avgCostPerPot } : null,
      },
    });
  } catch (error) {
    console.error('GET comparison error:', error);
    res.status(500).json({ error: 'Failed to compute empirical material comparison.' });
  }
});

// MODULE 7: Cost & Sustainability Analysis CRUD
app.get('/api/costs', requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    await ensureSeeded(req.user!.uid);
    const [costs, designs, batches] = await Promise.all([
      db.select().from(costAnalyses).orderBy(desc(costAnalyses.id)),
      db.select().from(potDesigns),
      db.select().from(manufacturingBatches),
    ]);
    const designMap = new Map(designs.map((d) => [d.id, d]));
    const batchMap = new Map(batches.map((b) => [b.id, b]));

    res.json(
      costs.map((c) => ({
        ...c,
        designName: designMap.get(c.potDesignId)?.name || 'Unknown',
        designCode: designMap.get(c.potDesignId)?.designCode || '-',
        batchNumber: c.batchId ? batchMap.get(c.batchId)?.batchNumber || '-' : '-',
      }))
    );
  } catch (error) {
    console.error('GET costs error:', error);
    res.status(500).json({ error: 'Failed to fetch cost analyses.' });
  }
});

app.post('/api/costs', requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    const {
      analysisCode,
      potDesignId,
      batchId,
      batchQuantity,
      manufacturingExpense,
      labourCost,
      analysisDate,
    } = req.body;

    const designId = Number(potDesignId);
    const qty = Math.max(1, Math.round(toFiniteNumber(batchQuantity, 100)));
    if (!analysisCode || !Number.isInteger(designId) || designId <= 0) {
      return res.status(400).json({ error: 'Analysis code and pot design are required.' });
    }

    const [combos, materials] = await Promise.all([
      db.select().from(materialCombinations).where(eq(materialCombinations.potDesignId, designId)),
      db.select().from(rawMaterials),
    ]);
    const matMap = new Map(materials.map((m) => [m.id, m]));

    let rawMaterialExpense = 0;
    let wastePaperUtilizedKg = 0;
    let naturalFibreUtilizedKg = 0;

    for (const c of combos) {
      const mat = matMap.get(c.materialId);
      const totalKgForBatch = (c.gramsPerPot * qty) / 1000;
      if (mat) {
        rawMaterialExpense += totalKgForBatch * mat.costPerKg;
        if (mat.category === 'Pulp Base') {
          wastePaperUtilizedKg += totalKgForBatch;
        } else if (mat.category === 'Natural Fibre') {
          naturalFibreUtilizedKg += totalKgForBatch;
        }
      }
    }

    rawMaterialExpense = Number(rawMaterialExpense.toFixed(2));
    const mfgExp = Math.max(0, toFiniteNumber(manufacturingExpense, 3.5));
    const labExp = Math.max(0, toFiniteNumber(labourCost, 7.0));
    const totalProductionCost = Number((rawMaterialExpense + mfgExp + labExp).toFixed(2));
    const costPerPot = Number((totalProductionCost / qty).toFixed(3));
    const plasticPotsReplaced = qty;
    const plasticSavedKg = Number(((qty * 18) / 1000).toFixed(2)); // 18g standard polypropylene pot

    const [created] = await db
      .insert(costAnalyses)
      .values({
        analysisCode: String(analysisCode).trim().toUpperCase().slice(0, 32),
        potDesignId: designId,
        batchId: batchId ? Number(batchId) : null,
        batchQuantity: qty,
        rawMaterialExpense,
        manufacturingExpense: mfgExp,
        labourCost: labExp,
        totalProductionCost,
        costPerPot,
        wastePaperUtilizedKg: Number(wastePaperUtilizedKg.toFixed(2)),
        naturalFibreUtilizedKg: Number(naturalFibreUtilizedKg.toFixed(2)),
        plasticPotsReplaced,
        plasticSavedKg,
        analysisDate: typeof analysisDate === 'string' && analysisDate ? analysisDate : new Date().toISOString().slice(0, 10),
      })
      .returning();

    res.status(201).json(created);
  } catch (error) {
    console.error('POST cost error:', error);
    res.status(500).json({ error: 'Failed to create cost analysis (ensure analysis code is unique).' });
  }
});

app.delete('/api/costs/:id', requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    const id = parseId(req.params.id);
    if (!id) return res.status(400).json({ error: 'Invalid cost analysis ID.' });
    await db.delete(costAnalyses).where(eq(costAnalyses.id, id));
    res.json({ deleted: true });
  } catch (error) {
    console.error('DELETE cost error:', error);
    res.status(500).json({ error: 'Failed to delete cost analysis.' });
  }
});

// Vite dev middleware vs production static assets
async function startServer() {
  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`EcoGrow server running on http://0.0.0.0:${PORT}`);
  });
}

startServer();
