"""Flask pages and JSON endpoints for Metropolitan Logistics.

The session keeps the username. We look up the account on each request that
uses it so changes in the user CSV take effect without another login.
"""

import os
from functools import wraps
from pathlib import Path

from flask import Flask, jsonify, redirect, render_template, request, session, url_for

import services
from services import AppError

# Find the client files relative to this module so the launch directory doesn't matter.
CLIENT_DIR = Path(__file__).resolve().parent.parent / "client"
app = Flask(
    __name__,
    template_folder=str(CLIENT_DIR / "templates"),
    static_folder=str(CLIENT_DIR / "static"),
)
app.secret_key = os.environ.get("AMBIENT_SECRET", "ambient-demo-secret")
app.config["SESSION_COOKIE_HTTPONLY"] = True
app.config["SESSION_COOKIE_SAMESITE"] = "Lax"
app.config["MAX_CONTENT_LENGTH"] = 64 * 1024
app.json.ensure_ascii = False


def current_user():
    # A session may outlive its account. Clear it if the username is gone from the CSV.
    username = session.get("username")
    if not username:
        return None
    user = services.find_user(username)
    if user is None:
        session.clear()
        return None
    return user


def endpoint(fn):
    # Send JSON errors to the client. A 401 tells it to return to the login page.
    @wraps(fn)
    def wrapper(*args, **kwargs):
        user = current_user()
        if user is None:
            return jsonify(error="Please log in."), 401
        try:
            return fn(user, *args, **kwargs)
        except AppError as exc:
            return jsonify(error=str(exc)), exc.status

    return wrapper


def payload():
    # Require a JSON object so the write handlers can look up fields by name.
    data = request.get_json(silent=True)
    if not isinstance(data, dict):
        raise AppError("Send a JSON object.")
    return data


def account_groups():
    # Keep the role cards in demo order and skip any group with no accounts.
    notes = {
        "sender": "Opens on Send. The same person can switch to Receive and sign for incoming goods.",
        "receiver": "Opens on Receive. The same person can switch to Send and place an order.",
        "delivery": "Sees only the stops assigned to them, in nearest-first route order.",
        "admin": "Sees every order, vehicle load, user, and audit line.",
    }
    titles = {
        "sender": "Sender",
        "receiver": "Receiver",
        "delivery": "Delivery person",
        "admin": "Admin",
    }
    grouped = {key: [] for key in titles}
    for person in services.demo_people():
        grouped.setdefault(person["role"], []).append(person)
    return [
        {"role": key, "title": titles[key], "note": notes[key], "people": grouped[key]}
        for key in titles
        if grouped[key]
    ]


def login_context(error):
    # Read the account picker and password hint from the CSV each time the form opens.
    return render_template(
        "login.html",
        error=error,
        groups=account_groups(),
        password_hint=services.password_hint(),
    )


@app.get("/")
def login_page():
    # The home URL doubles as a shortcut to the dashboard for signed-in users.
    if current_user():
        return redirect(url_for("dashboard_page"))
    return login_context("")


@app.post("/login")
def login_submit():
    try:
        user = services.authenticate(request.form.get("username", ""), request.form.get("password", ""))
    except AppError as exc:
        # Keep the demo account picker available when the user needs to try again.
        return login_context(str(exc)), 400
    services.record_audit(user["username"], "login", "Logged in")
    # Start with a clean session so it carries only the username that just signed in.
    session.clear()
    session["username"] = user["username"]
    return redirect(url_for("dashboard_page"))


@app.post("/logout")
def logout():
    # An expired session still goes back to login, but there's no account to audit.
    user = current_user()
    if user:
        services.record_audit(user["username"], "logout", "Logged out")
    session.clear()
    return redirect(url_for("login_page"))


@app.get("/dashboard")
def dashboard_page():
    # Everyone gets the same page template. app.js fills in the panels for their role.
    user = current_user()
    if user is None:
        return redirect(url_for("login_page"))
    me = services.public_user(user)
    me["default_tab"] = "receive" if user["role"] == "receiver" else "send"
    return render_template("dashboard.html", me=me)


@app.get("/api/me")
@endpoint
def current_profile(user):
    # Match the profile embedded in the dashboard, including its starting tab.
    data = services.public_user(user)
    data["default_tab"] = "receive" if user["role"] == "receiver" else "send"
    return jsonify(user=data)


@app.get("/api/meta")
@endpoint
def meta(_user):
    # Keep the freight rate, van limit, and dropdown options in sync with the UI.
    return jsonify(services.meta())


@app.get("/api/route")
@endpoint
def route_line(_user):
    # The map uses its own route preview if it can't load the road geometry here.
    points = services.parse_route_points(request.args.get("points", ""))
    return jsonify(line=services.driving_line(points))


@app.get("/api/directory")
@endpoint
def people_directory(user):
    # The receiver picker lists other customer accounts. It leaves out the current user.
    return jsonify(people=services.directory(user))


@app.get("/api/orders")
@endpoint
def list_orders(user):
    # Both customer roles see their incoming and outgoing parcels in this one response.
    return jsonify(orders=services.orders_for(user))


@app.get("/api/orders/<tracking_no>")
@endpoint
def order_detail(user, tracking_no):
    # Use the same 404 for a missing parcel and one the caller can't see.
    return jsonify(services.order_detail(user, tracking_no))


@app.post("/api/estimate")
@endpoint
def estimate(_user):
    # Any signed-in account can get a quote. Only customers can place orders.
    body = payload()
    district = body.get("receiver_district") or ""
    return jsonify(services.build_quote(body.get("weight_kg"), district))


@app.post("/api/orders")
@endpoint
def place_order(user):
    # Return the scheduled order so the UI can show its tracking number right away.
    order = services.create_order(user, payload())
    return jsonify(order=order), 201


@app.post("/api/orders/<tracking_no>/pickup")
@endpoint
def pickup(user, tracking_no):
    # Record collection first. Loading the parcel is a separate step.
    return jsonify(order=services.confirm_pickup(user, tracking_no))


@app.post("/api/orders/<tracking_no>/transit")
@endpoint
def transit(user, tracking_no):
    # The parcel can go in transit once pickup has been confirmed.
    return jsonify(order=services.mark_in_transit(user, tracking_no))


@app.post("/api/orders/<tracking_no>/arrive")
@endpoint
def arrive(user, tracking_no):
    # Arrival opens the signature step for the receiver.
    return jsonify(order=services.arrive_for_signature(user, tracking_no))


@app.post("/api/orders/<tracking_no>/pod")
@endpoint
def pod(user, tracking_no):
    # A saved signature marks the parcel delivered in the same request.
    body = payload()
    order = services.sign_pod(user, tracking_no, body.get("signer_name"))
    return jsonify(order=order)


@app.post("/api/orders/<tracking_no>/fail")
@endpoint
def fail(user, tracking_no):
    # Use a preset reason so the same wording appears on the order and its timeline.
    body = payload()
    order = services.report_failure(user, tracking_no, body.get("reason"))
    return jsonify(order=order)


@app.post("/api/orders/<tracking_no>/update")
@endpoint
def update_order(user, tracking_no):
    # Admin corrections can set a status directly, outside the normal delivery steps.
    return jsonify(order=services.admin_update(user, tracking_no, payload()))


@app.post("/api/replan")
@endpoint
def replan(user):
    # Replan pickups that haven't happened yet. Leave collected parcels on their day.
    return jsonify(services.replan_pending(user))


@app.get("/api/summary")
@endpoint
def admin_summary(user):
    # The operations desk uses this for status totals and daily van loads.
    return jsonify(services.summary(user))


@app.get("/api/users")
@endpoint
def admin_users(user):
    # The account list uses the public profile fields, even for admins.
    return jsonify(users=services.list_users(user))


@app.get("/api/audit")
@endpoint
def admin_audit(user):
    # The audit panel shows up to 30 recent actions, including sign-ins and replans.
    return jsonify(audit=services.list_audit(user))


@app.errorhandler(404)
def missing(_error):
    # Keep unmatched API URLs in the JSON error format the browser expects.
    if request.path.startswith("/api/"):
        return jsonify(error="That address was not found."), 404
    return "Page not found", 404


if __name__ == "__main__":
    port = int(os.environ.get("PORT", "5050"))
    app.run(host="127.0.0.1", port=port, debug=False)
