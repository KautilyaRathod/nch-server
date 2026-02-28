import { pool } from "../config/db.js";
import { getData } from "../services/dataService.js";

export const dataHandler = async (req, res) => {
  try {
    const result = await getData(pool, {
      month: req.query.month,
      year: req.query.year,
      search: req.query.q ? req.query.q.toString().trim() : "",
      page: req.query.page ? Number(req.query.page) : 1,
      pageSize: req.query.pageSize ? Number(req.query.pageSize) : 20
    });
    res.json({
      data: result.rows,
      totals: result.totals,
      pagination: result.pagination
    });
  } catch (error) {
    res.status(500).json({ message: "Unable to fetch data" });
  }
};
