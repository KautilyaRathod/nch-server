import { createPool } from "../../db.js";
import { env } from "./env.js";

export const pool = createPool({
  host: env.MYSQL_HOST,
  user: env.MYSQL_USER,
  password: env.MYSQL_PASSWORD,
  database: env.MYSQL_DATABASE,
  port: Number(env.MYSQL_PORT)
});
