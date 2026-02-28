import { Router } from "express";
import multer from "multer";
import {
  uploadCsvHandler,
  uploadJsonHandler
} from "../controllers/uploadController.js";

const router = Router();
const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 5 * 1024 * 1024 }
});

router.post("/upload", uploadJsonHandler);
router.post("/upload-csv", upload.single("file"), uploadCsvHandler);

export default router;
