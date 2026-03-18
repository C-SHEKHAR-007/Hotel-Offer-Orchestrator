import { SupplierHotel, AggregatedHotel } from "../../types";
import logger from "../../utils/logger";

// Dedupe hotels by name and keep the cheaper one
export async function deduplicateHotels(
	hotelsA: SupplierHotel[],
	hotelsB: SupplierHotel[],
): Promise<AggregatedHotel[]> {
	logger.info("Deduplicating hotels", {
		supplierACount: hotelsA.length,
		supplierBCount: hotelsB.length,
	});

	const hotelMap = new Map<string, AggregatedHotel>();

	// Process Supplier A hotels
	for (const hotel of hotelsA) {
		const key = hotel.name.toLowerCase().trim();
		hotelMap.set(key, {
			name: hotel.name,
			price: hotel.price,
			supplier: "Supplier A",
			commissionPct: hotel.commissionPct,
		});
	}

	// Process Supplier B hotels - replace if cheaper
	for (const hotel of hotelsB) {
		const key = hotel.name.toLowerCase().trim();
		const existing = hotelMap.get(key);

		if (!existing || hotel.price < existing.price) {
			hotelMap.set(key, {
				name: hotel.name,
				price: hotel.price,
				supplier: "Supplier B",
				commissionPct: hotel.commissionPct,
			});

			if (existing) {
				logger.debug("Replaced hotel with cheaper option", {
					hotelName: hotel.name,
					oldPrice: existing.price,
					newPrice: hotel.price,
					oldSupplier: existing.supplier,
					newSupplier: "Supplier B",
				});
			}
		}
	}

	const result = Array.from(hotelMap.values());

	// Sort by price ascending
	result.sort((a, b) => a.price - b.price);

	logger.info("Deduplication complete", {
		inputCount: hotelsA.length + hotelsB.length,
		outputCount: result.length,
		duplicatesRemoved: hotelsA.length + hotelsB.length - result.length,
	});

	return result;
}
