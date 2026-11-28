const YEAR = 2027;
const ROT_ANCHOR = '2027-01-11';
const ROT_ANCHOR_ID = 16;
const CYCLE = 21;

const ROTATION = {
  1: 'MLTTTML',
  2: 'MMMLLTT',
  3: 'MLLTTMM',
  4: 'LLMMMMM',
  5: 'LTTNNLL',
  6: 'MMMMLTT',
  7: 'TTTLLTT',
  8: 'TTNLLMM',
  9: 'MLMMMLL',
  10: 'MMMTLLM',
  11: 'TTLLMNN',
  12: 'LLMMTTT',
  13: 'LTTNNLL',
  14: 'LMMMMML',
  15: 'LMMMMLM',
  16: 'TTLLTMM',
  17: 'NNLLMTT',
  18: 'TTLTMLL',
  19: 'TMMLLNN',
  20: 'LLTMMMM',
  21: 'MLLTTTT'
};

const REF_HOURS = {
  1: 36, 2: 36, 3: 35, 4: 37, 5: 32, 6: 43, 7: 35, 8: 38, 9: 29, 10: 35, 11: 40,
  12: 36, 13: 32, 14: 36, 15: 36, 16: 36, 17: 40, 18: 28, 19: 39, 20: 29, 21: 35
};

const SHIFTS = {
  M: { name: 'Mañana', plural: 'Mañanas', color: 'Gris' },
  T: { name: 'Tarde', plural: 'Tardes', color: 'Verde claro' },
  N: { name: 'Noche', plural: 'Noches', color: 'Azul claro' },
  L: { name: 'Libre', plural: 'Libres', color: 'Morado' },
  X: { name: 'Sin asignar', plural: 'Sin asignar', color: 'Vacío' }
};

const SCHEDULES = {
  m7: { shift: 'M', start: '07:00', end: '14:00' },
  m8: { shift: 'M', start: '07:00', end: '15:00' },
  t14: { shift: 'T', start: '14:00', end: '21:00' },
  t15: { shift: 'T', start: '15:00', end: '22:00' },
  n22: { shift: 'N', start: '22:00', end: '07:00' }
};

const ABSENCES = {
  vac: { label: 'Vacaciones', short: 'VAC' },
  ap: { label: 'Asuntos propios', short: 'AP' },
  baja: { label: 'Baja médica', short: 'BAJA' },
  perm: { label: 'Permiso retribuido', short: 'PR' }
};

const HOLIDAY_SCOPES = ['Nacional', 'Autonómico', 'Local Málaga', 'Otro'];

const DEFAULT_HOLIDAYS = [
  { date: '2027-01-01', name: 'Año Nuevo', scope: 'Nacional' },
  { date: '2027-01-06', name: 'Epifanía del Señor', scope: 'Nacional' },
  { date: '2027-02-28', name: 'Día de Andalucía', scope: 'Autonómico' },
  { date: '2027-03-01', name: 'Día de Andalucía (traslado al lunes)', scope: 'Autonómico' },
  { date: '2027-03-25', name: 'Jueves Santo', scope: 'Autonómico' },
  { date: '2027-03-26', name: 'Viernes Santo', scope: 'Nacional' },
  { date: '2027-05-01', name: 'Fiesta del Trabajo', scope: 'Nacional' },
  { date: '2027-08-15', name: 'Asunción de la Virgen', scope: 'Nacional' },
  { date: '2027-08-16', name: 'Asunción de la Virgen (traslado al lunes)', scope: 'Nacional' },
  { date: '2027-08-19', name: 'Toma de Málaga · Feria de Málaga', scope: 'Local Málaga' },
  { date: '2027-09-08', name: 'Virgen de la Victoria', scope: 'Local Málaga' },
  { date: '2027-10-12', name: 'Fiesta Nacional de España', scope: 'Nacional' },
  { date: '2027-11-01', name: 'Todos los Santos', scope: 'Nacional' },
  { date: '2027-12-06', name: 'Día de la Constitución Española', scope: 'Nacional' },
  { date: '2027-12-08', name: 'Inmaculada Concepción', scope: 'Nacional' },
  { date: '2027-12-25', name: 'Natividad del Señor', scope: 'Nacional' }
];
