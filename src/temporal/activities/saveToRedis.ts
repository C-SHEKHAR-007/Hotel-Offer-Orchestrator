import { AggregatedHotel } from "../../types";
import { saveHotelsToRedis } from "../../services/redis.service";
import logger from "../../utils/logger";

/**
 * Activity to save deduplicated hotels to Redis
 * Uses Redis Sorted Set with price as score for efficient range queries
 */
export async function saveToRedis(city: string, hotels: AggregatedHotel[]): Promise<void> {
	logger.info("Saving hotels to Redis", { city, count: hotels.length });

	try {
		await saveHotelsToRedis(city, hotels);
		logger.info("Hotels saved to Redis successfully", { city, count: hotels.length });
	} catch (error) {
		const errorMessage = error instanceof Error ? error.message : "Unknown error";
		logger.error("Failed to save hotels to Redis", { city, error: errorMessage });
		throw error;
	}
}
