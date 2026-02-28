import bcrypt from "bcryptjs";

export const login = async (pool, { name, role, password }) => {
  const username = name.trim();
  const roleLower = (String(role || "").trim()).toLowerCase();

  const [rows] = await pool.query(
    "SELECT id, username, role, password FROM users WHERE username = ? AND role = ?",
    [username, roleLower]
  );

  if (!rows.length) {
    return null;
  }

  const storedHash = String(rows[0].password);
  const isValid = await bcrypt.compare(password, storedHash);
  if (!isValid) {
    return null;
  }

  return {
    name: rows[0].username,
    role: rows[0].role
  };
};
