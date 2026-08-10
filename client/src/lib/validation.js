/**
 * Client-side checkout validation.
 *
 * Intentionally mirrors the server's Zod rules so a customer gets instant
 * feedback instead of a round trip. It is a UX affordance, NOT a security
 * boundary — the server re-validates everything and its errors are merged back
 * into the same field-error shape this function returns.
 */

const RULES = {
  name: (value) => {
    if (!value?.trim()) return 'Please enter your name';
    if (value.trim().length < 2) return 'Name must be at least 2 characters';
    if (value.trim().length > 80) return 'Name cannot exceed 80 characters';
    return null;
  },
  phone: (value) => {
    if (!value?.trim()) return 'Please enter a phone number';
    const trimmed = value.trim();
    const digits = trimmed.replace(/\D/g, '');
    if (!/^[+]?[\d(][\d\s()-]{5,}$/.test(trimmed)) return 'Enter a valid phone number';
    if (digits.length < 7) return 'Phone number must contain at least 7 digits';
    if (digits.length > 15) return 'Phone number cannot contain more than 15 digits';
    return null;
  },
  address: (value) => {
    if (!value?.trim()) return 'Please enter a delivery address';
    if (value.trim().length < 10) return 'Address must be at least 10 characters';
    if (value.trim().length > 300) return 'Address cannot exceed 300 characters';
    return null;
  },
  city: (value) =>
    value && value.trim().length > 80 ? 'City cannot exceed 80 characters' : null,
  postalCode: (value) =>
    value && value.trim().length > 12 ? 'Postal code cannot exceed 12 characters' : null,
  instructions: (value) =>
    value && value.trim().length > 200 ? 'Instructions cannot exceed 200 characters' : null,
};

/** @param {string} field @param {string} value */
export function validateField(field, value) {
  return RULES[field] ? RULES[field](value) : null;
}

/**
 * @param {Record<string, string>} values
 * @returns {{ isValid: boolean, errors: Record<string, string> }}
 */
export function validateCheckout(values) {
  const errors = {};

  for (const field of Object.keys(RULES)) {
    const error = validateField(field, values[field]);
    if (error) errors[field] = error;
  }

  return { isValid: Object.keys(errors).length === 0, errors };
}

/** Strips empty optional fields so we never send `city: ""` to the API. */
export function toDeliveryPayload(values) {
  const payload = {
    name: values.name.trim(),
    phone: values.phone.trim(),
    address: values.address.trim(),
  };

  for (const field of ['city', 'postalCode', 'instructions']) {
    if (values[field]?.trim()) payload[field] = values[field].trim();
  }

  return payload;
}

export default validateCheckout;
