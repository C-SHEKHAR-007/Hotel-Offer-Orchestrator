import { Request, Response, NextFunction } from "express";
import logger from "../../utils/logger";

// log incoming requests
export function requestLogger(req: Request, res: Response, next: NextFunction): void {
	const startTime = Date.now();

	// log on finish
	res.on("finish", () => {
		const duration = Date.now() - startTime;

		logger.info("Request completed", {
			method: req.method,
			path: req.path,
			query: req.query,
			statusCode: res.statusCode,
			duration: `${duration}ms`,
		});
	});

	next();
}
