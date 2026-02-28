import { z } from "zod";
import { normalizeMonth } from "../utils/format.js";
import { parseCsvBuffer, toNumber } from "../utils/csv.js";

const uploadSchema = z.object({
  records: z.array(
    z.object({
      month: z.string().min(3),
      year: z.number().int().min(2000).max(2100),
      customerName: z.string().min(2),
      processName: z.string().min(2),
      totalPieces: z.number().int().min(0),
      totalAmount: z.number().min(0)
    })
  )
});

const csvSchema = z.object({
  customerName: z.string().min(2),
  processName: z.string().min(2),
  totalPieces: z.number().int().min(0),
  totalAmount: z.number().min(0)
});

export const validateUploadPayload = (payload) => uploadSchema.safeParse(payload);

export const insertRecords = async (pool, records) => {
  const values = records.map((record) => [
    normalizeMonth(record.month) || record.month,
    record.year,
    record.customerName.trim(),
    record.processName.trim(),
    record.totalPieces,
    record.totalAmount
  ]);

  await pool.query(
    "INSERT INTO business_data (month, year, customer_name, process_name, total_pieces, total_amount) VALUES ?",
    [values]
  );

  return values.length;
};

export const parseCsvUpload = (buffer, month, year) => {
  const rawRows = parseCsvBuffer(buffer);
  const records = rawRows
    .map((row, index) => {
      if (!row.customerName || !row.processName) {
        return null;
      }
      const record = {
        customerName: row.customerName,
        processName: row.processName,
        totalPieces: toNumber(row.totalPieces),
        totalAmount: toNumber(row.totalAmount)
      };
      const parsed = csvSchema.safeParse(record);
      if (!parsed.success) {
        throw new Error(`Invalid data at row ${index + 2}`);
      }
      return parsed.data;
    })
    .filter(Boolean);

  if (!records.length) {
    throw new Error("CSV contains no valid rows");
  }

  return records.map((record) => ({
    month,
    year,
    ...record
  }));
};
