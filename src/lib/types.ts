/** Une pesée / mesure (feuille « Mesures + courbe »). L'id est la date ISO (AAAA-MM-JJ). */
export interface Mesure {
  id: string;
  date: string;
  masse?: number;
  tourTaille?: number;
  remarque?: string;
  updatedAt?: number;
}

/** Une photo liée à une mesure (même date). L'image est un JPEG compressé (data URL) stocké avec les données. */
export interface Photo {
  id: string;
  date: string;
  image: string;
  updatedAt?: number;
}

/** Une nuit (onglet Sommeil). L'id est la date ISO ; les durées sont en minutes. */
export interface Nuit {
  id: string;
  date: string;
  fc?: number; // fréquence cardiaque moyenne (bpm)
  duree?: number; // durée de la nuit
  score?: number; // score de sommeil
  profond?: number; // sommeil profond
  paradoxal?: number; // sommeil paradoxal
  eveil?: number; // éveil nocturne
  updatedAt?: number;
}

/** Une journée (feuille « Menus + sport »). L'id est la date ISO. */
export interface Journee {
  id: string;
  date: string;
  repas: Record<string, string>;
  eau?: number; // litres
  activites: Record<string, number>; // minutes par activité
  pas?: number;
  remarques?: string;
  updatedAt?: number;
}

export interface Objectif {
  id: string;
  label: string;
  poids: number;
}

/** Courbes dont la couleur est réglable dans Réglages. */
export const COURBES = [
  { cle: 'masse', label: 'Masse', groupe: 'Poids' },
  { cle: 'tourTaille', label: 'Tour de taille', groupe: 'Poids' },
  { cle: 'objectif', label: 'Objectif', groupe: 'Poids' },
  { cle: 'pas', label: 'Pas', groupe: 'Sport' },
  { cle: 'score', label: 'Score de sommeil', groupe: 'Sommeil' },
  { cle: 'fc', label: 'Fréquence cardiaque', groupe: 'Sommeil' },
  { cle: 'profond', label: 'Sommeil profond', groupe: 'Sommeil' },
  { cle: 'paradoxal', label: 'Sommeil paradoxal', groupe: 'Sommeil' },
  { cle: 'leger', label: 'Sommeil léger (calculé)', groupe: 'Sommeil' },
  { cle: 'eveil', label: 'Éveil nocturne', groupe: 'Sommeil' },
] as const;
export type CleCouleur = (typeof COURBES)[number]['cle'];

export interface Profil {
  tailleCm: number;
  dateReference: string; // date de départ pour « Variation depuis… »
  dateTraitement: string; // début du traitement pour « Évolution avec le traitement »
  objectifs: Objectif[];
  repas: { id: string; label: string }[];
  activites: { id: string; label: string; couleur: string }[];
  objectifEau: number;
  objectifPas: number;
  /** Couleurs des courbes choisies par l'utilisateur (sinon couleurs du thème). */
  couleurs?: Partial<Record<CleCouleur, string>>;
}

export const REPAS_DEFAUT = [
  { id: 'petitDej', label: 'Petit-déjeuner' },
  { id: 'collation1', label: 'Collation (matin)' },
  { id: 'dejeuner', label: 'Déjeuner' },
  { id: 'collation2', label: 'Collation (après-midi)' },
  { id: 'diner', label: 'Dîner' },
];

export const ACTIVITES_DEFAUT = [
  { id: 'velo', label: 'Vélo', couleur: '#2f6f5e' },
  { id: 'renfo', label: 'Renforcement musculaire', couleur: '#d1495b' },
  { id: 'yoga', label: 'Yoga', couleur: '#8e6cc1' },
  { id: 'marche', label: 'Marche', couleur: '#e09f3e' },
  { id: 'apa', label: 'APA', couleur: '#3a86c8' },
];

export function objectifsDepuisTaille(tailleCm: number): Objectif[] {
  const h2 = (tailleCm / 100) ** 2;
  const r = (imc: number) => Math.round(imc * h2 * 10) / 10;
  return [
    { id: 'imc40', label: "Sortir de l'obésité classe 3 (IMC < 40)", poids: r(40) },
    { id: 'imc35', label: "Sortir de l'obésité classe 2 (IMC < 35)", poids: r(35) },
    { id: 'imc30', label: "Sortir de l'obésité classe 1 (IMC < 30)", poids: r(30) },
    { id: 'lt', label: 'Objectif à long terme', poids: 80 },
    { id: 'imc25', label: 'Poids normal (IMC < 25)', poids: r(24.9) },
  ];
}

export const PROFIL_DEFAUT: Profil = {
  tailleCm: 167,
  dateReference: '2026-06-03',
  dateTraitement: '2026-08-25',
  objectifs: objectifsDepuisTaille(167),
  repas: REPAS_DEFAUT,
  activites: ACTIVITES_DEFAUT,
  objectifEau: 1.5,
  objectifPas: 6000,
};
