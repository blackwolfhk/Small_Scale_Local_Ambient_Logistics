# Team guide: four project areas

Start here to understand how the existing project fits your four groups. These are study and coordination boundaries within one application; the code has not been moved into separate applications.

## Your group

The member names below follow the supplied group list. Suggested internal tasks are flexible.

| Area | Members | Reading guide | Main responsibility |
| --- | --- | --- | --- |
| User Login System | Yip Cho Ngat, CHEN Zhi Jie, Will | [Login guide](docs/team/01-user-login.md) | Accounts, login/logout, sessions, access rules |
| Order Placement System | Kwan Sze Ching, Boo Chun Kit, YU Zuotao | [Order guide](docs/team/02-order-placement.md) | Send form, validation, freight estimate, order creation |
| Package Sorting System | Cheung Kam Kit, Wang Pengbin (Charles) | [Sorting guide](docs/team/03-package-sorting.md) | Delivery dates, vehicle capacity, driver assignment, stop order |
| Status Tracking System | Liu Mingyang, Flower | [Tracking guide](docs/team/04-status-tracking.md) | Parcel stages, history, delivery actions, signatures, tracking map |

For everyday collaboration, read the separate [simple Git guide for Mac and Windows](GIT_GUIDE.md).

## Understand the whole project first

This is a Python Flask classroom demo with plain HTML, CSS and JavaScript. Five CSV files store the data. There is no frontend build step or SQL database.

```text
Browser: templates + app.js + i18n.js + style.css
    | HTTP requests and session cookie
server/app.py: pages, API routes, login gate
    | calls
server/services.py: permissions, business rules, CSV reading/writing
    | reads and writes
server/data/*.csv
```

Follow one parcel through all four groups:

1. **Login:** the user signs in; the session stores their username.
2. **Order placement:** the customer enters parcel details and submits the form.
3. **Sorting:** creation calls the planner to choose a delivery day, driver and stop number.
4. **Tracking:** the driver changes the stage; the receiver signs; the timeline records events.

There are four application roles: `sender`, `receiver`, `delivery` and `admin`. They are different from the four project groups. Both customer roles can send and receive; their role only chooses the initial dashboard tab. Admin screens contain features belonging to several groups.

## Shared files everyone should recognise

| File | Purpose | Coordination |
| --- | --- | --- |
| [server/app.py](server/app.py) | Flask pages and API routes | Each group studies its routes; login protection is shared |
| [server/services.py](server/services.py) | Business rules, permissions and storage | Agree on function changes across groups |
| [client/static/app.js](client/static/app.js) | All dashboard screens, events and maps | Coordinate shared event handlers and rendering |
| [client/templates/base.html](client/templates/base.html) | Shared page structure and script loading | All groups |
| [client/templates/dashboard.html](client/templates/dashboard.html) | Shared dashboard shell, profile and logout | All groups |
| [client/static/i18n.js](client/static/i18n.js) | English, Traditional Chinese and Simplified Chinese | Update matching text in all languages |
| [client/static/style.css](client/static/style.css) | All layouts and styling | Coordinate shared CSS classes |
| [server/seed_data.py](server/seed_data.py) | Builds sample accounts, orders, districts and logs | Shared demo setup |

Shared helpers include `read_table`, `write_table`, `_lock`, `AppError`, date/number formatting, and frontend `api`, `loadAll`, `refresh`, `run`, `render`, `escapeHtml`, and `formValues`. Study these once, then focus on your area's functions. The server enforces permissions even when the browser hides a button.

## How the data connects

| CSV | Main identifier / connection | Who needs it |
| --- | --- | --- |
| `users.csv` | `username`; linked from sender, receiver and courier usernames | Login primarily; all groups read profiles |
| `orders.csv` | `order_id` and `tracking_no`; one row per parcel | Placement, sorting and tracking |
| `districts.csv` | District name; distance and coordinates | Placement validation, sorting distance, tracking maps |
| `status_log.csv` | `tracking_no` links events to a parcel | Tracking; placement creates its first event |
| `audit_log.csv` | Actor username and action | All groups contribute actions; admin reads them |

`USER_FIELDS`, `ORDER_FIELDS`, `DISTRICT_FIELDS`, `EVENT_FIELDS` and `AUDIT_FIELDS` define exact CSV column order in `services.py`. CSV values are read as strings; `present()` converts selected fields for JSON. Coordinate schema changes with every affected group.

## Run and explore

Use the platform setup in [README.md](README.md#run-it). Once dependencies and the virtual environment are ready:

```bash
python server/app.py
```

Open <http://127.0.0.1:5050>. Seeded accounts use `demo123`: try `chan.tm`, `wong.ml`, `lee.kf`, `ng.sy` and `admin`.

If sample data needs restoring, `python server/seed_data.py --yes` replaces all five CSV files and removes demo changes. Coordinate before resetting data. Running the app and signing in can also change logs, so check Git changes before committing.

## How to divide work within a group

With three people, one can explain the browser flow, one the API/service rules, and one the data and walkthrough checks. With two people, split browser/API and service/data, then teach each other the other half. Everyone should be able to trace one request from screen to CSV and back.

Before editing shared files, tell the other groups which functions you are changing. Keep commits small and describe the affected feature. Avoid committing accidental CSV demo changes or personal IDE settings.

## Handoffs between groups

| Change | Groups to coordinate |
| --- | --- |
| Roles, session, account fields or access rules | Login + every affected feature |
| Form fields, weight validation or freight | Placement + sorting if planning inputs change |
| Delivery date, district distance, driver or route sequence | Sorting + placement + tracking displays |
| Status codes, failure reasons or signature fields | Tracking + sorting for load/replan rules + translations |
| Admin edit form / `admin_update()` | Placement for parcel fields, sorting for assignment/resequence, tracking for status |

Each group's guide gives a reading order, exact function names, API responsibilities, data fields, and a short walkthrough. Use the four guides as the current team split; they replace the earlier ten-owner breakdown.
