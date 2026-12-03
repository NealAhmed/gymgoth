export const MOODS = ["happy", "proud", "neutral", "concerned", "disappointed", "excited"] as const;
export type Mood = (typeof MOODS)[number];
export type Provider = "claude" | "gemini";

export interface Profile {
  user_id: string;
  display_name: string | null;
  height_cm: number | null;
  birth_year: number | null;
  sex: "male" | "female" | "other" | null;
  goal: "lose" | "maintain" | "gain";
  target_weight_kg: number | null;
  kcal_target: number | null;
  protein_target_g: number | null;
  weight_unit: "kg" | "lb";
  timezone: string;
  ai_provider: Provider;
  ai_compare: boolean;
  motivation: string | null;
  onboarded_at: string | null;
}

export interface Avatar {
  user_id: string;
  name: string;
  description: string;
  personality: string | null;
  style_prompt: string | null;
  portrait_path: string | null;
  portrait_asset_id: string | null;
  moods: Partial<Record<Mood, string>>;
  candidates: { assetId: string; url: string }[];
  status: string;
  error: string | null;
}
