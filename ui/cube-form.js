// The form that creates a cube: which dimensions, in which order, and whether the input is usable.
//
// No DOM, no network, so tests (ui/tests/) can drive it with plain values. The limits are those of
// the engine (`MAX_CUBE_DIMENSIONS`, `MAX_CUBE_NAME` in core persist/mod.rs); the server checks them
// again and has the last word, so this check must never be stricter than the engine.

export const MAX_DIMENSIONS = 20;
export const MAX_NAME = 128;

/** `dims` with `name` at the end; unchanged if it is in already. */
export function addDimension(dims, name) {
  return dims.includes(name) ? [...dims] : [...dims, name];
}

export function removeDimension(dims, name) {
  return dims.filter((d) => d !== name);
}

/** `name` one place up (`by` = -1) or down (`by` = 1); unchanged at the ends or if unknown. */
export function moveDimension(dims, name, by) {
  const i = dims.indexOf(name);
  const j = i + by;
  const out = [...dims];
  if (i < 0 || j < 0 || j >= out.length) return out;
  [out[i], out[j]] = [out[j], out[i]];
  return out;
}

/**
 * The reason the form cannot be sent yet, in German, or `null` if it can. `taken` are the names of
 * the existing cubes; names are unique regardless of case, and blanks around a name do not count.
 */
export function checkCube(name, dims, taken) {
  const n = name.trim();
  if (n === '') return 'Bitte einen Namen eingeben.';
  if ([...n].length > MAX_NAME) return `Der Name darf höchstens ${MAX_NAME} Zeichen haben.`;
  if (/[/\\\0]/.test(n) || n.startsWith('.')) return 'Der Name darf kein „/“ oder „\\“ enthalten und nicht mit „.“ beginnen (er wird beim Modellexport zum Dateinamen).';
  if (taken.some((t) => t.toLowerCase() === n.toLowerCase())) return `Einen Cube „${n}“ gibt es schon.`;
  if (dims.length === 0) return 'Bitte mindestens eine Dimension wählen.';
  if (dims.length > MAX_DIMENSIONS) return `Ein Cube hat höchstens ${MAX_DIMENSIONS} Dimensionen.`;
  return null;
}
