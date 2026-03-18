import { createClient, RedisClientType } from "redis";
import config from "../config";
import logger from "../utils/logger";
import { AggregatedHotel } from "../types";

let redisClient: RedisClientType | null = null;

// Initialize Redis client
export async function initRedis(): Promise<RedisClientType> {
	if (redisClient) {
		return redisClient;
	}

	redisClient = createClient({
		socket: {
			host: config.redis.host,
			port: config.redis.port,
			reconnectStrategy: (retries: number) => {
				if (retries > 10) {
					logger.error("Redis max retries reached");
					return new Error("Redis max retries reached");
				}
				return Math.min(retries * 100, 3000);
			},
		},
	});

	redisClient.on("error", (err: Error) => {
		logger.error("Redis Client Error", { error: err.message });
	});

	redisClient.on("connect", () => {
		logger.info("Redis client connected");
	});

	redisClient.on("ready", () => {
		logger.info("Redis client ready");
	});

	await redisClient.connect();
	return redisClient;
}

// Get Redis client instance
export function getRedisClient(): RedisClientType {
	if (!redisClient) {
		throw new Error("Redis client not initialized. Call initRedis() first.");
	}
	return redisClient;
}

// Close Redis connection
export async function closeRedis(): Promise<void> {
	if (redisClient) {
		await redisClient.quit();
		redisClient = null;
		logger.info("Redis connection closed");
	}
}

// Check Redis health
export async function checkRedisHealth(): Promise<boolean> {
	try {
		if (!redisClient) {
			return false;
		}
		const result = await redisClient.ping();
		return result === "PONG";
	} catch (error) {
		logger.error("Redis health check failed", { error });
		return false;
	}
}

// Generate cache key for hotels
export function getHotelCacheKey(city: string): string {
	return `hotels:${city.toLowerCase().trim()}`;
}

// Save hotels to Redis using Sorted Set (score = price for range queries)
export async function saveHotelsToRedis(city: string, hotels: AggregatedHotel[]): Promise<void> {
	const client = getRedisClient();
	const key = getHotelCacheKey(city);

	// Clear existing data for this city
	await client.del(key);

	if (hotels.length === 0) {
		return;
	}

	// Add hotels to sorted set with price as score
	const multi = client.multi();

	for (const hotel of hotels) {
		multi.zAdd(key, {
			score: hotel.price,
			value: JSON.stringify(hotel),
		});
	}

	// Set TTL
	multi.expire(key, config.redis.ttl);

	await multi.exec();
	logger.debug("Hotels saved to Redis", { city, count: hotels.length });
}

// Get hotels from Redis with optional price range filter
export async function getHotelsFromRedis(
	city: string,
	minPrice?: number,
	maxPrice?: number,
): Promise<AggregatedHotel[] | null> {
	const client = getRedisClient();
	const key = getHotelCacheKey(city);

	// Check if key exists
	const exists = await client.exists(key);
	if (!exists) {
		return null;
	}

	// Get hotels with price range filter
	const min = minPrice ?? 0;
	const max = maxPrice ?? "+inf";

	const results = await client.zRangeByScore(key, min, max);

	if (results.length === 0) {
		return [];
	}

	return results.map((json: string) => JSON.parse(json) as AggregatedHotel);
}

// Get all hotels from Redis (no price filter)
export async function getAllHotelsFromRedis(city: string): Promise<AggregatedHotel[] | null> {
	const client = getRedisClient();
	const key = getHotelCacheKey(city);

	// Check if key exists
	const exists = await client.exists(key);
	if (!exists) {
		return null;
	}

	const results = await client.zRange(key, 0, -1);

	if (results.length === 0) {
		return [];
	}

	return results.map((json: string) => JSON.parse(json) as AggregatedHotel);
}

// Clear cache for a specific city
export async function clearCityCache(city: string): Promise<void> {
	const client = getRedisClient();
	const key = getHotelCacheKey(city);
	await client.del(key);
	logger.debug("Cache cleared for city", { city });
}

// Clear all hotel caches
export async function clearAllHotelCaches(): Promise<void> {
	const client = getRedisClient();
	const keys = await client.keys("hotels:*");

	if (keys.length > 0) {
		await client.del(keys);
		logger.info("All hotel caches cleared", { count: keys.length });
	}
}

export default {
	initRedis,
	getRedisClient,
	closeRedis,
	checkRedisHealth,
	saveHotelsToRedis,
	getHotelsFromRedis,
	getAllHotelsFromRedis,
	clearCityCache,
	clearAllHotelCaches,
};
