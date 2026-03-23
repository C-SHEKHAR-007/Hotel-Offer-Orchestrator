import { SupplierHotel } from "../types";

// Mock data for Supplier B
// Contains hotels in Delhi and Mumbai with some overlapping names with Supplier A
// Note: Prices differ from Supplier A for comparison
export const supplierBData: Record<string, SupplierHotel[]> = {
	delhi: [
		{
			hotelId: "b1",
			name: "Holtin",
			price: 6200, // Cheaper than Supplier A (6000)
			city: "delhi",
			commissionPct: 20,
		},
		{
			hotelId: "b2",
			name: "Radison",
			price: 6200, // More expensive than Supplier A (5900)
			city: "delhi",
			commissionPct: 18,
		},
		{
			hotelId: "b3",
			name: "Taj Palace",
			price: 12500, // More expensive than Supplier A (12000)
			city: "delhi",
			commissionPct: 14,
		},
		{
			hotelId: "b4",
			name: "Hyatt Regency",
			price: 7800,
			city: "delhi",
			commissionPct: 16,
		},
		{
			hotelId: "b5",
			name: "Sheraton",
			price: 6500,
			city: "delhi",
			commissionPct: 17,
		},
	],
	mumbai: [
		{
			hotelId: "b6",
			name: "Oberoi",
			price: 14500, // Cheaper than Supplier A (15000)
			city: "mumbai",
			commissionPct: 12,
		},
		{
			hotelId: "b7",
			name: "JW Marriott",
			price: 13000,
			city: "mumbai",
			commissionPct: 14,
		},
		{
			hotelId: "b8",
			name: "Four Seasons",
			price: 18000,
			city: "mumbai",
			commissionPct: 11,
		},
	],
	bangalore: [
		{
			hotelId: "b9",
			name: "JW Marriott",
			price: 9500, // Cheaper than Supplier A (10000)
			city: "bangalore",
			commissionPct: 13,
		},
		{
			hotelId: "b10",
			name: "Sheraton Grand",
			price: 8000,
			city: "bangalore",
			commissionPct: 15,
		},
	],
};

// Function to get hotels by city
export function getSupplierBHotels(city: string): SupplierHotel[] {
	const normalizedCity = city.toLowerCase().trim();
	return supplierBData[normalizedCity] || [];
}

export default supplierBData;
