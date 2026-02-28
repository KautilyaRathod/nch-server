import { Router } from "express";
import { dataHandler } from "../controllers/dataController.js";

const router = Router();

router.get("/data", dataHandler);

export default router;
