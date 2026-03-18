import dotenv from "dotenv";

// Load environment variables
dotenv.config();

export const config = {
	// Server
	port: parseInt(process.env.PORT || "3000", 10),
	nodeEnv: process.env.NODE_ENV || "development",

	// Temporal
	temporal: {
		address: process.env.TEMPORAL_ADDRESS || "localhost:7233",
		namespace: process.env.TEMPORAL_NAMESPACE || "default",
		taskQueue: process.env.TEMPORAL_TASK_QUEUE || "hotel-aggregation",
	},

	// Redis
	redis: {
		host: process.env.REDIS_HOST || "localhost",
		port: parseInt(process.env.REDIS_PORT || "6379", 10),
		ttl: parseInt(process.env.REDIS_TTL || "300", 10), // 5 minutes default
	},

	// Suppliers
	suppliers: {
		a: {
			url: process.env.SUPPLIER_A_URL || "http://localhost:3000/supplierA",
			name: "Supplier A",
		},
		b: {
			url: process.env.SUPPLIER_B_URL || "http://localhost:3000/supplierB",
			name: "Supplier B",
		},
	},

	// Logging
	logLevel: process.env.LOG_LEVEL || "info",
};

export default config;
