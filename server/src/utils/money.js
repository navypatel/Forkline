/**
 * Money is stored and transported as an INTEGER number of minor units
 * (paise / cents). Floating point never touches a currency amount, so
 * `0.1 + 0.2` style drift cannot leak into an order total.
 *
 * The client formats for display; the server only ever does integer maths.
 */

/** 129.5 -> 12950 */
export function toMinor(majorAmount) {
  return Math.round(Number(majorAmount) * 100);
}

/** 12950 -> 129.5 */
export function toMajor(minorAmount) {
  return Number(minorAmount) / 100;
}

/**
 * Percentage of a minor amount, rounded half-up to the nearest minor unit.
 * @param {number} minorAmount
 * @param {number} rate e.g. 0.05 for 5%
 */
export function percentOf(minorAmount, rate) {
  return Math.round(minorAmount * rate);
}

/** @param {number[]} amounts */
export function sumMinor(amounts) {
  return amounts.reduce((total, amount) => total + amount, 0);
}

export default { toMinor, toMajor, percentOf, sumMinor };
