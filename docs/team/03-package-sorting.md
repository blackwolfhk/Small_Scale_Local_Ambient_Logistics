# 3. Package Sorting System（包裹分流及排程）

[Back to team overview](../../TEAM_GUIDE.md)

**Members:** Cheung Kam Kit, Wang Pengbin (Charles).

In this code, sorting means assigning parcels to delivery days, keeping within vehicle capacity, assigning a driver and ordering delivery stops. There is no barcode scanning, conveyor or warehouse-bin feature.

## Read in this order

| File | Functions / section | What to understand |
| --- | --- | --- |
| [services.py](../../server/services.py) | `VEHICLE_MAX_KG`, `DELIVERY_LAG_DAYS`, `district_rows`, `district_km` | Planning inputs |
| [services.py](../../server/services.py) | `choose_delivery_date`, `grams` | Date selection and capacity comparison |
| [services.py](../../server/services.py) | `open_stop_count`, `choose_courier` | Driver assignment |
| [services.py](../../server/services.py) | `resequence`, `sort_orders` | Stored stop sequence and returned list ordering |
| [services.py](../../server/services.py) | `replan_pending`, `loads_by_day`, `summary` | Replanning and admin load report |
| [app.py](../../server/app.py) | `replan`, `admin_summary` | Admin planning endpoints |
| [app.js](../../client/static/app.js) | `renderCourier`, `dateSections`, `compareRoute`, `courierDates`, `groupByDate`, `dayLoad` | Driver runs grouped by day and stop |
| [app.js](../../client/static/app.js) | `renderAdmin`, `loadBars`, replan branch of `onPanelClick`, `dayMapBlock`, `mountDayMap` | Load warnings, replan action and day map |

## Planning rules

1. One Kwai Chung warehouse and one 200 kg vehicle (`VAN-01`).
2. `choose_delivery_date()` starts five days after placement. It checks up to 21 candidate dates for enough capacity.
3. Failed orders do not consume daily capacity; delivered orders still count on their assigned delivery day.
4. `choose_courier()` normally uses the driver already serving the day. If multiple assignments exist, it chooses the most represented driver, breaking ties by username. For an empty day it chooses the driver with fewer open stops, then username.
5. `resequence()` sorts that day's parcels by receiver district distance from the warehouse, then order ID. It assigns stop numbers starting at 1. It includes every row for that day, including finished/failed rows.
6. This is nearest-to-warehouse ordering, not a shortest route calculated from each previous stop.

Despite its name and comment, `grams()` scales kilograms by **100**, and `loads_by_day()` divides by 100. It represents hundredths of a kilogram; 200 kg becomes 20,000 internal units. Keep comparisons consistent.

## Trace a new parcel and a replan

```text
Placement group: create_order()
  -> choose_delivery_date() -> choose_courier()
  -> append order -> resequence() -> save orders.csv

Admin: POST /api/replan -> replan_pending()
  -> collect pending pickups by placement date, then order ID
  -> clear their date/driver/sequence to avoid double-counting
  -> assign each pending parcel a date and driver again
  -> resequence affected days -> save -> audit -> return loads
```

Replanning changes only pending pickups' dates and assignments. Parcels already picked up retain theirs, although resequencing affected days may change their stop numbers. Replanning uses each original placement date; it does not move all old samples relative to today.

## APIs and data

| Method | Path | Responsibility |
| --- | --- | --- |
| POST | `/api/replan` | Admin-only pending replan |
| GET | `/api/summary` | Admin-only order/status totals and daily loads |
| POST | `/api/estimate` | Placement calls the same capacity planner for quotes |
| POST | `/api/orders` | Placement invokes planning while creating orders |
| POST | `/api/orders/<tracking_no>/update` | Shared admin edit: district/weight/driver/status can affect planning |

Main `orders.csv` fields: `placement_date`, `weight_kg`, `status`, `delivery_date`, `courier_username`, `route_sequence`, `warehouse`, `vehicle_id`, and `receiver_district`. `districts.csv` supplies `km_from_warehouse`; coordinates support maps. Drivers come from `users.csv` entries with role `delivery`.

`admin_update()` can change weight, district and driver and resequence the current day. It does not automatically move an overweight day to a later date; inspect the load warning and coordinate a pending replan.

## Maps and the boundary with tracking

The driver day map draws the stored stop order. `/api/route`, `parse_route_points()` and `driving_line()` fetch a road shape through coordinates using a public routing service. That road shape does not choose delivery dates or stop numbers. The browser has fallback road geometry; Leaflet itself must still load for a map to display. Tracking owns the parcel animation and shared map helpers, so coordinate changes there.

## Try it and explain the result

Use an unchanged seed copy for these fixed examples; resetting data removes demo edits.

1. Log in as `admin`: 3 Jan 2027 is intentionally 230 kg, above the 200 kg rule.
2. Select Replan pending orders: that sample day becomes 200 kg and the final 30 kg parcel moves to 4 Jan.
3. Explain why picked-up/in-transit parcels remain on their original day.
4. Open the driver view and compare stop numbers against district distances. Equal distances use order ID.
5. For a capacity thought experiment, show why 190 kg plus a new 20 kg parcel requires a later day, while 190 + 10 fits.

A small first task is to improve the capacity explanation shown to users, keeping the rule in `services.py` and translations consistent. Coordinate date/assignment fields with placement and status/load effects with tracking.
