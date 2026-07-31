/** Specs estructuradas para filtrado técnico en catálogo (no uso/recomendación). */
export interface ProductFilterSpecs {
  ramGb?: number;
  dedicatedGpu?: boolean;
  gpuFamily?: string;
  screenInches?: number;
  screenOled?: boolean;
  screenHz?: number;
  resolution?: string;
  refreshHz?: number;
  componentType?: string;
  vramGb?: number;
  wattage?: number;
  maxResolution?: string;
  hdr?: boolean;
  connection?: string;
  hasMicrophone?: boolean;
  wireless?: boolean;
  rgb?: boolean;
  adjustableWeight?: boolean;
  paperWidthMm?: number;
  interfaceType?: string;
}

export type SpecFieldId = keyof ProductFilterSpecs;
