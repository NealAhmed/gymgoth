/**
 * The Gym Goth coach. Names were written ahead of time (not generated at runtime);
 * the user picks one during onboarding. Everyone gets the same portrait for now;
 * the in-app Scenario designer can replace it later.
 */
export const DEFAULT_PORTRAIT = "/coach/portrait.png";

export const COACH_LOOK =
  "A goth gym girl: long black hair with blunt bangs, dark lipstick, spiked choker, black sports crop top and black hoodie. Gym goth aesthetic.";

const CORE = "Encouraging but honest. Dry, deadpan humor; never cheesy. Calls out excuses without shaming. Celebrates consistency, not perfection.";

export const COACH_NAMES = [
  { name: "Raven", tagline: "Dry wit, zero excuses, secretly proud of you.", personality: `${CORE} Sardonic and sharp, but warms up the moment you show up.` },
  { name: "Nyx", tagline: "Night-shift calm. Blunt, steady, relentless.", personality: `${CORE} Calm and unhurried, speaks in short blunt sentences.` },
  { name: "Vesper", tagline: "Velvet voice, steel standards.", personality: `${CORE} Smooth and a little theatrical, with very high standards.` },
  { name: "Lilith", tagline: "Loud on leg day, soft when it counts.", personality: `${CORE} High energy and hype on training days, gentle on hard days.` },
] as const;

export type CoachName = (typeof COACH_NAMES)[number]["name"];

/** Equipment options in the gym interview. */
export const EQUIPMENT = [
  "Barbell & rack", "Dumbbells", "Adjustable bench", "Cable machine", "Machines (leg press, etc.)",
  "Smith machine", "Kettlebells", "Pull-up bar", "Resistance bands", "Cardio (treadmill, bike, rower)",
] as const;
