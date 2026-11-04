type Catalog = { [key: string]: string | Catalog };

function flatten(catalog: Catalog, prefix = ''): Map<string, string> {
  const entries = new Map<string, string>();
  for (const [key, value] of Object.entries(catalog)) {
    const path = prefix ? `${prefix}.${key}` : key;
    if (typeof value === 'string') {
      entries.set(path, value);
    } else {
      for (const [nestedPath, nestedValue] of flatten(value, path)) {
        entries.set(nestedPath, nestedValue);
      }
    }
  }
  return entries;
}

function variables(text: string): string {
  const names = [...text.matchAll(/{{\s*(\w+)\s*}}/g)].map((match) => match[1]);
  return names.sort().join(',');
}

/** Lists every difference between two catalogs. An empty list means they match. */
export function compareCatalogs(first: Catalog, second: Catalog): string[] {
  const a = flatten(first);
  const b = flatten(second);
  const keys = [...new Set([...a.keys(), ...b.keys()])].sort();
  const issues: string[] = [];

  for (const key of keys) {
    const valueA = a.get(key);
    const valueB = b.get(key);
    if (valueA === undefined) {
      issues.push(`${key}: missing in first catalog`);
      continue;
    }
    if (valueB === undefined) {
      issues.push(`${key}: missing in second catalog`);
      continue;
    }
    if (valueA.trim() === '') issues.push(`${key}: empty in first catalog`);
    if (valueB.trim() === '') issues.push(`${key}: empty in second catalog`);
    if (variables(valueA) !== variables(valueB)) issues.push(`${key}: variables differ`);
  }
  return issues;
}
