import { Router, Request, Response } from "express";
import { v4 as uuidv4 } from "uuid";
import { getTemporalClient } from "../../services/temporal.service";
import { getHotelsFromRedis } from "../../services/redis.service";
import { hotelAggregationWorkflow } from "../../temporal/workflows/hotelAggregation.workflow";
import config from "../../config";
import logger from "../../utils/logger";
import { HotelQueryParams, ApiResponse, AggregatedHotel } from "../../types";

const router = Router();

/**
 * GET /api/hotels
 *
 * Query Parameters:
 * - city (required): City name to search hotels
 * - minPrice (optional): Minimum price filter
 * - maxPrice (optional): Maximum price filter
 */
router.get("/", async (req: Request<{}, {}, {}, HotelQueryParams>, res: Response) => {
	const { city, minPrice, maxPrice } = req.query;

	// Validate required parameter
	if (!city) {
		const response: ApiResponse<null> = {
			success: false,
			error: {
				code: "MISSING_CITY",
				message: "Query parameter 'city' is required",
			},
		};
		return res.status(400).json(response);
	}

	const normalizedCity = city.toLowerCase().trim();
	const parsedMinPrice = minPrice ? parseFloat(minPrice) : undefined;
	const parsedMaxPrice = maxPrice ? parseFloat(maxPrice) : undefined;

	// Validate price parameters
	if (minPrice && isNaN(parsedMinPrice!)) {
		const response: ApiResponse<null> = {
			success: false,
			error: {
				code: "INVALID_MIN_PRICE",
				message: "minPrice must be a valid number",
			},
		};
		return res.status(400).json(response);
	}

	if (maxPrice && isNaN(parsedMaxPrice!)) {
		const response: ApiResponse<null> = {
			success: false,
			error: {
				code: "INVALID_MAX_PRICE",
				message: "maxPrice must be a valid number",
			},
		};
		return res.status(400).json(response);
	}

	if (parsedMinPrice && parsedMaxPrice && parsedMinPrice > parsedMaxPrice) {
		const response: ApiResponse<null> = {
			success: false,
			error: {
				code: "INVALID_PRICE_RANGE",
				message: "minPrice cannot be greater than maxPrice",
			},
		};
		return res.status(400).json(response);
	}

	logger.info("Hotel search request", {
		city: normalizedCity,
		minPrice: parsedMinPrice,
		maxPrice: parsedMaxPrice,
	});

	try {
		// Check if we have cached data in Redis (without price filter first)
		const cachedHotels = await getHotelsFromRedis(normalizedCity, parsedMinPrice, parsedMaxPrice);

		if (cachedHotels !== null) {
			logger.info("Returning cached results", {
				city: normalizedCity,
				count: cachedHotels.length,
			});

			const response: ApiResponse<AggregatedHotel[]> = {
				success: true,
				data: cachedHotels,
				meta: {
					city: normalizedCity,
					count: cachedHotels.length,
					cached: true,
					timestamp: new Date().toISOString(),
				},
			};
			return res.json(response);
		}

		// No cached data, start workflow
		const client = getTemporalClient();
		const workflowId = `hotel-search-${normalizedCity}-${uuidv4()}`;

		logger.info("Starting hotel aggregation workflow", { workflowId, city: normalizedCity });

		// Start the workflow and wait for result
		const handle = await client.workflow.start(hotelAggregationWorkflow, {
			taskQueue: config.temporal.taskQueue,
			workflowId,
			args: [
				{
					city: normalizedCity,
					minPrice: parsedMinPrice,
					maxPrice: parsedMaxPrice,
				},
			],
		});

		// Wait for workflow to complete
		const hotels = await handle.result();

		logger.info("Workflow completed", {
			workflowId,
			city: normalizedCity,
			count: hotels.length,
		});

		const response: ApiResponse<AggregatedHotel[]> = {
			success: true,
			data: hotels,
			meta: {
				city: normalizedCity,
				count: hotels.length,
				cached: false,
				timestamp: new Date().toISOString(),
			},
		};
		return res.json(response);
	} catch (error) {
		const errorMessage = error instanceof Error ? error.message : "Unknown error";
		logger.error("Failed to process hotel search", {
			city: normalizedCity,
			error: errorMessage,
		});

		const response: ApiResponse<null> = {
			success: false,
			error: {
				code: "INTERNAL_ERROR",
				message: "Failed to process hotel search request",
			},
		};
		return res.status(500).json(response);
	}
});

export default router;
