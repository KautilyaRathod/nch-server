import { SYSTEM_PROMPT } from "../prompts/systemPrompt.js";
import {
  extractMonthYear,
  formatINR,
  normalizeMonth
} from "../utils/format.js";
import {
  buildSuggestionList,
  normalizeName,
  pickBestMatch
} from "../utils/matching.js";

const monthOrder =
  "FIELD(month,'January','February','March','April','May','June','July','August','September','October','November','December')";
const monthIndex = new Map([
  ["January", 0],
  ["February", 1],
  ["March", 2],
  ["April", 3],
  ["May", 4],
  ["June", 5],
  ["July", 6],
  ["August", 7],
  ["September", 8],
  ["October", 9],
  ["November", 10],
  ["December", 11]
]);

const stopWords = new Set([
  "the",
  "and",
  "for",
  "of",
  "to",
  "in",
  "on",
  "please",
  "provide",
  "total",
  "amount",
  "pieces",
  "data",
  "sales",
  "report",
  "overall",
  "all",
  "years",
  "yearly"
]);

const monthTokens = new Set([
  "january",
  "february",
  "march",
  "april",
  "may",
  "june",
  "july",
  "august",
  "september",
  "october",
  "november",
  "december"
]);

const tokenizeQuestion = (questionLower) =>
  questionLower
    .replace(/[^a-z0-9\s]/g, " ")
    .split(/\s+/)
    .filter(
      (token) =>
        token.length >= 3 &&
        !stopWords.has(token) &&
        !monthTokens.has(token) &&
        !/^\d{4}$/.test(token)
    );

const isPlaceholderKey = (key) =>
  !key || key.toLowerCase().includes("yourkey");

const buildTrendNote = (rows, label) => {
  if (!rows || rows.length < 2) {
    return null;
  }
  const sorted = [...rows].sort((a, b) => {
    const yearA = Number(a.year);
    const yearB = Number(b.year);
    if (yearA !== yearB) {
      return yearA - yearB;
    }
    const monthA = monthIndex.get(a.month) ?? 0;
    const monthB = monthIndex.get(b.month) ?? 0;
    return monthA - monthB;
  });
  const last = sorted[sorted.length - 1];
  const prev = sorted[sorted.length - 2];
  const lastAmount = Number(last.total_amount || 0);
  const prevAmount = Number(prev.total_amount || 0);
  if (prevAmount === 0 && lastAmount === 0) {
    return null;
  }
  const direction =
    lastAmount > prevAmount ? "increased" : lastAmount < prevAmount ? "decreased" : "stayed flat";
  return `${label} ${direction} from ${formatINR(prevAmount)} to ${formatINR(
    lastAmount
  )}.`;
};

const buildForecastNote = (rows, label) => {
  if (!rows || rows.length < 2) {
    return null;
  }
  const sorted = [...rows].sort((a, b) => {
    const yearA = Number(a.year);
    const yearB = Number(b.year);
    if (yearA !== yearB) {
      return yearA - yearB;
    }
    const monthA = monthIndex.get(a.month) ?? 0;
    const monthB = monthIndex.get(b.month) ?? 0;
    return monthA - monthB;
  });
  const last = sorted[sorted.length - 1];
  const prev = sorted[sorted.length - 2];
  const lastAmount = Number(last.total_amount || 0);
  const prevAmount = Number(prev.total_amount || 0);
  const delta = lastAmount - prevAmount;
  const forecast = Math.max(0, lastAmount + delta);
  return `${label} forecast (simple): ${formatINR(forecast)} based on the latest change.`;
};

export const buildChatResponse = async ({
  pool,
  openai,
  env,
  question,
  month,
  year,
  requestedBy,
  selectedCustomer
}) => {
  const extracted = extractMonthYear(question);
  const selectedMonth = normalizeMonth(month) || extracted.month;
  const selectedYear = year ? Number(year) : extracted.year;
  const allowAllYears = /all years|overall|entire year|full year|yearly|all data/i.test(
    question
  );

  if (isPlaceholderKey(env.OPENAI_API_KEY)) {
    return {
      answer: "OpenAI API key is missing or invalid. Please update server/.env."
    };
  }

  const [names] = await pool.query(
    "SELECT DISTINCT customer_name, process_name FROM business_data"
  );
  const customerNames = names.map((row) => row.customer_name).filter(Boolean);
  const processNames = names.map((row) => row.process_name).filter(Boolean);

  const questionLower = question.toLowerCase();
  const normalizedQuestion = normalizeName(questionLower);
  const tokens = tokenizeQuestion(questionLower);

  const normalizedQuestionTrimmed = questionLower.trim();
  const normalizedQuestionKey = normalizeName(normalizedQuestionTrimmed);

  if (!selectedCustomer && tokens.length) {
    const likeParts = tokens.map(() => "customer_name LIKE ?");
    const likeParams = tokens.map((token) => `%${token}%`);
    const [candidateRows] = await pool.query(
      `SELECT DISTINCT customer_name FROM business_data WHERE ${likeParts.join(" OR ")} LIMIT 5`,
      likeParams
    );
    const dbCandidates = candidateRows.map((row) => row.customer_name).filter(Boolean);
    if (dbCandidates.length > 1) {
      return {
        answer: "Multiple similar customers found. Please select one:",
        suggestions: dbCandidates
      };
    }
  }

  const exactCustomerMatch =
    selectedCustomer ||
    customerNames.find(
      (name) => name.toLowerCase().trim() === normalizedQuestionTrimmed
    ) ||
    customerNames.find((name) => normalizeName(name) === normalizedQuestionKey) ||
    customerNames.find((name) =>
      normalizedQuestion.includes(normalizeName(name))
    );

  const matchedCustomer =
    exactCustomerMatch ||
    pickBestMatch(customerNames, tokens, normalizedQuestion);
  const matchedProcess = pickBestMatch(processNames, tokens, normalizedQuestion);
  if (!exactCustomerMatch) {
    const customerCandidates = customerNames.filter((name) => {
      const normalizedName = normalizeName(name);
      if (normalizedName.includes(normalizedQuestion)) {
        return true;
      }
      return tokens.some((token) => normalizedName.includes(token));
    });
    if (!matchedCustomer && customerCandidates.length > 1) {
      const suggestions = customerCandidates.slice(0, 5);
      return {
        answer: "Multiple similar customers found. Please select one:",
        suggestions
      };
    }
  }

  let fuzzyCustomer = null;
  let fuzzyProcess = null;
  if (!matchedCustomer && !matchedProcess) {
    const keyword = tokens.sort((a, b) => b.length - a.length)[0];
    if (keyword && keyword.length >= 5) {
      const likeTerm = `%${keyword}%`;
      const [customerRows] = await pool.query(
        "SELECT customer_name FROM business_data WHERE customer_name LIKE ? LIMIT 1",
        [likeTerm]
      );
      const [processRows] = await pool.query(
        "SELECT process_name FROM business_data WHERE process_name LIKE ? LIMIT 1",
        [likeTerm]
      );
      fuzzyCustomer = customerRows[0]?.customer_name || null;
      fuzzyProcess = processRows[0]?.process_name || null;
    }
  }

  const params = [];
  const whereParts = [];

  if (selectedYear) {
    whereParts.push("year = ?");
    params.push(selectedYear);
  }

  if (selectedMonth) {
    whereParts.push("month = ?");
    params.push(selectedMonth);
  }

  if (matchedCustomer || fuzzyCustomer) {
    whereParts.push("customer_name = ?");
    params.push(matchedCustomer || fuzzyCustomer);
  }

  if (matchedProcess || fuzzyProcess) {
    whereParts.push("process_name = ?");
    params.push(matchedProcess || fuzzyProcess);
  }

  if (!matchedCustomer && !fuzzyCustomer && !matchedProcess && !fuzzyProcess && tokens.length) {
    const likeParts = tokens.map(
      () => "(customer_name LIKE ? OR process_name LIKE ?)"
    );
    whereParts.push(`(${likeParts.join(" OR ")})`);
    tokens.forEach((token) => {
      const likeTerm = `%${token}%`;
      params.push(likeTerm, likeTerm);
    });
  }

  if (!whereParts.length) {
    if (allowAllYears) {
      whereParts.push("1=1");
    } else {
      const suggestions = buildSuggestionList(customerNames, tokens);
      return {
        answer:
          "Please specify a month/year or mention a customer/process so I can filter the data.",
        suggestions
      };
    }
  }

  if (!matchedCustomer && !fuzzyCustomer && suggestions.length > 1) {
    const topMatches = suggestions.slice(0, 3);
    const summaries = [];
    for (const name of topMatches) {
      const summaryParams = [];
      const summaryWhere = ["customer_name = ?"];
      summaryParams.push(name);
      if (selectedYear) {
        summaryWhere.push("year = ?");
        summaryParams.push(selectedYear);
      }
      if (selectedMonth) {
        summaryWhere.push("month = ?");
        summaryParams.push(selectedMonth);
      }
      const [summaryRows] = await pool.query(
        `SELECT SUM(total_pieces) AS total_pieces, SUM(total_amount) AS total_amount
         FROM business_data
         WHERE ${summaryWhere.join(" AND ")}`,
        summaryParams
      );
      const totalPieces = Number(summaryRows[0]?.total_pieces || 0);
      const totalAmount = Number(summaryRows[0]?.total_amount || 0);
      summaries.push({
        name,
        totalPieces,
        totalAmount
      });
    }
    const lines = summaries.map(
      (row) =>
        `${row.name} | Pieces: ${row.totalPieces} | Amount: ${formatINR(row.totalAmount)}`
    );
    return {
      answer: `Multiple similar customers found. Please choose one:\n${lines.join("\n")}`,
      suggestions: topMatches
    };
  }

  const query =
    "SELECT month, year, customer_name, process_name, total_pieces, total_amount FROM business_data" +
    ` WHERE ${whereParts.join(" AND ")}`;

  const [rows] = await pool.query(query, params);

  if ((matchedCustomer || fuzzyCustomer) && !selectedMonth && !selectedYear) {
    const customerName = matchedCustomer || fuzzyCustomer;
    const [summaryRows] = await pool.query(
      `SELECT year, month, process_name,
              SUM(total_pieces) AS total_pieces,
              SUM(total_amount) AS total_amount
       FROM business_data
       WHERE customer_name = ?
       GROUP BY year, month, process_name
       ORDER BY year ASC, ${monthOrder} ASC, process_name ASC`,
      [customerName]
    );

    if (!summaryRows.length) {
      return {
        answer: `The requested information is not available for ${customerName}.`,
        suggestions: buildSuggestionList(customerNames, tokens)
      };
    }

    const lines = summaryRows.map((row) => {
      const amount = formatINR(Number(row.total_amount || 0));
      return `${row.month} ${row.year} | ${row.process_name} | Pieces: ${row.total_pieces} | Amount: ${amount}`;
    });
    const totals = summaryRows.reduce(
      (acc, row) => {
        acc.totalPieces += Number(row.total_pieces || 0);
        acc.totalAmount += Number(row.total_amount || 0);
        return acc;
      },
      { totalPieces: 0, totalAmount: 0 }
    );
    const totalLine = `Total Pieces: ${totals.totalPieces} | Total Amount: ${formatINR(
      totals.totalAmount
    )}`;

    const trendNote = buildTrendNote(
      summaryRows.map((row) => ({
        year: row.year,
        month: row.month,
        total_amount: row.total_amount
      })),
      "Total amount"
    );
    const forecastNote = buildForecastNote(
      summaryRows.map((row) => ({
        year: row.year,
        month: row.month,
        total_amount: row.total_amount
      })),
      "Total amount"
    );

    return {
      answer: `Customer Name: ${customerName}\n\n${lines.join("\n")}\n\n${totalLine}${
        trendNote ? `\nTrend: ${trendNote}` : ""
      }${forecastNote ? `\nForecast: ${forecastNote}` : ""}`
    };
  }

  if (!rows.length) {
    const filterLabel = [selectedMonth ? selectedMonth : null, selectedYear ? selectedYear : null]
      .filter(Boolean)
      .join(" ");
    const targetLabel =
      matchedCustomer ||
      fuzzyCustomer ||
      matchedProcess ||
      fuzzyProcess ||
      (tokens.length ? tokens.join(" ") : null);
    const suggestions = targetLabel
      ? []
      : buildSuggestionList(customerNames, tokens);

    if (targetLabel && filterLabel) {
      return {
        answer: `The requested information is not available for ${targetLabel} in ${filterLabel}.`,
        suggestions
      };
    }

    if (targetLabel && !filterLabel) {
      return {
        answer: `The requested information is not available for ${targetLabel}.`,
        suggestions
      };
    }

    if (!selectedYear && !selectedMonth) {
      return {
        answer:
          "The requested information is not available for the selected customer or process.",
        suggestions
      };
    }

    return {
      answer: selectedYear && !selectedMonth
        ? `The requested information is not available for ${selectedYear}.`
        : "The requested information is not available for the selected month and year.",
      suggestions
    };
  }

  let monthlySummary = [];
  let yearlySummary = [];
  let customerMonthlySummary = [];

  if (selectedYear && !selectedMonth) {
    const [summaryRows] = await pool.query(
      `SELECT month, SUM(total_pieces) AS total_pieces, SUM(total_amount) AS total_amount
       FROM business_data
       WHERE year = ?
       GROUP BY month`,
      [selectedYear]
    );
    monthlySummary = summaryRows.map((row) => ({
      Month: row.month,
      Year: selectedYear,
      "Total Pieces": Number(row.total_pieces || 0),
      "Total Amount": formatINR(Number(row.total_amount || 0)),
      "Total Amount (numeric)": Number(row.total_amount || 0)
    }));
  }

  if (selectedMonth && !selectedYear) {
    const [summaryRows] = await pool.query(
      `SELECT year, SUM(total_pieces) AS total_pieces, SUM(total_amount) AS total_amount
       FROM business_data
       WHERE month = ?
       GROUP BY year
       ORDER BY year ASC`,
      [selectedMonth]
    );
    yearlySummary = summaryRows.map((row) => ({
      Month: selectedMonth,
      Year: row.year,
      "Total Pieces": Number(row.total_pieces || 0),
      "Total Amount": formatINR(Number(row.total_amount || 0)),
      "Total Amount (numeric)": Number(row.total_amount || 0)
    }));
  }

  if ((matchedCustomer || fuzzyCustomer) && !selectedMonth && !selectedYear) {
    const customerName = matchedCustomer || fuzzyCustomer;
    const [summaryRows] = await pool.query(
      `SELECT year, month, SUM(total_pieces) AS total_pieces, SUM(total_amount) AS total_amount
       FROM business_data
       WHERE customer_name = ?
       GROUP BY year, month
       ORDER BY year ASC, ${monthOrder} ASC`,
      [customerName]
    );
    customerMonthlySummary = summaryRows.map((row) => ({
      Month: row.month,
      Year: row.year,
      "Customer Name": customerName,
      "Total Pieces": Number(row.total_pieces || 0),
      "Total Amount": formatINR(Number(row.total_amount || 0)),
      "Total Amount (numeric)": Number(row.total_amount || 0)
    }));
  }

  const dataContext = rows.map((row) => ({
    Month: row.month,
    Year: row.year,
    "Customer Name": row.customer_name,
    "Process Name": row.process_name,
    "Total Pieces": row.total_pieces,
    "Total Amount": formatINR(Number(row.total_amount)),
    "Total Amount (numeric)": Number(row.total_amount)
  }));

  const trendNotes = [];
  if (monthlySummary.length) {
    const note = buildTrendNote(
      monthlySummary.map((row) => ({
        year: row.Year,
        month: row.Month,
        total_amount: row["Total Amount (numeric)"]
      })),
      "Total amount"
    );
    if (note) trendNotes.push(note);
    const forecast = buildForecastNote(
      monthlySummary.map((row) => ({
        year: row.Year,
        month: row.Month,
        total_amount: row["Total Amount (numeric)"]
      })),
      "Total amount"
    );
    if (forecast) trendNotes.push(forecast);
  }
  if (yearlySummary.length) {
    const note = buildTrendNote(
      yearlySummary.map((row) => ({
        year: row.Year,
        month: row.Month,
        total_amount: row["Total Amount (numeric)"]
      })),
      "Total amount"
    );
    if (note) trendNotes.push(note);
    const forecast = buildForecastNote(
      yearlySummary.map((row) => ({
        year: row.Year,
        month: row.Month,
        total_amount: row["Total Amount (numeric)"]
      })),
      "Total amount"
    );
    if (forecast) trendNotes.push(forecast);
  }

  const completion = await openai.chat.completions.create({
    model: env.OPENAI_MODEL,
    messages: [
      { role: "system", content: SYSTEM_PROMPT },
      {
        role: "user",
        content: `Question: ${question}\nRequester: ${requestedBy || "Unknown"}\nFilters: ${
          selectedMonth && selectedYear
            ? `${selectedMonth} ${selectedYear}`
            : selectedMonth
              ? `${selectedMonth} (all years)`
              : selectedYear
                ? `Year ${selectedYear}`
                : "None"
        }\nData (JSON): ${JSON.stringify(dataContext, null, 2)}${
          monthlySummary.length
            ? `\nMonthly Summary (JSON): ${JSON.stringify(monthlySummary, null, 2)}`
            : ""
        }${
          yearlySummary.length
            ? `\nYearly Summary (JSON): ${JSON.stringify(yearlySummary, null, 2)}`
            : ""
        }${
          customerMonthlySummary.length
            ? `\nCustomer Monthly Summary (JSON): ${JSON.stringify(
                customerMonthlySummary,
                null,
                2
              )}`
            : ""
        }${trendNotes.length ? `\nTrend Notes: ${trendNotes.join(" ")}` : ""}`
      }
    ],
    temperature: 0.2
  });

  const answer = completion.choices?.[0]?.message?.content?.trim();
  return {
    answer:
      answer ||
      "I could not generate a response. Please adjust the filters and try again."
  };
};

export const checkOpenAiHealth = async (openai) => {
  await openai.models.list();
};
