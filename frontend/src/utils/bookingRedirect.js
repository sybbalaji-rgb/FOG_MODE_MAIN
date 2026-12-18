const RAILONE_PORTAL_URL = 'https://www.indianrail.gov.in/';
const IRCTC_BOOKING_BASE_URL = 'https://www.irctc.co.in/nget/train-search';
const IRCTC_TDR_BASE_URL = 'https://www.irctc.co.in/nget/tdr-history';

/**
 * Returns the official RailOne / Indian Railways portal URL.
 * @returns {string}
 */
export function getRailOneUrl() {
  return RAILONE_PORTAL_URL;
}

/**
 * Builds an IRCTC train search/booking URL for the given station codes.
 * @param {string} [fromStation]
 * @param {string} [toStation]
 * @returns {string}
 */
export function getIrctcBookingUrl(fromStation, toStation) {
  const from = fromStation?.trim().toUpperCase();
  const to = toStation?.trim().toUpperCase();

  if (!from && !to) {
    return IRCTC_BOOKING_BASE_URL;
  }

  const params = new URLSearchParams();
  if (from) params.set('from', from);
  if (to) params.set('to', to);

  return `${IRCTC_BOOKING_BASE_URL}?${params.toString()}`;
}

/**
 * Builds an IRCTC TDR (Ticket Deposit Receipt) filing portal URL.
 * @param {string} [pnr]
 * @returns {string}
 */
export function getTdrFilingUrl(pnr) {
  const cleanPnr = pnr?.trim();
  if (!cleanPnr) {
    return IRCTC_TDR_BASE_URL;
  }

  const params = new URLSearchParams({ pnr: cleanPnr });
  return `${IRCTC_TDR_BASE_URL}?${params.toString()}`;
}

/**
 * Safely opens an external URL in a new browser tab.
 * @param {string} url
 */
export function openExternalLink(url) {
  if (!url || typeof window === 'undefined') return;
  window.open(url, '_blank', 'noopener,noreferrer');
}
