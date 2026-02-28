import { login } from "../services/authService.js";
import { pool } from "../config/db.js";

export const loginHandler = async (req, res) => {
  const { name, role, password } = req.body;
  if (!name || !role || !password) {
    return res.status(400).json({ message: "Invalid login payload" });
  }

  try {
    const result = await login(pool, { name, role, password });
    if (!result) {
      console.warn("[auth] Login failed: invalid credentials for name=%s role=%s", (name || "").trim(), role);
      return res.status(401).json({ message: "Invalid credentials" });
    }
    res.json({ message: "Login successful", ...result });
  } catch (error) {
    console.error("[auth] Login error:", error.message);
    res.status(500).json({ message: "Login failed" });
  }
};
