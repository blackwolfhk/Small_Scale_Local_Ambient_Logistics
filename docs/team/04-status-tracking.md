# 4. Status Tracking System（狀態追蹤系統）

[Back to team overview](../../TEAM_GUIDE.md)

**Members:** Liu Mingyang, Flower.

Your area explains where a parcel is in its workflow, records changes, lets delivery staff act, and lets the receiver sign.

## Read in this order

| File | Functions / section | What to understand |
| --- | --- | --- |
| [services.py](../../server/services.py) | `STATUS_LABELS`, `FAIL_REASONS`, `can_see`, `orders_for`, `order_detail`, `events_for` | Visible orders and history |
| [app.py](../../server/app.py) | `list_orders`, `order_detail`, `pickup`, `transit`, `arrive`, `pod`, `fail` | Read and status-action routes |
| [services.py](../../server/services.py) | `_change`, `confirm_pickup`, `mark_in_transit`, `arrive_for_signature`, `sign_pod`, `report_failure` | Permission and transition checks |
| [services.py](../../server/services.py) | `record_event`, `record_audit`, `admin_update` | Timeline, staff trail and admin override |
| [app.js](../../client/static/app.js) | `renderReceive`, `orderCard`, `stopCard`, `courierActions`, `failBox`, `signBox`, `detailPanel`, `orderFacts`, `badge` | Customer, driver and detail screens |
| [app.js](../../client/static/app.js) | `onPanelClick`, sign/admin branches of `onSubmit`, `refresh` | Actions, JSON requests and refreshing |
| [app.js](../../client/static/app.js) | `PARCEL_PROGRESS`, `trackMapBlock`, `mountParcelMap`, `drawParcel`, `rollParcel`, map helpers | Status-based parcel illustration |

## Normal stages

| Current stage | Action / service | Next stage | Who |
| --- | --- | --- | --- |
| `pending_pickup` | pickup / `confirm_pickup` | `picked_up` | Assigned driver or admin |
| `picked_up` | transit / `mark_in_transit` | `in_transit` | Assigned driver or admin |
| `in_transit` | arrive / `arrive_for_signature` | `out_for_delivery` | Assigned driver or admin |
| `out_for_delivery` | pod / `sign_pod` | `delivered` | Actual receiver customer account |
| Any unfinished stage | fail / `report_failure` | `delivery_failed` | Assigned driver or admin |

Normal driver actions cannot skip stages. Failure requires a listed reason and is rejected for delivered/already-failed parcels. The sender cannot sign unless they are the receiver of that specific parcel. A sender-role account can receive and sign, just like a receiver-role account.

Admin editing is an exception: `admin_update()` may set any known status directly, including delivered without creating a signature. Moving away from delivered clears signature fields. Explain this distinction when demonstrating proof of delivery.

## APIs and response shape

Every route needs login. Below, `<tracking_no>` is the tracking number.

| Method | Path | Purpose |
| --- | --- | --- |
| GET | `/api/orders` | Orders this account may see, returned as `{orders: [...]}` |
| GET | `/api/orders/<tracking_no>` | `{order: ..., events: [...]}` |
| POST | `/api/orders/<tracking_no>/pickup` | Confirm collection |
| POST | `/api/orders/<tracking_no>/transit` | Start transit |
| POST | `/api/orders/<tracking_no>/arrive` | Ready for receiver signature |
| POST | `/api/orders/<tracking_no>/pod` | JSON `{ "signer_name": "Receiver Name" }` |
| POST | `/api/orders/<tracking_no>/fail` | JSON `{ "reason": "Wrong address" }`, for example |
| POST | `/api/orders/<tracking_no>/update` | Shared admin corrections/override |
| GET | `/api/route?points=...` | Map road shape through supplied coordinates |
| GET | `/api/audit` | Admin-only staff action history |

Customer order lists contain parcels where the user is sender or receiver; drivers get assigned parcels; admin gets all. Detail requests for hidden parcels return 404. There is no public anonymous tracking page.

## Trace a status action

```text
courierActions() button -> onPanelClick() -> POST .../pickup
  -> pickup() -> confirm_pickup() -> _change()
  -> check role, visibility and previous stage
  -> update orders.csv -> record_event() + record_audit()
  -> return order -> refresh(tracking) -> detailPanel() timeline
```

Signing follows a separate path: `signBox()` → sign branch of `onSubmit()` → `/pod` → `sign_pod()`. It checks receiver identity and arrival, saves the typed signer name and local timestamp, then sets delivered.

## Data and maps

- `orders.csv`: current `status`, `pod_signed_by`, `pod_signed_at`, `fail_reason`, plus contact and planning fields used by the view.
- `status_log.csv`: `log_id`, `tracking_no`, `status`, `note`, `actor`, `created_at`. `events_for()` sorts by numeric log ID, oldest first.
- `audit_log.csv`: staff actions across the whole app. It is separate from the customer parcel timeline.
- `districts.csv`: district coordinates for map markers. The map uses district positions, not geocoded street addresses.

`PARCEL_PROGRESS` places the icon at a stage-specific fraction of the road; animation adds a small movement. This is a demonstration, not GPS or automatic delivery detection. Road geometry comes from `/api/route` when available, with browser fallback geometry. `destroyMaps()` removes old maps before rendering; `mountMaps()` creates them afterward. Coordinate shared map changes with sorting's day map.

The dashboard loads data initially and after its own actions; it has no automatic status polling or push updates. If another account updates a parcel, reload the page to see it.

## Try it and explain the result

1. In unchanged seed data, log in as `chan.tm`, open Receive, and find `tracking001` waiting for signature. Sign and inspect the delivered status and history.
2. As `ng.sy`, choose a pending parcel: pickup → transit → arrive.
3. Log in as that parcel's actual receiver, open Receive, and sign. Reload the driver page to see completion.
4. On another unfinished parcel, record a failure reason and inspect the timeline.
5. Explain why an unrelated customer cannot open the parcel and why a driver cannot sign for the receiver.

A small first task is to improve a status explanation in all three languages. Coordinate status-code changes with sorting (failed/delivered affect loads and open-stop counts), placement (initial pending event), and login (visibility).
