import { Request, Response, NextFunction } from "express";
import logger from "../../utils/logger";

// global error handler
export function errorHandler(err: Error, req: Request, res: Response, next: NextFunction): void {
	logger.error("Unhandled error", {
		error: err.message,
		stack: err.stack,
		path: req.path,
		method: req.method,
	});

	res.status(500).json({
		success: false,
		error: {
			code: "INTERNAL_ERROR",
			message: "An unexpected error occurred",
		},
	});
}

// 404 handler
export function notFoundHandler(req: Request, res: Response): void {
	logger.warn("Route not found", { path: req.path, method: req.method });

	res.status(404).json({
		success: false,
		error: {
			code: "NOT_FOUND",
			message: `Route ${req.method} ${req.path} not found`,
		},
	});
}
