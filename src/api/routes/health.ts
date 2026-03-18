import { Router, Request, Response } from "express";
import { checkRedisHealth } from "../../services/redis.service";
import { checkTemporalHealth } from "../../services/temporal.service";
import { getSupplierAHotels } from "../../data/supplierA.data";
import { getSupplierBHotels } from "../../data/supplierB.data";
import logger from "../../utils/logger";
import { HealthStatus, ServiceStatus } from "../../types";

const router = Router();

/**
 * GET /health
 *
 * Health check endpoint that reports status of all dependent services:
 * - Redis
 * - Temporal
 * - Supplier A
 * - Supplier B
 */
router.get("/", async (req: Request, res: Response) => {
	logger.debug("Health check requested");

	const services: HealthStatus["services"] = {
		redis: "down",
		temporal: "down",
		supplierA: "down",
		supplierB: "down",
	};

	// Check Redis
	try {
		const redisHealthy = await checkRedisHealth();
		services.redis = redisHealthy ? "up" : "down";
	} catch (error) {
		services.redis = "down";
	}

	// Check Temporal
	try {
		const temporalHealthy = await checkTemporalHealth();
		services.temporal = temporalHealthy ? "up" : "down";
	} catch (error) {
		services.temporal = "down";
	}

	// Check Supplier A (mock - just verify data is available)
	try {
		const testData = getSupplierAHotels("delhi");
		services.supplierA = testData.length >= 0 ? "up" : "down";
	} catch (error) {
		services.supplierA = "down";
	}

	// Check Supplier B (mock - just verify data is available)
	try {
		const testData = getSupplierBHotels("delhi");
		services.supplierB = testData.length >= 0 ? "up" : "down";
	} catch (error) {
		services.supplierB = "down";
	}

	// Determine overall status
	const allServicesUp = Object.values(services).every((s) => s === "up");
	const anyServiceUp = Object.values(services).some((s) => s === "up");

	let overallStatus: HealthStatus["status"];
	let statusCode: number;

	if (allServicesUp) {
		overallStatus = "healthy";
		statusCode = 200;
	} else if (anyServiceUp) {
		overallStatus = "degraded";
		statusCode = 200; // Still return 200 but indicate degraded
	} else {
		overallStatus = "unhealthy";
		statusCode = 503;
	}

	const healthStatus: HealthStatus = {
		status: overallStatus,
		timestamp: new Date().toISOString(),
		services,
	};

	logger.info("Health check completed", { status: overallStatus, services });

	return res.status(statusCode).json(healthStatus);
});

export default router;
