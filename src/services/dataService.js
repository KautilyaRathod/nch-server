import { normalizeMonth } from "../utils/format.js";

const monthOrder =
  "FIELD(month,'January','February','March','April','May','June','July','August','September','October','November','December')";

export const getData = async (pool, { month, year, search, page, pageSize }) => {
  const normalizedMonth = normalizeMonth(month);
  const normalizedYear = year ? Number(year) : null;
  const safePage = Number.isFinite(page) && page > 0 ? page : 1;
  const safePageSize =
    Number.isFinite(pageSize) && pageSize > 0 && pageSize <= 100 ? pageSize : 20;
  const offset = (safePage - 1) * safePageSize;

  const params = [];
  const whereParts = [];

  if (normalizedYear) {
    whereParts.push("year = ?");
    params.push(normalizedYear);
  }

  if (normalizedMonth) {
    whereParts.push("month = ?");
    params.push(normalizedMonth);
  }

  if (search) {
    whereParts.push(
      "(customer_name LIKE ? OR process_name LIKE ? OR month LIKE ? OR CAST(year AS CHAR) LIKE ? OR CAST(total_pieces AS CHAR) LIKE ? OR CAST(total_amount AS CHAR) LIKE ?)"
    );
    const likeTerm = `%${search}%`;
    params.push(likeTerm, likeTerm, likeTerm, likeTerm, likeTerm, likeTerm);
  }

  const whereClause = whereParts.length ? ` WHERE ${whereParts.join(" AND ")}` : "";

  const countQuery = `SELECT COUNT(*) as total FROM business_data${whereClause}`;
  const [countRows] = await pool.query(countQuery, params);
  const total = countRows[0]?.total || 0;

  const totalsQuery = `SELECT SUM(total_pieces) as totalPieces, SUM(total_amount) as totalAmount FROM business_data${whereClause}`;
  const [totalsRows] = await pool.query(totalsQuery, params);
  const totals = totalsRows[0] || { totalPieces: 0, totalAmount: 0 };

  const dataQuery =
    "SELECT id, month, year, customer_name, process_name, total_pieces, total_amount FROM business_data" +
    whereClause +
    ` ORDER BY year DESC, ${monthOrder} DESC, customer_name ASC LIMIT ? OFFSET ?`;
  const dataParams = [...params, safePageSize, offset];
  const [rows] = await pool.query(dataQuery, dataParams);

  return {
    rows,
    totals: {
      totalPieces: Number(totals.totalPieces || 0),
      totalAmount: Number(totals.totalAmount || 0)
    },
    pagination: {
      total,
      page: safePage,
      pageSize: safePageSize
    }
  };
};
