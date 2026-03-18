import { Router, Request, Response } from "express";
import { getSupplierAHotels } from "../../data/supplierA.data";
import { getSupplierBHotels } from "../../data/supplierB.data";
import logger from "../../utils/logger";
import { SupplierHotel } from "../../types";

const router = Router();

/**
 * Mock Supplier A endpoint
 * GET /supplierA/hotels?city=xxx
 */
router.get("/supplierA/hotels", async (req: Request, res: Response) => {
	const city = req.query.city as string;

	if (!city) {
		return res.status(400).json({
			error: "City parameter is required",
		});
	}

	logger.debug("Supplier A request", { city });

	// Simulate network delay (50-150ms)
	await new Promise((resolve) => setTimeout(resolve, 50 + Math.random() * 100));

	const hotels: SupplierHotel[] = getSupplierAHotels(city);

	logger.debug("Supplier A response", { city, count: hotels.length });

	return res.json(hotels);
});

/**
 * Mock Supplier B endpoint
 * GET /supplierB/hotels?city=xxx
 */
router.get("/supplierB/hotels", async (req: Request, res: Response) => {
	const city = req.query.city as string;

	if (!city) {
		return res.status(400).json({
			error: "City parameter is required",
		});
	}

	logger.debug("Supplier B request", { city });

	// Simulate network delay (50-150ms)
	await new Promise((resolve) => setTimeout(resolve, 50 + Math.random() * 100));

	const hotels: SupplierHotel[] = getSupplierBHotels(city);

	logger.debug("Supplier B response", { city, count: hotels.length });

	return res.json(hotels);
});

export default router;
