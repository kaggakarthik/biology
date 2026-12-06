export type NavPageId =
  | 'dashboard'
  | 'materials'
  | 'designs'
  | 'manufacturing'
  | 'testing'
  | 'growth'
  | 'comparison'
  | 'costs'
  | 'reports'
  | 'settings';

export interface UserProfile {
  id: number;
  uid: string;
  email: string;
  displayName: string;
  role: string;
  institution: string;
  preferredUnit: 'metric' | 'imperial';
  defaultBatchSize: number;
}

export interface RawMaterial {
  id: number;
  name: string;
  category: string;
  description: string;
  tensileStrengthMpa: number;
  moistureContentPct: number;
  biodegradabilityDays: number;
  densityKgM3: number;
  availableStockKg: number;
  costPerKg: number;
  sustainabilityScore: number;
  isSelectedForBlend: boolean;
}

export interface MaterialCombinationItem {
  id?: number;
  potDesignId?: number;
  materialId: number;
  materialName?: string;
  category?: string;
  percentage: number;
  gramsPerPot?: number;
  costPerKg?: number;
}

export interface PotDesign {
  id: number;
  designCode: string;
  name: string;
  shape: string;
  heightMm: number;
  diameterMm: number;
  thicknessMm: number;
  targetDryWeightG: number;
  isSamplePreset: boolean;
  notes: string;
  combinations: MaterialCombinationItem[];
  estimatedMaterialCostPerPot: number;
}

export interface ProductionRecord {
  id: number;
  batchId: number;
  stepNumber: number;
  stepName: string;
  isCompleted: boolean;
  completedAt: string;
  durationMinutes: number;
  defectCount: number;
  remarks: string;
}

export interface ManufacturingBatch {
  id: number;
  batchNumber: string;
  potDesignId: number;
  designName: string;
  designCode: string;
  productionDate: string;
  productionQuantity: number;
  currentStep: number;
  status: string;
  operatorName: string;
  notes: string;
  steps: ProductionRecord[];
}

export interface ExperimentalTest {
  id: number;
  testCode: string;
  potDesignId: number;
  designName: string;
  designCode: string;
  batchId: number | null;
  batchNumber: string;
  testDate: string;
  waterAbsorptionPct: number;
  compressiveStrengthKpa: number;
  potWeightG: number;
  moistureRetentionPct: number;
  biodegradationRatePct30d: number;
  germinationPct: number;
  seedlingGrowthRateMmDay: number;
  status: string;
  testerNotes: string;
}

export interface GrowthObservation {
  id: number;
  plantId: number;
  observationDate: string;
  dayNumber: number;
  currentHeightMm: number;
  leafCount: number;
  wateringMl: number;
  soilMoisturePct: number;
  observationNotes: string;
}

export interface PlantTrial {
  id: number;
  plantCode: string;
  plantName: string;
  seedType: string;
  plantingDate: string;
  potDesignId: number;
  designName: string;
  designCode: string;
  batchId: number | null;
  initialHeightMm: number;
  status: string;
  latestHeightMm: number;
  latestLeafCount: number;
  observations: GrowthObservation[];
}

export interface CostAnalysisRecord {
  id: number;
  analysisCode: string;
  potDesignId: number;
  designName: string;
  designCode: string;
  batchId: number | null;
  batchNumber: string;
  batchQuantity: number;
  rawMaterialExpense: number;
  manufacturingExpense: number;
  labourCost: number;
  totalProductionCost: number;
  costPerPot: number;
  wastePaperUtilizedKg: number;
  naturalFibreUtilizedKg: number;
  plasticPotsReplaced: number;
  plasticSavedKg: number;
  analysisDate: string;
}

export interface DashboardPayload {
  stats: {
    totalPotsManufactured: number;
    totalBatches: number;
    totalMaterialsUsedKg: number;
    totalPlantsMonitored: number;
    avgManufacturingCost: number;
    totalPlasticReplaced: number;
    totalPlasticSavedKg: number;
  };
  testingStatus: {
    total: number;
    verified: number;
    pending: number;
    retest: number;
  };
  latestBatches: Array<{
    id: number;
    batchNumber: string;
    designCode: string;
    designName: string;
    productionDate: string;
    productionQuantity: number;
    currentStep: number;
    status: string;
    operatorName: string;
  }>;
  compositionComparison: Array<{
    id: number;
    designCode: string;
    name: string;
    avgStrength: number;
    avgWaterAbs: number;
    avgBio: number;
    avgGermination: number;
    combos: Array<{ materialName: string; percentage: number }>;
  }>;
  seedlingGrowthSeries: Array<{
    id: number;
    plantCode: string;
    plantName: string;
    designCode: string;
    observations: Array<{ dayNumber: number; heightMm: number; leafCount: number }>;
  }>;
  productionPerformance: Array<{
    batchNumber: string;
    quantity: number;
    stepProgressPct: number;
    status: string;
    designCode: string;
  }>;
}

export interface ComparisonPayload {
  evaluated: Array<{
    designId: number;
    designCode: string;
    name: string;
    shape: string;
    testCount: number;
    combinations: Array<{
      materialName: string;
      category: string;
      percentage: number;
      gramsPerPot: number;
      costPerKg: number;
    }>;
    metrics: {
      avgStrengthKpa: number | null;
      avgWaterAbsorptionPct: number | null;
      avgMoistureRetentionPct: number | null;
      avgBiodegradationPct30d: number | null;
      avgGerminationPct: number | null;
      avgGrowthRateMmDay: number | null;
      avgCostPerPot: number;
    };
  }>;
  ranked: Array<{
    designId: number;
    designCode: string;
    name: string;
    compositeIndex: number;
    metrics: {
      avgStrengthKpa: number | null;
      avgWaterAbsorptionPct: number | null;
      avgMoistureRetentionPct: number | null;
      avgBiodegradationPct30d: number | null;
      avgGerminationPct: number | null;
      avgGrowthRateMmDay: number | null;
      avgCostPerPot: number;
    };
  }>;
  leaders: {
    bestOverall: { designCode: string; name: string; compositeIndex: number } | null;
    strongestPot: { designCode: string; name: string; value: number | null } | null;
    fastestDegrading: { designCode: string; name: string; value: number | null } | null;
    lowestCost: { designCode: string; name: string; value: number } | null;
  };
}
