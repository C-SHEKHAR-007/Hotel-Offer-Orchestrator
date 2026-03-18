import { proxyActivities, log } from "@temporalio/workflow";
import type { HotelSearchInput, AggregatedHotel, SupplierResponse } from "../../types";
import type * as activities from "../activities";

const { fetchFromSupplierA, fetchFromSupplierB, deduplicateHotels, saveToRedis, filterByPriceRange } = proxyActivities<
	typeof activities
>({
	startToCloseTimeout: "30s",
	retry: {
		initialInterval: "1s",
		backoffCoefficient: 2,
		maximumAttempts: 3,
		maximumInterval: "10s",
	},
});

// Main workflow - fetches from suppliers, dedupes, caches, and filters
export async function hotelAggregationWorkflow(input: HotelSearchInput): Promise<AggregatedHotel[]> {
	const { city, minPrice, maxPrice } = input;

	log.info("Starting hotel aggregation workflow", { city, minPrice, maxPrice });

	// fetch from both suppliers in parallel
	log.info("Fetching from suppliers in parallel");

	const [supplierAResult, supplierBResult] = await Promise.all([fetchFromSupplierA(city), fetchFromSupplierB(city)]);

	log.info("Supplier responses received", {
		supplierASuccess: supplierAResult.success,
		supplierACount: supplierAResult.hotels.length,
		supplierBSuccess: supplierBResult.success,
		supplierBCount: supplierBResult.hotels.length,
	});

	// Handle case where both suppliers failed
	if (!supplierAResult.success && !supplierBResult.success) {
		log.error("Both suppliers failed", {
			supplierAError: supplierAResult.error,
			supplierBError: supplierBResult.error,
		});
		throw new Error("Both suppliers failed to respond");
	}

	// dedupe and pick cheapest
	log.info("Deduplicating hotels");

	const deduplicatedHotels = await deduplicateHotels(supplierAResult.hotels, supplierBResult.hotels);

	log.info("Deduplication complete", { count: deduplicatedHotels.length });

	// cache in redis
	log.info("Saving to Redis");

	await saveToRedis(city, deduplicatedHotels);

	// apply price filter if needed
	if (minPrice !== undefined || maxPrice !== undefined) {
		log.info("Applying price filter", { minPrice, maxPrice });

		const filteredHotels = await filterByPriceRange(city, minPrice, maxPrice);

		log.info("Workflow complete with filtering", {
			totalCount: deduplicatedHotels.length,
			filteredCount: filteredHotels.length,
		});

		return filteredHotels;
	}

	log.info("Workflow complete", { count: deduplicatedHotels.length });

	return deduplicatedHotels;
}
