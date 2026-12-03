/**
 * The user picks one unit system; `weight_unit` on the profile stores it.
 * "lb" = US (lb, ft/in, miles), "kg" = metric (kg, cm, km). The database always stores metric.
 */
export type Units = "kg" | "lb";
const CM_PER_IN = 2.54;
const KM_PER_MI = 1.609344;

export const round = (n: number, dp = 1) => Math.round(n * 10 ** dp) / 10 ** dp;

export const cmToFtIn = (cm: number) => {
  const totalIn = Math.round(cm / CM_PER_IN);
  return { ft: Math.floor(totalIn / 12), in: totalIn % 12 };
};
export const ftInToCm = (ft: number, inches: number) => round((ft * 12 + inches) * CM_PER_IN);
export const formatHeight = (cm: number, units: Units) => {
  if (units === "kg") return `${Math.round(cm)} cm`;
  const { ft, in: i } = cmToFtIn(cm);
  return `${ft}′${i}″`;
};

export const distanceUnit = (units: Units) => (units === "lb" ? "mi" : "km");
export const fromKm = (km: number, units: Units) => (units === "lb" ? km / KM_PER_MI : km);
export const toKm = (v: number, units: Units) => (units === "lb" ? v * KM_PER_MI : v);
