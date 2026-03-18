# Hotel Offer Orchestrator - Design Document

## Project Overview

A Node.js/TypeScript microservice that aggregates hotel offers from two mock suppliers, deduplicates listings by hotel name, and returns the best-priced option for each hotel. The system uses Temporal.io for workflow orchestration and Redis for caching with price-range filtering.

---

## Tech Stack

| Component | Technology |
|-----------|------------|
| Runtime | Node.js 20+ |
| Language | TypeScript |
| Web Framework | Express.js |
| Workflow Orchestration | Temporal.io |
| Cache/Storage | Redis |
| Containerization | Docker & Docker Compose |

---

## Architecture Diagram

```
┌─────────────────────────────────────────────────────────────────────────────┐
│                              Docker Compose                                  │
├─────────────────────────────────────────────────────────────────────────────┤
│                                                                             │
│  ┌─────────────┐     ┌─────────────────┐     ┌─────────────────────────┐   │
│  │   Client    │────▶│  Express API    │────▶│   Temporal Worker       │   │
│  │  (Postman)  │     │  (Port 3000)    │     │                         │   │
│  └─────────────┘     └─────────────────┘     └─────────────────────────┘   │
│                              │                          │                   │
│                              │                          │                   │
│                              ▼                          ▼                   │
│                      ┌───────────────┐         ┌───────────────────┐       │
│                      │    Redis      │         │  Temporal Server  │       │
│                      │  (Port 6379)  │         │   (Port 7233)     │       │
│                      └───────────────┘         └───────────────────┘       │
│                                                                             │
│  ┌─────────────────────────────────────────────────────────────────────┐   │
│  │                    Mock Supplier Endpoints                           │   │
│  │  GET /supplierA/hotels?city=xxx    GET /supplierB/hotels?city=xxx   │   │
│  └─────────────────────────────────────────────────────────────────────┘   │
│                                                                             │
└─────────────────────────────────────────────────────────────────────────────┘
```

---

## API Endpoints

### 1. Main Hotel API

#### `GET /api/hotels`

**Query Parameters:**
| Parameter | Type | Required | Description |
|-----------|------|----------|-------------|
| `city` | string | Yes | City name to search hotels |
| `minPrice` | number | No | Minimum price filter |
| `maxPrice` | number | No | Maximum price filter |

**Example Requests:**
```
GET /api/hotels?city=delhi
GET /api/hotels?city=delhi&minPrice=3000&maxPrice=7000
```

**Response:**
```json
[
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
]
```

### 2. Health Check

#### `GET /health`

**Response:**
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

### 3. Mock Supplier APIs

#### `GET /supplierA/hotels?city=xxx`
#### `GET /supplierB/hotels?city=xxx`

**Response:**
```json
[
  {
    "hotelId": "a1",
    "name": "Holtin",
    "price": 6000,
    "city": "delhi",
    "commissionPct": 10
  }
]
```

---

## Data Models

### TypeScript Interfaces

```typescript
// Supplier Hotel Response
interface SupplierHotel {
  hotelId: string;
  name: string;
  price: number;
  city: string;
  commissionPct: number;
}

// Aggregated Hotel Response
interface AggregatedHotel {
  name: string;
  price: number;
  supplier: string;
  commissionPct: number;
}

// Health Check Response
interface HealthStatus {
  status: 'healthy' | 'degraded' | 'unhealthy';
  timestamp: string;
  services: {
    redis: 'up' | 'down';
    temporal: 'up' | 'down';
    supplierA: 'up' | 'down';
    supplierB: 'up' | 'down';
  };
}

// Workflow Input
interface HotelSearchInput {
  city: string;
  minPrice?: number;
  maxPrice?: number;
}

// Supplier Response Wrapper
interface SupplierResponse {
  supplier: string;
  hotels: SupplierHotel[];
  success: boolean;
  error?: string;
}
```

---

## Temporal Workflow Design

### Workflow: `hotelAggregationWorkflow`

**Purpose:** Orchestrate the hotel search, aggregation, and deduplication process.

**Flow:**
```
┌─────────────────────────────────────────────────────────────────┐
│                  hotelAggregationWorkflow                       │
├─────────────────────────────────────────────────────────────────┤
│                                                                 │
│  1. Receive Input (city, minPrice?, maxPrice?)                  │
│                           │                                     │
│                           ▼                                     │
│  2. ┌─────────────────────────────────────────┐                │
│     │      Execute Activities in Parallel      │                │
│     │  ┌─────────────┐    ┌─────────────┐     │                │
│     │  │ fetchFromA  │    │ fetchFromB  │     │                │
│     │  │  Activity   │    │  Activity   │     │                │
│     │  └─────────────┘    └─────────────┘     │                │
│     └─────────────────────────────────────────┘                │
│                           │                                     │
│                           ▼                                     │
│  3. deduplicateAndSelectBest Activity                          │
│     - Group hotels by name                                      │
│     - Select lowest price for each                              │
│                           │                                     │
│                           ▼                                     │
│  4. saveToRedis Activity                                        │
│     - Store with Sorted Set (score = price)                     │
│     - Key: hotels:{city}                                        │
│                           │                                     │
│                           ▼                                     │
│  5. filterByPrice Activity (if minPrice/maxPrice provided)     │
│     - Use Redis ZRANGEBYSCORE                                   │
│                           │                                     │
│                           ▼                                     │
│  6. Return final hotel list                                     │
│                                                                 │
└─────────────────────────────────────────────────────────────────┘
```

### Activities

| Activity Name | Description | Retry Policy |
|--------------|-------------|--------------|
| `fetchFromSupplierA` | Calls Supplier A API | 3 retries, 1s backoff |
| `fetchFromSupplierB` | Calls Supplier B API | 3 retries, 1s backoff |
| `deduplicateHotels` | Dedupes and selects best price | No retry needed |
| `saveToRedis` | Stores results in Redis sorted set | 2 retries |
| `filterByPriceRange` | Redis ZRANGEBYSCORE query | 2 retries |

---

## Redis Data Structure

### Storage Strategy

Use **Sorted Sets** for efficient price-range filtering:

```
Key: hotels:{city}
Type: Sorted Set
Score: price
Member: JSON string of hotel object

Example:
ZADD hotels:delhi 5340 '{"name":"Holtin","price":5340,"supplier":"Supplier B","commissionPct":20}'
ZADD hotels:delhi 5900 '{"name":"Radison","price":5900,"supplier":"Supplier A","commissionPct":13}'
```

### Redis Operations

```
# Store hotel
ZADD hotels:{city} {price} {hotel_json}

# Get all hotels for city (sorted by price)
ZRANGEBYSCORE hotels:{city} -inf +inf

# Filter by price range
ZRANGEBYSCORE hotels:{city} {minPrice} {maxPrice}

# Clear cache for city (TTL alternative)
DEL hotels:{city}

# Set expiration
EXPIRE hotels:{city} 300  # 5 minutes TTL
```

---

## Mock Supplier Data

### Supplier A Hotels (Static Data)

```typescript
const supplierAData: Record<string, SupplierHotel[]> = {
  delhi: [
    { hotelId: 'a1', name: 'Holtin', price: 6000, city: 'delhi', commissionPct: 10 },
    { hotelId: 'a2', name: 'Radison', price: 5900, city: 'delhi', commissionPct: 13 },
    { hotelId: 'a3', name: 'Taj Palace', price: 12000, city: 'delhi', commissionPct: 8 },
    { hotelId: 'a4', name: 'ITC Grand', price: 9500, city: 'delhi', commissionPct: 12 },
    { hotelId: 'a5', name: 'Leela', price: 11000, city: 'delhi', commissionPct: 15 },
  ],
  mumbai: [
    { hotelId: 'a6', name: 'Oberoi', price: 15000, city: 'mumbai', commissionPct: 10 },
    { hotelId: 'a7', name: 'Trident', price: 8500, city: 'mumbai', commissionPct: 11 },
    { hotelId: 'a8', name: 'Taj Mahal Palace', price: 20000, city: 'mumbai', commissionPct: 9 },
  ],
};
```

### Supplier B Hotels (Static Data)

```typescript
const supplierBData: Record<string, SupplierHotel[]> = {
  delhi: [
    { hotelId: 'b1', name: 'Holtin', price: 5340, city: 'delhi', commissionPct: 20 },  // Cheaper!
    { hotelId: 'b2', name: 'Radison', price: 6200, city: 'delhi', commissionPct: 18 },
    { hotelId: 'b3', name: 'Taj Palace', price: 12500, city: 'delhi', commissionPct: 14 },
    { hotelId: 'b4', name: 'Hyatt Regency', price: 7800, city: 'delhi', commissionPct: 16 },
    { hotelId: 'b5', name: 'Sheraton', price: 6500, city: 'delhi', commissionPct: 17 },
  ],
  mumbai: [
    { hotelId: 'b6', name: 'Oberoi', price: 14500, city: 'mumbai', commissionPct: 12 },  // Cheaper!
    { hotelId: 'b7', name: 'JW Marriott', price: 13000, city: 'mumbai', commissionPct: 14 },
    { hotelId: 'b8', name: 'Four Seasons', price: 18000, city: 'mumbai', commissionPct: 11 },
  ],
};
```

**Overlapping Hotels for Testing:**
- Delhi: Holtin, Radison, Taj Palace
- Mumbai: Oberoi

---

## Project Structure

```
hotel-offer-orchestrator/
├── src/
│   ├── index.ts                 # Express app entry point
│   ├── config/
│   │   ├── index.ts             # Configuration loader
│   │   └── temporal.ts          # Temporal client config
│   ├── api/
│   │   ├── routes/
│   │   │   ├── index.ts         # Route aggregator
│   │   │   ├── hotels.ts        # /api/hotels routes
│   │   │   ├── health.ts        # /health route
│   │   │   └── suppliers.ts     # Mock supplier routes
│   │   └── middleware/
│   │       ├── errorHandler.ts  # Global error handler
│   │       └── requestLogger.ts # Request logging
│   ├── services/
│   │   ├── redis.service.ts     # Redis operations
│   │   └── temporal.service.ts  # Temporal client wrapper
│   ├── temporal/
│   │   ├── worker.ts            # Temporal worker
│   │   ├── workflows/
│   │   │   └── hotelAggregation.workflow.ts
│   │   └── activities/
│   │       ├── index.ts         # Activity exports
│   │       ├── fetchSupplierA.ts
│   │       ├── fetchSupplierB.ts
│   │       ├── deduplicateHotels.ts
│   │       ├── saveToRedis.ts
│   │       └── filterByPrice.ts
│   ├── data/
│   │   ├── supplierA.data.ts    # Mock data for Supplier A
│   │   └── supplierB.data.ts    # Mock data for Supplier B
│   ├── types/
│   │   └── index.ts             # TypeScript interfaces
│   └── utils/
│       └── logger.ts            # Winston logger setup
├── tests/
│   ├── unit/
│   │   ├── activities.test.ts
│   │   └── deduplication.test.ts
│   └── integration/
│       └── api.test.ts
├── postman/
│   └── Hotel-Offer-Orchestrator.postman_collection.json
├── docker-compose.yml
├── Dockerfile
├── .dockerignore
├── .env.example
├── .gitignore
├── package.json
├── tsconfig.json
├── README.md
└── DESIGN.md
```

---

## Docker Configuration

### Docker Compose Services

| Service | Image | Port | Purpose |
|---------|-------|------|---------|
| `app` | Custom build | 3000 | Express API + Temporal Worker |
| `temporal` | temporalio/auto-setup | 7233 | Temporal Server |
| `temporal-ui` | temporalio/ui | 8080 | Temporal Web UI |
| `redis` | redis:7-alpine | 6379 | Cache & Storage |

### Environment Variables

```env
# Server
PORT=3000
NODE_ENV=development

# Temporal
TEMPORAL_ADDRESS=temporal:7233
TEMPORAL_NAMESPACE=default
TEMPORAL_TASK_QUEUE=hotel-aggregation

# Redis
REDIS_HOST=redis
REDIS_PORT=6379
REDIS_TTL=300

# Suppliers (internal URLs)
SUPPLIER_A_URL=http://localhost:3000/supplierA
SUPPLIER_B_URL=http://localhost:3000/supplierB
```

---

## Error Handling Strategy

### HTTP Error Responses

```typescript
interface ErrorResponse {
  error: string;
  message: string;
  statusCode: number;
  timestamp: string;
}
```

### Error Codes

| Status | Scenario |
|--------|----------|
| 400 | Missing required query param (city) |
| 404 | No hotels found for city |
| 500 | Internal server error |
| 503 | Temporal/Redis unavailable |

### Activity Retry Policy

```typescript
const retryPolicy = {
  initialInterval: '1s',
  backoffCoefficient: 2,
  maximumAttempts: 3,
  maximumInterval: '10s',
  nonRetryableErrorTypes: ['InvalidCityError'],
};
```

---

## Logging Strategy

Use **Winston** for structured logging:

```typescript
// Log levels: error, warn, info, debug
const logger = winston.createLogger({
  level: process.env.LOG_LEVEL || 'info',
  format: winston.format.combine(
    winston.format.timestamp(),
    winston.format.json()
  ),
  transports: [
    new winston.transports.Console(),
  ],
});

// Example log entries:
logger.info('Workflow started', { workflowId, city });
logger.debug('Supplier response', { supplier: 'A', hotelCount: 5 });
logger.error('Redis connection failed', { error: err.message });
```

---

## Testing Strategy

### Unit Tests
- Deduplication logic
- Price comparison logic
- Data transformation

### Integration Tests
- API endpoint responses
- Temporal workflow execution
- Redis operations

### Postman Collection Tests
1. **Happy Path**: `GET /api/hotels?city=delhi` → Returns deduplicated hotels
2. **Price Filter**: `GET /api/hotels?city=delhi&minPrice=5000&maxPrice=8000`
3. **No Results**: `GET /api/hotels?city=xyz` → Returns empty array or 404
4. **Missing City**: `GET /api/hotels` → Returns 400 error
5. **Health Check**: `GET /health` → Returns service status

---

## Implementation Checklist

### Phase 1: Project Setup
- [ ] Initialize Node.js project with TypeScript
- [ ] Configure ESLint and Prettier
- [ ] Set up project structure
- [ ] Create TypeScript interfaces

### Phase 2: Mock Suppliers
- [ ] Create static mock data
- [ ] Implement `/supplierA/hotels` endpoint
- [ ] Implement `/supplierB/hotels` endpoint

### Phase 3: Temporal Integration
- [ ] Set up Temporal client
- [ ] Create worker configuration
- [ ] Implement `fetchFromSupplierA` activity
- [ ] Implement `fetchFromSupplierB` activity
- [ ] Implement `deduplicateHotels` activity
- [ ] Implement `hotelAggregationWorkflow`

### Phase 4: Redis Integration
- [ ] Set up Redis client
- [ ] Implement `saveToRedis` activity
- [ ] Implement `filterByPriceRange` activity
- [ ] Add TTL for cached data

### Phase 5: API Layer
- [ ] Implement `GET /api/hotels` endpoint
- [ ] Add query parameter validation
- [ ] Implement `GET /health` endpoint
- [ ] Add error handling middleware
- [ ] Add request logging

### Phase 6: Docker & DevOps
- [ ] Create Dockerfile
- [ ] Create docker-compose.yml
- [ ] Create .env.example
- [ ] Test full stack locally

### Phase 7: Documentation & Testing
- [ ] Create README.md with setup instructions
- [ ] Create Postman collection
- [ ] Write unit tests
- [ ] Write integration tests

---

## Sequence Diagram

```
Client          Express         Temporal         Activities         Redis
  │                │               │                 │                │
  │ GET /api/hotels│               │                 │                │
  │ ?city=delhi    │               │                 │                │
  │───────────────▶│               │                 │                │
  │                │ startWorkflow │                 │                │
  │                │──────────────▶│                 │                │
  │                │               │ fetchSupplierA  │                │
  │                │               │────────────────▶│                │
  │                │               │ fetchSupplierB  │                │
  │                │               │────────────────▶│ (parallel)     │
  │                │               │◀────────────────│                │
  │                │               │                 │                │
  │                │               │ deduplicateHotels                │
  │                │               │────────────────▶│                │
  │                │               │◀────────────────│                │
  │                │               │                 │                │
  │                │               │ saveToRedis     │                │
  │                │               │────────────────▶│                │
  │                │               │                 │ ZADD hotels:delhi
  │                │               │                 │───────────────▶│
  │                │               │                 │◀───────────────│
  │                │               │◀────────────────│                │
  │                │               │                 │                │
  │                │◀──────────────│ workflow result │                │
  │◀───────────────│ JSON response │                 │                │
  │                │               │                 │                │
```

---

## Performance Considerations

1. **Parallel Supplier Calls**: Both suppliers are called simultaneously using `Promise.all` pattern in Temporal activities.

2. **Redis Caching**: Results are cached to avoid repeated workflow executions for the same city.

3. **Connection Pooling**: Use connection pools for Redis to handle concurrent requests.

4. **Workflow ID Strategy**: Use deterministic workflow IDs (`hotel-search-{city}-{timestamp}`) to enable idempotency.

---

## Security Considerations

1. Input validation on all query parameters
2. Rate limiting on API endpoints (optional enhancement)
3. No sensitive data in logs
4. Environment variables for configuration

---

## Future Enhancements

1. Add more suppliers dynamically
2. Implement supplier circuit breaker pattern
3. Add authentication/authorization
4. Implement real-time price updates via WebSockets
5. Add metrics and monitoring (Prometheus/Grafana)
6. Implement supplier health tracking over time
