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

	const diffPerCalc = (maxOne: number, smallerOne: number): number => {
		return (maxOne - smallerOne) / smallerOne;
	};

	const hotelObjCreator = (hotel: SupplierHotel, supplier: string): AggregatedHotel => {
		return {
			name: hotel.name,
			price: hotel.price,
			supplier: supplier,
			commissionPct: hotel.commissionPct,
		};
	};

	// Process Supplier B hotels - prefer higher commission if price difference <= 10%, else cheaper
	for (const hotel of hotelsB) {
		const key = hotel.name.toLowerCase().trim();
		const existing = hotelMap.get(key);

		if (!existing) {
			hotelMap.set(key, hotelObjCreator(hotel, "Supplier B"));
		} else {
			const priceDiffPct = diffPerCalc(
				Math.max(existing.price, hotel.price),
				Math.min(existing.price, hotel.price)
			);

			if (priceDiffPct <= 0.1) {
				// Price difference is 10% or less - choose based on higher commission
				if (hotel.commissionPct > existing.commissionPct) {
					hotelMap.set(key, hotelObjCreator(hotel, "Supplier B"));
				}
			} else {
				// Price difference is more than 10% - choose the cheaper one
				if (hotel.price < existing.price) {
					hotelMap.set(key, hotelObjCreator(hotel, "Supplier B"));
				}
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
