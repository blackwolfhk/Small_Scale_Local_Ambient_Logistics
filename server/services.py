"""CSV storage and delivery rules for the ambient logistics demo.

One Kwai Chung warehouse, one 200 kg vehicle, room-temperature goods.
Orders are packed by placement date, then sequenced nearest to the warehouse.
"""

import csv
import hmac
import json
import threading
import urllib.error
import urllib.request
from datetime import datetime, timedelta, timezone
from pathlib import Path

# This module lives in server/. The CSV files are the database beside it.
ROOT = Path(__file__).resolve().parent
DATA = ROOT / "data"

# Hong Kong local time so dates do not drift with the machine timezone.
HK = timezone(timedelta(hours=8))

WAREHOUSE = "Kwai Chung Warehouse"
VEHICLE_ID = "VAN-01"
VEHICLE_MAX_KG = 200
RATE_HKD_PER_KG = 8
# 28 Dec 2026 plus five days is 2 Jan 2027, matching the proposal sample.
DELIVERY_LAG_DAYS = 5
DEMO_PASSWORD = "demo123"

# Sender and receiver are both customer logins. They share one dashboard.
CUSTOMER_ROLES = {"sender", "receiver"}

# Parcel stages in the order a delivery person normally moves them.
# Delivered needs the receiver's signature. Failure can be reported before that.
STATUS_LABELS = {
    "pending_pickup": "Pending pickup",
    "picked_up": "Picked up",
    "in_transit": "In transit",
    "out_for_delivery": "Out for delivery",
    "delivered": "Delivered",
    "delivery_failed": "Delivery failed",
}

ROLE_LABELS = {
    "sender": "Sender",
    "receiver": "Receiver",
    "delivery": "Delivery person (送貨員)",
    "admin": "Admin",
}

PREFERRED_TIMES = [
    "Morning (09:00-12:00)",
    "Afternoon (12:00-18:00)",
    "Evening (18:00-21:00)",
]

FAIL_REASONS = [
    "No one available to sign",
    "Wrong address",
    "Refused by receiver",
    "Damaged goods",
    "Pickup missed",
]

USER_FIELDS = [
    "username",
    "password",
    "role",
    "name",
    "phone",
    "email",
    "district",
    "address",
]

ORDER_FIELDS = [
    "order_id",
    "tracking_no",
    "placement_date",
    "sender_username",
    "sender_name",
    "sender_phone",
    "sender_district",
    "sender_address",
    "receiver_username",
    "receiver_name",
    "receiver_phone",
    "receiver_district",
    "receiver_address",
    "item_desc",
    "weight_kg",
    "remarks",
    "preferred_time",
    "status",
    "delivery_date",
    "route_sequence",
    "warehouse",
    "vehicle_id",
    "courier_username",
    "freight_hkd",
    "payment",
    "pod_signed_by",
    "pod_signed_at",
    "fail_reason",
    "created_at",
]

# Kilometres decide the stop order. Latitude and longitude are only for the tracking map.
DISTRICT_FIELDS = ["district", "region", "km_from_warehouse", "latitude", "longitude"]
EVENT_FIELDS = ["log_id", "tracking_no", "status", "note", "actor", "created_at"]
AUDIT_FIELDS = ["log_id", "actor", "action", "detail", "created_at"]

ORDERS = "orders.csv"
USERS = "users.csv"
DISTRICTS = "districts.csv"
EVENTS = "status_log.csv"
AUDIT = "audit_log.csv"

# One process-wide lock so two requests cannot half-write the same CSV.
_lock = threading.RLock()


class AppError(Exception):
    # User-facing failure with an HTTP status. Other exceptions stay as server errors.
    def __init__(self, message, status=400):
        super().__init__(message)
        self.status = status


def read_table(filename, fields):
    # Load one CSV. The demo is small, so reading the whole file each time is deliberate.
    # A missing file means the classroom seed has not been written yet.
    with _lock:
        path = DATA / filename
        if not path.exists():
            raise RuntimeError(f"Missing {filename}. Run python3 server/seed_data.py --yes")
        with path.open(newline="", encoding="utf-8") as handle:
            reader = csv.DictReader(handle)
            if list(reader.fieldnames or []) != list(fields):
                raise RuntimeError(f"{filename} does not match the expected columns.")
            rows = []
            for raw in reader:
                row = {key: (raw.get(key) or "").strip() for key in fields}
                if any(row.values()):
                    rows.append(row)
            return rows


def write_table(filename, fields, rows):
    # Write a temporary file and replace the CSV in one step.
    # Every row must contain the template columns so a bad write cannot blank them out.
    with _lock:
        path = DATA / filename
        path.parent.mkdir(parents=True, exist_ok=True)
        temporary = path.with_suffix(path.suffix + ".tmp")
        with temporary.open("w", newline="", encoding="utf-8") as handle:
            writer = csv.DictWriter(
                handle,
                fieldnames=list(fields),
                extrasaction="ignore",
                lineterminator="\n",
            )
            writer.writeheader()
            for row in rows:
                missing = [key for key in fields if key not in row]
                if missing:
                    temporary.unlink(missing_ok=True)
                    raise RuntimeError(f"{filename} row missing {missing}")
                writer.writerow({key: "" if row[key] is None else row[key] for key in fields})
        temporary.replace(path)


def today():
    # Placement dates use the Hong Kong calendar, not UTC.
    return datetime.now(HK).date()


def iso_now():
    # Store local clock time without a zone suffix. The UI must not reinterpret it.
    return datetime.now(HK).strftime("%Y-%m-%dT%H:%M:%S")


def as_date(value):
    # Accept a date object or the YYYY-MM-DD text stored in the CSV.
    if hasattr(value, "isoformat") and not isinstance(value, str):
        return value
    try:
        return datetime.strptime(str(value)[:10], "%Y-%m-%d").date()
    except ValueError as exc:
        raise AppError("A date in the order file is not valid.") from exc


def pretty_date(value):
    # Fixed English month names so the screen does not depend on the OS language.
    months = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"]
    day = as_date(value)
    return f"{day.day} {months[day.month - 1]} {day.year}"


def grams(value):
    # Compare weights in integer grams so decimal kilograms do not drift.
    # The vehicle limit of 200 kg is 20000 grams.
    return int(round(float(value) * 100))


def compact_number(value):
    # Keep whole kilograms as integers in the CSV and keep one decimal when needed.
    number = round(float(value), 2)
    if number.is_integer():
        return str(int(number))
    return f"{number:.2f}"


def money(amount):
    # Freight is shown in Hong Kong dollars with cents.
    return f"HK${float(amount):.2f}"


def clean_text(value, limit):
    # Collapse line breaks so one CSV row stays one record.
    # A leading = + - or @ is quoted so a spreadsheet does not treat it as a formula.
    text = " ".join(str(value or "").split())
    if text[:1] in "=+-@":
        text = "'" + text
    return text[:limit]


def required_text(value, label, limit):
    # Blank required fields stop the write before a half-empty order is stored.
    text = clean_text(value, limit)
    if not text:
        raise AppError(f"Enter the {label}.")
    return text


def parse_weight(value):
    # One parcel cannot be heavier than the only vehicle.
    # Zero or text is rejected before planning looks for a delivery day.
    try:
        weight = round(float(value), 2)
    except (TypeError, ValueError) as exc:
        raise AppError("Weight must be a number.") from exc
    if weight < 0.1 or grams(weight) > grams(VEHICLE_MAX_KG):
        raise AppError(f"Weight must be between 0.1 and {VEHICLE_MAX_KG:g} kg.")
    return weight


def next_numeric_id(rows):
    # History files use a plain increasing number.
    # The next id is one higher than the current maximum.
    best = 0
    for row in rows:
        try:
            best = max(best, int(row["log_id"]))
        except (TypeError, ValueError):
            continue
    return str(best + 1)


def next_order_number(orders):
    # order011 follows the highest order00N already in the file.
    # Tracking numbers use the same digits so the pair stays obvious.
    best = 0
    for order in orders:
        digits = "".join(char for char in order["order_id"] if char.isdigit())
        if digits:
            best = max(best, int(digits))
    return best + 1


def find_user(username):
    # Look up one account, including the password, for the login check only.
    # Callers that send data to the browser must use public_user instead.
    for row in read_table(USERS, USER_FIELDS):
        if row["username"] == username:
            return row
    return None


def public_user(user):
    # Drop the password before a profile is rendered or returned as JSON.
    data = {key: user[key] for key in USER_FIELDS if key != "password"}
    data["role_label"] = ROLE_LABELS.get(user["role"], user["role"])
    return data


def demo_people():
    # Login buttons follow the CSV, ordered sender, receiver, delivery, then admin.
    people = [public_user(row) for row in read_table(USERS, USER_FIELDS)]
    order = {"sender": 0, "receiver": 1, "delivery": 2, "admin": 3}
    people.sort(key=lambda person: (order.get(person["role"], 9), person["name"]))
    return people


def password_hint():
    # Show the shared demo password only while every account still uses it.
    # After a password is edited in the CSV the hint disappears.
    passwords = {row["password"] for row in read_table(USERS, USER_FIELDS)}
    if passwords == {DEMO_PASSWORD}:
        return DEMO_PASSWORD
    return ""


def authenticate(username, password):
    # Reject an empty form before comparing it with the CSV.
    # Unknown user and wrong password share one message.
    username = str(username or "").strip()
    password = str(password or "")
    if not username or not password or len(password) > 80:
        raise AppError("Enter both username and password.")
    user = find_user(username)
    stored = user["password"] if user else DEMO_PASSWORD
    if user is None or not hmac.compare_digest(stored.encode(), password.encode()):
        raise AppError("Username or password is not recognised.")
    return user


def district_rows():
    # Dropdowns list nearer districts first, the same order the route uses.
    # Map coordinates do not change that order.
    rows = []
    for row in read_table(DISTRICTS, DISTRICT_FIELDS):
        rows.append(
            {
                "district": row["district"],
                "region": row["region"],
                "km_from_warehouse": float(row["km_from_warehouse"]),
                "latitude": float(row["latitude"]),
                "longitude": float(row["longitude"]),
            }
        )
    rows.sort(key=lambda item: (item["km_from_warehouse"], item["district"]))
    return rows


def district_km(name):
    # Unknown districts are refused so a route always has a distance.
    for row in district_rows():
        if row["district"] == name:
            return row["km_from_warehouse"]
    raise AppError("Choose a district we deliver to.")


# Successful driving shapes only. A failure is not stored, so the next view can try again.
_route_cache = {}
# Public demo router: no key, not for a live product. It draws the road for any coordinates.
OSRM_URL = "https://router.project-osrm.org/route/v1/driving/{coords}?overview=full&geometries=geojson"


def parse_route_points(text):
    # The map asks for a driving line through these latitude,longitude stops, in order.
    parts = [part.strip() for part in str(text or "").split(";") if part.strip()]
    if not 2 <= len(parts) <= 15:
        raise AppError("Give between 2 and 15 map points.")
    points = []
    for part in parts:
        bits = part.split(",")
        if len(bits) != 2:
            raise AppError("Each map point needs a latitude and a longitude.")
        try:
            lat = float(bits[0])
            lng = float(bits[1])
        except ValueError as exc:
            raise AppError("Each map point needs a latitude and a longitude.") from exc
        if not (-90 <= lat <= 90 and -180 <= lng <= 180):
            raise AppError("A map point is outside the world.")
        if points and abs(points[-1][0] - lat) < 1e-5 and abs(points[-1][1] - lng) < 1e-5:
            continue
        points.append((lat, lng))
    if len(points) < 2:
        raise AppError("Give two different map points.")
    return points


def driving_line(points):
    # Ask the free router for the road that visits these coordinates in order.
    # The teaching kilometres still decide stop numbers. This line is only the map.
    key = tuple((round(lat, 5), round(lng, 5)) for lat, lng in points)
    with _lock:
        cached = _route_cache.get(key)
    if cached is not None:
        return cached
    coords = ";".join(f"{lng:.6f},{lat:.6f}" for lat, lng in points)
    request = urllib.request.Request(
        OSRM_URL.format(coords=coords),
        headers={"User-Agent": "AmbientLogisticsClassroomDemo/1.0"},
    )
    try:
        with urllib.request.urlopen(request, timeout=8) as response:
            payload = json.loads(response.read().decode("utf-8"))
    except (OSError, urllib.error.URLError, ValueError, json.JSONDecodeError) as exc:
        raise AppError("The road service did not answer.") from exc
    routes = payload.get("routes") or []
    geometry = routes[0].get("geometry") if routes else {}
    raw = (geometry or {}).get("coordinates") or []
    if payload.get("code") != "Ok" or len(raw) < 2:
        raise AppError("No driving road was found for those places.")
    line = [[lat, lng] for lng, lat in raw]
    with _lock:
        if len(_route_cache) > 80:
            _route_cache.clear()
        _route_cache[key] = line
    return line


def directory(user):
    # Contact fields are visible so a sender can address another classmate account.
    # Delivery staff and admin are not selectable as receivers.
    people = []
    for row in read_table(USERS, USER_FIELDS):
        if row["role"] not in CUSTOMER_ROLES or row["username"] == user["username"]:
            continue
        people.append(public_user(row))
    people.sort(key=lambda person: person["name"])
    return people


def freight_quote(weight_kg):
    # Room-temperature freight is a flat rate per kilogram.
    # The send form shows this figure before the order is saved.
    return round(float(weight_kg) * RATE_HKD_PER_KG, 2)


def choose_delivery_date(orders, placement, weight_kg):
    # The first eligible day is the placement date plus the proposal lag.
    # The parcel spills to a later day when the 200 kg vehicle is already full.
    day = as_date(placement) + timedelta(days=DELIVERY_LAG_DAYS)
    incoming = grams(weight_kg)
    for _ in range(21):
        used = 0
        for order in orders:
            if order.get("delivery_date") == day.isoformat() and order.get("status") != "delivery_failed":
                used += grams(order.get("weight_kg") or 0)
        if used + incoming <= grams(VEHICLE_MAX_KG):
            return day
        day += timedelta(days=1)
    raise AppError("No vehicle capacity in the next 21 days.")


def resequence(orders, day):
    # Nearest drop-off from Kwai Chung comes first.
    # The same distance keeps the earlier order id, as with the two Yuen Long stops.
    day_text = day.isoformat() if hasattr(day, "isoformat") and not isinstance(day, str) else str(day)
    distances = {row["district"]: row["km_from_warehouse"] for row in district_rows()}
    group = [order for order in orders if order.get("delivery_date") == day_text]
    group.sort(key=lambda order: (distances.get(order.get("receiver_district"), 9999), order.get("order_id", "")))
    for index, order in enumerate(group, start=1):
        order["route_sequence"] = str(index)


def open_stop_count(orders, username):
    # Open stops are those not delivered and not failed.
    # The count is used only when a delivery day has no driver yet.
    return sum(
        1
        for order in orders
        if order.get("courier_username") == username
        and order.get("status") not in ("delivered", "delivery_failed")
    )


def choose_courier(orders, day):
    # A new stop joins the delivery person who already has that day.
    # An empty day goes to whoever has fewer open stops.
    day_text = day.isoformat() if hasattr(day, "isoformat") and not isinstance(day, str) else str(day)
    tally = {}
    for order in orders:
        if (
            order.get("delivery_date") == day_text
            and order.get("status") != "delivery_failed"
            and order.get("courier_username")
        ):
            name = order["courier_username"]
            tally[name] = tally.get(name, 0) + 1
    if tally:
        return sorted(tally.items(), key=lambda item: (-item[1], item[0]))[0][0]
    drivers = [row for row in read_table(USERS, USER_FIELDS) if row["role"] == "delivery"]
    drivers.sort(key=lambda row: (open_stop_count(orders, row["username"]), row["username"]))
    if not drivers:
        raise AppError("Add a delivery person before planning a route.")
    return drivers[0]["username"]


def build_quote(weight_kg, receiver_district=""):
    # Freight is calculated first, then a delivery day is chosen from remaining capacity.
    # Distance changes stop order, not the price.
    weight = parse_weight(weight_kg)
    receiver_district = str(receiver_district or "").strip()
    day = choose_delivery_date(read_table(ORDERS, ORDER_FIELDS), today(), weight)
    km = district_km(receiver_district) if receiver_district else None
    fee = freight_quote(weight)
    message = (
        f"Estimated freight {money(fee)} for {weight:g} kg. "
        f"Earliest delivery day with van capacity: {pretty_date(day)}."
    )
    if receiver_district:
        message += f" {receiver_district} is {km:g} km from the Kwai Chung warehouse."
    return {
        "freight_hkd": fee,
        "delivery_date": day.isoformat(),
        "km_from_warehouse": km,
        "message": message,
    }


def record_event(tracking_no, status, note, actor):
    # Parcel timeline shown when someone opens the order detail.
    # The actor is the username that caused the change.
    with _lock:
        rows = read_table(EVENTS, EVENT_FIELDS)
        rows.append(
            {
                "log_id": next_numeric_id(rows),
                "tracking_no": tracking_no,
                "status": status,
                "note": clean_text(note, 180),
                "actor": actor,
                "created_at": iso_now(),
            }
        )
        write_table(EVENTS, EVENT_FIELDS, rows)


def record_audit(actor, action, detail):
    # Staff trail for login and for changes that are not only a parcel status.
    # This is separate from the tracking timeline the customer sees.
    with _lock:
        rows = read_table(AUDIT, AUDIT_FIELDS)
        rows.append(
            {
                "log_id": next_numeric_id(rows),
                "actor": actor,
                "action": action,
                "detail": clean_text(detail, 180),
                "created_at": iso_now(),
            }
        )
        write_table(AUDIT, AUDIT_FIELDS, rows)


def can_see(user, order):
    # Hide other people's parcels. Callers turn a miss into "not found".
    # Admin sees every row. A driver sees only stops assigned to them.
    if user["role"] == "admin":
        return True
    if user["role"] == "delivery":
        return order["courier_username"] == user["username"]
    if user["role"] in CUSTOMER_ROLES:
        return user["username"] in (order["sender_username"], order["receiver_username"])
    return False


def find_order(orders, tracking_no):
    # Tracking number is the public id used in the URL.
    for order in orders:
        if order["tracking_no"] == tracking_no:
            return order
    return None


def sort_orders(orders):
    # Delivery day, then the suggested stop number, then the order id.
    def sort_key(order):
        # Missing stop numbers sort first so a bad row is easy to see.
        try:
            sequence = int(order.get("route_sequence") or 0)
        except ValueError:
            sequence = 0
        return (order.get("delivery_date") or "", sequence, order.get("order_id") or "")

    return sorted(orders, key=sort_key)


def present(order, user, users, districts):
    # Copy the row before adding labels so the CSV is not rewritten with display fields.
    # is_sender and is_receiver tell the shared dashboard which actions to offer.
    data = dict(order)
    data["weight_kg"] = float(order["weight_kg"])
    data["freight_hkd"] = float(order["freight_hkd"])
    try:
        data["route_sequence"] = int(order["route_sequence"] or 0)
    except ValueError:
        data["route_sequence"] = 0
    data["status_label"] = STATUS_LABELS.get(order["status"], order["status"] or "Unknown")
    data["is_sender"] = order["sender_username"] == user["username"]
    data["is_receiver"] = order["receiver_username"] == user["username"]
    driver = users.get(order["courier_username"])
    data["courier_name"] = driver["name"] if driver else order["courier_username"]
    place = districts.get(order["receiver_district"])
    if place:
        data["receiver_region"] = place["region"]
        data["km_from_warehouse"] = place["km_from_warehouse"]
    else:
        data["receiver_region"] = ""
        data["km_from_warehouse"] = None
    return data


def present_one(order, user):
    # Build the display maps once for a single order after a write.
    users = {row["username"]: row for row in read_table(USERS, USER_FIELDS)}
    districts = {row["district"]: row for row in district_rows()}
    return present(order, user, users, districts)


def orders_for(user):
    # Admin receives the full file. Everyone else receives only their own rows.
    # A sender also sees parcels they are due to receive, and the reverse.
    rows = read_table(ORDERS, ORDER_FIELDS)
    if user["role"] == "admin":
        chosen = rows
    elif user["role"] == "delivery":
        chosen = [order for order in rows if order["courier_username"] == user["username"]]
    elif user["role"] in CUSTOMER_ROLES:
        chosen = [
            order
            for order in rows
            if user["username"] in (order["sender_username"], order["receiver_username"])
        ]
    else:
        chosen = []
    users = {row["username"]: row for row in read_table(USERS, USER_FIELDS)}
    districts = {row["district"]: row for row in district_rows()}
    return [present(order, user, users, districts) for order in sort_orders(chosen)]


def events_for(tracking_no):
    # Status history for one tracking number, oldest first.
    rows = [row for row in read_table(EVENTS, EVENT_FIELDS) if row["tracking_no"] == tracking_no]
    rows.sort(key=lambda row: int(row["log_id"] or 0))
    return rows


def order_detail(user, tracking_no):
    # Same visibility rule as the list, plus the timeline.
    # An order that belongs to someone else is reported as missing.
    orders = read_table(ORDERS, ORDER_FIELDS)
    order = find_order(orders, tracking_no)
    if order is None or not can_see(user, order):
        raise AppError("Order not found.", 404)
    return {"order": present_one(order, user), "events": events_for(tracking_no)}


def ensure_customer(user):
    # Both sender and receiver logins may place an order.
    # Delivery staff and admin cannot create through this call.
    if user["role"] not in CUSTOMER_ROLES:
        raise AppError("Only a sender or receiver can place an order.", 403)


def ensure_admin(user):
    # Summary, people, audit, replan, and unrestricted edits belong to admin.
    # Other roles are refused rather than given a trimmed copy.
    if user["role"] != "admin":
        raise AppError("Only admin can open this.", 403)


def create_order(user, body):
    # Pack by placement date and weight, then number the stops nearest-first.
    # The sender identity comes from the login, not from the form.
    ensure_customer(user)
    with _lock:
        orders = read_table(ORDERS, ORDER_FIELDS)
        receiver = find_user(str(body.get("receiver_username") or "").strip())
        if receiver is None or receiver["role"] not in CUSTOMER_ROLES:
            raise AppError("Choose a sender or receiver account as the receiver.")
        if receiver["username"] == user["username"]:
            raise AppError("Choose another person as the receiver.")
        weight = parse_weight(body.get("weight_kg"))
        item = required_text(body.get("item_desc"), "goods description", 80)
        if len(item) < 2:
            raise AppError("Describe the goods in a few words.")
        sender_district = body.get("sender_district") or user["district"]
        receiver_district = body.get("receiver_district") or receiver["district"]
        district_km(sender_district)
        district_km(receiver_district)
        sender_address = required_text(body.get("sender_address") or user["address"], "pickup address", 120)
        receiver_address = required_text(
            body.get("receiver_address") or receiver["address"],
            "delivery address",
            120,
        )
        preferred = body.get("preferred_time") or PREFERRED_TIMES[1]
        if preferred not in PREFERRED_TIMES:
            raise AppError("Choose a preferred time.")
        day = choose_delivery_date(orders, today(), weight)
        number = next_order_number(orders)
        token = f"{number:03d}"
        order = {key: "" for key in ORDER_FIELDS}
        order.update(
            {
                "order_id": f"order{token}",
                "tracking_no": f"tracking{token}",
                "placement_date": today().isoformat(),
                "sender_username": user["username"],
                "sender_name": user["name"],
                "sender_phone": user["phone"],
                "sender_district": sender_district,
                "sender_address": sender_address,
                "receiver_username": receiver["username"],
                "receiver_name": receiver["name"],
                "receiver_phone": receiver["phone"],
                "receiver_district": receiver_district,
                "receiver_address": receiver_address,
                "item_desc": item,
                "weight_kg": compact_number(weight),
                "remarks": clean_text(body.get("remarks"), 240),
                "preferred_time": preferred,
                "status": "pending_pickup",
                "delivery_date": day.isoformat(),
                "warehouse": WAREHOUSE,
                "vehicle_id": VEHICLE_ID,
                "courier_username": choose_courier(orders, day),
                "freight_hkd": compact_number(freight_quote(weight)),
                "payment": "Cash on delivery",
                "created_at": iso_now(),
            }
        )
        orders.append(order)
        resequence(orders, day)
        write_table(ORDERS, ORDER_FIELDS, orders)
        record_event(order["tracking_no"], "pending_pickup", "Order placed by the sender", user["username"])
        record_audit(user["username"], "create_order", f"Placed {order['tracking_no']}")
        return present_one(order, user)


def _change(user, tracking_no, new_status, allowed_from, note):
    # Move one stop forward only from the stage that is allowed to precede it.
    # Admin may use the same steps; a driver may move only their own stops.
    if user["role"] not in ("delivery", "admin"):
        raise AppError("Only a delivery person or admin can move this stage.", 403)
    with _lock:
        orders = read_table(ORDERS, ORDER_FIELDS)
        order = find_order(orders, tracking_no)
        if order is None or not can_see(user, order):
            raise AppError("Order not found.", 404)
        if order["status"] not in allowed_from:
            current = STATUS_LABELS.get(order["status"], order["status"])
            target = STATUS_LABELS.get(new_status, new_status)
            raise AppError(f"This order is {current} and cannot move to {target}.")
        order["status"] = new_status
        write_table(ORDERS, ORDER_FIELDS, orders)
        record_event(tracking_no, new_status, note, user["username"])
        record_audit(user["username"], new_status, f"{tracking_no}: {note}")
        return present_one(order, user)


def confirm_pickup(user, tracking_no):
    # Driver records collection from the sender.
    # The parcel stays picked up until it is marked in transit.
    return _change(
        user,
        tracking_no,
        "picked_up",
        {"pending_pickup"},
        "Picked up from the sender",
    )


def mark_in_transit(user, tracking_no):
    # The parcel is on VAN-01 and the route has started.
    # The receiver still cannot sign until this stop is marked arrived.
    return _change(
        user,
        tracking_no,
        "in_transit",
        {"picked_up"},
        "Loaded on the vehicle and in transit",
    )


def arrive_for_signature(user, tracking_no):
    # This is the handoff stage from the proposal: out for delivery, waiting for a signature.
    # Only an in-transit stop can be marked arrived, so earlier stages stay in order.
    return _change(
        user,
        tracking_no,
        "out_for_delivery",
        {"in_transit"},
        "Arrived at the receiver for signature",
    )


def sign_pod(user, tracking_no, signer_name):
    # The receiver account signs, even when that person usually logs in as a sender.
    # The parcel must already be out for delivery, otherwise there is nothing to sign.
    with _lock:
        orders = read_table(ORDERS, ORDER_FIELDS)
        order = find_order(orders, tracking_no)
        if order is None or not can_see(user, order):
            raise AppError("Order not found.", 404)
        if user["role"] not in CUSTOMER_ROLES or order["receiver_username"] != user["username"]:
            raise AppError("Only the receiver can sign the proof of delivery.", 403)
        if order["status"] != "out_for_delivery":
            raise AppError("The delivery person has not marked this parcel as arrived yet.")
        name = required_text(signer_name, "signature name", 80)
        order["status"] = "delivered"
        order["pod_signed_by"] = name
        order["pod_signed_at"] = iso_now()
        order["fail_reason"] = ""
        write_table(ORDERS, ORDER_FIELDS, orders)
        record_event(tracking_no, "delivered", f"Signed by {name}", user["username"])
        record_audit(user["username"], "pod", f"{tracking_no} signed by {name}")
        return present_one(order, user)


def report_failure(user, tracking_no, reason):
    # Failure is allowed from any stage before delivery, including a missed pickup.
    # The reason is stored on the order and in the parcel history.
    if reason not in FAIL_REASONS:
        raise AppError("Choose a failure reason from the list.")
    if user["role"] not in ("delivery", "admin"):
        raise AppError("Only a delivery person or admin can report a failure.", 403)
    with _lock:
        orders = read_table(ORDERS, ORDER_FIELDS)
        order = find_order(orders, tracking_no)
        if order is None or not can_see(user, order):
            raise AppError("Order not found.", 404)
        if order["status"] in ("delivered", "delivery_failed"):
            raise AppError("This order is already finished.")
        order["status"] = "delivery_failed"
        order["fail_reason"] = reason
        write_table(ORDERS, ORDER_FIELDS, orders)
        record_event(tracking_no, "delivery_failed", reason, user["username"])
        record_audit(user["username"], "delivery_failed", f"{tracking_no}: {reason}")
        return present_one(order, user)


def admin_update(user, tracking_no, body):
    # Admin can correct weight, address, driver, remarks, and status directly.
    # Freight is recalculated from the weight so the row stays on the same rate.
    ensure_admin(user)
    with _lock:
        orders = read_table(ORDERS, ORDER_FIELDS)
        order = find_order(orders, tracking_no)
        if order is None:
            raise AppError("Order not found.", 404)
        weight = parse_weight(body.get("weight_kg", order["weight_kg"]))
        district = body.get("receiver_district") or order["receiver_district"]
        district_km(district)
        courier_name = str(body.get("courier_username") or order["courier_username"]).strip()
        courier = find_user(courier_name)
        if courier is None or courier["role"] != "delivery":
            raise AppError("Choose a delivery person.")
        new_status = body.get("status") or order["status"]
        if new_status not in STATUS_LABELS:
            raise AppError("Choose a valid status.")
        order["weight_kg"] = compact_number(weight)
        order["freight_hkd"] = compact_number(freight_quote(weight))
        order["receiver_district"] = district
        order["receiver_address"] = required_text(
            body.get("receiver_address", order["receiver_address"]),
            "delivery address",
            120,
        )
        order["remarks"] = clean_text(body.get("remarks", order["remarks"]), 240)
        order["courier_username"] = courier_name
        previous = order["status"]
        order["status"] = new_status
        if new_status != "delivered":
            order["pod_signed_by"] = ""
            order["pod_signed_at"] = ""
        if new_status == "delivery_failed":
            reason = body.get("fail_reason") or order["fail_reason"]
            if reason not in FAIL_REASONS:
                raise AppError("Choose a failure reason.")
            order["fail_reason"] = reason
        else:
            order["fail_reason"] = ""
        if order["delivery_date"]:
            resequence(orders, order["delivery_date"])
        write_table(ORDERS, ORDER_FIELDS, orders)
        if previous != new_status:
            record_event(
                tracking_no,
                new_status,
                f"Status set by admin from {STATUS_LABELS.get(previous, previous)}",
                user["username"],
            )
        record_audit(user["username"], "admin_update", f"Updated {tracking_no}")
        return present_one(order, user)


def replan_pending(user):
    # Only pending pickups move. Parcels already on the van keep their day.
    # Pending rows are cleared first so the 200 kg check does not count them twice.
    ensure_admin(user)
    with _lock:
        orders = read_table(ORDERS, ORDER_FIELDS)
        pending = [order for order in orders if order["status"] == "pending_pickup"]
        pending.sort(key=lambda order: (order["placement_date"], order["order_id"]))
        touched = {order["delivery_date"] for order in pending if order["delivery_date"]}
        for order in pending:
            order["delivery_date"] = ""
            order["courier_username"] = ""
            order["route_sequence"] = ""
        for order in pending:
            day = choose_delivery_date(orders, order["placement_date"], order["weight_kg"])
            order["delivery_date"] = day.isoformat()
            order["courier_username"] = choose_courier(orders, day)
            touched.add(order["delivery_date"])
        for day in sorted(item for item in touched if item):
            resequence(orders, day)
        write_table(ORDERS, ORDER_FIELDS, orders)
        record_audit(user["username"], "replan", f"Replanned {len(pending)} pending orders")
        return {"updated": len(pending), "loads": loads_by_day(orders)}


def loads_by_day(orders):
    # Sum the kilograms already assigned to each delivery date.
    # Failed orders do not occupy the vehicle; delivered orders still do.
    buckets = {}
    counts = {}
    for order in orders:
        if order["status"] == "delivery_failed" or not order["delivery_date"]:
            continue
        day = order["delivery_date"]
        buckets[day] = buckets.get(day, 0) + grams(order["weight_kg"])
        counts[day] = counts.get(day, 0) + 1
    loads = []
    for day in sorted(buckets):
        kg = buckets[day] / 100
        loads.append(
            {
                "delivery_date": day,
                "weight_kg": kg,
                "order_count": counts[day],
                "vehicle_max_kg": VEHICLE_MAX_KG,
                "over_capacity": buckets[day] > grams(VEHICLE_MAX_KG),
            }
        )
    return loads


def summary(user):
    # Counts and vehicle loads for the operations desk.
    # The 3 Jan sample is expected to show as over the 200 kg limit.
    ensure_admin(user)
    orders = read_table(ORDERS, ORDER_FIELDS)
    counts = {key: 0 for key in STATUS_LABELS}
    for order in orders:
        counts[order["status"]] = counts.get(order["status"], 0) + 1
    return {
        "order_count": len(orders),
        "status_counts": [
            {"status": key, "label": label, "count": counts.get(key, 0)}
            for key, label in STATUS_LABELS.items()
        ],
        "loads": loads_by_day(orders),
    }


def list_users(user):
    # Account list for admin, without passwords.
    ensure_admin(user)
    return demo_people()


def list_audit(user, limit=30):
    # Newest staff actions first, capped so the page stays short.
    ensure_admin(user)
    rows = read_table(AUDIT, AUDIT_FIELDS)
    rows.sort(key=lambda row: int(row["log_id"] or 0), reverse=True)
    return rows[:limit]


def meta():
    # Shared settings the screens display, so the rate and the limit live in one place.
    return {
        "warehouse": WAREHOUSE,
        "warehouse_district": "Kwai Chung",
        "vehicle_id": VEHICLE_ID,
        "vehicle_max_kg": VEHICLE_MAX_KG,
        "rate_hkd_per_kg": RATE_HKD_PER_KG,
        "lag_days": DELIVERY_LAG_DAYS,
        "districts": district_rows(),
        "preferred_times": PREFERRED_TIMES,
        "fail_reasons": FAIL_REASONS,
        "statuses": [{"status": key, "label": label} for key, label in STATUS_LABELS.items()],
    }
