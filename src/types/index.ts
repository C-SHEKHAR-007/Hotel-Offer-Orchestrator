// Supplier Hotel Response - Raw data from suppliers
export interface SupplierHotel {
	hotelId: string;
	name: string;
	price: number;
	city: string;
	commissionPct: number;
}

// Aggregated Hotel Response - Deduplicated result
export interface AggregatedHotel {
	name: string;
	price: number;
	supplier: string;
	commissionPct: number;
}

// Supplier Response Wrapper
export interface SupplierResponse {
	supplier: string;
	hotels: SupplierHotel[];
	success: boolean;
	error?: string;
}

// Workflow Input
export interface HotelSearchInput {
	city: string;
	minPrice?: number;
	maxPrice?: number;
}

// Workflow Result
export interface HotelSearchResult {
	hotels: AggregatedHotel[];
	cached: boolean;
	timestamp: string;
}

// Health Check Types
export type ServiceStatus = "up" | "down";

export interface HealthStatus {
	status: "healthy" | "degraded" | "unhealthy";
	timestamp: string;
	services: {
		redis: ServiceStatus;
		temporal: ServiceStatus;
		supplierA: ServiceStatus;
		supplierB: ServiceStatus;
	};
}

// API Response Types
export interface ApiSuccessResponse<T> {
	success: true;
	data: T;
	meta?: {
		city?: string;
		count?: number;
		cached?: boolean;
		timestamp?: string;
	};
}

export interface ApiErrorResponse {
	success: false;
	error: {
		code: string;
		message: string;
	};
}

export type ApiResponse<T> = ApiSuccessResponse<T> | ApiErrorResponse;

// Query Parameters
export interface HotelQueryParams {
	city: string;
	minPrice?: string;
	maxPrice?: string;
}
