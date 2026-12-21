// Approximate centre of each Nigerian state, used to place state-level
// activity on the heat map when no exact coordinates are available.
const STATE_CENTROIDS = {
  abia: [5.45, 7.52],
  adamawa: [9.33, 12.4],
  "akwa ibom": [5.01, 7.85],
  anambra: [6.21, 6.94],
  bauchi: [10.31, 9.84],
  bayelsa: [4.77, 6.07],
  benue: [7.34, 8.74],
  borno: [11.85, 13.15],
  "cross river": [5.87, 8.6],
  delta: [5.89, 5.68],
  ebonyi: [6.26, 8.01],
  edo: [6.63, 5.93],
  ekiti: [7.72, 5.31],
  enugu: [6.54, 7.44],
  fct: [9.08, 7.4],
  gombe: [10.29, 11.17],
  imo: [5.57, 7.06],
  jigawa: [12.23, 9.56],
  kaduna: [10.38, 7.71],
  kano: [11.75, 8.52],
  katsina: [12.99, 7.6],
  kebbi: [11.5, 4.2],
  kogi: [7.8, 6.74],
  kwara: [8.97, 4.39],
  lagos: [6.52, 3.38],
  nasarawa: [8.54, 8.31],
  niger: [9.93, 5.6],
  ogun: [7.0, 3.35],
  ondo: [7.1, 5.05],
  osun: [7.56, 4.52],
  oyo: [8.0, 3.93],
  plateau: [9.22, 9.52],
  rivers: [4.84, 6.91],
  sokoto: [13.06, 5.24],
  taraba: [7.87, 10.78],
  yobe: [12.29, 11.44],
  zamfara: [12.12, 6.22],
};

const ALIASES = {
  abuja: "fct",
  "federal capital territory": "fct",
  "fct abuja": "fct",
  "abuja fct": "fct",
  "nassarawa": "nasarawa",
  "akwaibom": "akwa ibom",
};

const normalise = (name) => {
  const key = String(name || "")
    .toLowerCase()
    .replace(/\bstate\b/g, "")
    .replace(/[^a-z\s]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
  return ALIASES[key] ?? key;
};

export const getStateCoordinates = (name) => STATE_CENTROIDS[normalise(name)] ?? null;
