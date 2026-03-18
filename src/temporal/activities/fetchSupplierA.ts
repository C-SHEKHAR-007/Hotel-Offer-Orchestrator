import { getSupplierAHotels } from "../../data/supplierA.data";
import { SupplierResponse } from "../../types";
import logger from "../../utils/logger";

// Fetch hotels from Supplier A (mocked)
export async function fetchFromSupplierA(city: string): Promise<SupplierResponse> {
	logger.info("Fetching hotels from Supplier A", { city });

	try {
		// simulate network latency
		await new Promise((resolve) => setTimeout(resolve, 100 + Math.random() * 200));

		const hotels = getSupplierAHotels(city);

		logger.debug("Supplier A response", { city, hotelCount: hotels.length });

		return {
			supplier: "Supplier A",
			hotels,
			success: true,
		};
	} catch (error) {
		const errorMessage = error instanceof Error ? error.message : "Unknown error";
		logger.error("Failed to fetch from Supplier A", { city, error: errorMessage });

		return {
			supplier: "Supplier A",
			hotels: [],
			success: false,
			error: errorMessage,
		};
	}
}
