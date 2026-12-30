export const AGE_GROUPS = ['Jóvenes (18–28)', 'Adultos (29–59)', 'Adultos mayores (60+)'];

const GROUP_COLORS = {
  'Jóvenes (18–28)': '#16a584',
  'Adultos (29–59)': '#3b82f6',
  'Adultos mayores (60+)': '#d97706',
  'Menores (<18)': '#8b5cf6',
};

function parseValidAge(age) {
  if (age === '' || age === null || age === undefined) return null;
  const num = Number(age);
  if (!Number.isInteger(num) || num < 0 || num > 120) return null;
  return num;
}

export function ageGroup(age) {
  const num = parseValidAge(age);
  if (num === null) return 'Sin edad';
  if (num < 18) return 'Menores (<18)';
  if (num <= 28) return 'Jóvenes (18–28)';
  if (num <= 59) return 'Adultos (29–59)';
  return 'Adultos mayores (60+)';
}

export function summarizeAges(people = []) {
  const counts = new Map(AGE_GROUPS.map(g => [g, 0]));
  const exactFreq = new Map();
  let totalWithAge = 0;
  let ageSum = 0;
  let minors = 0;

  for (const person of people) {
    const num = parseValidAge(person?.age);
    if (num === null) continue;
    totalWithAge += 1;
    ageSum += num;
    exactFreq.set(num, (exactFreq.get(num) || 0) + 1);
    const group = ageGroup(num);
    if (group === 'Menores (<18)') {
      minors += 1;
    } else {
      counts.set(group, (counts.get(group) || 0) + 1);
    }
  }

  const orderedNames = minors > 0 ? ['Menores (<18)', ...AGE_GROUPS] : [...AGE_GROUPS];
  const groups = orderedNames.map(name => {
    const value = name === 'Menores (<18)' ? minors : counts.get(name) || 0;
    const pct = totalWithAge ? Math.round((value * 100) / totalWithAge) : 0;
    return {
      name,
      value,
      pct,
      color: GROUP_COLORS[name],
    };
  });

  let modalGroup = null;
  for (const g of groups) {
    if (g.value > 0 && (!modalGroup || g.value > modalGroup.value)) {
      modalGroup = g;
    }
  }

  let modalAge = null;
  for (const [age, count] of exactFreq.entries()) {
    if (!modalAge || count > modalAge.count || (count === modalAge.count && age < modalAge.age)) {
      modalAge = { age, count };
    }
  }

  return {
    totalWithAge,
    missingAge: people.length - totalWithAge,
    groups,
    modalGroup,
    modalAge,
    averageAge: totalWithAge ? Math.round(ageSum / totalWithAge) : null,
  };
}
