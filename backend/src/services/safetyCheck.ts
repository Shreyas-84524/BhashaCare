import type {
  PatientProfile,
  PrescriptionItem,
  SafetyAlert,
  SafetyCheckReport,
} from "../types/domain.js";

function matchesAny(text: string, terms: string[]): boolean {
  const lowered = text.toLowerCase();
  return terms.some(term => lowered.includes(term));
}

export function evaluatePrescriptionSafety(
  patient: PatientProfile,
  activeMedicines: string[],
  draftMedicines: Array<Pick<PrescriptionItem, "medicineName" | "strength">>,
): SafetyCheckReport {
  const alerts: SafetyAlert[] = [];
  const markers = patient.geneticMarkers ?? [];
  const markerText = markers.join(" ").toLowerCase();
  const allergyText = patient.allergies.join(" ").toLowerCase();
  const conditionText = patient.conditions.join(" ").toLowerCase();
  const activeMedText = activeMedicines.join(" ").toLowerCase();

  draftMedicines.forEach((item, idx) => {
    const med = item.medicineName.trim();
    const medLower = med.toLowerCase();
    if (!medLower) return;

    // 1. Pharmacogenomics (PGx) checks when genetic markers are on file
    if (
      markerText.includes("hla-b*15:02") &&
      matchesAny(medLower, ["carbamazepine", "tegretol", "oxcarbazepine", "phenytoin"])
    ) {
      alerts.push({
        id: `pgx-${idx}-hla`,
        medicineName: med,
        severity: "high",
        category: "pharmacogenomics",
        title: `PGx Alert: HLA-B*15:02 risk with ${med}`,
        reason:
          "Patient's genetic report confirms the HLA-B*15:02 variant, which strongly increases the risk of life-threatening severe cutaneous adverse reactions (SJS/TEN).",
        guideline: "CPIC Level A Pharmacogenomics Guideline",
        alternatives: ["Levetiracetam", "Sodium Valproate", "Gabapentin"],
      });
    }

    if (markerText.includes("cyp2c19") && matchesAny(medLower, ["clopidogrel", "plavix"])) {
      alerts.push({
        id: `pgx-${idx}-cyp2c19`,
        medicineName: med,
        severity: "high",
        category: "pharmacogenomics",
        title: `PGx Alert: CYP2C19 poor metabolizer & ${med}`,
        reason:
          "CYP2C19 reduced-function variant impairs prodrug bioactivation of Clopidogrel, leading to diminished antiplatelet protection.",
        guideline: "CPIC Level A Guideline",
        alternatives: ["Prasugrel", "Ticagrelor"],
      });
    }

    if (
      (markerText.includes("nudt15") || markerText.includes("tpmt")) &&
      matchesAny(medLower, ["azathioprine", "mercaptopurine", "6-mp"])
    ) {
      alerts.push({
        id: `pgx-${idx}-tpmt`,
        medicineName: med,
        severity: "high",
        category: "pharmacogenomics",
        title: `PGx Alert: TPMT/NUDT15 toxicity risk with ${med}`,
        reason: "Thiopurine metabolism variant significantly elevates risk of severe myelosuppression.",
        guideline: "CPIC Level A Guideline",
        alternatives: ["Mycophenolate Mofetil"],
      });
    }

    // 2. Documented allergy checks
    if (
      allergyText.includes("penicillin") &&
      matchesAny(medLower, ["amoxicillin", "ampicillin", "augmentin", "amoxiclav", "penicillin", "piperacillin"])
    ) {
      alerts.push({
        id: `allergy-${idx}-penicillin`,
        medicineName: med,
        severity: "high",
        category: "allergy",
        title: `Allergy Conflict: Penicillin sensitivity`,
        reason: `Patient chart documents "${patient.allergies.find(a => a.toLowerCase().includes("penicillin")) ?? "Penicillin sensitivity"}". Beta-lactam antibiotics carry cross-reactivity anaphylaxis/rash risk.`,
        guideline: "Documented Chart Allergy",
        alternatives: ["Azithromycin", "Doxycycline"],
      });
    }

    if (
      allergyText.includes("sulfa") &&
      matchesAny(medLower, ["sulfamethoxazole", "cotrimoxazole", "bactrim", "septran", "sulfasalazine", "celecoxib"])
    ) {
      alerts.push({
        id: `allergy-${idx}-sulfa`,
        medicineName: med,
        severity: "high",
        category: "allergy",
        title: `Allergy Conflict: Sulfa drug hypersensitivity`,
        reason: `Patient chart documents "${patient.allergies.find(a => a.toLowerCase().includes("sulfa")) ?? "Sulfa drugs (rash)"}". Avoid sulfonamide-class agents.`,
        guideline: "Documented Chart Allergy",
        alternatives: ["Nitrofurantoin", "Doxycycline"],
      });
    }

    // 3. Current medication / drug-drug interaction checks
    if (
      activeMedText.includes("atorvastatin") &&
      matchesAny(medLower, ["clarithromycin", "erythromycin", "gemfibrozil", "itraconazole"])
    ) {
      alerts.push({
        id: `ddi-${idx}-statin`,
        medicineName: med,
        severity: "medium",
        category: "interaction",
        title: `Drug Interaction: ${med} + active Atorvastatin`,
        reason: "CYP3A4 inhibition increases Atorvastatin exposure and elevates risk of myopathy/rhabdomyolysis.",
        guideline: "Clinical Drug-Drug Interaction Check",
        alternatives: ["Azithromycin", "Doxycycline"],
      });
    }

    if (
      (activeMedText.includes("amlodipine") || conditionText.includes("hypertension")) &&
      matchesAny(medLower, ["ibuprofen", "diclofenac", "naproxen", "aceclofenac"])
    ) {
      alerts.push({
        id: `ddi-${idx}-nsaid`,
        medicineName: med,
        severity: "medium",
        category: "interaction",
        title: `Interaction / BP Caution: ${med} with Hypertension & Amlodipine`,
        reason: "Systemic NSAIDs may reduce antihypertensive efficacy of Amlodipine and strain renal perfusion.",
        guideline: "Hypertension Medication Safety",
        alternatives: ["Paracetamol"],
      });
    }

    // 4. Existing disease / medical history contraindications
    if (
      conditionText.includes("diabetes") &&
      matchesAny(medLower, ["prednisolone", "prednisone", "dexamethasone", "methylprednisolone"])
    ) {
      alerts.push({
        id: `cond-${idx}-steroid`,
        medicineName: med,
        severity: "medium",
        category: "condition",
        title: `Condition Caution: Systemic steroid in Type 2 Diabetes`,
        reason: "Systemic corticosteroids can cause significant hyperglycemia in patients managing Type 2 Diabetes.",
        guideline: "Endocrine Prescribing Precaution",
        alternatives: ["Topical / Inhaled alternative if localized", "Paracetamol"],
      });
    }

    if (
      conditionText.includes("asthma") &&
      matchesAny(medLower, ["propranolol", "nadolol", "ibuprofen", "aspirin"])
    ) {
      alerts.push({
        id: `cond-${idx}-asthma`,
        medicineName: med,
        severity: "high",
        category: "condition",
        title: `Condition Alert: Bronchospasm risk in Asthma`,
        reason: "Non-selective beta-blockers and certain NSAIDs can trigger acute bronchospasm in asthma patients.",
        guideline: "Respiratory Safety Guideline",
        alternatives: ["Paracetamol", "Bisoprolol (cardioselective if beta-blocker required)"],
      });
    }
  });

  return {
    safe: alerts.length === 0,
    checkedLayers: {
      conditionsCount: patient.conditions.length,
      allergiesCount: patient.allergies.length,
      activeMedicationsCount: activeMedicines.length,
      geneticMarkers: markers,
    },
    alerts,
    checkedAt: new Date().toISOString(),
  };
}
