import { MAP_BOUNDS, MAP_HEIGHT, MAP_WIDTH } from './algeriaShapes';

export type Wilaya = {
  code: number;
  /** Name as written in the shipping data. */
  name: string;
  ar: string;
  lat: number;
  lon: number;
  /** Border shape (2017 map). The ten newer wilayas sit inside their parent's shape. */
  shape: string;
};

// Capitals of the 58 wilayas (approximate coordinates).
export const WILAYAS: Wilaya[] = [
  [1, 'Adrar', 'أدرار', 27.874, -0.294, 'Adrar'],
  [2, 'Chlef', 'الشلف', 36.165, 1.334, 'Chlef'],
  [3, 'Laghouat', 'الأغواط', 33.8, 2.865, 'Laghouat'],
  [4, 'Oum El Bouaghi', 'أم البواقي', 35.875, 7.113, 'Oum El Bouaghi'],
  [5, 'Batna', 'باتنة', 35.556, 6.174, 'Batna'],
  [6, 'Béjaïa', 'بجاية', 36.75, 5.084, 'Bejaia'],
  [7, 'Biskra', 'بسكرة', 34.85, 5.728, 'Biskra'],
  [8, 'Béchar', 'بشار', 31.617, -2.217, 'Béchar'],
  [9, 'Blida', 'البليدة', 36.47, 2.83, 'Blida'],
  [10, 'Bouira', 'البويرة', 36.375, 3.9, 'Bouira'],
  [11, 'Tamanrasset', 'تمنراست', 22.785, 5.523, 'Tamanrasset'],
  [12, 'Tébessa', 'تبسة', 35.404, 8.124, 'Tébessa'],
  [13, 'Tlemcen', 'تلمسان', 34.878, -1.315, 'Tlemcen'],
  [14, 'Tiaret', 'تيارت', 35.371, 1.317, 'Tiaret'],
  [15, 'Tizi Ouzou', 'تيزي وزو', 36.712, 4.046, 'Tizi Ouzou'],
  [16, 'Alger', 'الجزائر', 36.753, 3.059, 'Algiers'],
  [17, 'Djelfa', 'الجلفة', 34.673, 3.263, 'Djelfa'],
  [18, 'Jijel', 'جيجل', 36.82, 5.766, 'Jijel'],
  [19, 'Sétif', 'سطيف', 36.19, 5.414, 'Sétif'],
  [20, 'Saïda', 'سعيدة', 34.83, 0.151, 'Saïda'],
  [21, 'Skikda', 'سكيكدة', 36.876, 6.909, 'Skikda'],
  [22, 'Sidi Bel Abbès', 'سيدي بلعباس', 35.19, -0.63, 'Sidi Bel Abbès'],
  [23, 'Annaba', 'عنابة', 36.9, 7.766, 'Annaba'],
  [24, 'Guelma', 'قالمة', 36.462, 7.426, 'Guelma'],
  [25, 'Constantine', 'قسنطينة', 36.365, 6.615, 'Constantine'],
  [26, 'Médéa', 'المدية', 36.264, 2.753, 'Médéa'],
  [27, 'Mostaganem', 'مستغانم', 35.931, 0.089, 'Mostaganem'],
  [28, "M'Sila", 'المسيلة', 35.705, 4.542, "M'Sila"],
  [29, 'Mascara', 'معسكر', 35.397, 0.14, 'Mascara'],
  [30, 'Ouargla', 'ورقلة', 31.949, 5.325, 'Ouargla'],
  [31, 'Oran', 'وهران', 35.697, -0.633, 'Oran'],
  [32, 'El Bayadh', 'البيض', 33.683, 1.019, 'El Bayadh'],
  [33, 'Illizi', 'إليزي', 26.483, 8.467, 'Illizi'],
  [34, 'Bordj Bou Arreridj', 'برج بوعريريج', 36.073, 4.761, 'Bordj Bou Arreridj'],
  [35, 'Boumerdès', 'بومرداس', 36.766, 3.477, 'Boumerdès'],
  [36, 'El Tarf', 'الطارف', 36.767, 8.313, 'El Tarf'],
  [37, 'Tindouf', 'تندوف', 27.674, -8.147, 'Tindouf'],
  [38, 'Tissemsilt', 'تيسمسيلت', 35.607, 1.811, 'Tissemsilt'],
  [39, 'El Oued', 'الوادي', 33.368, 6.867, 'El Oued'],
  [40, 'Khenchela', 'خنشلة', 35.435, 7.143, 'Khenchela'],
  [41, 'Souk Ahras', 'سوق أهراس', 36.286, 7.951, 'Souk Ahras'],
  [42, 'Tipaza', 'تيبازة', 36.589, 2.447, 'Tipaza'],
  [43, 'Mila', 'ميلة', 36.45, 6.264, 'Mila'],
  [44, 'Aïn Defla', 'عين الدفلى', 36.264, 1.968, 'Aïn Defla'],
  [45, 'Naâma', 'النعامة', 33.267, -0.317, 'Naâma'],
  [46, 'Aïn Témouchent', 'عين تموشنت', 35.297, -1.14, 'Aïn Témouchent'],
  [47, 'Ghardaïa', 'غرداية', 32.49, 3.673, 'Ghardaia'],
  [48, 'Relizane', 'غليزان', 35.737, 0.556, 'Relizane'],
  [49, 'Timimoun', 'تيميمون', 29.263, 0.231, 'Adrar'],
  [50, 'Bordj Badji Mokhtar', 'برج باجي مختار', 21.328, 0.948, 'Adrar'],
  [51, 'Ouled Djellal', 'أولاد جلال', 34.416, 5.066, 'Biskra'],
  [52, 'Beni Abbes', 'بني عباس', 30.131, -2.169, 'Béchar'],
  [53, 'In Salah', 'عين صالح', 27.197, 2.483, 'Tamanrasset'],
  [54, 'In Guezzam', 'عين قزام', 19.567, 5.767, 'Tamanrasset'],
  [55, 'Touggourt', 'تقرت', 33.106, 6.061, 'Ouargla'],
  [56, 'Djanet', 'جانت', 24.554, 9.484, 'Illizi'],
  [57, "El M'Ghair", 'المغير', 33.95, 5.917, 'El Oued'],
  [58, 'El Meniaa', 'المنيعة', 30.583, 2.883, 'Ghardaia'],
].map(([code, name, ar, lat, lon, shape]) => ({ code, name, ar, lat, lon, shape }) as Wilaya);

/** Same transform as the generated border shapes. */
export function project(lon: number, lat: number): [number, number] {
  const { lon0, lon1, lat0, lat1 } = MAP_BOUNDS;
  return [((lon - lon0) / (lon1 - lon0)) * MAP_WIDTH, ((lat1 - lat) / (lat1 - lat0)) * MAP_HEIGHT];
}

const key = (value: string) => value.normalize('NFKD').replace(/\p{M}/gu, '').toLowerCase().replace(/[^a-z]/g, '');
const ALIASES: Record<string, string> = { algiers: 'alger', bejaia: 'bejaia', beniabbes: 'beniabbes', ghardaia: 'ghardaia' };
const byKey = new Map(WILAYAS.map(w => [key(w.name), w]));
for (const w of WILAYAS) byKey.set(String(w.code), w);

/** Finds a wilaya from the name (or code) written in an order, tolerant of accents and spacing. */
export function findWilaya(value: string): Wilaya | undefined {
  const raw = String(value || '').trim();
  const code = raw.match(/^(\d{1,2})\b/)?.[1];
  if (code && byKey.has(String(Number(code)))) return byKey.get(String(Number(code)));
  const k = key(raw.replace(/^\d+\s*[-–.]?\s*/, ''));
  return byKey.get(ALIASES[k] ?? k);
}
