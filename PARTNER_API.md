# City Delivery Services Partner API

This API is for approved server-to-server delivery partners. Keep the API key in
the partner's backend environment variables. Do not put it in a browser or
mobile application.

## Base URL

```text
https://city-delivery-be.vercel.app/api/partner/v1
```

## Authentication

Send this header with every request:

```http
x-api-key: <PARTNER_API_KEY>
```

The key is stored in the backend deployment as `PARTNER_API_KEY` and must be
shared through a secure secret-sharing channel.

## Endpoints

```http
GET /deliveries
GET /deliveries/:deliveryId
GET /riders
GET /riders/:riderId
```

Delivery list filters:

```text
?status=OUT_FOR_DELIVERY
?updated_since=2026-12-23T00:00:00.000Z
?limit=25
```

Example:

```bash
curl "https://city-delivery-be.vercel.app/api/partner/v1/deliveries?updated_since=2026-12-23T00:00:00.000Z" \
  -H "x-api-key: <PARTNER_API_KEY>"
```

The API returns delivery status, customer delivery contact/address, branch,
payment collection information, rider name/contact/vehicle details, and
assignment/pickup/completion timestamps. It never returns rider passwords,
bank details, identity numbers, uploaded documents, or admin credentials.
