export const LEAD_ROLES = [
  "founder_cto",
  "vp_eng",
  "staff_principal_eng",
  "ml_ai_eng",
  "product_ops",
  "other",
] as const;

export type LeadRole = (typeof LEAD_ROLES)[number];

export const LEAD_ROLE_LABELS: Record<LeadRole, string> = {
  founder_cto: "Founder / CTO",
  vp_eng: "VP / Head of Engineering",
  staff_principal_eng: "Staff / Principal Engineer",
  ml_ai_eng: "AI / ML Engineer",
  product_ops: "Product / FinOps",
  other: "Other",
};

export const SPEND_BANDS = [
  "under_1k",
  "1k_5k",
  "5k_25k",
  "25k_100k",
  "over_100k",
] as const;

export type SpendBand = (typeof SPEND_BANDS)[number];

export const SPEND_BAND_LABELS: Record<SpendBand, string> = {
  under_1k: "Under $1,000 / mo",
  "1k_5k": "$1,000 – $5,000 / mo",
  "5k_25k": "$5,000 – $25,000 / mo",
  "25k_100k": "$25,000 – $100,000 / mo",
  over_100k: "Over $100,000 / mo",
};
