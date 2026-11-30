export const API_PREFIX = '/api/v1';

export const PROTOTYPE_DISCLAIMER =
  'Student competition prototype (Eurogrip × Unstop Case Study 4). Synthetic demo data only — not an official Eurogrip system or endorsement.';

export const SUPPORTED_LANGUAGES = ['en', 'hi', 'mr'] as const;
export type SupportedLanguage = (typeof SUPPORTED_LANGUAGES)[number];

/**
 * Format integer paise into INR string (e.g., 75000 -> "₹750" or "₹750.50").
 */
export function formatInrFromPaise(paise: number): string {
  const rupees = paise / 100;
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: paise % 100 === 0 ? 0 : 2,
  }).format(rupees);
}
