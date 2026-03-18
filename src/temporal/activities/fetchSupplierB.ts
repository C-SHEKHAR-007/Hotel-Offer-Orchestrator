import { getSupplierBHotels } from "../../data/supplierB.data";
import { SupplierResponse } from "../../types";
import logger from "../../utils/logger";

/**
 * Activity to fetch hotels from Supplier B
 * In a real implementation, this would make an HTTP call to the supplier API
 */
export async function fetchFromSupplierB(city: string): Promise<SupplierResponse> {
	logger.info("Fetching hotels from Supplier B", { city });

	try {
		// Simulate network delay (100-300ms)
		await new Promise((resolve) => setTimeout(resolve, 100 + Math.random() * 200));

		const hotels = getSupplierBHotels(city);

		logger.debug("Supplier B response", { city, hotelCount: hotels.length });

		return {
			supplier: "Supplier B",
			hotels,
			success: true,
		};
	} catch (error) {
		const errorMessage = error instanceof Error ? error.message : "Unknown error";
		logger.error("Failed to fetch from Supplier B", { city, error: errorMessage });

		return {
			supplier: "Supplier B",
			hotels: [],
			success: false,
			error: errorMessage,
		};
	}
}
