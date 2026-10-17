# 2. Order Placement System（下單系統）

[Back to team overview](../../TEAM_GUIDE.md)

**Members:** Kwan Sze Ching, Boo Chun Kit, YU Zuotao.

Your area takes customer input and creates a valid parcel order with a freight amount and tracking number.

## Read in this order

| File | Functions / section | What to understand |
| --- | --- | --- |
| [app.js](../../client/static/app.js) | `renderCustomer`, `renderSend` | Shared customer tabs and order form |
| [app.js](../../client/static/app.js) | `peopleOptions`, `districtOptions`, `timeOptions`, `applyReceiver` | Choices and receiver address autofill |
| [app.js](../../client/static/app.js) | `onInput`, `onChange`, `scheduleQuote`, `updateQuote` | Weight/district changes request an estimate after a short delay |
| [app.js](../../client/static/app.js) | `formValues`, create branch of `onSubmit` | Form becomes JSON; success refreshes the order list/detail |
| [app.py](../../server/app.py) | `people_directory`, `estimate`, `place_order`, `payload` | HTTP input and JSON responses |
| [services.py](../../server/services.py) | `directory`, `parse_weight`, `required_text`, `clean_text`, `freight_quote`, `build_quote`, `create_order`, `next_order_number` | Validation and order creation |

## APIs

All require a signed-in session.

| Method | Path | Purpose |
| --- | --- | --- |
| GET | `/api/directory` | Customer receiver choices, excluding current login |
| GET | `/api/meta` | Districts, preferred times, rate and capacity |
| POST | `/api/estimate` | Quote from `weight_kg` and optional `receiver_district` |
| POST | `/api/orders` | Create order; returns `{order: ...}` with HTTP 201 |

Any logged-in role can request an estimate. Only sender/receiver customer roles can create an order.

## Trace creation

```text
renderSend() -> onSubmit() create branch -> POST /api/orders
  -> place_order() -> create_order()
  -> validate customer, receiver, goods, weight and addresses
  -> sorting helpers choose day + driver + sequence
  -> write orders.csv -> initial status event + audit entry
  -> return public order -> refresh(tracking number)
```

Example request body, using seeded users:

```json
{
  "receiver_username": "wong.ml",
  "item_desc": "Books",
  "weight_kg": "2",
  "sender_district": "Mong Kok",
  "sender_address": "18 Nathan Road",
  "receiver_district": "Yuen Long",
  "receiver_address": "21 Castle Peak Road",
  "preferred_time": "Afternoon (12:00-18:00)",
  "remarks": "Call on arrival"
}
```

The sender identity comes from the session, not submitted sender-name fields. Receiver name and phone come from the selected account. District/address overrides are validated; omitted addresses use profile defaults. Choosing a receiver in the browser fills their district and address, which remain editable.

## Rules and stored fields

- Both customer roles can send. A customer cannot select themself, a driver or admin as receiver.
- Weight is rounded to two decimal places and must be 0.1–200 kg. The browser form uses 0.1 kg steps.
- Goods description must be at least two characters after cleaning; required text cannot be blank.
- Districts must exist in `districts.csv`; preferred time must match `PREFERRED_TIMES`.
- Freight is HK$8/kg, cash on delivery. A 2 kg parcel costs HK$16. Distance does not change freight.
- An estimate does not reserve capacity. Creation checks current capacity again.
- Placement date uses today's Hong Kong date. Earliest delivery is five days later, subject to capacity.
- `next_order_number()` generates matching `orderNNN` and `trackingNNN` identifiers.

Study `ORDER_FIELDS` for the full schema. Your main fields are sender/receiver identity and addresses, `item_desc`, `weight_kg`, `remarks`, `preferred_time`, `placement_date`, `freight_hkd`, `payment`, identifiers and `created_at`. Creation also sets `pending_pickup` and planning fields through shared rules.

`orders.csv` stores the order; `status_log.csv` receives its first event; `audit_log.csv` receives `create_order`. `present_one()` / `present()` prepare display values for JSON.

## Try it and explain the result

1. Log in as `chan.tm`, select Wong Mei Ling, enter Books at 2 kg: expect HK$16.
2. Submit: note the returned tracking number, pending status, delivery day and stop.
3. Open its detail and identify the initial history event.
4. Try blank goods, zero weight, and a weight above 200 kg: no valid new order should be created.
5. Log in as `wong.ml` and use Send to show receiver-role accounts can also place orders.

New orders use the real date; the fixed January 2027 seed examples are separate.

## Work with the other groups

Login supplies the customer identity and directory profiles. Sorting owns `choose_delivery_date`, `choose_courier` and `resequence`; creation calls them inside its write flow. Tracking owns later status changes and the timeline; placement must keep its first event. Admin corrections use shared `adminForm()` / `admin_update()`. Coordinate parcel fields with those functions. A small first task is to improve a form hint in all three languages and check that quoting/submission still work.
