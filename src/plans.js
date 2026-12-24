// Ready-made splits and the plan worked out from your own history.
import { uid, key } from './model.js';
import { weekday, addDays } from './dates.js';

export const LIBRARY = {
  Chest: ['Incline Dumbbell Press', 'Flat Dumbbell Press', 'Flat Barbell Press', 'Decline Barbell Press', 'Incline Barbell Press', 'High-to-Low Cable Fly', 'Pec Dec Fly'],
  Shoulder: ['Lateral Raises', 'Overhead Barbell Press', 'Face Pull', 'Dumbbell Rear Delt Fly', 'Machine Shoulder Press'],
  Triceps: ['Cable Triceps Pushdown', 'Close Grip Barbell Press', 'Overhead Cable Triceps Extension'],
  Back: ['Lat Pulldown', 'Seated Cable Rows', 'T-Bar Rows', 'Deadlift', 'One Arm Dumbbell Row', 'Dumbbell Shrugs', 'V Grip Lat Pulldown'],
  Biceps: ['Incline Dumbbell Biceps Curl', 'Concentration Curl', 'Hammer Curl', 'Preacher Curl', 'Barbell Biceps Curl'],
  Leg: ['Barbell Squat', 'Dumbbell Romanian Deadlift', 'Leg Extension (Hamstring)', 'Leg Extension (Seated)', 'Standing Calf Raises', 'Machine Squats', 'Bulgarian Split Squats', 'Leg Press'],
  Core: ['Machine Crunches', 'Decline Crunches', 'Leg Raises'],
  Forearm: ['Machine Forearm Curl', 'Reverse Cable Curl', 'Reverse Wrist Curl'],
};

// [routine name, [muscle group, how many, skip]]
export const TEMPLATES = {
  ppl: { label: 'Push / Pull / Legs', hint: '6 days, each muscle twice', routines: [
    ['Push A', [['Chest', 3, 0], ['Shoulder', 2, 0], ['Triceps', 2, 0]]], ['Pull A', [['Back', 4, 0], ['Biceps', 2, 0]]], ['Legs A', [['Leg', 5, 0], ['Core', 1, 0]]],
    ['Push B', [['Chest', 3, 3], ['Shoulder', 2, 2], ['Triceps', 2, 1]]], ['Pull B', [['Back', 4, 1], ['Biceps', 2, 2]]], ['Legs B', [['Leg', 5, 3], ['Core', 1, 1]]]],
    week: [0, 1, 2, 3, 4, 5, null] },
  bro: { label: 'Bro split', hint: 'One muscle a day', routines: [
    ['Chest day', [['Chest', 6, 0]]], ['Back day', [['Back', 6, 0]]], ['Shoulder day', [['Shoulder', 5, 0]]],
    ['Leg day', [['Leg', 6, 0]]], ['Arm day', [['Biceps', 4, 0], ['Triceps', 3, 0]]], ['Core & forearms', [['Core', 3, 0], ['Forearm', 3, 0]]]],
    week: [0, 1, 2, 3, 4, 5, null] },
  ul: { label: 'Upper / Lower', hint: '4 days', routines: [
    ['Upper A', [['Chest', 2, 0], ['Back', 2, 0], ['Shoulder', 1, 0], ['Biceps', 1, 0], ['Triceps', 1, 0]]], ['Lower A', [['Leg', 5, 0], ['Core', 1, 0]]],
    ['Upper B', [['Chest', 2, 2], ['Back', 2, 2], ['Shoulder', 1, 1], ['Biceps', 1, 1], ['Triceps', 1, 1]]], ['Lower B', [['Leg', 5, 3], ['Core', 1, 1]]]],
    week: [0, 1, null, 2, 3, null, null] },
  full: { label: 'Full body', hint: '3 days', routines: [
    ['Full body', [['Leg', 2, 0], ['Chest', 2, 0], ['Back', 2, 0], ['Shoulder', 1, 0], ['Biceps', 1, 0], ['Triceps', 1, 0], ['Core', 1, 0]]]],
    week: [0, null, 0, null, 0, null, null] },
};

/** Build routines from a template using the exercises you already have (adds from the library if a group is empty). */
export function applyTemplate(tpl, exercises) {
  const list = [...exercises];
  const inGroup = g => {
    const same = x => key(x.group) === key(g) || (g === 'Forearm' && key(x.group) === 'forehand');
    if (list.some(same)) return list.filter(same);
    return LIBRARY[g].map(name => {
      let x = list.find(e => [e.name, ...(e.aka || [])].some(n => key(n) === key(name)));
      if (!x) list.push((x = { id: uid(), name, group: g }));
      return x;
    });
  };
  const routines = tpl.routines.map(([name, parts]) => ({ id: uid(), name, exercises: parts.flatMap(([g, n, skip]) => {
    const a = inGroup(g);
    return [...new Set(Array.from({ length: Math.min(n, a.length) }, (_, i) => a[(skip + i) % a.length].id))];
  }) }));
  return { exercises: list, routines, week: tpl.week.map(i => (i === null ? null : routines[i].id)) };
}

/** Work out the weekly split from recent history: the most typical session for each weekday. */
export function planFromHistory(exercises, log) {
  const group = new Map(exercises.map(e => [e.id, e.group]));
  const days = new Map();
  for (const e of log) { if (!days.has(e.date)) days.set(e.date, []); if (!days.get(e.date).includes(e.exId)) days.get(e.date).push(e.exId); }
  const all = [...days.keys()].sort().reverse();
  // Only the last 10 weeks count, and newer sessions count more, so an old routine doesn't linger.
  const since = all.length ? addDays(all[0], -69) : '';
  const sim = (a, b) => { const s = new Set(a); const i = b.filter(x => s.has(x)).length; return i / (a.length + b.length - i); };
  const routines = [], week = [];
  for (let d = 0; d < 7; d++) {
    const recent = all.filter(x => x >= since && weekday(x) === d).slice(0, 6).map(x => days.get(x));
    if (recent.length < 3) { week.push(null); continue; }
    const best = recent.map(a => [a, recent.reduce((t, b, i) => t + sim(a, b) * 0.85 ** i, 0)]).sort((a, b) => b[1] - a[1])[0][0];
    const same = routines.find(r => sim(r.exercises, best) > 0.8);
    if (same) { week.push(same.id); continue; }
    const count = {};
    best.forEach(id => (count[group.get(id)] = (count[group.get(id)] || 0) + 1));
    const top = Object.entries(count).sort((a, b) => b[1] - a[1])[0][0];
    const name = top === 'Leg' ? 'Legs' : ['Chest', 'Shoulder', 'Triceps'].includes(top) ? 'Push' : ['Back', 'Biceps'].includes(top) ? 'Pull' : top;
    const r = { id: uid(), name, exercises: best };
    routines.push(r); week.push(r.id);
  }
  for (const r of routines) {                                    // Push, Push → Push A, Push B
    const twins = routines.filter(x => x.name.split(' ')[0] === r.name);
    if (twins.length > 1) twins.forEach((x, i) => (x.name = `${x.name} ${'ABCDEFG'[i]}`));
  }
  return { routines, week };
}
