import { Router } from "express";
import { chatHandler, openAiHealthHandler } from "../controllers/chatController.js";

const router = Router();

router.post("/chat", chatHandler);
router.get("/openai-health", openAiHealthHandler);

export default router;
