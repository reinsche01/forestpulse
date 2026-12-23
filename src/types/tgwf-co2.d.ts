declare module "@tgwf/co2" {
  export interface CO2Options {
    model?: "1byte" | "swd";
    version?: 3 | 4;
    rating?: "A+" | "A" | "B" | "C" | "D" | "E" | "F" | string;
    results?: "segment";
  }

  export class co2 {
    constructor(options?: CO2Options);
    perByte(bytes: number, green?: boolean, options?: Record<string, unknown>): number;
    perVisit(bytes: number, green?: boolean, options?: Record<string, unknown>): number;
  }

  const defaultExport: { co2: typeof co2 };
  export default defaultExport;
}
