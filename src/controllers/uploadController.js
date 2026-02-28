import { pool } from "../config/db.js";
import {
  insertRecords,
  parseCsvUpload,
  validateUploadPayload
} from "../services/uploadService.js";
import { normalizeMonth } from "../utils/format.js";

export const uploadJsonHandler = async (req, res) => {
  if (req.header("x-role") !== "admin") {
    return res.status(403).json({ message: "Admin role required" });
  }

  const parsed = validateUploadPayload(req.body);
  if (!parsed.success) {
    return res.status(400).json({ message: "Invalid payload", errors: parsed.error.errors });
  }

  try {
    const count = await insertRecords(pool, parsed.data.records);
    res.json({ message: "Upload successful", count });
  } catch (error) {
    res.status(500).json({ message: "Database insert failed" });
  }
};

export const uploadCsvHandler = async (req, res) => {
  if (req.header("x-role") !== "admin") {
    return res.status(403).json({ message: "Admin role required" });
  }

  if (!req.file) {
    return res.status(400).json({ message: "CSV file is required" });
  }

  try {
    const selectedMonth = normalizeMonth(req.body.month);
    const selectedYear = req.body.year ? Number(req.body.year) : null;

    if (!selectedMonth || !selectedYear) {
      return res.status(400).json({ message: "Month and year are required" });
    }

    const records = parseCsvUpload(req.file.buffer, selectedMonth, selectedYear);
    const count = await insertRecords(pool, records);
    res.json({ message: "CSV upload successful", count });
  } catch (error) {
    res.status(400).json({ message: error.message || "CSV upload failed" });
  }
};
