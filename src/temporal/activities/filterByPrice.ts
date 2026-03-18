import { AggregatedHotel } from "../../types";
import { getHotelsFromRedis } from "../../services/redis.service";
import logger from "../../utils/logger";

/**
 * Activity to filter hotels by price range from Redis
 * Uses Redis ZRANGEBYSCORE for efficient range queries
 */
export async function filterByPriceRange(
	city: string,
	minPrice?: number,
	maxPrice?: number,
): Promise<AggregatedHotel[]> {
	logger.info("Filtering hotels by price range", { city, minPrice, maxPrice });

	try {
		const hotels = await getHotelsFromRedis(city, minPrice, maxPrice);

		if (hotels === null) {
			logger.warn("No cached data found for city", { city });
			return [];
		}

		logger.info("Filtered hotels retrieved", {
			city,
			minPrice,
			maxPrice,
			count: hotels.length,
		});

		return hotels;
	} catch (error) {
		const errorMessage = error instanceof Error ? error.message : "Unknown error";
		logger.error("Failed to filter hotels from Redis", {
			city,
			minPrice,
			maxPrice,
			error: errorMessage,
		});
		throw error;
	}
}
