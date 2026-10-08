"""Web pages and JSON APIs for the ambient logistics demo.

The browser session stores only the username. Each API loads the role from the CSV
and refuses work that role is not meant to do.
"""

import os
from functools import wraps
from pathlib import Path

from flask import Flask, jsonify, redirect, render_template, request, session, url_for

import services
from services import AppError

# HTML, CSS, and JavaScript live in the client folder, next to this server folder.
# The CSV database stays in server/data and is not part of the pages.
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
    # The session stores only the username, so a CSV role change applies on the next click.
    # A deleted account is logged out instead of keeping a stale session.
    username = session.get("username")
    if not username:
        return None
    user = services.find_user(username)
    if user is None:
        session.clear()
        return None
    return user


def endpoint(fn):
    # JSON routes share login and AppError handling.
    # A missing session is 401 so the browser can return to the login page.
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
    # Mutation APIs expect one JSON object.
    # A form post or an empty body is rejected before it reaches the planner.
    data = request.get_json(silent=True)
    if not isinstance(data, dict):
        raise AppError("Send a JSON object.")
    return data


def account_groups():
    # Group the seeded logins so the four roles are obvious during a demo.
    # The note under each group is the difference in what that role sees.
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
    # The demo account list and password hint are rebuilt from the CSV on each view.
    return render_template(
        "login.html",
        error=error,
        groups=account_groups(),
        password_hint=services.password_hint(),
    )


@app.get("/")
def login_page():
    # People who are already signed in skip the form.
    # Demo accounts are read from the CSV so the buttons stay in step with the seed.
    if current_user():
        return redirect(url_for("dashboard_page"))
    return login_context("")


@app.post("/login")
def login_submit():
    # Check the CSV password and store only the username in the session.
    # A failed attempt re-renders the form with the same demo account list.
    try:
        user = services.authenticate(request.form.get("username", ""), request.form.get("password", ""))
    except AppError as exc:
        return login_context(str(exc)), 400
    services.record_audit(user["username"], "login", "Logged in")
    session.clear()
    session["username"] = user["username"]
    return redirect(url_for("dashboard_page"))


@app.post("/logout")
def logout():
    # Record the sign-out before the session cookie is cleared.
    # Guests who post here just return to the login page.
    user = current_user()
    if user:
        services.record_audit(user["username"], "logout", "Logged out")
    session.clear()
    return redirect(url_for("login_page"))


@app.get("/dashboard")
def dashboard_page():
    # The shell is shared. Role-specific panels are drawn by app.js from the APIs.
    # A missing session goes back to the login page.
    user = current_user()
    if user is None:
        return redirect(url_for("login_page"))
    me = services.public_user(user)
    me["default_tab"] = "receive" if user["role"] == "receiver" else "send"
    return render_template("dashboard.html", me=me)


@app.get("/api/me")
@endpoint
def current_profile(user):
    # Profile for the logged-in person, without the password.
    # The page also embeds this on first paint so the header can render immediately.
    data = services.public_user(user)
    data["default_tab"] = "receive" if user["role"] == "receiver" else "send"
    return jsonify(user=data)


@app.get("/api/meta")
@endpoint
def meta(_user):
    # Warehouse, vehicle limit, rate, districts, and status names for every role.
    # Screens read these instead of copying the numbers into JavaScript.
    return jsonify(services.meta())


@app.get("/api/route")
@endpoint
def route_line(_user):
    # Driving shape for the map. Any saved coordinates can be sent, including a new district.
    # The browser keeps its own line if this service does not answer.
    points = services.parse_route_points(request.args.get("points", ""))
    return jsonify(line=services.driving_line(points))


@app.get("/api/directory")
@endpoint
def people_directory(user):
    # Other sender and receiver accounts, so the order form can pick a real receiver.
    # The current login is left out to stop a parcel being addressed to yourself.
    return jsonify(people=services.directory(user))


@app.get("/api/orders")
@endpoint
def list_orders(user):
    # Parcels this login is allowed to see.
    # Senders and receivers get rows where they are either party.
    return jsonify(orders=services.orders_for(user))


@app.get("/api/orders/<tracking_no>")
@endpoint
def order_detail(user, tracking_no):
    # One parcel plus its status timeline.
    # Someone else's tracking number is returned as not found.
    return jsonify(services.order_detail(user, tracking_no))


@app.post("/api/estimate")
@endpoint
def estimate(_user):
    # Quote freight and the earliest day that still has van capacity.
    # Any login may quote; only a sender or receiver can then place the order.
    body = payload()
    district = body.get("receiver_district") or ""
    return jsonify(services.build_quote(body.get("weight_kg"), district))


@app.post("/api/orders")
@endpoint
def place_order(user):
    # Create a pending pickup, assign a delivery day, and number the route.
    # The new tracking number is returned so the screen can open it.
    order = services.create_order(user, payload())
    return jsonify(order=order), 201


@app.post("/api/orders/<tracking_no>/pickup")
@endpoint
def pickup(user, tracking_no):
    # Delivery person confirms the goods were collected from the sender.
    return jsonify(order=services.confirm_pickup(user, tracking_no))


@app.post("/api/orders/<tracking_no>/transit")
@endpoint
def transit(user, tracking_no):
    # Delivery person marks the parcel loaded and the route started.
    return jsonify(order=services.mark_in_transit(user, tracking_no))


@app.post("/api/orders/<tracking_no>/arrive")
@endpoint
def arrive(user, tracking_no):
    # Delivery person marks arrival so the receiver is allowed to sign.
    return jsonify(order=services.arrive_for_signature(user, tracking_no))


@app.post("/api/orders/<tracking_no>/pod")
@endpoint
def pod(user, tracking_no):
    # Receiver types their name to sign the proof of delivery.
    # That signature moves the parcel to delivered.
    body = payload()
    order = services.sign_pod(user, tracking_no, body.get("signer_name"))
    return jsonify(order=order)


@app.post("/api/orders/<tracking_no>/fail")
@endpoint
def fail(user, tracking_no):
    # Delivery person records why the stop did not complete.
    body = payload()
    order = services.report_failure(user, tracking_no, body.get("reason"))
    return jsonify(order=order)


@app.post("/api/orders/<tracking_no>/update")
@endpoint
def update_order(user, tracking_no):
    # Admin edit for weight, address, driver, remarks, and status.
    return jsonify(order=services.admin_update(user, tracking_no, payload()))


@app.post("/api/replan")
@endpoint
def replan(user):
    # Pack pending pickups again under the 200 kg rule.
    # Parcels already picked up stay on their current day.
    return jsonify(services.replan_pending(user))


@app.get("/api/summary")
@endpoint
def admin_summary(user):
    # Order counts and kilograms per delivery day for the admin desk.
    return jsonify(services.summary(user))


@app.get("/api/users")
@endpoint
def admin_users(user):
    # Every account except the password column.
    return jsonify(users=services.list_users(user))


@app.get("/api/audit")
@endpoint
def admin_audit(user):
    # Newest staff actions, including login and planning.
    return jsonify(audit=services.list_audit(user))


@app.errorhandler(404)
def missing(_error):
    # Unknown API paths return JSON. Other paths get a short text response.
    if request.path.startswith("/api/"):
        return jsonify(error="That address was not found."), 404
    return "Page not found", 404


if __name__ == "__main__":
    port = int(os.environ.get("PORT", "5050"))
    app.run(host="127.0.0.1", port=port, debug=False)
