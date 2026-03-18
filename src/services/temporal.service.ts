import { Connection, Client } from "@temporalio/client";
import config from "../config";
import logger from "../utils/logger";

let temporalClient: Client | null = null;
let temporalConnection: Connection | null = null;

// Initialize Temporal client
export async function initTemporalClient(): Promise<Client> {
	if (temporalClient) {
		return temporalClient;
	}

	try {
		temporalConnection = await Connection.connect({
			address: config.temporal.address,
		});

		temporalClient = new Client({
			connection: temporalConnection,
			namespace: config.temporal.namespace,
		});

		logger.info("Temporal client connected", {
			address: config.temporal.address,
			namespace: config.temporal.namespace,
		});

		return temporalClient;
	} catch (error) {
		logger.error("Failed to connect to Temporal", { error });
		throw error;
	}
}

// Get Temporal client instance
export function getTemporalClient(): Client {
	if (!temporalClient) {
		throw new Error("Temporal client not initialized. Call initTemporalClient() first.");
	}
	return temporalClient;
}

// Close Temporal connection
export async function closeTemporalClient(): Promise<void> {
	if (temporalConnection) {
		await temporalConnection.close();
		temporalClient = null;
		temporalConnection = null;
		logger.info("Temporal connection closed");
	}
}

// Check Temporal health
export async function checkTemporalHealth(): Promise<boolean> {
	try {
		if (!temporalConnection) {
			return false;
		}
		// Try to get workflow service to verify connection
		const client = getTemporalClient();
		await client.workflowService.getSystemInfo({});
		return true;
	} catch (error) {
		logger.error("Temporal health check failed", { error });
		return false;
	}
}

export default {
	initTemporalClient,
	getTemporalClient,
	closeTemporalClient,
	checkTemporalHealth,
};
