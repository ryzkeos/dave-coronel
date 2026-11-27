import type { PLACE_TYPES, VENTILATION } from '../domain/constants.js';

export const BARANGAY_CENTERS: Record<string, [number, number]> = {
  'Arkong Bato': [14.6995, 120.9525],
  Bagbaguin: [14.7335, 120.9735],
  Balangkas: [14.7102, 120.9708],
  Bignay: [14.7298, 120.9669],
  Bisig: [14.7226, 120.9544],
  'Canumay East': [14.7152, 120.9475],
  'Canumay West': [14.7138, 120.9412],
  Coloong: [14.7442, 120.9886],
  Dalandanan: [14.7044, 120.9573],
  'Hen. T. de Leon': [14.6985, 120.9748],
  Isla: [14.7255, 120.9618],
  Karuhatan: [14.6908, 120.9684],
  'Lawang Bato': [14.7142, 120.9889],
  Lingunan: [14.7168, 120.9742],
  Mabolo: [14.7197, 120.9808],
  Malanday: [14.7055, 120.9626],
  Malinta: [14.7015, 120.9698],
  'Mapulang Lupa': [14.7225, 120.9695],
  Marulas: [14.6842, 120.9645],
  Maysan: [14.7068, 120.9515],
  Palasan: [14.7338, 120.9622],
  Parada: [14.7088, 120.9724],
  'Pariancillo Villa': [14.7122, 120.9788],
  'Paso de Blas': [14.7208, 120.9842],
  Pasolo: [14.7092, 120.9768],
  Poblacion: [14.7011, 120.9830],
  Pulo: [14.7398, 120.9948],
  Punturin: [14.7312, 120.9768],
  Rincon: [14.7265, 120.9712],
  Tagalag: [14.7408, 120.9828],
  Ugong: [14.7118, 120.9918],
  'Viente Reales': [14.7165, 120.9858],
  'Wawang Pulo': [14.7366, 120.9902],
};

export interface PlaceSeed {
  key: string;
  name: string;
  type: (typeof PLACE_TYPES)[number];
  barangay: string;
  address: string;
  capacity: number | null;
  is_indoor: boolean;
  ventilation: (typeof VENTILATION)[number];
}

export const PLACE_SEEDS: PlaceSeed[] = [
  { key: 'plv', name: 'Pamantasan ng Lungsod ng Valenzuela', type: 'school', barangay: 'Maysan', address: 'Tongco St., Maysan', capacity: 3000, is_indoor: true, ventilation: 'fair' },
  { key: 'city_hall', name: 'Valenzuela City Hall', type: 'government', barangay: 'Poblacion', address: 'McArthur Highway, Poblacion', capacity: 800, is_indoor: true, ventilation: 'good' },
  { key: 'vmc', name: 'Valenzuela Medical Center', type: 'hospital', barangay: 'Maysan', address: 'Padrigal St., Maysan', capacity: 600, is_indoor: true, ventilation: 'good' },
  { key: 'fumc', name: 'Fatima University Medical Center', type: 'hospital', barangay: 'Marulas', address: 'MacArthur Highway, Marulas', capacity: 900, is_indoor: true, ventilation: 'good' },
  { key: 'peoples_park', name: "Valenzuela People's Park", type: 'park', barangay: 'Poblacion', address: 'Poblacion', capacity: 1500, is_indoor: false, ventilation: 'good' },
  { key: 'mall', name: 'SM City Valenzuela', type: 'mall', barangay: 'Karuhatan', address: 'MacArthur Highway, Karuhatan', capacity: 5000, is_indoor: true, ventilation: 'good' },
  { key: 'malinta_market', name: 'Malinta Public Market', type: 'market', barangay: 'Malinta', address: 'Malinta', capacity: 600, is_indoor: true, ventilation: 'poor' },
  { key: 'marulas_market', name: 'Marulas Public Market', type: 'market', barangay: 'Marulas', address: 'Marulas', capacity: 500, is_indoor: true, ventilation: 'poor' },
  { key: 'poblacion_church', name: 'Poblacion Parish Church', type: 'church', barangay: 'Poblacion', address: 'Poblacion', capacity: 700, is_indoor: true, ventilation: 'fair' },
  { key: 'malinta_church', name: 'Malinta Parish Church', type: 'church', barangay: 'Malinta', address: 'Malinta', capacity: 500, is_indoor: true, ventilation: 'fair' },
  { key: 'bignay_bpo', name: 'Bignay Call Center (BPO Office)', type: 'workplace', barangay: 'Bignay', address: 'Bignay Business Park', capacity: 250, is_indoor: true, ventilation: 'poor' },
  { key: 'canumay_factory', name: 'Canumay Garments Factory', type: 'workplace', barangay: 'Canumay West', address: 'Canumay West Industrial Area', capacity: 300, is_indoor: true, ventilation: 'fair' },
  { key: 'karuhatan_cold', name: 'Karuhatan Cold Storage Warehouse', type: 'workplace', barangay: 'Karuhatan', address: 'Karuhatan', capacity: 80, is_indoor: true, ventilation: 'fair' },
  { key: 'ugong_plant', name: 'Ugong Packaging Plant', type: 'workplace', barangay: 'Ugong', address: 'Ugong', capacity: 160, is_indoor: true, ventilation: 'fair' },
  { key: 'mapulang_bakery', name: 'Mapulang Lupa Bakery', type: 'workplace', barangay: 'Mapulang Lupa', address: 'Mapulang Lupa', capacity: 25, is_indoor: true, ventilation: 'fair' },
  { key: 'malinta_tailor', name: 'Malinta Tailoring Shop', type: 'workplace', barangay: 'Malinta', address: 'Malinta', capacity: 20, is_indoor: true, ventilation: 'poor' },
  { key: 'gtdl_elem', name: 'Gen. T. de Leon Elementary School', type: 'school', barangay: 'Hen. T. de Leon', address: 'Gen. T. de Leon', capacity: 1800, is_indoor: true, ventilation: 'fair' },
  { key: 'marulas_nhs', name: 'Marulas National High School', type: 'school', barangay: 'Marulas', address: 'Marulas', capacity: 2500, is_indoor: true, ventilation: 'fair' },
  { key: 'malinta_elem', name: 'Malinta Elementary School', type: 'school', barangay: 'Malinta', address: 'Malinta', capacity: 1500, is_indoor: true, ventilation: 'fair' },
  { key: 'health_center_a', name: 'Karuhatan Health Center', type: 'clinic', barangay: 'Karuhatan', address: 'Karuhatan', capacity: 60, is_indoor: true, ventilation: 'fair' },
  { key: 'health_center_b', name: 'Malanday Health Center', type: 'clinic', barangay: 'Malanday', address: 'Malanday', capacity: 60, is_indoor: true, ventilation: 'fair' },
  { key: 'jeepney_terminal', name: 'Malinta Jeepney Terminal', type: 'transport', barangay: 'Malinta', address: 'Malinta', capacity: 200, is_indoor: false, ventilation: 'good' },
  { key: 'nlex_stop', name: 'Valenzuela NLEX Bus Stop', type: 'transport', barangay: 'Lawang Bato', address: 'Lawang Bato', capacity: 150, is_indoor: false, ventilation: 'good' },
  { key: 'eatery', name: 'Karuhatan Carinderia Row', type: 'restaurant', barangay: 'Karuhatan', address: 'Karuhatan', capacity: 70, is_indoor: true, ventilation: 'poor' },
  { key: 'resto', name: 'Marulas Family Restaurant', type: 'restaurant', barangay: 'Marulas', address: 'Marulas', capacity: 90, is_indoor: true, ventilation: 'fair' },
  { key: 'gym', name: 'Maysan Fitness Gym', type: 'gym', barangay: 'Maysan', address: 'Maysan', capacity: 50, is_indoor: true, ventilation: 'fair' },
  { key: 'covered_court', name: 'Dalandanan Covered Court', type: 'other', barangay: 'Dalandanan', address: 'Dalandanan', capacity: 300, is_indoor: false, ventilation: 'good' },
  { key: 'brgy_hall_a', name: 'Bignay Barangay Hall', type: 'barangay_hall', barangay: 'Bignay', address: 'Bignay', capacity: 80, is_indoor: true, ventilation: 'fair' },
  { key: 'brgy_hall_b', name: 'Malinta Barangay Hall', type: 'barangay_hall', barangay: 'Malinta', address: 'Malinta', capacity: 80, is_indoor: true, ventilation: 'fair' },
];

export const FIRST_NAMES_F = ['Maria', 'Ana', 'Rosa', 'Liza', 'Jennifer', 'Grace', 'Michelle', 'Katrina', 'Angelica', 'Patricia', 'Cristina', 'Joy', 'Mary Ann', 'Divina', 'Elena', 'Carmela', 'Bernadette', 'Shiela', 'Rowena', 'Marites', 'Nenita', 'Jocelyn', 'Aileen', 'Daisy'];
export const FIRST_NAMES_M = ['Juan', 'Jose', 'Mark', 'John Paul', 'Jerome', 'Ramon', 'Eduardo', 'Rodel', 'Arnold', 'Michael', 'Christian', 'Romeo', 'Dennis', 'Ricardo', 'Alvin', 'Jayson', 'Noel', 'Benjie', 'Carlo', 'Renato', 'Edgardo', 'Gilbert', 'Ferdinand', 'Rommel'];
export const SURNAMES = ['Santos', 'Reyes', 'Cruz', 'Bautista', 'Ocampo', 'Garcia', 'Mendoza', 'Torres', 'Villanueva', 'Gonzales', 'Ramos', 'Aquino', 'Castillo', 'Flores', 'De Leon', 'Dela Cruz', 'Navarro', 'Pascual', 'Salazar', 'Domingo', 'Manalo', 'Soriano', 'Valdez', 'Marquez', 'Lim', 'Tan', 'Agustin', 'Rivera', 'Alcantara', 'Pangilinan', 'Esguerra', 'Macaraeg', 'Dizon', 'Lacson', 'Evangelista'];

export const COMORBIDITIES = ['Hypertension', 'Diabetes', 'Asthma', 'Heart disease', 'Chronic kidney disease', 'Obesity', 'COPD'];
export const WORK_TITLES: Record<string, string[]> = {
  bignay_bpo: ['Call center agent', 'Team leader', 'Quality analyst'],
  canumay_factory: ['Sewer', 'Machine operator', 'Line supervisor'],
  karuhatan_cold: ['Warehouse staff', 'Forklift operator'],
  ugong_plant: ['Packer', 'Machine operator'],
  mapulang_bakery: ['Baker', 'Cashier'],
  malinta_tailor: ['Tailor', 'Seamstress'],
  city_hall: ['Clerk', 'Records officer'],
  vmc: ['Nurse', 'Medical technologist', 'Nursing aide'],
  fumc: ['Nurse', 'Radiologic technologist'],
  plv: ['Instructor', 'Registrar staff'],
  jeepney_terminal: ['Jeepney driver', 'Dispatcher'],
  malinta_market: ['Market vendor'],
  marulas_market: ['Market vendor'],
  gtdl_elem: ['Teacher'],
  marulas_nhs: ['Teacher'],
  malinta_elem: ['Teacher'],
};
