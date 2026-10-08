"""Rewrite the CSV database with the classroom sample.

Run `python3 server/seed_data.py --yes` from the project folder to restore the demo.
This deletes orders created during a presentation.
"""

import sys

from services import (
    AUDIT,
    AUDIT_FIELDS,
    DATA,
    DEMO_PASSWORD,
    DISTRICTS,
    DISTRICT_FIELDS,
    EVENTS,
    EVENT_FIELDS,
    ORDERS,
    ORDER_FIELDS,
    RATE_HKD_PER_KG,
    USERS,
    USER_FIELDS,
    VEHICLE_ID,
    WAREHOUSE,
    write_table,
)


def build_users():
    # Passwords are plaintext because the classroom database is a CSV file.
    # Sender and receiver accounts share one dashboard; the role only picks the first tab.
    rows = [
        ("chan.tm", "sender", "Chan Tai Man", "9123 0001", "Mong Kok", "18 Nathan Road"),
        ("cheung.cy", "sender", "Cheung Chi Yuen", "9123 0003", "Shatin", "8 Shatin Centre Street"),
        ("wong.ml", "receiver", "Wong Mei Ling", "9123 0002", "Yuen Long", "21 Castle Peak Road"),
        ("lam.kh", "receiver", "Lam Ka Hei", "9123 0004", "Kwun Tong", "100 Kwun Tong Road"),
        ("ho.sy", "receiver", "Ho Siu Yan", "9123 0005", "Wan Chai", "15 Hennessy Road"),
        ("tse.wh", "receiver", "Tse Wai Hang", "9123 0006", "Kwai Chung", "5 Kwai Chung Road"),
        ("lee.kf", "delivery", "Lee Ka Fai", "9123 1001", "Kwai Chung", "Kwai Chung Warehouse"),
        ("ng.sy", "delivery", "Ng Siu Ying", "9123 1002", "Kwai Chung", "Kwai Chung Warehouse"),
        ("admin", "admin", "Admin Staff", "9123 2001", "Kwai Chung", "Kwai Chung Warehouse"),
    ]
    people = []
    for username, role, name, phone, district, address in rows:
        people.append(
            {
                "username": username,
                "password": DEMO_PASSWORD,
                "role": role,
                "name": name,
                "phone": phone,
                "email": f"{username}@demo.local",
                "district": district,
                "address": address,
            }
        )
    return people


def build_orders(users):
    # order001 to order009 are the proposal figures, including the 230 kg day on 3 Jan 2027.
    # order010 is a completed signature; the overweight day stays flagged until pending orders are replanned.
    by_name = {row["username"]: row for row in users}

    def shipment(
        number,
        sender,
        receiver,
        item,
        weight,
        placed,
        delivery,
        sequence,
        status,
        courier,
        preferred,
        remarks,
        created,
        pod_by="",
        pod_at="",
    ):
        # Copy name and phone onto the order so the row still reads clearly in the CSV.
        # Delivery location is the receiver district from the proposal sample.
        sender_row = by_name[sender]
        receiver_row = by_name[receiver]
        token = f"{number:03d}"
        return {
            "order_id": f"order{token}",
            "tracking_no": f"tracking{token}",
            "placement_date": placed,
            "sender_username": sender,
            "sender_name": sender_row["name"],
            "sender_phone": sender_row["phone"],
            "sender_district": sender_row["district"],
            "sender_address": sender_row["address"],
            "receiver_username": receiver,
            "receiver_name": receiver_row["name"],
            "receiver_phone": receiver_row["phone"],
            "receiver_district": receiver_row["district"],
            "receiver_address": receiver_row["address"],
            "item_desc": item,
            "weight_kg": str(weight),
            "remarks": remarks,
            "preferred_time": preferred,
            "status": status,
            "delivery_date": delivery,
            "route_sequence": str(sequence),
            "warehouse": WAREHOUSE,
            "vehicle_id": VEHICLE_ID,
            "courier_username": courier,
            "freight_hkd": str(weight * RATE_HKD_PER_KG),
            "payment": "Cash on delivery",
            "pod_signed_by": pod_by,
            "pod_signed_at": pod_at,
            "fail_reason": "",
            "created_at": created,
        }

    morning = "Morning (09:00-12:00)"
    afternoon = "Afternoon (12:00-18:00)"
    evening = "Evening (18:00-21:00)"
    return [
        shipment(1, "wong.ml", "chan.tm", "Boxed documents", 30, "2026-12-28", "2027-01-02", 1, "out_for_delivery", "lee.kf", morning, "Handle with care", "2026-12-28T09:00:00"),
        shipment(2, "chan.tm", "cheung.cy", "Packaged snacks", 60, "2026-12-28", "2027-01-02", 2, "in_transit", "lee.kf", afternoon, "Keep dry", "2026-12-28T09:10:00"),
        shipment(3, "chan.tm", "wong.ml", "Folded clothes", 80, "2026-12-28", "2027-01-02", 3, "in_transit", "lee.kf", afternoon, "", "2026-12-28T09:20:00"),
        shipment(4, "lam.kh", "wong.ml", "Books", 15, "2026-12-28", "2027-01-02", 4, "in_transit", "lee.kf", evening, "", "2026-12-28T09:30:00"),
        shipment(5, "ho.sy", "chan.tm", "Household goods", 40, "2026-12-29", "2027-01-03", 2, "pending_pickup", "ng.sy", morning, "Call on arrival", "2026-12-29T09:00:00"),
        shipment(6, "chan.tm", "lam.kh", "Dry groceries", 30, "2026-12-29", "2027-01-03", 3, "pending_pickup", "ng.sy", afternoon, "", "2026-12-29T09:10:00"),
        shipment(7, "wong.ml", "ho.sy", "Spare parts", 80, "2026-12-29", "2027-01-03", 4, "pending_pickup", "ng.sy", afternoon, "", "2026-12-29T09:20:00"),
        shipment(8, "cheung.cy", "wong.ml", "Festival goods", 50, "2026-12-29", "2027-01-03", 5, "pending_pickup", "ng.sy", evening, "", "2026-12-29T09:30:00"),
        shipment(9, "lam.kh", "tse.wh", "Office supplies", 30, "2026-12-29", "2027-01-03", 1, "pending_pickup", "ng.sy", morning, "Near the warehouse", "2026-12-29T09:40:00"),
        shipment(10, "wong.ml", "chan.tm", "Greeting cards", 10, "2026-12-22", "2026-12-27", 1, "delivered", "lee.kf", morning, "", "2026-12-22T10:00:00", "Chan Tai Man", "2026-12-27T15:20:00"),
    ]


def build_events():
    # The timeline matches each order status so a fresh detail view is not empty.
    # Ids follow this list order.
    rows = [
        ("tracking001", "pending_pickup", "Order placed by the sender", "wong.ml", "2026-12-28T09:00:00"),
        ("tracking001", "picked_up", "Picked up from the sender", "lee.kf", "2027-01-02T08:05:00"),
        ("tracking001", "in_transit", "Loaded on the vehicle and in transit", "lee.kf", "2027-01-02T08:30:00"),
        ("tracking001", "out_for_delivery", "Arrived at the receiver for signature", "lee.kf", "2027-01-02T09:05:00"),
        ("tracking002", "pending_pickup", "Order placed by the sender", "chan.tm", "2026-12-28T09:10:00"),
        ("tracking002", "picked_up", "Picked up from the sender", "lee.kf", "2027-01-02T08:10:00"),
        ("tracking002", "in_transit", "Loaded on the vehicle and in transit", "lee.kf", "2027-01-02T08:30:00"),
        ("tracking003", "pending_pickup", "Order placed by the sender", "chan.tm", "2026-12-28T09:20:00"),
        ("tracking003", "picked_up", "Picked up from the sender", "lee.kf", "2027-01-02T08:16:00"),
        ("tracking003", "in_transit", "Loaded on the vehicle and in transit", "lee.kf", "2027-01-02T08:30:00"),
        ("tracking004", "pending_pickup", "Order placed by the sender", "lam.kh", "2026-12-28T09:30:00"),
        ("tracking004", "picked_up", "Picked up from the sender", "lee.kf", "2027-01-02T08:22:00"),
        ("tracking004", "in_transit", "Loaded on the vehicle and in transit", "lee.kf", "2027-01-02T08:30:00"),
        ("tracking005", "pending_pickup", "Order placed by the sender", "ho.sy", "2026-12-29T09:00:00"),
        ("tracking006", "pending_pickup", "Order placed by the sender", "chan.tm", "2026-12-29T09:10:00"),
        ("tracking007", "pending_pickup", "Order placed by the sender", "wong.ml", "2026-12-29T09:20:00"),
        ("tracking008", "pending_pickup", "Order placed by the sender", "cheung.cy", "2026-12-29T09:30:00"),
        ("tracking009", "pending_pickup", "Order placed by the sender", "lam.kh", "2026-12-29T09:40:00"),
        ("tracking010", "pending_pickup", "Order placed by the sender", "wong.ml", "2026-12-22T10:00:00"),
        ("tracking010", "picked_up", "Picked up from the sender", "lee.kf", "2026-12-27T08:10:00"),
        ("tracking010", "in_transit", "Loaded on the vehicle and in transit", "lee.kf", "2026-12-27T08:30:00"),
        ("tracking010", "out_for_delivery", "Arrived at the receiver for signature", "lee.kf", "2026-12-27T09:15:00"),
        ("tracking010", "delivered", "Signed by Chan Tai Man", "chan.tm", "2026-12-27T15:20:00"),
    ]
    events = []
    for index, (tracking, status, note, actor, created) in enumerate(rows, start=1):
        events.append(
            {
                "log_id": str(index),
                "tracking_no": tracking,
                "status": status,
                "note": note,
                "actor": actor,
                "created_at": created,
            }
        )
    return events


def build_districts():
    # Distances are teaching numbers from Kwai Chung, not a live map.
    # The route sorts by this column, nearest first.
    # Latitude and longitude place the same districts on the tracking map.
    raw = [
        ("Kwai Chung", "New Territories", 0, 22.3633, 114.1310),
        ("Tsuen Wan", "New Territories", 4, 22.3707, 114.1145),
        ("Tsing Yi", "New Territories", 5, 22.3456, 114.1072),
        ("Sham Shui Po", "Kowloon", 8, 22.3308, 114.1622),
        ("Mong Kok", "Kowloon", 9, 22.3193, 114.1694),
        ("Yau Ma Tei", "Kowloon", 10, 22.3116, 114.1705),
        ("Shatin", "New Territories", 11, 22.3816, 114.1888),
        ("Kowloon City", "Kowloon", 11, 22.3282, 114.1919),
        ("Wong Tai Sin", "Kowloon", 12, 22.3417, 114.1936),
        ("Tsim Sha Tsui", "Kowloon", 13, 22.2975, 114.1722),
        ("Kwun Tong", "Kowloon", 14, 22.3132, 114.2258),
        ("Ma On Shan", "New Territories", 14, 22.4245, 114.2320),
        ("Tai Po", "New Territories", 16, 22.4506, 114.1688),
        ("Wan Chai", "Hong Kong Island", 16, 22.2770, 114.1728),
        ("Causeway Bay", "Hong Kong Island", 17, 22.2803, 114.1848),
        ("Tuen Mun", "New Territories", 18, 22.3910, 113.9774),
        ("Central", "Hong Kong Island", 18, 22.2818, 114.1582),
        ("North Point", "Hong Kong Island", 19, 22.2914, 114.2002),
        ("Yuen Long", "New Territories", 22, 22.4446, 114.0222),
        ("Fanling", "New Territories", 24, 22.4922, 114.1388),
    ]
    return [
        {
            "district": name,
            "region": region,
            "km_from_warehouse": str(km),
            "latitude": f"{lat:.4f}",
            "longitude": f"{lng:.4f}",
        }
        for name, region, km, lat, lng in raw
    ]


def build_audit():
    # One opening line so the admin audit list is not blank before anyone logs in.
    return [
        {
            "log_id": "1",
            "actor": "system",
            "action": "demo_seed",
            "detail": "Loaded the proposal sample and one completed delivery",
            "created_at": "2026-12-22T08:00:00",
        }
    ]


def write_demo():
    # Replace the CSV database with the classroom sample.
    # Orders created during a demo are removed on purpose.
    DATA.mkdir(parents=True, exist_ok=True)
    users = build_users()
    write_table(USERS, USER_FIELDS, users)
    write_table(ORDERS, ORDER_FIELDS, build_orders(users))
    write_table(DISTRICTS, DISTRICT_FIELDS, build_districts())
    write_table(EVENTS, EVENT_FIELDS, build_events())
    write_table(AUDIT, AUDIT_FIELDS, build_audit())


if __name__ == "__main__":
    if "--yes" not in sys.argv:
        raise SystemExit("This overwrites server/data/*.csv. Run: python3 server/seed_data.py --yes")
    write_demo()
    print("Wrote a fresh demo database in server/data/.")
