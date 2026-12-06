import { count } from 'drizzle-orm';
import { db } from './index.ts';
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
} from './schema.ts';

export const MANUFACTURING_STEPS = [
  { stepNumber: 1, stepName: 'Raw material collection' },
  { stepNumber: 2, stepName: 'Waste paper cleaning and cutting' },
  { stepNumber: 3, stepName: 'Paper pulp preparation' },
  { stepNumber: 4, stepName: 'Natural fibre preparation' },
  { stepNumber: 5, stepName: 'Mixing and composition preparation' },
  { stepNumber: 6, stepName: 'Pot moulding' },
  { stepNumber: 7, stepName: 'Pressing and water removal' },
  { stepNumber: 8, stepName: 'Drying process' },
  { stepNumber: 9, stepName: 'Final finishing' },
  { stepNumber: 10, stepName: 'Quality inspection' },
] as const;

let seedPromise: Promise<void> | null = null;

export async function ensureSeeded(creatorUid?: string): Promise<void> {
  if (seedPromise) {
    return seedPromise;
  }

  seedPromise = (async () => {
    try {
      const [{ value: materialCount }] = await db
        .select({ value: count() })
        .from(rawMaterials);

      if (materialCount > 0) {
        return;
      }

      // 1. Seed 7 core raw materials
      const insertedMaterials = await db
        .insert(rawMaterials)
        .values([
          {
            name: 'Waste paper',
            category: 'Pulp Base',
            description:
              'Post-consumer shredded office paper and corrugated carton scrap refined into cellulosic slurry.',
            tensileStrengthMpa: 24.5,
            moistureContentPct: 7.2,
            biodegradabilityDays: 28,
            densityKgM3: 680,
            availableStockKg: 145.0,
            costPerKg: 0.18,
            sustainabilityScore: 96,
            isSelectedForBlend: true,
          },
          {
            name: 'Coconut coir',
            category: 'Natural Fibre',
            description:
              'Lignin-rich mesocarp fibres extracted from coconut husks; enhances wall tensile integrity and slow soil degradation.',
            tensileStrengthMpa: 138.0,
            moistureContentPct: 10.5,
            biodegradabilityDays: 65,
            densityKgM3: 1150,
            availableStockKg: 64.5,
            costPerKg: 0.62,
            sustainabilityScore: 93,
            isSelectedForBlend: true,
          },
          {
            name: 'Banana fibre',
            category: 'Natural Fibre',
            description:
              'Bast cellulosic fibre harvested from agricultural banana pseudostems; provides high flexural reinforcement.',
            tensileStrengthMpa: 520.0,
            moistureContentPct: 9.8,
            biodegradabilityDays: 42,
            densityKgM3: 1350,
            availableStockKg: 38.0,
            costPerKg: 0.88,
            sustainabilityScore: 94,
            isSelectedForBlend: true,
          },
          {
            name: 'Jute fibre',
            category: 'Natural Fibre',
            description:
              'Chopped natural bast fibre strands offering strong wet-strength cohesion during hydraulic pressing.',
            tensileStrengthMpa: 410.0,
            moistureContentPct: 11.2,
            biodegradabilityDays: 48,
            densityKgM3: 1300,
            availableStockKg: 42.0,
            costPerKg: 0.74,
            sustainabilityScore: 91,
            isSelectedForBlend: true,
          },
          {
            name: 'Rice husk',
            category: 'Natural Fibre',
            description:
              'Silica-rich agricultural milling byproduct; improves pot wall micro-porosity and root aeration.',
            tensileStrengthMpa: 19.0,
            moistureContentPct: 8.4,
            biodegradabilityDays: 55,
            densityKgM3: 340,
            availableStockKg: 82.0,
            costPerKg: 0.22,
            sustainabilityScore: 95,
            isSelectedForBlend: true,
          },
          {
            name: 'Natural starch',
            category: 'Binder',
            description:
              'Gelatinized cassava and corn starch bio-binder used to bond cellulose pulp and natural fibres without synthetic resins.',
            tensileStrengthMpa: 14.2,
            moistureContentPct: 11.8,
            biodegradabilityDays: 18,
            densityKgM3: 1480,
            availableStockKg: 26.0,
            costPerKg: 1.15,
            sustainabilityScore: 92,
            isSelectedForBlend: true,
          },
          {
            name: 'Water',
            category: 'Solvent',
            description:
              'Filtered process water for pulp maceration, starch gelatinization, and fibre dispersion.',
            tensileStrengthMpa: 0.0,
            moistureContentPct: 100.0,
            biodegradabilityDays: 1,
            densityKgM3: 997,
            availableStockKg: 1200.0,
            costPerKg: 0.005,
            sustainabilityScore: 100,
            isSelectedForBlend: true,
          },
        ])
        .returning();

      const byName = new Map(insertedMaterials.map((m) => [m.name, m]));

      // 2. Seed 3 editable sample experimental pot designs
      const insertedDesigns = await db
        .insert(potDesigns)
        .values([
          {
            designCode: 'ECO-C1',
            name: 'Coir-Paper Structural Blend (90mm)',
            shape: 'Tapered Cylinder',
            heightMm: 90,
            diameterMm: 85,
            thicknessMm: 3.2,
            targetDryWeightG: 28,
            isSamplePreset: true,
            notes:
              'Baseline structural formulation balancing waste paper pulp cohesion with long coconut coir reinforcement.',
            createdByUid: creatorUid || null,
          },
          {
            designCode: 'ECO-B2',
            name: 'Banana-Jute High-Tenacity Blend (80mm)',
            shape: 'Square Tapered',
            heightMm: 80,
            diameterMm: 75,
            thicknessMm: 2.8,
            targetDryWeightG: 24,
            isSamplePreset: true,
            notes:
              'Thin-wall high-strength cell pot engineered with dual bast fibres for nursery tray handling.',
            createdByUid: creatorUid || null,
          },
          {
            designCode: 'ECO-R3',
            name: 'Rice Husk Porous Root-Air Blend (100mm)',
            shape: 'Truncated Cone',
            heightMm: 100,
            diameterMm: 95,
            thicknessMm: 3.5,
            targetDryWeightG: 32,
            isSamplePreset: true,
            notes:
              'High-aeration formulation incorporating rice husk particles to accelerate root penetration and moisture drainage.',
            createdByUid: creatorUid || null,
          },
        ])
        .returning();

      const [designC1, designB2, designR3] = insertedDesigns;

      const comboRows: Array<{
        potDesignId: number;
        materialId: number;
        percentage: number;
        gramsPerPot: number;
      }> = [];

      const addCombo = (designId: number, dryWeightG: number, items: Array<[string, number]>) => {
        for (const [matName, pct] of items) {
          const mat = byName.get(matName);
          if (mat) {
            comboRows.push({
              potDesignId: designId,
              materialId: mat.id,
              percentage: pct,
              gramsPerPot: Number(((dryWeightG * pct) / 100).toFixed(2)),
            });
          }
        }
      };

      addCombo(designC1.id, 28, [
        ['Waste paper', 52],
        ['Coconut coir', 28],
        ['Natural starch', 10],
        ['Water', 10],
      ]);

      addCombo(designB2.id, 24, [
        ['Waste paper', 45],
        ['Banana fibre', 25],
        ['Jute fibre', 12],
        ['Natural starch', 8],
        ['Water', 10],
      ]);

      addCombo(designR3.id, 32, [
        ['Waste paper', 48],
        ['Rice husk', 22],
        ['Coconut coir', 12],
        ['Natural starch', 8],
        ['Water', 10],
      ]);

      await db.insert(materialCombinations).values(comboRows);

      // 3. Seed 3 manufacturing batches + 10 steps each
      const insertedBatches = await db
        .insert(manufacturingBatches)
        .values([
          {
            batchNumber: 'BCH-2026-001',
            potDesignId: designC1.id,
            productionDate: '2026-11-12',
            productionQuantity: 120,
            currentStep: 10,
            status: 'Completed',
            operatorName: 'A. Sharma',
            notes: 'Hydraulic press held at 4.2 MPa for 90s; oven dried at 65°C for 4.5 hours.',
          },
          {
            batchNumber: 'BCH-2026-002',
            potDesignId: designB2.id,
            productionDate: '2026-11-20',
            productionQuantity: 100,
            currentStep: 10,
            status: 'Completed',
            operatorName: 'R. Patel',
            notes: 'Alkali-treated banana fibre (2% NaOH wash) showed improved pulp dispersion.',
          },
          {
            batchNumber: 'BCH-2026-003',
            potDesignId: designR3.id,
            productionDate: '2026-12-01',
            productionQuantity: 80,
            currentStep: 7,
            status: 'Drying',
            operatorName: 'K. Nair',
            notes: 'Transferring pressed cones to convection drying rack.',
          },
        ])
        .returning();

      const [batch1, batch2, batch3] = insertedBatches;

      const buildSteps = (batchId: number, completedUpTo: number, baseDate: string) =>
        MANUFACTURING_STEPS.map((s) => ({
          batchId,
          stepNumber: s.stepNumber,
          stepName: s.stepName,
          isCompleted: s.stepNumber <= completedUpTo,
          completedAt: s.stepNumber <= completedUpTo ? baseDate : '',
          durationMinutes: s.stepNumber <= completedUpTo ? 15 + s.stepNumber * 4 : 0,
          defectCount: s.stepNumber === 10 && completedUpTo === 10 ? 3 : 0,
          remarks:
            s.stepNumber <= completedUpTo
              ? 'Verified within tolerance.'
              : 'Scheduled in queue.',
        }));

      await db.insert(productionRecords).values([
        ...buildSteps(batch1.id, 10, '2026-11-12'),
        ...buildSteps(batch2.id, 10, '2026-11-20'),
        ...buildSteps(batch3.id, 7, '2026-12-01'),
      ]);

      // 4. Seed Experimental Tests
      await db.insert(experimentalTests).values([
        {
          testCode: 'EXP-C1-01',
          potDesignId: designC1.id,
          batchId: batch1.id,
          testDate: '2026-11-15',
          waterAbsorptionPct: 142.5,
          compressiveStrengthKpa: 184.0,
          potWeightG: 28.4,
          moistureRetentionPct: 68.2,
          biodegradationRatePct30d: 48.5,
          germinationPct: 92.0,
          seedlingGrowthRateMmDay: 4.8,
          status: 'Verified',
          testerNotes: 'High dimensional stability after 14 days of daily mist irrigation.',
        },
        {
          testCode: 'EXP-B2-01',
          potDesignId: designB2.id,
          batchId: batch2.id,
          testDate: '2026-11-23',
          waterAbsorptionPct: 128.0,
          compressiveStrengthKpa: 215.6,
          potWeightG: 24.1,
          moistureRetentionPct: 64.0,
          biodegradationRatePct30d: 54.2,
          germinationPct: 94.0,
          seedlingGrowthRateMmDay: 5.3,
          status: 'Verified',
          testerNotes: 'Highest dry & wet compressive load resistance due to banana-jute fibre interlocking.',
        },
        {
          testCode: 'EXP-R3-01',
          potDesignId: designR3.id,
          batchId: batch3.id,
          testDate: '2026-12-03',
          waterAbsorptionPct: 165.0,
          compressiveStrengthKpa: 152.4,
          potWeightG: 31.8,
          moistureRetentionPct: 71.5,
          biodegradationRatePct30d: 61.8,
          germinationPct: 89.5,
          seedlingGrowthRateMmDay: 4.9,
          status: 'Pending Review',
          testerNotes: 'Rapid soil biodegradation and strong root aeration; slight edge friability under wet load.',
        },
      ]);

      // 5. Seed Plant Details & Growth Observations
      const insertedPlants = await db
        .insert(plants)
        .values([
          {
            plantCode: 'PLT-TOM-01',
            plantName: 'Roma Tomato',
            seedType: 'Solanum lycopersicum',
            plantingDate: '2026-11-16',
            potDesignId: designC1.id,
            batchId: batch1.id,
            initialHeightMm: 12.0,
            status: 'Active',
          },
          {
            plantCode: 'PLT-MAR-02',
            plantName: 'French Marigold',
            seedType: 'Tagetes patula',
            plantingDate: '2026-11-24',
            potDesignId: designB2.id,
            batchId: batch2.id,
            initialHeightMm: 10.5,
            status: 'Active',
          },
          {
            plantCode: 'PLT-CAP-03',
            plantName: 'Sweet Bell Pepper',
            seedType: 'Capsicum annuum',
            plantingDate: '2026-11-25',
            potDesignId: designR3.id,
            batchId: batch3.id,
            initialHeightMm: 9.0,
            status: 'Active',
          },
        ])
        .returning();

      const [plt1, plt2, plt3] = insertedPlants;

      await db.insert(growthObservations).values([
        // Roma Tomato (Coir-Paper C1)
        { plantId: plt1.id, observationDate: '2026-11-18', dayNumber: 2, currentHeightMm: 18, leafCount: 2, wateringMl: 25, soilMoisturePct: 68, observationNotes: 'Cotyledons fully unfolded.' },
        { plantId: plt1.id, observationDate: '2026-11-22', dayNumber: 6, currentHeightMm: 36, leafCount: 4, wateringMl: 30, soilMoisturePct: 65, observationNotes: 'First true leaf pair emerging; pot wall intact.' },
        { plantId: plt1.id, observationDate: '2026-11-26', dayNumber: 10, currentHeightMm: 58, leafCount: 6, wateringMl: 35, soilMoisturePct: 64, observationNotes: 'Sturdy stem caliper.' },
        { plantId: plt1.id, observationDate: '2026-11-30', dayNumber: 14, currentHeightMm: 81, leafCount: 8, wateringMl: 40, soilMoisturePct: 66, observationNotes: 'Fine root hairs reaching inner pot wall.' },
        { plantId: plt1.id, observationDate: '2026-12-04', dayNumber: 18, currentHeightMm: 104, leafCount: 10, wateringMl: 40, soilMoisturePct: 67, observationNotes: 'Ready for direct field transplant with pot.' },

        // French Marigold (Banana-Jute B2)
        { plantId: plt2.id, observationDate: '2026-11-26', dayNumber: 2, currentHeightMm: 16, leafCount: 2, wateringMl: 20, soilMoisturePct: 62, observationNotes: 'Uniform germination.' },
        { plantId: plt2.id, observationDate: '2026-11-30', dayNumber: 6, currentHeightMm: 39, leafCount: 4, wateringMl: 25, soilMoisturePct: 63, observationNotes: 'Vigorous shoot elongation.' },
        { plantId: plt2.id, observationDate: '2026-12-04', dayNumber: 10, currentHeightMm: 67, leafCount: 7, wateringMl: 30, soilMoisturePct: 64, observationNotes: 'Zero mould growth on outer pot surface.' },

        // Sweet Bell Pepper (Rice Husk R3)
        { plantId: plt3.id, observationDate: '2026-11-27', dayNumber: 2, currentHeightMm: 14, leafCount: 2, wateringMl: 25, soilMoisturePct: 71, observationNotes: 'Excellent substrate drainage.' },
        { plantId: plt3.id, observationDate: '2026-12-01', dayNumber: 6, currentHeightMm: 31, leafCount: 4, wateringMl: 30, soilMoisturePct: 70, observationNotes: 'Healthy root zone oxygenation.' },
        { plantId: plt3.id, observationDate: '2026-12-05', dayNumber: 10, currentHeightMm: 54, leafCount: 6, wateringMl: 35, soilMoisturePct: 69, observationNotes: 'Pot rim softening slightly at soil line as expected.' },
      ]);

      // 6. Seed Cost & Sustainability Analyses
      await db.insert(costAnalyses).values([
        {
          analysisCode: 'CST-2026-001',
          potDesignId: designC1.id,
          batchId: batch1.id,
          batchQuantity: 120,
          rawMaterialExpense: 1.48,
          manufacturingExpense: 4.2,
          labourCost: 8.5,
          totalProductionCost: 14.18,
          costPerPot: 0.118,
          wastePaperUtilizedKg: 1.75,
          naturalFibreUtilizedKg: 0.94,
          plasticPotsReplaced: 120,
          plasticSavedKg: 2.16,
          analysisDate: '2026-11-13',
        },
        {
          analysisCode: 'CST-2026-002',
          potDesignId: designB2.id,
          batchId: batch2.id,
          batchQuantity: 100,
          rawMaterialExpense: 1.29,
          manufacturingExpense: 3.6,
          labourCost: 7.4,
          totalProductionCost: 12.29,
          costPerPot: 0.123,
          wastePaperUtilizedKg: 1.08,
          naturalFibreUtilizedKg: 0.89,
          plasticPotsReplaced: 100,
          plasticSavedKg: 1.8,
          analysisDate: '2026-11-21',
        },
        {
          analysisCode: 'CST-2026-003',
          potDesignId: designR3.id,
          batchId: batch3.id,
          batchQuantity: 80,
          rawMaterialExpense: 0.86,
          manufacturingExpense: 3.1,
          labourCost: 6.2,
          totalProductionCost: 10.16,
          costPerPot: 0.127,
          wastePaperUtilizedKg: 1.23,
          naturalFibreUtilizedKg: 0.87,
          plasticPotsReplaced: 80,
          plasticSavedKg: 1.44,
          analysisDate: '2026-12-02',
        },
      ]);
    } catch (error) {
      seedPromise = null;
      console.error('Error seeding EcoGrow database:', error);
      throw new Error('Failed to initialize demonstration data.', { cause: error });
    }
  })();

  return seedPromise;
}
