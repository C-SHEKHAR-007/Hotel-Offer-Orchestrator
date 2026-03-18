import express from "express";
import config from "./config";
import logger from "./utils/logger";
import routes from "./api/routes";
import { errorHandler, notFoundHandler, requestLogger } from "./api/middleware";
import { initRedis, closeRedis } from "./services/redis.service";
import { initTemporalClient, closeTemporalClient } from "./services/temporal.service";

const app = express();

// Middleware
app.use(express.json());
app.use(requestLogger);

// Routes
app.use("/", routes);

// Error handling
app.use(notFoundHandler);
app.use(errorHandler);

// Graceful shutdown
async function shutdown() {
	logger.info("Shutting down server...");

	try {
		await closeRedis();
		await closeTemporalClient();
		logger.info("All connections closed");
		process.exit(0);
	} catch (error) {
		logger.error("Error during shutdown", { error });
		process.exit(1);
	}
}

process.on("SIGINT", shutdown);
process.on("SIGTERM", shutdown);

// Start server
async function startServer() {
	try {
		// Initialize services
		logger.info("Initializing services...");

		await initRedis();
		logger.info("Redis connected");

		await initTemporalClient();
		logger.info("Temporal client connected");

		// Start Express server
		app.listen(config.port, () => {
			logger.info(`Server started`, {
				port: config.port,
				env: config.nodeEnv,
			});
			logger.info("Available endpoints:", {
				hotels: `GET http://localhost:${config.port}/api/hotels?city=delhi`,
				health: `GET http://localhost:${config.port}/health`,
				supplierA: `GET http://localhost:${config.port}/supplierA/hotels?city=delhi`,
				supplierB: `GET http://localhost:${config.port}/supplierB/hotels?city=delhi`,
			});
		});
	} catch (error) {
		logger.error("Failed to start server", { error });
		process.exit(1);
	}
}

startServer();

export default app;
