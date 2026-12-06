import { relations } from 'drizzle-orm';
import {
  boolean,
  doublePrecision,
  integer,
  pgTable,
  serial,
  text,
  timestamp,
} from 'drizzle-orm/pg-core';

// 1. Users
export const users = pgTable('users', {
  id: serial('id').primaryKey(),
  uid: text('uid').notNull().unique(),
  email: text('email').notNull(),
  displayName: text('display_name').notNull().default('Research Engineer'),
  role: text('role').notNull().default('Materials & Fabrication Lead'),
  institution: text('institution').notNull().default('EcoGrow Bio-Materials Lab'),
  preferredUnit: text('preferred_unit').notNull().default('metric'),
  defaultBatchSize: integer('default_batch_size').notNull().default(50),
  createdAt: timestamp('created_at').defaultNow(),
});

// 2. Raw Materials
export const rawMaterials = pgTable('raw_materials', {
  id: serial('id').primaryKey(),
  name: text('name').notNull(),
  category: text('category').notNull(), // Pulp Base | Natural Fibre | Binder | Solvent
  description: text('description').notNull(),
  tensileStrengthMpa: doublePrecision('tensile_strength_mpa').notNull(),
  moistureContentPct: doublePrecision('moisture_content_pct').notNull(),
  biodegradabilityDays: integer('biodegradability_days').notNull(),
  densityKgM3: doublePrecision('density_kg_m3').notNull(),
  availableStockKg: doublePrecision('available_stock_kg').notNull(),
  costPerKg: doublePrecision('cost_per_kg').notNull(),
  sustainabilityScore: integer('sustainability_score').notNull(),
  isSelectedForBlend: boolean('is_selected_for_blend').notNull().default(true),
  createdAt: timestamp('created_at').defaultNow(),
});

// 3. Pot Designs
export const potDesigns = pgTable('pot_designs', {
  id: serial('id').primaryKey(),
  designCode: text('design_code').notNull().unique(),
  name: text('name').notNull(),
  shape: text('shape').notNull(), // Tapered Cylinder | Square Tapered | Hexagonal Cell | Truncated Cone
  heightMm: doublePrecision('height_mm').notNull(),
  diameterMm: doublePrecision('diameter_mm').notNull(),
  thicknessMm: doublePrecision('thickness_mm').notNull(),
  targetDryWeightG: doublePrecision('target_dry_weight_g').notNull(),
  isSamplePreset: boolean('is_sample_preset').notNull().default(false),
  notes: text('notes').notNull().default(''),
  createdByUid: text('created_by_uid').references(() => users.uid),
  createdAt: timestamp('created_at').defaultNow(),
});

// 4. Material Combinations (Composition breakdown per pot design)
export const materialCombinations = pgTable('material_combinations', {
  id: serial('id').primaryKey(),
  potDesignId: integer('pot_design_id')
    .notNull()
    .references(() => potDesigns.id, { onDelete: 'cascade' }),
  materialId: integer('material_id')
    .notNull()
    .references(() => rawMaterials.id, { onDelete: 'cascade' }),
  percentage: doublePrecision('percentage').notNull(),
  gramsPerPot: doublePrecision('grams_per_pot').notNull(),
});

// 5. Manufacturing Batches
export const manufacturingBatches = pgTable('manufacturing_batches', {
  id: serial('id').primaryKey(),
  batchNumber: text('batch_number').notNull().unique(),
  potDesignId: integer('pot_design_id')
    .notNull()
    .references(() => potDesigns.id, { onDelete: 'cascade' }),
  productionDate: text('production_date').notNull(),
  productionQuantity: integer('production_quantity').notNull(),
  currentStep: integer('current_step').notNull().default(1),
  status: text('status').notNull().default('In Progress'), // In Progress | Drying | Quality Inspection | Completed | On Hold
  operatorName: text('operator_name').notNull(),
  notes: text('notes').notNull().default(''),
  createdAt: timestamp('created_at').defaultNow(),
});

// 6. Production Records (10-step workflow tracking per batch)
export const productionRecords = pgTable('production_records', {
  id: serial('id').primaryKey(),
  batchId: integer('batch_id')
    .notNull()
    .references(() => manufacturingBatches.id, { onDelete: 'cascade' }),
  stepNumber: integer('step_number').notNull(),
  stepName: text('step_name').notNull(),
  isCompleted: boolean('is_completed').notNull().default(false),
  completedAt: text('completed_at').notNull().default(''),
  durationMinutes: integer('duration_minutes').notNull().default(0),
  defectCount: integer('defect_count').notNull().default(0),
  remarks: text('remarks').notNull().default(''),
});

// 7. Experimental Tests
export const experimentalTests = pgTable('experimental_tests', {
  id: serial('id').primaryKey(),
  testCode: text('test_code').notNull().unique(),
  potDesignId: integer('pot_design_id')
    .notNull()
    .references(() => potDesigns.id, { onDelete: 'cascade' }),
  batchId: integer('batch_id').references(() => manufacturingBatches.id, {
    onDelete: 'set null',
  }),
  testDate: text('test_date').notNull(),
  waterAbsorptionPct: doublePrecision('water_absorption_pct').notNull(),
  compressiveStrengthKpa: doublePrecision('compressive_strength_kpa').notNull(),
  potWeightG: doublePrecision('pot_weight_g').notNull(),
  moistureRetentionPct: doublePrecision('moisture_retention_pct').notNull(),
  biodegradationRatePct30d: doublePrecision('biodegradation_rate_pct_30d').notNull(),
  germinationPct: doublePrecision('germination_pct').notNull(),
  seedlingGrowthRateMmDay: doublePrecision('seedling_growth_rate_mm_day').notNull(),
  status: text('status').notNull().default('Verified'), // Verified | Pending Review | Retest Required
  testerNotes: text('tester_notes').notNull().default(''),
  createdAt: timestamp('created_at').defaultNow(),
});

// 8. Plant Details
export const plants = pgTable('plant_details', {
  id: serial('id').primaryKey(),
  plantCode: text('plant_code').notNull().unique(),
  plantName: text('plant_name').notNull(),
  seedType: text('seed_type').notNull(),
  plantingDate: text('planting_date').notNull(),
  potDesignId: integer('pot_design_id')
    .notNull()
    .references(() => potDesigns.id, { onDelete: 'cascade' }),
  batchId: integer('batch_id').references(() => manufacturingBatches.id, {
    onDelete: 'set null',
  }),
  initialHeightMm: doublePrecision('initial_height_mm').notNull(),
  status: text('status').notNull().default('Active'), // Active | Transplanted | Completed
  createdAt: timestamp('created_at').defaultNow(),
});

// 9. Growth Observations
export const growthObservations = pgTable('growth_observations', {
  id: serial('id').primaryKey(),
  plantId: integer('plant_id')
    .notNull()
    .references(() => plants.id, { onDelete: 'cascade' }),
  observationDate: text('observation_date').notNull(),
  dayNumber: integer('day_number').notNull(),
  currentHeightMm: doublePrecision('current_height_mm').notNull(),
  leafCount: integer('leaf_count').notNull(),
  wateringMl: doublePrecision('watering_ml').notNull(),
  soilMoisturePct: doublePrecision('soil_moisture_pct').notNull(),
  observationNotes: text('observation_notes').notNull().default(''),
});

// 10. Cost Analysis
export const costAnalyses = pgTable('cost_analysis', {
  id: serial('id').primaryKey(),
  analysisCode: text('analysis_code').notNull().unique(),
  potDesignId: integer('pot_design_id')
    .notNull()
    .references(() => potDesigns.id, { onDelete: 'cascade' }),
  batchId: integer('batch_id').references(() => manufacturingBatches.id, {
    onDelete: 'set null',
  }),
  batchQuantity: integer('batch_quantity').notNull(),
  rawMaterialExpense: doublePrecision('raw_material_expense').notNull(),
  manufacturingExpense: doublePrecision('manufacturing_expense').notNull(),
  labourCost: doublePrecision('labour_cost').notNull(),
  totalProductionCost: doublePrecision('total_production_cost').notNull(),
  costPerPot: doublePrecision('cost_per_pot').notNull(),
  wastePaperUtilizedKg: doublePrecision('waste_paper_utilized_kg').notNull(),
  naturalFibreUtilizedKg: doublePrecision('natural_fibre_utilized_kg').notNull(),
  plasticPotsReplaced: integer('plastic_pots_replaced').notNull(),
  plasticSavedKg: doublePrecision('plastic_saved_kg').notNull(),
  analysisDate: text('analysis_date').notNull(),
  createdAt: timestamp('created_at').defaultNow(),
});

// Relations
export const usersRelations = relations(users, ({ many }) => ({
  potDesigns: many(potDesigns),
}));

export const rawMaterialsRelations = relations(rawMaterials, ({ many }) => ({
  combinations: many(materialCombinations),
}));

export const potDesignsRelations = relations(potDesigns, ({ one, many }) => ({
  creator: one(users, {
    fields: [potDesigns.createdByUid],
    references: [users.uid],
  }),
  combinations: many(materialCombinations),
  batches: many(manufacturingBatches),
  tests: many(experimentalTests),
  plants: many(plants),
  costAnalyses: many(costAnalyses),
}));

export const materialCombinationsRelations = relations(materialCombinations, ({ one }) => ({
  potDesign: one(potDesigns, {
    fields: [materialCombinations.potDesignId],
    references: [potDesigns.id],
  }),
  material: one(rawMaterials, {
    fields: [materialCombinations.materialId],
    references: [rawMaterials.id],
  }),
}));

export const manufacturingBatchesRelations = relations(
  manufacturingBatches,
  ({ one, many }) => ({
    potDesign: one(potDesigns, {
      fields: [manufacturingBatches.potDesignId],
      references: [potDesigns.id],
    }),
    records: many(productionRecords),
    tests: many(experimentalTests),
    plants: many(plants),
    costAnalyses: many(costAnalyses),
  })
);

export const productionRecordsRelations = relations(productionRecords, ({ one }) => ({
  batch: one(manufacturingBatches, {
    fields: [productionRecords.batchId],
    references: [manufacturingBatches.id],
  }),
}));

export const experimentalTestsRelations = relations(experimentalTests, ({ one }) => ({
  potDesign: one(potDesigns, {
    fields: [experimentalTests.potDesignId],
    references: [potDesigns.id],
  }),
  batch: one(manufacturingBatches, {
    fields: [experimentalTests.batchId],
    references: [manufacturingBatches.id],
  }),
}));

export const plantsRelations = relations(plants, ({ one, many }) => ({
  potDesign: one(potDesigns, {
    fields: [plants.potDesignId],
    references: [potDesigns.id],
  }),
  batch: one(manufacturingBatches, {
    fields: [plants.batchId],
    references: [manufacturingBatches.id],
  }),
  observations: many(growthObservations),
}));

export const growthObservationsRelations = relations(growthObservations, ({ one }) => ({
  plant: one(plants, {
    fields: [growthObservations.plantId],
    references: [plants.id],
  }),
}));

export const costAnalysesRelations = relations(costAnalyses, ({ one }) => ({
  potDesign: one(potDesigns, {
    fields: [costAnalyses.potDesignId],
    references: [potDesigns.id],
  }),
  batch: one(manufacturingBatches, {
    fields: [costAnalyses.batchId],
    references: [manufacturingBatches.id],
  }),
}));
