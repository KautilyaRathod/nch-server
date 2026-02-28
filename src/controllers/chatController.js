import { env } from "../config/env.js";
import { openai } from "../config/openai.js";
import { pool } from "../config/db.js";
import { buildChatResponse, checkOpenAiHealth } from "../services/chatService.js";

export const chatHandler = async (req, res) => {
  const { question, month, year, requestedBy, selectedCustomer } = req.body || {};
  if (!question) {
    return res.status(400).json({ answer: "Invalid request." });
  }

  try {
    const result = await buildChatResponse({
      pool,
      openai,
      env,
      question,
      month,
      year,
      requestedBy,
      selectedCustomer
    });
    res.json(result);
  } catch (error) {
    console.error("Chat error:", error);
    res.status(500).json({
      answer: "We ran into an issue reaching the AI service. Please try again.",
      debug:
        req.query.debug === "1"
          ? {
              message: error?.message,
              name: error?.name,
              status: error?.status,
              type: error?.type,
              code: error?.code
            }
          : undefined
    });
  }
};

export const openAiHealthHandler = async (_req, res) => {
  try {
    await checkOpenAiHealth(openai);
    res.json({ status: "ok" });
  } catch (error) {
    res.status(500).json({
      status: "error",
      message: error?.message || "OpenAI connection failed"
    });
  }
};
