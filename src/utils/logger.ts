import winston from "winston";
import { TransformableInfo } from "logform";
import config from "../config";

const { combine, timestamp, printf, colorize, errors } = winston.format;

// Custom log format
const logFormat = printf((info: TransformableInfo) => {
	const { level, message, timestamp: ts, stack, ...metadata } = info;
	let log = `${ts} [${level}]: ${message}`;

	if (Object.keys(metadata).length > 0 && metadata.service === undefined) {
		log += ` ${JSON.stringify(metadata)}`;
	}

	if (stack) {
		log += `\n${stack}`;
	}

	return log;
});

// Create logger instance
export const logger = winston.createLogger({
	level: config.logLevel,
	format: combine(errors({ stack: true }), timestamp({ format: "YYYY-MM-DD HH:mm:ss" }), logFormat),
	defaultMeta: { service: "hotel-orchestrator" },
	transports: [
		new winston.transports.Console({
			format: combine(colorize({ all: true }), timestamp({ format: "YYYY-MM-DD HH:mm:ss" }), logFormat),
		}),
	],
});

// Add file transport in production
if (config.nodeEnv === "production") {
	logger.add(
		new winston.transports.File({
			filename: "logs/error.log",
			level: "error",
		}),
	);
	logger.add(
		new winston.transports.File({
			filename: "logs/combined.log",
		}),
	);
}

export default logger;
