import { parse } from "csv-parse/sync";

export const HEADER_MAP = {
  customername: "customerName",
  "customer name": "customerName",
  customer: "customerName",
  processname: "processName",
  "process name": "processName",
  process: "processName",
  totalpieces: "totalPieces",
  "total pieces": "totalPieces",
  totalamount: "totalAmount",
  "total amount": "totalAmount",
  amount: "totalAmount"
};

export const normalizeHeader = (header) =>
  header
    .toString()
    .trim()
    .toLowerCase()
    .replace(/\s+/g, " ");

export const toNumber = (value) => {
  if (value === null || value === undefined) {
    return NaN;
  }
  const cleaned = value
    .toString()
    .replace(/,/g, "")
    .replace(/₹/g, "")
    .trim();
  if (cleaned === "") {
    return NaN;
  }
  return Number(cleaned);
};

export const parseCsvBuffer = (buffer) => {
  const bufferText = buffer.toString("utf8");
  const delimiter = bufferText.includes("\t") ? "\t" : ",";
  return parse(bufferText, {
    columns: (headers) =>
      headers.map((header) => HEADER_MAP[normalizeHeader(header)] || header),
    delimiter,
    skip_empty_lines: true,
    trim: true
  });
};
