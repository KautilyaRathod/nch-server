const MONTHS = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December"
];

export function normalizeMonth(input) {
  if (!input) {
    return null;
  }
  const trimmed = input.trim().toLowerCase();
  const matched = MONTHS.find((month) => month.toLowerCase() === trimmed);
  if (matched) {
    return matched;
  }
  const alias = MONTHS.find((month) => month.toLowerCase().startsWith(trimmed));
  return alias || null;
}

export function extractMonthYear(text = "") {
  const normalized = text.toLowerCase();
  const monthMatch = MONTHS.find((month) => normalized.includes(month.toLowerCase()));
  const yearMatch = normalized.match(/\b(20\d{2})\b/);

  return {
    month: monthMatch || null,
    year: yearMatch ? Number(yearMatch[1]) : null
  };
}

export function formatINR(value) {
  if (typeof value !== "number" || Number.isNaN(value)) {
    return "₹0";
  }
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 2
  }).format(value);
}
