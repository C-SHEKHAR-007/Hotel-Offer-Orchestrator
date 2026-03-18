# Hotel Offer Orchestrator

A Node.js/TypeScript microservice that aggregates hotel offers from multiple suppliers, deduplicates listings by hotel name, and returns the best-priced option for each hotel. Uses **Temporal.io** for workflow orchestration and **Redis** for caching with price-range filtering.

## Features

- **Multi-supplier aggregation**: Fetches hotel data from two mock suppliers in parallel
- **Smart deduplication**: Compares prices and selects the cheapest offer for each hotel
- **Workflow orchestration**: Uses Temporal.io for reliable, scalable workflow execution
- **Redis caching**: Caches results with TTL and supports price-range filtering using Sorted Sets
- **Health monitoring**: Reports status of all dependent services
- **Docker ready**: Full Docker Compose setup for easy deployment

## Tech Stack

| Component | Technology |
|-----------|------------|
| Runtime | Node.js 20 |
| Language | TypeScript |
| Web Framework | Express.js |
| Workflow Orchestration | Temporal.io |
| Cache/Storage | Redis |
| Containerization | Docker & Docker Compose |

## Architecture

```
┌──────────────┐     ┌──────────────┐     ┌──────────────────┐
│   Client     │────▶│  Express API │────▶│  Temporal Worker │
│  (Postman)   │     │  (Port 3000) │     │                  │
└──────────────┘     └──────────────┘     └──────────────────┘
                            │                      │
                            ▼                      ▼
                     ┌───────────┐         ┌──────────────┐
                     │   Redis   │         │   Temporal   │
                     │  (6379)   │         │   (7233)     │
                     └───────────┘         └──────────────┘
```

## Quick Start

### Prerequisites

- Docker and Docker Compose
- Node.js 20+ (for local development)
- npm or yarn

### Using Docker Compose (Recommended)

1. **Clone the repository**
   ```bash
   git clone <repository-url>
   cd hotel-offer-orchestrator
   ```

2. **Start all services**
   ```bash
   docker-compose up -d
   ```

3. **Wait for services to be healthy** (about 30-60 seconds)
   ```bash
   docker-compose ps
   ```

4. **Test the API**
   ```bash
   curl "http://localhost:3000/api/hotels?city=delhi"
   ```

5. **View Temporal UI**
   Open http://localhost:8080 in your browser

### Local Development

1. **Install dependencies**
   ```bash
   npm install
   ```

2. **Copy environment file**
   ```bash
   cp .env.example .env
   ```

3. **Start Redis and Temporal** (using Docker)
   ```bash
   docker-compose up -d redis temporal postgresql temporal-ui
   ```

4. **Start the worker** (in a separate terminal)
   ```bash
   npm run worker
   ```

5. **Start the API server**
   ```bash
   npm run dev
   ```

## API Endpoints

### Get Hotels

```
GET /api/hotels?city={city}&minPrice={min}&maxPrice={max}
```

| Parameter | Type | Required | Description |
|-----------|------|----------|-------------|
| city | string | Yes | City name (e.g., delhi, mumbai) |
| minPrice | number | No | Minimum price filter |
| maxPrice | number | No | Maximum price filter |

**Example Request:**
```bash
curl "http://localhost:3000/api/hotels?city=delhi"
curl "http://localhost:3000/api/hotels?city=delhi&minPrice=5000&maxPrice=8000"
```

**Example Response:**
```json
{
  "success": true,
  "data": [
    {
      "name": "Holtin",
      "price": 5340,
      "supplier": "Supplier B",
      "commissionPct": 20
    },
    {
      "name": "Radison",
      "price": 5900,
      "supplier": "Supplier A",
      "commissionPct": 13
    }
  ],
  "meta": {
    "city": "delhi",
    "count": 7,
    "cached": false,
    "timestamp": "2026-03-18T10:30:00.000Z"
  }
}
```

### Health Check

```
GET /health
```

**Example Response:**
```json
{
  "status": "healthy",
  "timestamp": "2026-03-18T10:30:00.000Z",
  "services": {
    "redis": "up",
    "temporal": "up",
    "supplierA": "up",
    "supplierB": "up"
  }
}
```

### Mock Supplier APIs

```
GET /supplierA/hotels?city={city}
GET /supplierB/hotels?city={city}
```

## Available Cities

The mock data includes hotels for:
- **Delhi**: 7 hotels (Holtin, Radison, Taj Palace, ITC Grand, Leela, Hyatt Regency, Sheraton)
- **Mumbai**: 5 hotels (Oberoi, Trident, Taj Mahal Palace, JW Marriott, Four Seasons)
- **Bangalore**: 3 hotels (JW Marriott, The Oberoi, Sheraton Grand)

## Project Structure

```
hotel-offer-orchestrator/
├── src/
│   ├── index.ts                 # Express app entry point
│   ├── config/
│   │   └── index.ts             # Configuration
│   ├── api/
│   │   ├── routes/
│   │   │   ├── hotels.ts        # /api/hotels
│   │   │   ├── health.ts        # /health
│   │   │   └── suppliers.ts     # Mock suppliers
│   │   └── middleware/
│   │       ├── errorHandler.ts
│   │       └── requestLogger.ts
│   ├── services/
│   │   ├── redis.service.ts
│   │   └── temporal.service.ts
│   ├── temporal/
│   │   ├── worker.ts
│   │   ├── workflows/
│   │   │   └── hotelAggregation.workflow.ts
│   │   └── activities/
│   │       ├── fetchSupplierA.ts
│   │       ├── fetchSupplierB.ts
│   │       ├── deduplicateHotels.ts
│   │       ├── saveToRedis.ts
│   │       └── filterByPrice.ts
│   ├── data/
│   │   ├── supplierA.data.ts
│   │   └── supplierB.data.ts
│   ├── types/
│   │   └── index.ts
│   └── utils/
│       └── logger.ts
├── postman/
│   └── Hotel-Offer-Orchestrator.postman_collection.json
├── docker-compose.yml
├── Dockerfile
├── Dockerfile.worker
├── package.json
├── tsconfig.json
└── README.md
```

## Environment Variables

| Variable | Default | Description |
|----------|---------|-------------|
| PORT | 3000 | API server port |
| NODE_ENV | development | Environment |
| TEMPORAL_ADDRESS | localhost:7233 | Temporal server address |
| TEMPORAL_NAMESPACE | default | Temporal namespace |
| TEMPORAL_TASK_QUEUE | hotel-aggregation | Task queue name |
| REDIS_HOST | localhost | Redis host |
| REDIS_PORT | 6379 | Redis port |
| REDIS_TTL | 300 | Cache TTL in seconds |
| LOG_LEVEL | info | Logging level |

## Scripts

```bash
npm run dev        # Start API with hot reload
npm run worker     # Start Temporal worker with hot reload
npm run build      # Build TypeScript
npm run start      # Start production API
npm run test       # Run tests
npm run lint       # Lint code
```

## Docker Commands

```bash
# Start all services
docker-compose up -d

# View logs
docker-compose logs -f

# Stop all services
docker-compose down

# Rebuild after code changes
docker-compose up -d --build

# View service status
docker-compose ps
```

## Workflow Details

The hotel aggregation workflow performs these steps:

1. **Parallel Fetch**: Calls Supplier A and Supplier B simultaneously
2. **Deduplicate**: Groups hotels by name, keeps the cheaper price
3. **Cache**: Stores results in Redis Sorted Set (score = price)
4. **Filter**: Applies price range filter using ZRANGEBYSCORE

```
Start → Fetch A & B (parallel) → Deduplicate → Save to Redis → Filter → Return
```

## Troubleshooting

### Services not starting
```bash
# Check service status
docker-compose ps

# View logs
docker-compose logs temporal
docker-compose logs app
```

### Temporal connection refused
Wait for Temporal to fully initialize (can take 30-60 seconds on first start).

### Redis connection error
Ensure Redis is running and accessible:
```bash
docker-compose exec redis redis-cli ping
```

## Testing with Postman

1. Import the collection from `postman/Hotel-Offer-Orchestrator.postman_collection.json`
2. Run the requests in order:
   - Health Check
   - Get Hotels (Delhi)
   - Get Hotels with Price Filter
   - Get Hotels (Unknown City)

## License

ISC
