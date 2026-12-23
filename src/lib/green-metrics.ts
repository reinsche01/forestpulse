import { co2 } from "@tgwf/co2";

const swdCalculator = new co2({ model: "swd", version: 4 });

/**
 * Estimates CO2 emissions (in grams) avoided by filtering or compressing
 * images at the edge before transmission, using The Green Web Foundation's SWD v4 model.
 */
export function calculateCo2SavedGrams(
  rawBytes: number,
  transmittedBytes: number,
  isGreenHost = true
): number {
  const savedBytes = Math.max(0, rawBytes - transmittedBytes);
  if (savedBytes === 0) return 0;
  return Number(swdCalculator.perByte(savedBytes, isGreenHost).toFixed(6));
}

export function calculateTransferCo2Grams(bytes: number, isGreenHost = true): number {
  if (bytes <= 0) return 0;
  return Number(swdCalculator.perByte(bytes, isGreenHost).toFixed(6));
}

export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}
