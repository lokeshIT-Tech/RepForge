export const DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
export const DAY_NAMES = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
const pad = n => String(n).padStart(2, '0');
export const iso = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
export const parse = s => new Date(s + 'T12:00:00');
export const today = () => iso(new Date());
export const addDays = (s, n) => { const d = parse(s); d.setDate(d.getDate() + n); return iso(d); };
export const addMonths = (s, n) => { const d = parse(s), day = d.getDate(); d.setDate(1); d.setMonth(d.getMonth() + n); d.setDate(Math.min(day, new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate())); return iso(d); };
export const weekday = s => (parse(s).getDay() + 6) % 7;          // Monday = 0
export const nice = (s, opts = { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' }) => parse(s).toLocaleDateString('en-IN', opts);
export const short = s => nice(s, { day: 'numeric', month: 'short' });
export const monthLabel = ym => nice(ym + '-01', { month: 'long', year: 'numeric' });
