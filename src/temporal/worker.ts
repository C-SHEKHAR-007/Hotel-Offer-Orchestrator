import { NativeConnection, Worker } from "@temporalio/worker";
import * as activities from "./activities";
import config from "../config";
import logger from "../utils/logger";
import { initRedis, closeRedis } from "../services/redis.service";

async function runWorker() {
	logger.info("Starting Temporal worker...", {
		address: config.temporal.address,
		taskQueue: config.temporal.taskQueue,
	});

	// Initialize Redis for activities
	await initRedis();

	// Create connection to Temporal server
	const connection = await NativeConnection.connect({
		address: config.temporal.address,
	});

	// Create worker
	const worker = await Worker.create({
		connection,
		namespace: config.temporal.namespace,
		taskQueue: config.temporal.taskQueue,
		workflowsPath: require.resolve("./workflows"),
		activities,
	});

	logger.info("Temporal worker started successfully", {
		taskQueue: config.temporal.taskQueue,
	});

	// Handle shutdown gracefully
	const shutdown = async () => {
		logger.info("Shutting down worker...");
		await worker.shutdown();
		await closeRedis();
		logger.info("Worker shut down successfully");
		process.exit(0);
	};

	process.on("SIGINT", shutdown);
	process.on("SIGTERM", shutdown);

	// Run the worker
	await worker.run();
}

// Run the worker
runWorker().catch((err) => {
	logger.error("Worker failed to start", { error: err.message });
	process.exit(1);
});
