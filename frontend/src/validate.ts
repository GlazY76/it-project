/** Local part, @, and a domain that contains a dot. Rejects "one@1". */
const REAL_EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/** Polish postal code: exactly 00-000. */
const POLISH_POSTAL_CODE = /^\d{2}-\d{3}$/;

/** Letters (Polish and Latin accents included), spaces and hyphens. No digits. */
const CITY_NAME = /^(?=.*\p{L})[\p{L} -]+$/u;

/** Optional leading +, then 9 to 15 digits. */
const PHONE_NUMBER = /^\+?\d{9,15}$/;

export function isRealEmail(value: string) {
  return REAL_EMAIL.test(value.trim());
}

export function isPolishPostalCode(value: string) {
  return POLISH_POSTAL_CODE.test(value.trim());
}

export function isCityName(value: string) {
  return CITY_NAME.test(value.trim());
}

export function isPhoneNumber(value: string) {
  return PHONE_NUMBER.test(value.trim());
}
