"""Read and write the CSVs behind Metropolitan Logistics.

The Kwai Chung warehouse has one van. We find a day with room for each parcel,
then number that day's stops by distance from the warehouse.
"""

import csv
import hmac
import json
import threading
import urllib.error
import urllib.request
from datetime import datetime, timedelta, timezone
from pathlib import Path

# Use the folder beside this file so the server can start from any directory.
ROOT = Path(__file__).resolve().parent
DATA = ROOT / "data"

# The warehouse uses Hong Kong time even if the server is running elsewhere.
HK = timezone(timedelta(hours=8))

WAREHOUSE = "Kwai Chung Warehouse"
VEHICLE_ID = "VAN-01"
VEHICLE_MAX_KG = 200
RATE_HKD_PER_KG = 8
# The proposal gives the warehouse five days before the earliest delivery.
DELIVERY_LAG_DAYS = 5
DEMO_PASSWORD = "demo123"

# Either customer role can send or receive a parcel on the same dashboard.
CUSTOMER_ROLES = {"sender", "receiver"}

# List the regular delivery stages first. A problem like a missed pickup can
# end the delivery early.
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

# The distance column sets stop order. The map needs the coordinates to draw the route.
DISTRICT_FIELDS = ["district", "region", "km_from_warehouse", "latitude", "longitude"]
EVENT_FIELDS = ["log_id", "tracking_no", "status", "note", "actor", "created_at"]
AUDIT_FIELDS = ["log_id", "actor", "action", "detail", "created_at"]

ORDERS = "orders.csv"
USERS = "users.csv"
DISTRICTS = "districts.csv"
EVENTS = "status_log.csv"
AUDIT = "audit_log.csv"

# Hold the same lock across a read, edit, and write. It needs to be reentrant
# because the CSV helpers also take the lock.
_lock = threading.RLock()


class AppError(Exception):
    # The API can send these messages back with the matching HTTP status.
    def __init__(self, message, status=400):
        super().__init__(message)
        self.status = status


def read_table(filename, fields):
    # The files are small enough to read in full. A missing file is a setup error.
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
    # Finish writing the temporary file before replacing the original. Catch missing
    # keys here so a row with the wrong shape can't silently lose data.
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
    # Midnight in Hong Kong starts the next day for bookings.
    return datetime.now(HK).date()


def iso_now():
    # Saved timestamps are Hong Kong wall-clock time with no UTC offset attached.
    return datetime.now(HK).strftime("%Y-%m-%dT%H:%M:%S")


def as_date(value):
    # Pass date objects through. For stored text, the first ten characters are the date.
    if hasattr(value, "isoformat") and not isinstance(value, str):
        return value
    try:
        return datetime.strptime(str(value)[:10], "%Y-%m-%d").date()
    except ValueError as exc:
        raise AppError("A date in the order file is not valid.") from exc


def pretty_date(value):
    # Use English month names regardless of the server's locale.
    months = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"]
    day = as_date(value)
    return f"{day.day} {months[day.month - 1]} {day.year}"


def grams(value):
    # Add weights in hundredths of a kilogram to avoid float drift at the van limit.
    # Each unit here is 10 g.
    return int(round(float(value) * 100))


def compact_number(value):
    # Use '20' for a whole number and '20.50' for a fraction in the CSV.
    number = round(float(value), 2)
    if number.is_integer():
        return str(int(number))
    return f"{number:.2f}"


def money(amount):
    # Keep two decimal places on quotes, even when the fee is a whole dollar.
    return f"HK${float(amount):.2f}"


def clean_text(value, limit):
    # Flatten pasted text to one line and prefix formula-like values with an apostrophe
    # so they're treated as text when someone opens the CSV in a spreadsheet.
    text = " ".join(str(value or "").split())
    if text[:1] in "=+-@":
        text = "'" + text
    return text[:limit]


def required_text(value, label, limit):
    # Use the field's label in the error so the user knows what to fill in.
    text = clean_text(value, limit)
    if not text:
        raise AppError(f"Enter the {label}.")
    return text


def parse_weight(value):
    # Accept 0.1 kg up to one vanload. A parcel has to fit on a single trip.
    try:
        weight = round(float(value), 2)
    except (TypeError, ValueError) as exc:
        raise AppError("Weight must be a number.") from exc
    if weight < 0.1 or grams(weight) > grams(VEHICLE_MAX_KG):
        raise AppError(f"Weight must be between 0.1 and {VEHICLE_MAX_KG:g} kg.")
    return weight


def next_numeric_id(rows):
    # Start one above the largest log ID, even if the file has gaps.
    best = 0
    for row in rows:
        try:
            best = max(best, int(row["log_id"]))
        except (TypeError, ValueError):
            continue
    return str(best + 1)


def next_order_number(orders):
    # Order and tracking IDs share one sequence. Continue from the largest order number.
    best = 0
    for order in orders:
        digits = "".join(char for char in order["order_id"] if char.isdigit())
        if digits:
            best = max(best, int(digits))
    return best + 1


def find_user(username):
    # This returns the raw CSV row, including the password. Use public_user at the API boundary.
    for row in read_table(USERS, USER_FIELDS):
        if row["username"] == username:
            return row
    return None


def public_user(user):
    # Leave the password behind and give the browser a label it can display for the role.
    data = {key: user[key] for key in USER_FIELDS if key != "password"}
    data["role_label"] = ROLE_LABELS.get(user["role"], user["role"])
    return data


def demo_people():
    # Group the login buttons by role and sort each group by name.
    people = [public_user(row) for row in read_table(USERS, USER_FIELDS)]
    order = {"sender": 0, "receiver": 1, "delivery": 2, "admin": 3}
    people.sort(key=lambda person: (order.get(person["role"], 9), person["name"]))
    return people


def password_hint():
    # Offer the password hint only if every account still uses the demo password.
    passwords = {row["password"] for row in read_table(USERS, USER_FIELDS)}
    if passwords == {DEMO_PASSWORD}:
        return DEMO_PASSWORD
    return ""


def authenticate(username, password):
    # Use one error for unknown accounts and wrong passwords so the form gives
    # away as little as possible about which usernames exist.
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
    # List nearby districts first in the dropdowns, using the same distances as the planner.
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
    # Require a known district so every planned stop has a warehouse distance.
    for row in district_rows():
        if row["district"] == name:
            return row["km_from_warehouse"]
    raise AppError("Choose a district we deliver to.")


# Cache routes after a successful lookup. A later request can retry a failed lookup.
_route_cache = {}
# The classroom demo gets road geometry from the public OSRM endpoint.
OSRM_URL = "https://router.project-osrm.org/route/v1/driving/{coords}?overview=full&geometries=geojson"


def parse_route_points(text):
    # Read the map's latitude/longitude pairs in order and skip nearly identical neighbours.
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
    # Get the road path for the map. The planner gets its stop order from the CSV distances.
    key = tuple((round(lat, 5), round(lng, 5)) for lat, lng in points)
    with _lock:
        cached = _route_cache.get(key)
    if cached is not None:
        return cached
    # OSRM expects longitude before latitude. The map uses latitude first.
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
    # The send form uses these profiles to fill in the recipient's district and address.
    # Leave the current account out of the picker.
    people = []
    for row in read_table(USERS, USER_FIELDS):
        if row["role"] not in CUSTOMER_ROLES or row["username"] == user["username"]:
            continue
        people.append(public_user(row))
    people.sort(key=lambda person: person["name"])
    return people


def freight_quote(weight_kg):
    # Use the same per-kilogram rate for estimates and saved orders.
    return round(float(weight_kg) * RATE_HKD_PER_KG, 2)


def choose_delivery_date(orders, placement, weight_kg):
    # Try up to 21 dates, starting five days after the order was placed.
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
    # Number the nearest drop-off from Kwai Chung first. Break distance ties by order ID
    # so the two Yuen Long stops have a consistent order.
    day_text = day.isoformat() if hasattr(day, "isoformat") and not isinstance(day, str) else str(day)
    distances = {row["district"]: row["km_from_warehouse"] for row in district_rows()}
    group = [order for order in orders if order.get("delivery_date") == day_text]
    group.sort(key=lambda order: (distances.get(order.get("receiver_district"), 9999), order.get("order_id", "")))
    for index, order in enumerate(group, start=1):
        order["route_sequence"] = str(index)


def open_stop_count(orders, username):
    # Compare unfinished stops across all dates when assigning an unclaimed day.
    return sum(
        1
        for order in orders
        if order.get("courier_username") == username
        and order.get("status") not in ("delivered", "delivery_failed")
    )


def choose_courier(orders, day):
    # Give the new stop to the driver with the most non-failed stops that day.
    # Otherwise, pick the driver with the fewest unfinished stops overall.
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
    # The send form can ask for a quote before a district is selected. Any distance
    # shown in the quote is for reference. The price depends on weight alone.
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
    # Add a line to the parcel's tracking history with the username behind the change.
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
    # The admin audit log covers sign-ins and actions like replanning that don't
    # belong on a single parcel's timeline.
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
    # Admin can see every parcel. Drivers get their assigned stops and customers get
    # parcels they send or receive.
    if user["role"] == "admin":
        return True
    if user["role"] == "delivery":
        return order["courier_username"] == user["username"]
    if user["role"] in CUSTOMER_ROLES:
        return user["username"] in (order["sender_username"], order["receiver_username"])
    return False


def find_order(orders, tracking_no):
    # Order links use the tracking number customers receive.
    for order in orders:
        if order["tracking_no"] == tracking_no:
            return order
    return None


def sort_orders(orders):
    # Group stops by delivery day, with route order within each day.
    def sort_key(order):
        # Put stops with missing or invalid numbers near the top so they stand out.
        try:
            sequence = int(order.get("route_sequence") or 0)
        except ValueError:
            sequence = 0
        return (order.get("delivery_date") or "", sequence, order.get("order_id") or "")

    return sorted(orders, key=sort_key)


def present(order, user, users, districts):
    # Add display fields to a copy of the CSV row. The dashboard uses the sender
    # and receiver flags to decide which actions to show for this parcel.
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
    # The detail view and write responses only need to look up labels for one order.
    users = {row["username"]: row for row in read_table(USERS, USER_FIELDS)}
    districts = {row["district"]: row for row in district_rows()}
    return present(order, user, users, districts)


def orders_for(user):
    # For customers, check both usernames on each parcel. Someone who usually
    # sends may also have deliveries coming in.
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
    # Use the log IDs to keep events in history order even when timestamps match.
    rows = [row for row in read_table(EVENTS, EVENT_FIELDS) if row["tracking_no"] == tracking_no]
    rows.sort(key=lambda row: int(row["log_id"] or 0))
    return rows


def order_detail(user, tracking_no):
    # Share the order and its history only with someone who can see the parcel.
    # A 404 also keeps someone from probing for another customer's tracking number.
    orders = read_table(ORDERS, ORDER_FIELDS)
    order = find_order(orders, tracking_no)
    if order is None or not can_see(user, order):
        raise AppError("Order not found.", 404)
    return {"order": present_one(order, user), "events": events_for(tracking_no)}


def ensure_customer(user):
    # Both customer roles can use the Send tab to place an order.
    if user["role"] not in CUSTOMER_ROLES:
        raise AppError("Only a sender or receiver can place an order.", 403)


def ensure_admin(user):
    # The operations desk needs admin access for its reports and planning actions.
    if user["role"] != "admin":
        raise AppError("Only admin can open this.", 403)


def create_order(user, body):
    # Use the signed-in account as the sender. Once the parcel fits on a delivery
    # day, add it to that day's route and number the stops again.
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
    # Check that this driver can see the stop and that it is at the expected stage
    # before recording a change. Admin can use the same steps on any stop.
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
    # Collection is a separate step from loading the parcel onto the van.
    return _change(
        user,
        tracking_no,
        "picked_up",
        {"pending_pickup"},
        "Picked up from the sender",
    )


def mark_in_transit(user, tracking_no):
    # Mark the parcel as travelling once it has been collected and loaded.
    return _change(
        user,
        tracking_no,
        "in_transit",
        {"picked_up"},
        "Loaded on the vehicle and in transit",
    )


def arrive_for_signature(user, tracking_no):
    # The handoff starts when the driver reaches the receiver. This opens signing.
    return _change(
        user,
        tracking_no,
        "out_for_delivery",
        {"in_transit"},
        "Arrived at the receiver for signature",
    )


def sign_pod(user, tracking_no, signer_name):
    # Once arrival is recorded, the customer named as the receiver on this parcel
    # can sign. Their usual account role can still be sender.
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
    # From any open stage, the assigned driver or admin can record a failure.
    # Keep the reason on the parcel and in its tracking history.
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
    # Use the normal freight rate after a weight edit. Admin can set a status
    # directly when correcting an order.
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
        # Clear signature or failure details when they no longer match the status.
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
    # Rebook pending pickups oldest first. Keep the dates on the other orders.
    ensure_admin(user)
    with _lock:
        orders = read_table(ORDERS, ORDER_FIELDS)
        pending = [order for order in orders if order["status"] == "pending_pickup"]
        pending.sort(key=lambda order: (order["placement_date"], order["order_id"]))
        touched = {order["delivery_date"] for order in pending if order["delivery_date"]}
        # Release the old slots first so each pending parcel uses capacity only once.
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
    # Count completed deliveries toward the day's load. A failed order frees its slot.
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
    # The sample on 3 January deliberately exceeds 200 kg so the desk shows
    # a day that needs replanning.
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
    # Reuse the public profiles used by the login screen for the admin list.
    ensure_admin(user)
    return demo_people()


def list_audit(user, limit=30):
    # The desk shows the latest entries. Log IDs keep their order when times match.
    ensure_admin(user)
    rows = read_table(AUDIT, AUDIT_FIELDS)
    rows.sort(key=lambda row: int(row["log_id"] or 0), reverse=True)
    return rows[:limit]


def meta():
    # Give the browser the same limits, labels, and choices the server uses.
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
