import Papa from "papaparse";
import * as XLSX from "xlsx";

export interface ParsedPatient {
  patientName: string;
  mrn: string;
  service: string;
  clinicalNotes: string;
  rawRow: Record<string, string>;
}

export interface ColumnMapping {
  patientName: string | null;
  mrn: string | null;
  service: string | null;
  clinicalNotes: string | null;
}

export interface ParseResult {
  patients: ParsedPatient[];
  columnMapping: ColumnMapping;
  headers: string[];
  errors: string[];
}

// Fuzzy matching patterns for each field
const COLUMN_PATTERNS: Record<keyof ColumnMapping, string[]> = {
  patientName: [
    "patient name",
    "patient",
    "name",
    "full name",
    "pt name",
    "patient_name",
    "fullname",
  ],
  mrn: [
    "mrn",
    "medical record number",
    "medical record",
    "record number",
    "patient id",
    "patientid",
    "id",
    "chart number",
    "chart",
  ],
  service: [
    "service",
    "department",
    "dept",
    "unit",
    "team",
    "service line",
    "specialty",
  ],
  clinicalNotes: [
    "general comments",
    "comments",
    "clinical notes",
    "notes",
    "clinical",
    "assessment",
    "remarks",
    "progress notes",
    "hpi",
    "history",
    "impression",
    "plan",
  ],
};

// Score how well a column header matches a pattern
function scoreMatch(header: string, patterns: string[]): number {
  const normalized = header.toLowerCase().trim();

  // Exact match gets highest score
  for (const pattern of patterns) {
    if (normalized === pattern) return 100;
  }

  // Contains match gets lower score based on specificity
  for (let i = 0; i < patterns.length; i++) {
    const pattern = patterns[i];
    if (normalized.includes(pattern)) {
      // More specific patterns (earlier in list) get higher scores
      return 80 - i * 5;
    }
    if (pattern.includes(normalized) && normalized.length > 2) {
      return 60 - i * 5;
    }
  }

  return 0;
}

// Find the best matching column for a field
function findBestMatch(
  headers: string[],
  patterns: string[],
  usedColumns: Set<string>
): string | null {
  let bestHeader: string | null = null;
  let bestScore = 0;

  for (const header of headers) {
    if (usedColumns.has(header)) continue;

    const score = scoreMatch(header, patterns);
    if (score > bestScore) {
      bestScore = score;
      bestHeader = header;
    }
  }

  // Only return if we have a reasonable match
  return bestScore >= 30 ? bestHeader : null;
}

// Detect column mappings using fuzzy matching
export function detectColumnMappings(headers: string[]): ColumnMapping {
  const usedColumns = new Set<string>();
  const mapping: ColumnMapping = {
    patientName: null,
    mrn: null,
    service: null,
    clinicalNotes: null,
  };

  // Order matters - more important fields first to avoid conflicts
  const fieldOrder: (keyof ColumnMapping)[] = [
    "patientName",
    "mrn",
    "clinicalNotes",
    "service",
  ];

  for (const field of fieldOrder) {
    const match = findBestMatch(headers, COLUMN_PATTERNS[field], usedColumns);
    if (match) {
      mapping[field] = match;
      usedColumns.add(match);
    }
  }

  return mapping;
}

// Parse a CSV file
export function parseCSV(file: File): Promise<ParseResult> {
  return new Promise((resolve, reject) => {
    Papa.parse(file, {
      header: true,
      skipEmptyLines: true,
      complete: (results) => {
        const headers = results.meta.fields || [];
        const mapping = detectColumnMappings(headers);
        const patients: ParsedPatient[] = [];
        const errors: string[] = [];

        results.data.forEach((row: unknown, index: number) => {
          try {
            const typedRow = row as Record<string, string>;
            const patient = mapRowToPatient(typedRow, mapping, headers, index);
            patients.push(patient);
          } catch (err) {
            errors.push(`Row ${index + 2}: ${err instanceof Error ? err.message : "Unknown error"}`);
          }
        });

        resolve({ patients, columnMapping: mapping, headers, errors });
      },
      error: (error) => {
        reject(new Error(`CSV parsing failed: ${error.message}`));
      },
    });
  });
}

// Parse an Excel file
export function parseExcel(file: File): Promise<ParseResult> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();

    reader.onload = (e) => {
      try {
        const data = e.target?.result;
        const workbook = XLSX.read(data, { type: "binary" });

        // Get first sheet
        const sheetName = workbook.SheetNames[0];
        const sheet = workbook.Sheets[sheetName];

        // Convert to JSON
        const jsonData = XLSX.utils.sheet_to_json<Record<string, unknown>>(sheet, {
          header: 1,
          raw: false,
          defval: "",
        });

        if (jsonData.length < 2) {
          reject(new Error("Excel file must have at least a header row and one data row"));
          return;
        }

        // First row is headers
        const firstRow = jsonData[0] as unknown;
        const headers = (Array.isArray(firstRow) ? firstRow : []).map((h) => String(h || "").trim());
        const mapping = detectColumnMappings(headers);
        const patients: ParsedPatient[] = [];
        const errors: string[] = [];

        // Process data rows
        for (let i = 1; i < jsonData.length; i++) {
          const rowData = jsonData[i] as unknown;
          const rowArray = Array.isArray(rowData) ? rowData : [];
          const row: Record<string, string> = {};

          headers.forEach((header, idx) => {
            row[header] = String(rowArray[idx] || "").trim();
          });

          // Skip completely empty rows
          if (Object.values(row).every((v) => !v)) continue;

          try {
            const patient = mapRowToPatient(row, mapping, headers, i - 1);
            patients.push(patient);
          } catch (err) {
            errors.push(`Row ${i + 1}: ${err instanceof Error ? err.message : "Unknown error"}`);
          }
        }

        resolve({ patients, columnMapping: mapping, headers, errors });
      } catch (err) {
        reject(new Error(`Excel parsing failed: ${err instanceof Error ? err.message : "Unknown error"}`));
      }
    };

    reader.onerror = () => {
      reject(new Error("Failed to read file"));
    };

    reader.readAsBinaryString(file);
  });
}

// Map a row to a ParsedPatient object
function mapRowToPatient(
  row: Record<string, string>,
  mapping: ColumnMapping,
  headers: string[],
  rowIndex: number
): ParsedPatient {
  // Get patient name
  let patientName = "";
  if (mapping.patientName && row[mapping.patientName]) {
    patientName = row[mapping.patientName].trim();
  }
  if (!patientName) {
    patientName = `Unknown Patient ${rowIndex + 1}`;
  }

  // Get MRN
  const mrn = mapping.mrn ? (row[mapping.mrn] || "").trim() : "";

  // Get service - default to CCU if not found
  let service = "CCU";
  if (mapping.service && row[mapping.service]) {
    service = row[mapping.service].trim();
  }

  // Get clinical notes - if not found, concatenate all other values
  let clinicalNotes = "";
  if (mapping.clinicalNotes && row[mapping.clinicalNotes]) {
    clinicalNotes = row[mapping.clinicalNotes].trim();
  }

  // If no clinical notes column detected, combine all columns as context
  if (!clinicalNotes) {
    const relevantValues: string[] = [];
    for (const header of headers) {
      if (header !== mapping.patientName && header !== mapping.mrn) {
        const value = row[header]?.trim();
        if (value) {
          relevantValues.push(`${header}: ${value}`);
        }
      }
    }
    clinicalNotes = relevantValues.join("\n");
  }

  return {
    patientName,
    mrn,
    service,
    clinicalNotes,
    rawRow: row,
  };
}

// Parse file based on extension
export async function parseFile(file: File): Promise<ParseResult> {
  const extension = file.name.split(".").pop()?.toLowerCase();

  if (extension === "csv") {
    return parseCSV(file);
  } else if (extension === "xlsx" || extension === "xls") {
    return parseExcel(file);
  } else {
    throw new Error(`Unsupported file type: .${extension}. Please use .csv or .xlsx files.`);
  }
}
