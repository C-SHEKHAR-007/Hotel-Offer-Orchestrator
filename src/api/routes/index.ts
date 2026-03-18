import { Router } from "express";
import hotelsRouter from "./hotels";
import healthRouter from "./health";
import suppliersRouter from "./suppliers";

const router = Router();

// Main API routes
router.use("/api/hotels", hotelsRouter);
router.use("/health", healthRouter);

// Mock supplier routes
router.use("/", suppliersRouter);

export default router;
