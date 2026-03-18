import { SupplierHotel } from "../types";

// Mock data for Supplier A
// Contains hotels in Delhi and Mumbai with some overlapping names with Supplier B
export const supplierAData: Record<string, SupplierHotel[]> = {
	delhi: [
		{
			hotelId: "a1",
			name: "Holtin",
			price: 6000,
			city: "delhi",
			commissionPct: 10,
		},
		{
			hotelId: "a2",
			name: "Radison",
			price: 5900,
			city: "delhi",
			commissionPct: 13,
		},
		{
			hotelId: "a3",
			name: "Taj Palace",
			price: 12000,
			city: "delhi",
			commissionPct: 8,
		},
		{
			hotelId: "a4",
			name: "ITC Grand",
			price: 9500,
			city: "delhi",
			commissionPct: 12,
		},
		{
			hotelId: "a5",
			name: "Leela",
			price: 11000,
			city: "delhi",
			commissionPct: 15,
		},
	],
	mumbai: [
		{
			hotelId: "a6",
			name: "Oberoi",
			price: 15000,
			city: "mumbai",
			commissionPct: 10,
		},
		{
			hotelId: "a7",
			name: "Trident",
			price: 8500,
			city: "mumbai",
			commissionPct: 11,
		},
		{
			hotelId: "a8",
			name: "Taj Mahal Palace",
			price: 20000,
			city: "mumbai",
			commissionPct: 9,
		},
	],
	bangalore: [
		{
			hotelId: "a9",
			name: "JW Marriott",
			price: 10000,
			city: "bangalore",
			commissionPct: 12,
		},
		{
			hotelId: "a10",
			name: "The Oberoi",
			price: 14000,
			city: "bangalore",
			commissionPct: 10,
		},
	],
};

// Function to get hotels by city
export function getSupplierAHotels(city: string): SupplierHotel[] {
	const normalizedCity = city.toLowerCase().trim();
	return supplierAData[normalizedCity] || [];
}

export default supplierAData;
