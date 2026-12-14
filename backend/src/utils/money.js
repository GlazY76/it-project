// Prices are stored as integer grosze (cents) and exposed in the API as decimal numbers.
export const toCents = (amount) => Math.round(amount * 100);

export const fromCents = (cents) => cents / 100;

/** Standard courier fee, included in every order total. One value for the whole shop. */
export const DELIVERY_FEE_CENTS = 1499;

export const DELIVERY_FEE = fromCents(DELIVERY_FEE_CENTS);
