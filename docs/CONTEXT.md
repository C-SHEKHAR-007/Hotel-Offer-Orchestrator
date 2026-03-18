# Hotel Offer Orchestrator - Implementation Context

## Quick Reference

### Key Commands

```bash
# Development
npm run dev              # Start with hot reload
npm run build            # Build TypeScript
npm run start            # Start production

# Docker
docker-compose up -d     # Start all services
docker-compose down      # Stop all services
docker-compose logs -f   # View logs

# Testing
npm run test             # Run all tests
npm run test:unit        # Run unit tests only
```

### Key URLs (Local Development)

| Service | URL |
|---------|-----|
| API | http://localhost:3000 |
| Temporal UI | http://localhost:8080 |
| Redis | localhost:6379 |

---

## Core Logic Implementation

### Deduplication Algorithm

```typescript
function deduplicateHotels(
  hotelsA: SupplierHotel[],
  hotelsB: SupplierHotel[]
): AggregatedHotel[] {
  const hotelMap = new Map<string, AggregatedHotel>();

  // Process Supplier A
  for (const hotel of hotelsA) {
    hotelMap.set(hotel.name.toLowerCase(), {
      name: hotel.name,
      price: hotel.price,
      supplier: 'Supplier A',
      commissionPct: hotel.commissionPct,
    });
  }

  // Process Supplier B - replace if cheaper
  for (const hotel of hotelsB) {
    const key = hotel.name.toLowerCase();
    const existing = hotelMap.get(key);
    
    if (!existing || hotel.price < existing.price) {
      hotelMap.set(key, {
        name: hotel.name,
        price: hotel.price,
        supplier: 'Supplier B',
        commissionPct: hotel.commissionPct,
      });
    }
  }

  return Array.from(hotelMap.values());
}
```

### Redis Price Filtering

```typescript
async function filterByPriceRange(
  city: string,
  minPrice: number = 0,
  maxPrice: number = Infinity
): Promise<AggregatedHotel[]> {
  const redis = getRedisClient();
  const key = `hotels:${city.toLowerCase()}`;
  
  // ZRANGEBYSCORE returns members with scores in range
  const results = await redis.zRangeByScore(
    key,
    minPrice,
    maxPrice === Infinity ? '+inf' : maxPrice
  );
  
  return results.map(json => JSON.parse(json));
}
```

### Temporal Workflow Pattern

```typescript
// workflows/hotelAggregation.workflow.ts
import { proxyActivities, sleep } from '@temporalio/workflow';
import type * as activities from '../activities';

const { fetchFromSupplierA, fetchFromSupplierB, deduplicateHotels, saveToRedis, filterByPriceRange } = 
  proxyActivities<typeof activities>({
    startToCloseTimeout: '30s',
    retry: {
      initialInterval: '1s',
      backoffCoefficient: 2,
      maximumAttempts: 3,
    },
  });

export async function hotelAggregationWorkflow(input: HotelSearchInput): Promise<AggregatedHotel[]> {
  // 1. Fetch from both suppliers in parallel
  const [supplierAResult, supplierBResult] = await Promise.all([
    fetchFromSupplierA(input.city),
    fetchFromSupplierB(input.city),
  ]);

  // 2. Deduplicate and select best prices
  const deduplicatedHotels = await deduplicateHotels(
    supplierAResult.hotels,
    supplierBResult.hotels
  );

  // 3. Save to Redis
  await saveToRedis(input.city, deduplicatedHotels);

  // 4. Apply price filter if requested
  if (input.minPrice !== undefined || input.maxPrice !== undefined) {
    return await filterByPriceRange(input.city, input.minPrice, input.maxPrice);
  }

  return deduplicatedHotels;
}
```

---

## Package Dependencies

### Production Dependencies

```json
{
  "dependencies": {
    "express": "^4.18.2",
    "@temporalio/client": "^1.9.0",
    "@temporalio/worker": "^1.9.0",
    "@temporalio/workflow": "^1.9.0",
    "@temporalio/activity": "^1.9.0",
    "redis": "^4.6.0",
    "winston": "^3.11.0",
    "dotenv": "^16.3.0",
    "uuid": "^9.0.0"
  }
}
```

### Dev Dependencies

```json
{
  "devDependencies": {
    "typescript": "^5.3.0",
    "@types/node": "^20.10.0",
    "@types/express": "^4.17.21",
    "@types/uuid": "^9.0.0",
    "ts-node-dev": "^2.0.0",
    "jest": "^29.7.0",
    "@types/jest": "^29.5.0",
    "ts-jest": "^29.1.0",
    "eslint": "^8.55.0",
    "@typescript-eslint/eslint-plugin": "^6.0.0",
    "@typescript-eslint/parser": "^6.0.0"
  }
}
```

---

## Temporal Task Queue

**Task Queue Name**: `hotel-aggregation`

The worker listens on this queue. The API server sends workflow requests to this queue. Both must use the same queue name.

---

## Docker Compose Notes

### Service Dependencies

```
app depends on:
  - temporal (condition: service_healthy)
  - redis (condition: service_healthy)
```

### Volume Mounts

- Redis data persisted to `redis_data` volume
- Temporal uses built-in persistence

### Health Checks

```yaml
redis:
  healthcheck:
    test: ["CMD", "redis-cli", "ping"]
    interval: 5s
    timeout: 3s
    retries: 3

temporal:
  healthcheck:
    test: ["CMD", "tctl", "--address", "temporal:7233", "cluster", "health"]
    interval: 10s
    timeout: 5s
    retries: 5
```

---

## Common Issues & Solutions

### Issue: Temporal connection refused
**Solution**: Ensure Temporal server is fully started before the app. Use Docker Compose `depends_on` with health check.

### Issue: Redis connection timeout
**Solution**: Use retry logic on Redis client initialization. Set `socket.reconnectStrategy`.

### Issue: Workflow not found
**Solution**: Ensure worker is started and registered with the same task queue name.

### Issue: Activities not executing
**Solution**: Activities must be registered in the worker. Check imports and proxy setup.

---

## Testing Data Reference

### Expected Results for `city=delhi`

After deduplication:
| Hotel | Price | Winner | Reason |
|-------|-------|--------|--------|
| Holtin | 5340 | Supplier B | B:5340 < A:6000 |
| Radison | 5900 | Supplier A | A:5900 < B:6200 |
| Taj Palace | 12000 | Supplier A | A:12000 < B:12500 |
| ITC Grand | 9500 | Supplier A | Only in A |
| Leela | 11000 | Supplier A | Only in A |
| Hyatt Regency | 7800 | Supplier B | Only in B |
| Sheraton | 6500 | Supplier B | Only in B |

### Price Filter Test Cases

```
minPrice=5000, maxPrice=8000 → Holtin, Radison, Hyatt, Sheraton
minPrice=10000 → Leela, Taj Palace, ITC Grand
maxPrice=6000 → Holtin, Radison
```

---

## API Response Examples

### Success Response
```json
{
  "success": true,
  "data": [...hotels],
  "meta": {
    "city": "delhi",
    "count": 7,
    "cached": false,
    "timestamp": "2026-03-18T10:30:00.000Z"
  }
}
```

### Error Response
```json
{
  "success": false,
  "error": {
    "code": "MISSING_CITY",
    "message": "Query parameter 'city' is required"
  }
}
```

---

## File Creation Order

For implementation, create files in this order:

1. `package.json` & `tsconfig.json`
2. `src/types/index.ts` - Interfaces
3. `src/config/index.ts` - Config
4. `src/utils/logger.ts` - Logger
5. `src/data/*.ts` - Mock data
6. `src/api/routes/suppliers.ts` - Mock endpoints
7. `src/services/redis.service.ts` - Redis client
8. `src/temporal/activities/*.ts` - Activities
9. `src/temporal/workflows/*.ts` - Workflow
10. `src/temporal/worker.ts` - Worker setup
11. `src/services/temporal.service.ts` - Client wrapper
12. `src/api/routes/hotels.ts` - Main API
13. `src/api/routes/health.ts` - Health check
14. `src/api/middleware/*.ts` - Middleware
15. `src/index.ts` - Entry point
16. `Dockerfile` & `docker-compose.yml`
17. `README.md`
18. Postman collection

---

## Environment Setup Commands

```bash
# Create project
mkdir hotel-offer-orchestrator && cd hotel-offer-orchestrator

# Initialize
npm init -y

# Install dependencies
npm install express @temporalio/client @temporalio/worker @temporalio/workflow @temporalio/activity redis winston dotenv uuid

# Install dev dependencies
npm install -D typescript @types/node @types/express @types/uuid ts-node-dev jest @types/jest ts-jest eslint @typescript-eslint/eslint-plugin @typescript-eslint/parser

# Initialize TypeScript
npx tsc --init
```
