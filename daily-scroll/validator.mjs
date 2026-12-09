/**
 * validateAdaptation(raw, allowed)
 *
 * Validates that `raw` is a safe, curriculum-grounded AI adaptation selection.
 * Returns a validated plain-object copy { setting, form, cue } on success,
 * or null on any validation failure. Never throws for any JSON-shaped input.
 *
 * @param {unknown} raw     - Value parsed from model structured output.
 * @param {{ setting: string[], form: string[], cue: string[] }} allowed
 *                          - Allowlists of permitted IDs for the three fields.
 * @returns {{ setting: string, form: string, cue: string } | null}
 */

/** Allowed fields – exactly these three, no more, no less. */
const REQUIRED_FIELDS = ['setting', 'form', 'cue'];

/**
 * Valid ID pattern: lowercase ASCII letters and hyphens, 1–28 characters.
 * No Japanese content, numbers, uppercase, or other characters.
 */
const ID_PATTERN = /^[a-z-]{1,28}$/;

/**
 * Validates a single ID string against the pattern.
 * @param {unknown} id
 * @returns {boolean}
 */
function isValidId(id) {
  if (typeof id !== 'string') return false;
  if (id.length < 1 || id.length > 28) return false;
  return ID_PATTERN.test(id) && !/\s/.test(id);
}

/**
 * Validates an allowlist array: must be a non-empty plain Array whose
 * elements are all valid IDs (no duplicates required, but must be non-empty).
 * @param {unknown} list
 * @returns {boolean}
 */
function isValidAllowlist(list) {
  if (!Array.isArray(list) || Object.getPrototypeOf(list) !== Array.prototype) return false;
  if (list.length === 0) return false;
  return Array.from(list).every(isValidId);
}

/**
 * validateAdaptation – main export.
 */
export function validateAdaptation(raw, allowed) {
  try {
    // 1. `raw` must be a plain object (not null, not array, not subclass).
    if (raw === null || typeof raw !== 'object') return null;
    if (Array.isArray(raw)) return null;
    if (Object.getPrototypeOf(raw) !== Object.prototype) return null;

    // 2. Must have exactly the three required own string fields – no surplus.
    const ownKeys = Reflect.ownKeys(raw);
    if (ownKeys.length !== REQUIRED_FIELDS.length) return null;
    for (const field of REQUIRED_FIELDS) {
      if (!Object.prototype.hasOwnProperty.call(raw, field)) return null;
    }

    // 3. `allowed` must be a plain object with valid allowlists for each field.
    if (allowed === null || typeof allowed !== 'object') return null;
    if (Object.getPrototypeOf(allowed) !== Object.prototype || Reflect.ownKeys(allowed).length !== REQUIRED_FIELDS.length) return null;
    for (const field of REQUIRED_FIELDS) {
      if (!Object.hasOwn(allowed, field) || !isValidAllowlist(allowed[field])) return null;
    }

    // 4. Each raw field value must be a valid ID and present in its allowlist.
    const result = {};
    for (const field of REQUIRED_FIELDS) {
      const value = Object.getOwnPropertyDescriptor(raw, field).value;
      if (!isValidId(value)) return null;
      if (!allowed[field].includes(value)) return null;
      result[field] = value;
    }

    return result;
  } catch (_) {
    return null;
  }
}
