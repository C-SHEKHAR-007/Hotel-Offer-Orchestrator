import { getSupplierBHotels } from "../../data/supplierB.data";
import { SupplierResponse } from "../../types";
import logger from "../../utils/logger";

// Fetch hotels from Supplier B (mocked)
export async function fetchFromSupplierB(city: string): Promise<SupplierResponse> {
	logger.info("Fetching hotels from Supplier B", { city });

	try {
		// simulate network latency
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
