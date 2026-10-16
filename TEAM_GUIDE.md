# Team guide: ten areas, ten owners

This is the work split for **Small Scale Local Ambient Logistics** (COMP 8500SEF). Ten people each own one area of the website. The guide is written for people who are still learning to program. You do not need to understand the whole project. Learn your area, know which files it lives in, and know who to ask when a change crosses into someone else’s area.

Fill in real names in the table below, then keep this file as the team map.

| Member | Area | One-sentence job | Login to practise with |
| --- | --- | --- | --- |
| 1 | Login and accounts（登入） | Let a person sign in, and decide which screen they see. | The login page itself. Try `chan.tm`. |
| 2 | Sender（寄件） | The form that places a new parcel and shows the freight quote. | `chan.tm` (opens on Send). |
| 3 | Receiver（收件） | Incoming parcels and the signature that finishes a delivery. | `chan.tm` on Receive, parcel `tracking001`. Also `wong.ml`. |
| 4 | Delivery person（送貨） | The driver’s stop list and the buttons that move a parcel forward. | `lee.kf` (already on the road) and `ng.sy` (pickups not started). |
| 5 | Map（地圖） | The Hong Kong road map on a parcel and on a driver’s day. | Open Details on any parcel, or log in as `lee.kf`. |
| 6 | Planning rules（排程） | Which day a parcel goes on, which driver, and which stop comes first. | `admin`, then look at the 3 Jan load bar. |
| 7 | Admin desk（管理員） | The full order table, vehicle load, people list, audit, and admin edits. | `admin` |
| 8 | Tracking and status（追蹤） | Who may see a parcel, the status names, and the history timeline. | Any account, then press **Details**. |
| 9 | Languages（語言） | English, Traditional Chinese, and Simplified Chinese. | The language menu on the login page and the top bar. |
| 10 | Page look（版面） | Colours, fonts, spacing, and the shared page frame. | Both the login page and a dashboard, including a narrow window. |

Password for every demo account: `demo123`. Click a name on the login page to fill the form, then press **Log in**.

---

## How the website is put together

There are three layers. A click in the browser does not write the CSV file by itself. The browser asks the Python server, and the server is the only part that writes the files.

```text
Browser (what the person sees)
  client/templates/     HTML pages
  client/static/        JavaScript, CSS, translations
        |
        |  HTTP request, for example POST /api/orders
        v
Python server
  server/app.py         web addresses (routes) and the login cookie
  server/services.py    rules: who may do what, capacity, route order
        |
        v
CSV files in server/data/     this is the database
  users.csv, orders.csv, districts.csv, status_log.csv, audit_log.csv
```

A typical action, “place an order”, travels like this:

1. Member 2’s form in `client/static/app.js` sends JSON to `POST /api/orders`.
2. Member 1’s login check in `server/app.py` confirms the cookie.
3. Member 2’s `create_order` in `server/services.py` builds the row.
4. Member 6’s planning functions pick the delivery day, the driver, and the stop number.
5. Member 8’s `record_event` adds a line to the parcel history.
6. The browser reloads and Member 10’s CSS draws the new card.

```text
Pending pickup  →  Picked up  →  In transit  →  Out for delivery  →  Delivered
       ^                ^              ^                ^                  ^
   Member 2         Member 4       Member 4         Member 4           Member 3
   places it        confirms       loads the van    arrives            signs
```

A driver can also mark **Delivery failed** from any stage before Delivered. That path belongs to Member 4.

### Words you will see in the code

| Word in the code | Plain meaning |
| --- | --- |
| route / endpoint | A web address, such as `/login` or `/api/orders`. |
| session | The login cookie. It stores the username only. |
| role | `sender`, `receiver`, `delivery`, or `admin`. |
| tracking number | Public id of a parcel, such as `tracking001`. |
| CSV row | One line in a spreadsheet file. One order, one user, or one history event. |
| `t("some.key")` | “Show this sentence in the language the person chose.” Member 9 owns the sentences. |
| `AppError` | A message the person is allowed to see, such as “Enter the goods description.” |

### Shared files

Three files are shared. Several members edit them. **Own the functions listed under your name. Leave the other functions alone.**

| File | What it is | Who edits it |
| --- | --- | --- |
| `server/app.py` | The list of web addresses. | Members 1, 2, 3, 4, 5, 7, 8 each own a few functions. |
| `server/services.py` | The rules and the CSV reads and writes. | Members 1, 2, 4, 5, 6, 7, 8. |
| `client/static/app.js` | Everything the dashboard draws and every button click. | Members 1, 2, 3, 4, 5, 7, 8. |
| `client/static/i18n.js` | All visible sentences. | Member 9 only. |
| `client/static/style.css` | Colours and layout. | Member 10 only. |
| `server/seed_data.py` | Rebuilds the sample spreadsheet. | Each member owns the sample rows for their area. Coordinate before editing. |

If your change needs a new sentence on screen, write the English meaning and ask Member 9 to add the key in all three languages. If your change needs a new colour or a new box, ask Member 10.

### Before you change any code

1. Install and start the site the way `README.md` describes. On Windows that is the PowerShell block under **Windows**.
2. Open http://127.0.0.1:5050
3. In Cursor, press `Ctrl+F` inside a file and search for the function name from your section.
4. Change a small thing, save, and refresh the browser. Python changes need a restart of `python server/app.py`. JavaScript, CSS, and HTML changes need only a browser refresh.
5. `python server/seed_data.py --yes` puts the sample parcels back. It **deletes orders you created while testing**. Agree with the team before you run it.
6. Leave `.venv/`, `.idea/`, and the CSV files alone unless your section says you own that data. The CSV files change when people click around the demo.

---

## Member 1 — Login and accounts（登入）

**You own:** how a person gets in, how they get out, and which account buttons appear on the login page.

**What a visitor sees:** the left-hand story, the username and password form, the four groups of demo people, and the **Log out** button after login.

**The story in plain language.** The browser posts the form to `/login`. The server looks up `users.csv`, checks the password, and stores only the username in a cookie. Every later API call reads that cookie, loads the person again from the CSV, and refuses the action if the role is wrong. A deleted account is logged out on the next click. Sender and receiver share one dashboard. The role only chooses the first tab: Send or Receive.

### Your files

| File | Your part | Lines |
| --- | --- | --- |
| `client/templates/login.html` | The whole login page. | 1–66 |
| `client/templates/dashboard.html` | The name, role pill, and logout form in the top bar. The empty `<main id="panel">` is filled by other members. | 11–32 |
| `server/app.py` | Session, login, logout, and the gate on every API. | 31–135, 150–157 |
| `server/services.py` | Finding a user and checking a password. | 66–74, 272–316 |
| `client/static/app.js` | Demo account buttons filling the form. | 24–46 |
| `server/seed_data.py` | The nine sample people in `build_users`. | 29–57 |
| `server/data/users.csv` | The live account table. Columns: `username`, `password`, `role`, `name`, `phone`, `email`, `district`, `address`. | whole file |

### The functions, and what each one does

`server/app.py`

| Function | Lines | What it does |
| --- | --- | --- |
| `current_user` | 31–41 | Reads the username from the cookie and loads that row. Clears the cookie if the account is gone. |
| `endpoint` | 44–57 | Wraps every `/api/` function. No cookie means “Please log in.” `AppError` becomes a JSON error. |
| `account_groups` | 69–91 | Builds the four groups shown as buttons: Sender, Receiver, Delivery person, Admin. |
| `login_page` | 104–110 | Shows the form. Someone already logged in goes straight to the dashboard. |
| `login_submit` | 113–124 | Checks the password, writes an audit line, saves the username, redirects. |
| `logout` | 127–135 | Writes an audit line, clears the cookie, returns to the login page. |
| `dashboard_page` | 138–147 | Lets the page open only when a cookie exists. Sets `default_tab` to `receive` for a receiver, otherwise `send`. |

The important gate looks like this:

```44:57:server/app.py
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
```

`server/services.py`

| Function | Lines | What it does |
| --- | --- | --- |
| `find_user` | 272–278 | Returns the full account row, including the password. Only the login check should use this. |
| `public_user` | 281–285 | The same row **without** the password, plus a readable role name. |
| `demo_people` | 288–293 | Accounts for the login buttons, ordered sender, receiver, delivery, admin. |
| `password_hint` | 296–302 | Shows `demo123` only while every account still uses that password. |
| `authenticate` | 305–316 | Empty form, unknown user, and wrong password all fail. Unknown user and wrong password share one message. |

`client/static/app.js`

| Function | Lines | What it does |
| --- | --- | --- |
| `boot` | 24–32 | Login page calls `bindLogin`. Dashboard calls `initDashboard`. |
| `bindLogin` | 34–46 | A demo button fills username and password. The person still presses Log in. |

### Sentences Member 9 keeps for you

Keys starting with `login.`, `role.`, `roleNote.`, plus `nav.logout` and `page.title.login`. They sit in `client/static/i18n.js` around lines 16–38 (English). The same keys are repeated for `zh-Hant` (from line 224) and `zh-Hans` (from line 438).

### What to try

1. Open `/` while logged out. Click **Chan Tai Man**. The username becomes `chan.tm` and the password becomes `demo123`. Press **Log in**.
2. Press **Log out**. You should land on the login page again.
3. Type a wrong password. The page stays on the form and shows an error. That error is written in English by `authenticate`, then Member 9 translates it.

### Leave these to others

- The Send form, Receive list, driver buttons, admin table, and map. After login, `app.js` function `render` (line 131) chooses the screen. You do not draw those screens.
- Password storage is plain text on purpose for this classroom CSV. Do not add a new hashing library unless the whole team agrees.

### Talk to

- Member 7 when a new role should appear on the admin people table.
- Member 8 because `can_see` uses `user["role"]` to hide other people’s parcels.
- Member 9 when you change a label on the login page.

### A safe first edit

In `client/templates/login.html`, the heading is plain HTML (`<h1>Small Scale Local Ambient Logistics</h1>`, line 9). The paragraph under it uses `data-i18n="login.lede"`. Change the English string in `i18n.js` only together with Member 9, in all three languages, or the Chinese pages will still show the old sentence.

---

## Member 2 — Sender（寄件）

**You own:** placing a parcel. The Send tab, the quote, and the server code that creates the order row.

**What a visitor sees:** a form (goods, weight, receiver, addresses, preferred time, remarks) and a list of parcels this person has sent. Under the weight field, a sentence appears with the freight and the earliest day the van still has room.

**The story in plain language.** Freight is HK$8 per kg, cash on delivery. The sender’s name and phone come from the login, not from the form, so a person cannot pretend to be someone else. The receiver must be another sender or receiver account. Weight must be from 0.1 kg to 200 kg. The form asks `/api/estimate` while the person types. Pressing **Place order** is a separate call, `POST /api/orders`. The quote does not reserve space on the van. Member 6 decides the day, the driver, and the stop number inside `create_order`.

### Your files

| File | Your part | Lines |
| --- | --- | --- |
| `client/static/app.js` | The Send form and the quote. | 174–197, 501–525, 683–734, 829–837, 867–887 |
| `server/app.py` | `POST /api/estimate`, `POST /api/orders`, `GET /api/directory`. | 177–217 |
| `server/services.py` | Directory, price, and creating the row. | 52–56, 407–423, 485–504, 644–725 |
| `server/data/orders.csv` | Each new parcel is one new row. You should know the columns, listed in `ORDER_FIELDS`. | `services.py` 77–106 |

### The functions

`client/static/app.js`

| Function | Lines | What it does |
| --- | --- | --- |
| `renderSend` | 174–197 | Draws the form and the list of sent parcels. |
| `peopleOptions` | 501–505 | Dropdown of other customer accounts. |
| `districtOptions` | 507–517 | District dropdown. The saved value is English even when the label is Chinese. |
| `timeOptions` | 519–525 | Morning, afternoon, evening. |
| `formValues` | 683–690 | Turns the form into a JSON object. |
| `applyReceiver` | 692–700 | Choosing a person copies their district and address into the form. |
| `scheduleQuote` / `updateQuote` | 702–735 | Waits a moment, then calls `/api/estimate`. |
| `onSubmit` when `data-form="create"` | 829–837 | Posts the order and opens the new tracking number. |
| `onInput` / `onChange` | 867–887 | Weight, receiver, and district retrigger the quote. |

The form is marked `data-form="create"`. That marker is how the click handler knows this submit is “place an order” and not “sign” or “admin edit”.

`server/app.py`

| Function | Lines | What it does |
| --- | --- | --- |
| `people_directory` | 177–182 | Other sender and receiver accounts. The current login is left out. |
| `estimate` | 201–208 | Returns freight and the earliest day. Any logged-in person may ask for a quote. |
| `place_order` | 211–217 | Calls `create_order` and returns the new parcel. |

`server/services.py`

| Function | Lines | What it does |
| --- | --- | --- |
| `directory` | 407–416 | Customers only. Drivers and admin cannot be chosen as the receiver. |
| `freight_quote` | 419–422 | `weight × 8`, rounded to cents. |
| `build_quote` | 485–504 | The sentence under the weight field. Distance is mentioned; it does not change the price. |
| `ensure_customer` | 644–649 | Drivers and admin cannot place an order through this call. |
| `create_order` | 659–725 | Checks the fields, asks Member 6 for a day and a driver, writes `orders.csv`, writes history and audit. |

Inside `create_order`, these lines are the hand-off to Member 6. Read them so you know what you must not reimplement:

```687:714:server/services.py
        day = choose_delivery_date(orders, today(), weight)
        number = next_order_number(orders)
        token = f"{number:03d}"
        # ... the order dict is filled here ...
                "courier_username": choose_courier(orders, day),
                "freight_hkd": compact_number(freight_quote(weight)),
```

After the row is appended, `resequence(orders, day)` renumbers every stop on that day. That function is Member 6’s.

### What to try

1. Log in as `chan.tm`.
2. Goods: `Packaged snacks`. Weight: `2`. Choose **Wong Mei Ling**.
3. Wait until the quote sentence appears. It should mention HK$16.00 and a delivery day.
4. Press **Place order**. A success line names the new tracking number, the day, and the stop.
5. Log in as `lee.kf` or `ng.sy` and confirm the parcel shows up only for the assigned driver.

### Leave these to others

- `choose_delivery_date`, `choose_courier`, and `resequence` (Member 6).
- The Receive tab and the signature box (Member 3).
- The shared order card `orderCard` (lines 283–297) is drawn for both Send and Receive. If you need a new line on that card, agree with Member 3 and Member 8.

### Talk to

- Member 6 if a new order lands on the wrong day or the wrong driver.
- Member 8 so the new row gets a “pending pickup” history line (`record_event` is already called at the end of `create_order`).
- Member 9 for keys `send.heading`, `form.*`, `quote.*`, `empty.send`, `msg.placed`.

### A safe first edit

Change the goods placeholder. The English text is `form.goodsPlaceholder` in `i18n.js` line 46. Ask Member 9 to change the same key in Traditional Chinese and Simplified Chinese in the same edit.

---

## Member 3 — Receiver（收件）

**You own:** the Receive tab and the proof-of-delivery signature.

**What a visitor sees:** cards for parcels addressed to this login. When the driver has pressed **Arrive for signature**, a box appears: “Type your name to sign”. After signing, the parcel becomes Delivered and the typed name is stored.

**The story in plain language.** Sender and receiver use the same page. A person who usually sends can still sign for a parcel addressed to them. The signature is allowed only when three things are true:

1. This login is the receiver on that parcel (`order.receiver_username`).
2. The status is exactly `out_for_delivery`.
3. The person typed a name.

The server checks this again. Hiding the box in JavaScript is not enough, because someone can call the API directly.

### Your files

| File | Your part | Lines |
| --- | --- | --- |
| `client/static/app.js` | Receive list, sign form, “waiting for your signature” banner. | 199–203, 338–350, 468–475, and the `sign` branch of `onSubmit` at 839–851 |
| `server/app.py` | `POST /api/orders/<tracking>/pod` | 241–248 |
| `server/services.py` | `sign_pod` | 785–805 |
| `server/data/orders.csv` | Columns `pod_signed_by` and `pod_signed_at`. | — |
| `server/seed_data.py` | `tracking010` is the sample that is already signed, by Chan Tai Man on 27 Dec 2026. | `build_orders` shipment 10, around line 132 |

### The functions

| Function | File | Lines | What it does |
| --- | --- | --- | --- |
| `renderReceive` | `app.js` | 199–203 | Lists incoming parcels. Each card can include a sign box. |
| `signBox` | `app.js` | 338–350 | Returns nothing unless this person is the receiver and the status is `out_for_delivery`. The name field starts with their account name. |
| `attention` | `app.js` | 468–475 | If they are looking at Send but a parcel is waiting for their signature, a banner names the tracking numbers. |
| `onSubmit` kind `sign` | `app.js` | 839–851 | Posts `{ signer_name }` to `/api/orders/<tracking>/pod`, then switches to the Receive tab. |
| `pod` | `app.py` | 241–248 | Reads the JSON and calls `sign_pod`. |
| `sign_pod` | `services.py` | 785–805 | The real check. Sets status to `delivered`, stores the name and the Hong Kong time, clears any failure reason, writes history and audit. |

The rule that matters most:

```793:796:server/services.py
        if user["role"] not in CUSTOMER_ROLES or order["receiver_username"] != user["username"]:
            raise AppError("Only the receiver can sign the proof of delivery.", 403)
        if order["status"] != "out_for_delivery":
            raise AppError("The delivery person has not marked this parcel as arrived yet.")
```

`CUSTOMER_ROLES` is the set `{"sender", "receiver"}` at line 32 of `services.py`. A driver cannot sign, and a sender cannot sign a parcel they only sent.

### What to try

1. Log in as `chan.tm`. Open **Receive**. `tracking001` (Boxed documents, 30 kg) should offer a signature box, because Lee Ka Fai has already marked it arrived.
2. Sign with the name already filled in. The badge becomes Delivered, and the success banner says the proof was saved.
3. Log in as `wong.ml` and try to open that same parcel. It should not be waiting for Wong’s signature.
4. Log in as `ng.sy`, confirm a pickup, mark in transit, then arrive. Log in as that parcel’s receiver and confirm the sign box appears only after arrival.

### Leave these to others

- The driver buttons that move the parcel to `out_for_delivery` (Member 4). If the box does not appear, the status is probably still earlier than “Out for delivery”.
- Admin can change a status from the edit form, but that form does not invent a signature. The note on the form says so (`detail.editNote`). Member 7 owns that form.

### Talk to

- Member 4 so the status names stay in the same order.
- Member 8 because the signature writes a `delivered` line in `status_log.csv`.
- Member 9 for keys `sign.*`, `attention`, `empty.receive`, `tab.receive`, `msg.podSaved`.

### A safe first edit

In `signBox`, the input’s starting value is `state.me.name` (about line 346 of `app.js`). Leave that default. A good first reading exercise is to find `sign.heading` in `i18n.js` and see how `{id}` is replaced with the tracking number by the `t()` function (Member 9, `i18n.js` lines 755–765).

---

## Member 4 — Delivery person（送貨）

**You own:** the driver’s screen and the four actions that move a stop: confirm pickup, mark in transit, arrive for signature, and report a failure.

**What a visitor sees:** days grouped into **Active days** and **Finished days**. Each day shows the van load and a map (Member 5 draws the map). Each stop is a numbered card with pickup address, drop-off address, phone links, and one main button. The button changes with the status. A failure dropdown sits beside it until the parcel is finished.

**The story in plain language.** A driver sees only parcels whose `courier_username` is their username. Stop numbers are nearest to the Kwai Chung warehouse first. That order is Member 6’s rule; you display `route_sequence`, you do not recalculate it. Admin may press the same stage buttons. The receiver signs on their own login, so when the status is `out_for_delivery` the driver sees “Waiting for {name} to sign” and no further forward button.

Allowed moves:

| Current status | Button | Next status |
| --- | --- | --- |
| Pending pickup | Confirm pickup | Picked up |
| Picked up | Mark in transit | In transit |
| In transit | Arrive for signature | Out for delivery |
| Out for delivery | no forward button | the receiver signs |
| any of the four above | Report failure | Delivery failed |

Skipping a stage is refused. The server says “This order is {current} and cannot move to {target}.”

### Your files

| File | Your part | Lines |
| --- | --- | --- |
| `client/static/app.js` | Driver screen, stop cards, stage buttons, failure box. | 205–336, 579–609, and the `pickup` / `transit` / `arrive` / `fail` branches in `onPanelClick` at 786–809 |
| `server/app.py` | The four POST routes. | 220–257 |
| `server/services.py` | Stage changes and failure reasons. | 34–43, 58–64, 728–827 |
| `server/seed_data.py` | Lee’s 2 Jan run and Ng’s 3 Jan pickups, in `build_orders`. | 123–131 |

Sample for your practice:

| Driver | Day | What is already true |
| --- | --- | --- |
| `lee.kf` | 2 Jan 2027 | Stops in order: Mong Kok, Shatin, Yuen Long, Yuen Long. `tracking001` is waiting for a signature. |
| `ng.sy` | 3 Jan 2027 | Five pickups, all still pending. The day is 230 kg, which is over the van limit. Member 6 and Member 7 deal with that warning. |

### The functions

`client/static/app.js`

| Function | Lines | What it does |
| --- | --- | --- |
| `renderCourier` | 205–221 | Page heading plus active days, then finished days. |
| `dateSections` | 263–281 | One block per day: date, kilograms on the van, the day map, then the cards. |
| `stopCard` | 299–314 | Sequence number, goods, pickup line, drop-off line, actions. |
| `courierActions` | 316–328 | Picks the one legal button from the status. |
| `failBox` | 330–336 | Reason dropdown. The option **value** stays English so the API accepts it. The visible words are translated. |
| `courierDates` | 579–590 | Splits days into still-open and finished. |
| `onPanelClick` stage buttons | 786–809 | Posts to `/pickup`, `/transit`, `/arrive`, or `/fail`. |

`server/services.py`

| Function | Lines | What it does |
| --- | --- | --- |
| `_change` | 728–746 | Shared helper. Only a driver or admin. Only from the allowed previous status. Writes the order, the history, and the audit log. |
| `confirm_pickup` | 749–758 | `pending_pickup` → `picked_up`. |
| `mark_in_transit` | 761–770 | `picked_up` → `in_transit`. |
| `arrive_for_signature` | 773–782 | `in_transit` → `out_for_delivery`. |
| `report_failure` | 808–827 | Reason must be one of `FAIL_REASONS`. Refused after Delivered or after a failure. |

`_change` is the pattern to copy if the team ever adds another stage. Do not add a stage in the browser only.

### What to try

1. Log in as `ng.sy`. The first unfinished stop should be the nearest one (Kwai Chung, `tracking009`).
2. Press **Confirm pickup**, then **Mark in transit**, then **Arrive for signature** on that parcel.
3. Log in as `tse.wh` (the receiver of `tracking009`) and confirm Member 3’s sign box is there.
4. On another of Ng’s parcels, choose **Wrong address** and press **Report failure**. The card should show the reason and offer no further stage button.

### Leave these to others

- How the stop number is chosen (`resequence`, Member 6).
- The map inside each day (`dayMapBlock`, Member 5). You only call it from `dateSections`.
- The signature itself (Member 3).

### Talk to

- Member 3 whenever you add or rename a status, because the sign box checks `out_for_delivery`.
- Member 8 because every stage writes `status_log.csv`.
- Member 9 for keys `courier.*`, `action.pickup`, `action.transit`, `action.arrive`, `action.fail`, `fail.*`, `msg.pickup`, `msg.transit`, `msg.arrive`, `msg.fail`.
- Member 5 if the day map should include a new kind of stop.

### A safe first edit

Read `courierActions` and say out loud which button appears for `tracking001` when you are `lee.kf`. Then find the matching sentence `courier.waitingFor` in `i18n.js`. That confirms you can follow one button from the screen back to the server.

---

## Member 5 — Map（地圖）

**You own:** the tracking map on a parcel and the road map on a driver’s day.

**What a visitor sees:** a Leaflet map. A parcel map draws the road from the pickup district to the drop-off district, with the parcel icon sitting further along the road as the status advances. A day map draws the warehouse plus that day’s drop-offs in stop order. If the free driving service does not answer, a built-in chain of roads is used instead.

**The story in plain language.** District kilometres decide the stop order (Member 6). Latitude and longitude only place dots on the map. The browser asks `GET /api/route?points=lat,lng;lat,lng`. The server asks the public OSRM demo router and returns the road as a list of `[latitude, longitude]` pairs. Results are cached in memory. The teaching kilometres do not change.

There are two maps:

| Map | Where it appears | Function that builds the HTML | Function that draws it |
| --- | --- | --- | --- |
| One parcel | Inside **Details**, every role | `trackMapBlock` lines 935–953 | `mountParcelMap` lines 990–1026 |
| One delivery day | On the driver screen, under each date | `dayMapBlock` lines 955–967 | `mountDayMap` lines 1028–1070 |

`render` (line 131) calls `destroyMaps()` before replacing the HTML and `mountMaps()` after, so an old map does not stay attached to a removed box.

### Your files

| File | Your part | Lines |
| --- | --- | --- |
| `client/static/app.js` | All map code. | 894–1342 |
| `client/templates/dashboard.html` | The Leaflet CSS and JavaScript tags from unpkg. | 4–8 |
| `server/app.py` | `GET /api/route` | 168–174 |
| `server/services.py` | Coordinates, the OSRM call, the point checks. | 109–110, 319–334, 345–404 |
| `server/data/districts.csv` | `latitude` and `longitude` columns. The `km_from_warehouse` column is Member 6’s. | whole file |
| `server/seed_data.py` | `build_districts` | 179–213 |
| `client/static/style.css` | `.track-map`, `.map-legend`, `.swatch`, `.map-pin-face`. Member 10 owns the file; these classes are yours to request changes for. | about 264–356 |

### How the parcel icon moves

`PARCEL_PROGRESS` (lines 896–903) is a fraction from 0 to 1 for each status:

| Status | Fraction along the road |
| --- | --- |
| Pending pickup | 0.04 |
| Picked up | 0.14, with a small wobble |
| In transit | 0.55, with a wobble |
| Out for delivery | 0.90 |
| Delivered | 1 (at the drop-off) |
| Delivery failed | 0.50, and the failed flag |

`pointAlong` (line 1293) turns that fraction into a coordinate. `haversine` (line 1333) measures kilometres between two coordinates so the fraction follows road length.

### Fallback roads

`ROAD_LINKS` (lines 907–931) is a list of `[from district, to district, bend points]`. `chainRoads` and `roadPoints` use it only when OSRM does not answer. A district that exists in `districts.csv` but not in this list still gets a road when OSRM is up, because the live call uses coordinates, not these names.

### The server side

| Function | File | Lines | What it does |
| --- | --- | --- | --- |
| `route_line` | `app.py` | 168–174 | Reads the `points` query and returns `{ line: [...] }`. |
| `parse_route_points` | `services.py` | 351–373 | Requires 2 to 15 points, each `latitude,longitude`, inside the world. |
| `driving_line` | `services.py` | 376–404 | Calls OSRM, swaps GeoJSON’s longitude-latitude order into latitude-longitude, caches the line. |
| `district_rows` | `services.py` | 319–334 | Loads coordinates for the dropdowns and the map. |

OSRM is a public demo service (`router.project-osrm.org`). It needs the internet. It is not a product you should rely on outside this classroom.

### What to try

1. Log in as `chan.tm`, open **Details** on `tracking001`. You should see a road from Yuen Long toward Mong Kok, with the parcel near the drop-off, because the status is Out for delivery.
2. Log in as `lee.kf`. Each active day should show a map of that run.
3. Turn off Wi-Fi and open a detail again. The map should still draw, using `ROAD_LINKS`, or show the unavailable sentence if both the network and the fallback fail.

### Leave these to others

- Stop numbering (Member 6). The comment at the top of `driving_line` says the teaching kilometres still decide stop numbers.
- Do not put map logic into `create_order`.

### Talk to

- Member 6 before adding a district. You add latitude and longitude; they add kilometres from Kwai Chung. Both columns live in the same CSV row.
- Member 9 for every `map.*` key, including `map.progress.*`.
- Member 10 if the map box height or the legend overlaps the cards. The mobile height is in the media query at `style.css` line 381.

### A safe first edit

Change one fraction in `PARCEL_PROGRESS`, refresh, and watch the parcel icon. Put the number back when you are done so the demo still matches the proposal. This teaches you that the icon is display-only and does not write the CSV.

---

## Member 6 — Planning rules（排程）

**You own:** the rules that decide the delivery day, the driver, the stop order, and the 200 kg limit. You also own the replan calculation. Member 7 owns the button that starts it.

**What a visitor sees:** they do not see your functions directly. They see the results: the day on a new order, “stop 1” being the nearest district, the red load bar when a day is over 200 kg, and the way **Replan pending orders** moves only the parcels that are still waiting for pickup.

**The rules, in the same order the README uses them.**

1. The placement date is today in Hong Kong (UTC+8), not the laptop’s “UTC today”.
2. The first delivery day is five days later. In the sample, 28 Dec 2026 becomes 2 Jan 2027.
3. If that day is already at 200 kg, the parcel moves to the next day. Failed parcels do not take up space. The search gives up after 21 days.
4. Stops on a day are numbered from the warehouse, nearest first. The same distance keeps the earlier order id. Kwun Tong is 14 km and Wan Chai is 16 km, so Kwun Tong comes first even though an old slide listed Wan Chai earlier.
5. One driver covers a whole day. A new stop joins the driver who already has that day. A brand-new day goes to the driver with fewer open stops.
6. Freight does not depend on distance. Distance only sorts the stops.
7. Replan clears the day on **pending pickup** rows and packs them again. Parcels already picked up stay on their day. The sample 3 Jan load is 230 kg on purpose, so admin can see the warning and then replan.

Constants at the top of `server/services.py`:

| Name | Line | Value | Meaning |
| --- | --- | --- | --- |
| `HK` | 21 | UTC+8 | Hong Kong clock. |
| `WAREHOUSE` | 23 | Kwai Chung Warehouse | The only warehouse. |
| `VEHICLE_ID` | 24 | VAN-01 | The only vehicle. |
| `VEHICLE_MAX_KG` | 25 | 200 | Capacity. |
| `RATE_HKD_PER_KG` | 26 | 8 | Used by Member 2. Do not change it without telling Member 2. |
| `DELIVERY_LAG_DAYS` | 28 | 5 | Placement plus five days. |

Weights are compared in grams (`grams`, lines 201–204) so decimal kilograms do not drift. 200 kg is 20000 grams.

### Your functions

All of these are in `server/services.py`.

| Function | Lines | What it does |
| --- | --- | --- |
| `today` / `as_date` / `pretty_date` | 174–198 | Hong Kong “today”, and turning CSV text into a date. |
| `grams` | 201–204 | Kilograms to integer grams. |
| `district_km` | 337–342 | Refuses a district that is not in the CSV. |
| `choose_delivery_date` | 425–438 | First day that can hold this weight. |
| `resequence` | 441–449 | Rewrites `route_sequence` for one day. |
| `open_stop_count` | 452–460 | How many unfinished stops a driver already has. |
| `choose_courier` | 463–482 | Same-day driver, or the least-busy driver. |
| `replan_pending` | 885–907 | Admin-only. Repacks pending pickups. |
| `loads_by_day` | 910–933 | Kilograms and order counts per day, plus `over_capacity`. |
| `meta` | 968–981 | Sends the warehouse, the 200 kg limit, the rate, and the district list to every screen. The browser is supposed to read these numbers from here, not copy them. |

`choose_delivery_date` is the capacity rule in one place:

```425:438:server/services.py
def choose_delivery_date(orders, placement, weight_kg):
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
```

The route that starts a replan is `replan` in `server/app.py` lines 266–272. It only checks the login and calls your `replan_pending`. The confirm dialog is in `app.js` `onPanelClick`, action `replan`, lines 811–819, which Member 7 also touches because the button sits on the admin page. If you change what replan is allowed to move, tell Member 7 so the confirm sentence stays true.

### District kilometres

`server/data/districts.csv` and `build_districts` in `server/seed_data.py` (lines 179–213). You own `district`, `region`, and `km_from_warehouse`. Member 5 owns `latitude` and `longitude` on the same rows. Add both together.

The two Yuen Long sample stops are the tie-break example: same distance, so the earlier `order_id` gets the smaller stop number.

### What to try

1. Log in as `admin`. The 3 Jan 2027 bar is over 200 kg (the sample is 30+40+80+50+30 = 230 kg, and none of those five are failed).
2. Press **Replan pending orders** and confirm. Pending parcels move onto later days until each day fits. Lee’s 2 Jan parcels stay, because they are already picked up.
3. Place a heavy order as `chan.tm` (for example 50 kg) and read which day it received. When the nearer days are already full, it spills forward.

### Leave these to others

- The load-bar drawing (`loadBars` in `app.js`, Member 7). You supply the numbers through `loads_by_day` and `/api/summary`.
- The map line (Member 5).
- The price formula `freight_quote` (Member 2), unless the team changes the rate on purpose.

### Talk to

- Member 2, because `create_order` calls your three functions and will break if you rename them.
- Member 7, because the admin screen is where people see overload and press replan.
- Member 5 when districts change.
- Member 9 for `ruleNote`, `load.*`, `server.capacity`, `server.noDriver`, `confirm.replan`.

### A safe first edit

Do not change `VEHICLE_MAX_KG` as an experiment on the shared demo without telling the team. The sample 230 kg day is meaningful only while the limit is 200. A safe exercise is to read `resequence` and write, in your own notes, why Kwun Tong is stop 3 and Wan Chai is stop 4 on 3 Jan in the seed (see the README paragraph “What a new order does”).

---

## Member 7 — Admin desk（管理員）

**You own:** the operations screen: counts, load bars, search, the order table, the people table, the audit list, the edit form, and the replan button. The mathematics of replan stay with Member 6.

**What a visitor sees after logging in as `admin`:** status tiles, one bar per delivery day, a search box, a status filter, **Replan pending orders**, every parcel in a table, every account (no passwords), and the newest staff actions.

**The story in plain language.** Admin is the only role whose order list is the full file. The edit form can change weight, delivery district, delivery address, remarks, driver, and status. Freight is recalculated from the weight so the row stays on HK$8 per kg. Choosing a driver requires a real delivery account. Setting the status to Delivered from this form does **not** create a signature; the signature still happens on the receiver’s login. Setting Delivery failed from this form requires a reason from the same list the driver uses.

### Your files

| File | Your part | Lines |
| --- | --- | --- |
| `client/static/app.js` | Admin page, table, edit form, bars, search. | 223–261, 393–459, 527–559, 611–626, and the `admin` branch of `onSubmit` at 853–864 |
| `server/app.py` | Update, replan route, summary, users, audit. | 260–293 |
| `server/services.py` | Admin checks and the edit. | 652–656, 830–882, 936–965 |

`loadAll` (app.js lines 90–103) is shared. The admin branch inside it loads `/api/summary`, `/api/users`, and `/api/audit`. If those three calls fail, your page cannot draw. Coordinate with Member 1 if the login gate changes.

### The functions

`client/static/app.js`

| Function | Lines | What it does |
| --- | --- | --- |
| `renderAdmin` | 223–261 | The whole desk. |
| `adminForm` | 393–410 | The edit form inside the detail panel. |
| `adminRow` | 412–427 | One table row. |
| `userRow` | 429–432 | One person. Password is not in the data. |
| `auditItem` | 434–438 | One audit line. The text stays in the language it was written in. |
| `statCards` | 440–444 | One tile per status, plus the total. |
| `loadBars` | 446–459 | The bar caps at 100% width. The text still shows kilograms over the limit. Over-capacity uses the class `over`. |
| `visibleAdmin` | 611–626 | Search and status filter. Search looks at tracking, names, and district. |
| `onSubmit` kind `admin` | 853–864 | Posts the edit form to `/api/orders/<tracking>/update`. |
| replan click | 811–819 | Asks for confirmation, then `POST /api/replan`. |

`server/services.py`

| Function | Lines | What it does |
| --- | --- | --- |
| `ensure_admin` | 652–656 | Everyone else gets “Only admin can open this.” |
| `admin_update` | 830–882 | Validates weight, district, driver, and status, then resequences that day. |
| `summary` | 936–951 | Counts per status and the loads. |
| `list_users` | 954–957 | Accounts without passwords. |
| `list_audit` | 960–965 | Newest 30 audit lines. |

### What to try

1. Log in as `admin`. Confirm you see parcels for every customer, not only one person.
2. Search `Yuen`. The table should shrink.
3. Open **Details** on `tracking006`. Change the remarks and save. The success banner should name that tracking number.
4. Try the same URL ideas while logged in as `chan.tm`. The admin APIs should refuse you. You can see that as a failed request in the browser network panel, or simply by noticing Chan has no admin page.

### Leave these to others

- `replan_pending` and `loads_by_day` (Member 6). Call them; do not rewrite the 200 kg loop inside the admin page.
- The detail timeline above your edit form is `detailPanel` (Member 8). Your form is inserted only when `state.me.role === "admin"`.
- Login (Member 1). You list people; you do not create the session.

### Talk to

- Member 6 before changing the replan confirm text, so the warning still matches the rule “picked-up parcels stay on their day”.
- Member 4 if the status dropdown should match the driver buttons.
- Member 9 for keys `admin.*`, `table.*`, `stats.*`, `detail.edit`, `detail.save`, `msg.saved`, `confirm.replan`.
- Member 10 for `.stats`, `.bar`, `.table-scroll`, `.filters`.

### A safe first edit

In `renderAdmin`, the table headers are translation keys such as `table.tracking`. Find one header in the browser, then find the same key in `i18n.js`. That is the path from a column title back to your HTML string in `renderAdmin`.

---

## Member 8 — Tracking and status（追蹤）

**You own:** which parcels a login is allowed to see, the status names, the detail panel, and the history timeline.

**What a visitor sees:** a **Details** button on a card or a table row. It opens a panel with a badge, the map (Member 5), a fact list (goods, weight, freight, from, to, day, driver, preferred time, signature, remarks, failure), and a history list. Closing the panel hides it. Asking for someone else’s tracking number behaves as “not found”, so the site does not reveal that the parcel exists.

**The story in plain language.** Visibility is decided on the server, in `can_see`:

| Role | Which parcels |
| --- | --- |
| Admin | Every row. |
| Delivery | Rows where `courier_username` is this login. |
| Sender or receiver | Rows where they are the sender **or** the receiver. |
| Anything else | Nothing. |

The browser lists are already filtered. `present` then adds labels for the screen: `status_label`, `is_sender`, `is_receiver`, the driver’s real name, the region, and the kilometres. Those extra fields are not written back into the CSV.

Every important change also appends a row to `status_log.csv` through `record_event`. The customer sees that timeline. Staff actions that are not only a status change go to `audit_log.csv` through `record_audit` (login, create, replan, admin edit). You should understand both, because the detail panel shows only the status log. Member 7 shows the audit log.

Status codes, in `STATUS_LABELS` (`services.py` lines 36–43):

| Code stored in the CSV | English label |
| --- | --- |
| `pending_pickup` | Pending pickup |
| `picked_up` | Picked up |
| `in_transit` | In transit |
| `out_for_delivery` | Out for delivery |
| `delivered` | Delivered |
| `delivery_failed` | Delivery failed |

The badge colour is the CSS class `st-` plus the code, for example `st-in_transit`. Member 10 owns those colours (style.css lines 366–371). You own the class name the HTML uses.

### Your files

| File | Your part | Lines |
| --- | --- | --- |
| `server/services.py` | Visibility, sorting, display copy, history. | 36–43, 111, 506–522, 542–642 |
| `server/app.py` | `GET /api/orders` and `GET /api/orders/<tracking>`. | 185–198 |
| `client/static/app.js` | Detail panel, facts, badge, shared card, the Details click. | 283–297, 352–391, 496–499, and the `details` / `close-detail` branches at 765–785 |
| `server/data/status_log.csv` | One row per status change. Columns: `log_id`, `tracking_no`, `status`, `note`, `actor`, `created_at`. | whole file |
| `server/seed_data.py` | `build_events`, the sample timeline. | 136–176 |
| `server/data/audit_log.csv` | Staff trail. You do not draw it; know that `record_audit` is separate. | `record_audit` lines 524–539 |

### The functions

| Function | File | Lines | What it does |
| --- | --- | --- | --- |
| `can_see` | `services.py` | 542–551 | The privacy rule. |
| `orders_for` | `services.py` | 606–625 | The list for this login, sorted and labelled. |
| `order_detail` | `services.py` | 635–642 | One parcel plus its events, or “not found”. |
| `events_for` | `services.py` | 628–632 | History for one tracking number, oldest first. |
| `present` | `services.py` | 574–597 | Adds display fields without rewriting the CSV row. |
| `record_event` | `services.py` | 506–522 | Appends a timeline row. |
| `sort_orders` | `services.py` | 562–572 | Day, then stop number, then order id. |
| `detailPanel` | `app.js` | 352–371 | The on-screen panel. Calls Member 5’s `trackMapBlock` and, for admin, Member 7’s `adminForm`. |
| `orderFacts` | `app.js` | 373–391 | The definition list inside the panel. |
| `orderCard` | `app.js` | 283–297 | The summary card on Send and Receive. |
| `badge` | `app.js` | 496–499 | Status pill. Uses `statusLabel` from Member 9 so the colour and the words stay together. |
| Details click | `app.js` | 770–785 | Toggles the panel. Fetches `/api/orders/<tracking>` and scrolls to it. |

`order_detail` is the privacy check in one place:

```635:642:server/services.py
def order_detail(user, tracking_no):
    orders = read_table(ORDERS, ORDER_FIELDS)
    order = find_order(orders, tracking_no)
    if order is None or not can_see(user, order):
        raise AppError("Order not found.", 404)
    return {"order": present_one(order, user), "events": events_for(tracking_no)}
```

### What to try

1. As `chan.tm`, open Details on a parcel you sent and on `tracking001` (you are the receiver). The fact list should say which relationship you have.
2. Copy a tracking number that belongs to someone else, such as a parcel only Ng and another customer share, and request `/api/orders/that-number` while logged in as Chan. You should get “not found”, not the other person’s address.
3. As `lee.kf`, open Details and read the history from Pending pickup through Out for delivery. The actors should match the seed (`wong.ml`, then `lee.kf`).

### Leave these to others

- Moving the status forward (Member 4) and signing (Member 3). They call `record_event`. If a new action forgets to call it, the timeline is your bug to spot and their bug to fix.
- The map block inside your panel (Member 5).

### Talk to

- Every member who writes an order, because they should call `record_event` with a status code from `STATUS_LABELS`.
- Member 9 for `detail.*`, `facts.*`, `card.*`, `relation.*`, `status.*`, `action.details`, `action.close`.
- Member 10 for `.badge`, `.detail`, `.facts`, `.events`, and the `.st-*` colours.

### A safe first edit

Add nothing to the CSV by hand while the server is running. A safe exercise is to open `status_log.csv` and match five lines of `tracking001` to the five sentences in the Details history. When they match, you understand the timeline.

---

## Member 9 — Languages（語言）

**You own:** every sentence the visitor reads, in English, Traditional Chinese, and Simplified Chinese.

**What a visitor sees:** the language menu on the login page and in the dashboard top bar. The choice is stored in the browser (`localStorage` key `lang`). It survives a refresh. Changing language redraws the dashboard without throwing away the open tab.

**The story in plain language.** Server-rendered pages (the login form, the top bar) use attributes such as `data-i18n="login.heading"`. On load, `applyStaticTranslations` replaces that text. The dashboard body is built in JavaScript, and every label goes through `t("some.key")`. API errors arrive in English. `translateServerMessage` turns the known ones into the current language. District names stay English in the CSV and in the API values. `districtName` shows the Chinese name on screen, for example Kwun Tong as 觀塘 or 观塘.

The three language blocks are the same set of keys, three times:

| Language | Code stored in the browser | Starts in `i18n.js` |
| --- | --- | --- |
| English | `en` | line 10 |
| Traditional Chinese | `zh-Hant` | line 224 |
| Simplified Chinese | `zh-Hans` | line 438 |

If a key exists in English and is missing in Chinese, `t()` falls back to English (lines 755–758). A missing key shows the raw key on screen, such as `form.goods`, which is how you notice a hole.

### Your file

`client/static/i18n.js` is yours from line 1 to the end (about line 872).

| Piece | Lines | What it does |
| --- | --- | --- |
| `LANGS`, `HTML_LANG`, `STRINGS` | 5–653 | The three dictionaries. English keys are the pattern; copy a new key into all three. |
| `DISTRICT_ZH` | 655–676 | English district → `[traditional, simplified]`. |
| `REGION_ZH` | 678–683 | New Territories, Kowloon, Hong Kong Island. |
| `FAIL_REASON_KEYS` | 685–691 | English reason stored in CSV → a `fail.*` key. |
| `TIME_KEYS` | 693–697 | Preferred time → a `time.*` key. |
| `SERVER_ERROR_KEYS` | 700–734 | Exact English error from Python → a `server.*` key. |
| `getLang` / `setLang` / `t` | 745–765 | Read, save, and fill `{name}` placeholders. |
| `districtName`, `regionName`, `statusLabel`, `failReasonText`, `preferredTimeText`, `paymentText` | 767–803 | Helpers the other members call from `app.js`. |
| `translateServerMessage` | 805–825 | Exact match, then a few patterns (weight range, “cannot move to”). |
| `applyStaticTranslations` | 827–856 | Updates `[data-i18n]`, placeholders, aria labels, role labels, and the login error. |
| `initI18n` | 858–869 | Binds every `.lang-select` and fires a `langchange` event. |

`app.js` listens for that event at lines 1345–1349 and redraws. That listener can stay where it is. If you rename the event, tell every member who depends on a redraw.

Templates that carry your hooks:

| File | What to look for |
| --- | --- |
| `client/templates/login.html` | `data-i18n`, `data-role-title`, `data-role-note`, `data-role-label`, `data-server-error` |
| `client/templates/dashboard.html` | `data-i18n` on the subtitle, skip link, and logout button; `data-role-label` on the pill |
| `client/templates/base.html` | Loads `i18n.js` before `app.js` |

### Keys grouped for the other members

When someone asks you to translate a new sentence, put the key next to the area it belongs to:

| Prefix | Member who needs it |
| --- | --- |
| `login.*`, `role.*`, `roleNote.*`, `nav.logout`, `page.title.login` | 1 Login |
| `form.*`, `send.*`, `quote.*`, `empty.send`, `msg.placed` | 2 Sender |
| `sign.*`, `attention`, `empty.receive`, `tab.receive`, `msg.podSaved` | 3 Receiver |
| `courier.*`, `action.pickup`, `action.transit`, `action.arrive`, `action.fail`, `fail.*`, `msg.pickup`, `msg.transit`, `msg.arrive`, `msg.fail` | 4 Delivery |
| `map.*` | 5 Map |
| `ruleNote`, `load.*`, `server.capacity`, `confirm.replan` | 6 Planning, together with Member 7 for the button label |
| `admin.*`, `table.*`, `stats.*`, `detail.edit`, `msg.saved` | 7 Admin |
| `detail.*`, `facts.*`, `card.*`, `relation.*`, `status.*` | 8 Tracking |
| `page.title.*`, `footer`, `brand.subtitle`, `lang.label` | Shared chrome, with Member 10 |

`server.*` keys must match the English strings raised by `AppError` in `services.py`. If Member 2 changes “Choose a preferred time.” and you do not update `SERVER_ERROR_KEYS`, the Chinese page will show the raw English error.

Dropdown values that the server checks must stay English in the `value` attribute. You translate only the visible label. This already happens for districts, failure reasons, and preferred times. Do not translate the value that gets posted.

### What to try

1. On the login page, switch to 繁體中文. The steps and the role group titles should change. The people’s names (Chan Tai Man) stay as they are stored.
2. Log in, switch to 简体中文, open a parcel, and confirm the status badge and the district names change.
3. Cause an error, for example an empty goods description if the browser lets the request through, or a wrong password. The message should not stay in English when Chinese is selected, for the errors listed in `SERVER_ERROR_KEYS`.

### Leave these to others

- Do not change business rules inside `services.py` to “fix” a translation. Add a key instead.
- Layout of the language menu is Member 10 (`.lang-select`, `.login-lang`).

### A safe first edit

Pick one short key, such as `footer`, and improve the wording in all three languages in one change. Refresh and flip the menu. If only one language changes, the other two blocks were missed.

---

## Member 10 — Page look（版面）

**You own:** the visual design. Colours, type, spacing, the top bar, and how the pages behave on a narrow screen. You do not own what the buttons do.

**What a visitor sees:** a warm paper background, a dark green brand, Fraunces for headings, Public Sans for body text, cards, status pills, and a single column when the window is under 860 pixels wide.

**The story in plain language.** `base.html` is the frame for every page: the font links, `style.css`, then `i18n.js`, then `app.js`. `login.html` and `dashboard.html` fill the body. Almost every screen inside the dashboard is HTML text built in `app.js`, not extra template files. Your class names in CSS must match the class names those functions already emit (`card`, `badge`, `banner`, `split`, `stop`, `track-map`, and so on). Renaming a class means editing `app.js` with the member who generates that HTML.

### Your files

| File | Your part | Lines |
| --- | --- | --- |
| `client/static/style.css` | The whole stylesheet. | 1–383 |
| `client/templates/base.html` | Document shell, fonts, script order. | 1–18 |
| `client/templates/dashboard.html` | Top bar structure. Leave the `data-i18n` hooks for Member 9. | 1–39 |
| `client/templates/login.html` | You may adjust wrappers and class names with Member 1. | 1–66 |

Colour variables are at the top of `style.css`:

```1:16:client/static/style.css
:root {
  --paper: #f3eee4;
  --paper-deep: #e6dfd1;
  --card: #fffdf8;
  --ink: #1c1915;
  --muted: #5f584e;
  --line: #ddd4c4;
  --green: #1d3c31;
  --green-2: #2f6b52;
  --rust: #a33b16;
  --sand: #f4e4c8;
  --bad: #8d2b2b;
  --bad-bg: #f8e7e2;
  --good-bg: #e6f2eb;
  --shadow: 0 16px 40px rgba(40, 28, 16, 0.08);
}
```

Change a colour here first. The rest of the file uses the variables, so one edit reaches buttons, links, and focus outlines.

### Which classes serve which member

| Classes | Rough lines | Used by |
| --- | --- | --- |
| `.login`, `.hero`, `.lede`, `.steps`, `.route-art`, `.login-panel`, `.person`, `.hint` | 126–178 | Member 1 |
| `.lang-select`, `.login-lang` | 101–120 | Member 9’s control, your styling |
| `.topbar`, `.brand`, `.mark`, `.who`, `.pill`, `.skip` | 45–100 | Shared header |
| `.split`, `.tabs`, `.card`, `.stack` | 193–215 | Member 2’s form and lists |
| `.stop`, `.seq` | 221–238 | Member 4’s stop cards |
| `.banner`, `.good`, `.bad` | 180–191 | Success and error messages |
| `.badge` and `.st-*` | 366–371 | Member 8’s status colours |
| `.facts`, `.events`, `.detail` | 250–262 | Member 8’s panel |
| `.stats`, `.bar`, `.load`, `.filters`, `table` | 215, 242–248, 358–362 | Member 7 |
| `.track-map`, `.map-legend`, `.swatch`, `.map-pin-face` | 264–356 | Member 5 |
| `@media (max-width: 860px)` | 377–382 | Everyone, on a phone-width window |

Status colours:

| Class | Status |
| --- | --- |
| `.st-pending_pickup` | Pending pickup |
| `.st-picked_up` | Picked up |
| `.st-in_transit` | In transit |
| `.st-out_for_delivery` | Out for delivery |
| `.st-delivered` | Delivered |
| `.st-delivery_failed` | Delivery failed |

Keep the text on the badge. Colour alone is not the status. Member 8’s `badge` function already prints the words.

### What to try

1. Log in and log out. Both pages should use the same type and the same green.
2. As `chan.tm`, check the Send form beside the card list. Narrow the window below 860 pixels and confirm they stack instead of squeezing.
3. As `admin`, confirm the table scrolls sideways (`.table-scroll`) rather than blowing out the page.
4. Press Tab through the login form. The focus ring uses `--rust` (`:focus-visible`, lines 40–43). It should stay visible.

### Leave these to others

- Do not change `t("...")` keys or API paths while you are styling.
- Leaflet’s own images and controls come from the library stylesheet linked in `dashboard.html`. Style our box around the map; avoid fighting Leaflet’s internal classes unless a marker is actually broken.

### A safe first edit

Change `--sand` or the card shadow, refresh, and look at a card. Revert it if the team prefers the original palette. This cannot change an order or a password.

---

## How the shared helpers work

These functions are in `server/services.py`. No single screen owns them. They are the filing cabinet. Read this section once so you do not “fix” a screen by rewriting the cabinet.

| Function | Lines | Behaviour |
| --- | --- | --- |
| `read_table` | 131–147 | Loads a whole CSV. Refuses to run if the file is missing or the header does not match the field list. |
| `write_table` | 150–171 | Writes a temporary file, then replaces the CSV. A row missing a column aborts. |
| `_lock` | 121 | One lock so two clicks cannot half-write the same file. |
| `AppError` | 124–127 | A message plus an HTTP status, usually 400. Member 1’s `endpoint` turns it into JSON. |
| `clean_text` | 220–227 | Flattens line breaks. A leading `=`, `+`, `-`, or `@` is quoted so a spreadsheet does not treat the cell as a formula. |
| `next_order_number` | 261–269 | `order011` follows the highest existing number. The tracking number uses the same digits. |
| `next_numeric_id` | 249–258 | The next `log_id` for history and audit. |
| `iso_now` | 179–181 | Local Hong Kong time stored as `2026-12-28T09:00:00`, with no timezone suffix. The screen must not convert it again. |

`server/seed_data.py` rebuilds all five CSV files. The functions are `build_users`, `build_orders`, `build_events`, `build_districts`, `build_audit`, and `write_demo`. Running it requires `--yes` because it deletes demo orders.

| CSV | Owner to ask before a column change |
| --- | --- |
| `users.csv` | Member 1 |
| `orders.csv` | Member 2 for new fields on a placement; Member 6 for `delivery_date`, `route_sequence`, `courier_username`; Member 3 for the two `pod_` columns; Member 4 for `fail_reason` and `status` |
| `districts.csv` | Member 6 (name, region, km) and Member 5 (lat, lng) |
| `status_log.csv` | Member 8 |
| `audit_log.csv` | Member 7 displays it; anyone who records a staff action appends through `record_audit` |

Adding a column means updating the `*_FIELDS` list in `services.py`, the seed builder, and every place that creates a row. Do that as a team, not inside one feature branch in secret.

---

## Working together without stepping on each other

1. Before you edit, say in the group which function you are changing. The risky files are `app.js`, `services.py`, and `i18n.js`.
2. Pull the latest copy, then edit. If two people change the same function, one person’s work will be lost or the merge will be messy.
3. A new sentence on screen is a three-language edit. The member who wants the sentence writes the English meaning; Member 9 adds the key.
4. A new box on screen needs a class from Member 10, otherwise it will be unstyled HTML.
5. Restart the Python server after a `.py` change. Refresh the browser after a `.js`, `.css`, or `.html` change.
6. Do not commit `server/data/*.csv` just because you clicked around, unless the team agreed the new sample should be kept. Those files show as modified after a normal demo.
7. When you are stuck, name the tracking number, the login, and the function. “It does not work” is hard to help. “As `ng.sy`, `confirm_pickup` on `tracking009` returns ‘cannot move’” is enough for Member 4 to start.

### Who to call for a broken demo

| What looks wrong | Start with |
| --- | --- |
| Cannot log in, or the account buttons are missing | Member 1 |
| Quote never appears, or Place order fails | Member 2, then Member 6 if the error mentions capacity or a driver |
| Sign box missing, or signing is refused | Member 3, then Member 4 if the status is not yet Out for delivery |
| Driver sees no stops, or the wrong button | Member 4, then Member 6 if the driver name on the order is wrong |
| Map blank, parcel icon in the wrong place | Member 5 |
| Parcel put on the wrong day, stop order strange, 3 Jan still overloaded after replan | Member 6 |
| Admin table, search, edit, or audit | Member 7 |
| Details shows the wrong person, or history is missing a step | Member 8 |
| Chinese still shows English, or a raw key like `map.heading` | Member 9 |
| Overlap, unreadable text, broken phone layout | Member 10 |

---

## A short path for your first evening

Each person can finish this in one sitting and then know their area.

1. Run the site with the Windows steps in `README.md`.
2. Log in with the account in your row of the table at the top.
3. Click through your area until you recognise the screen.
4. Open the first file in your section. Use `Ctrl+F` for the first function name.
5. Read the comment directly above that function. The comments in `app.py`, `services.py`, and `app.js` state the rule that function applies.
6. Do the “safe first edit” or the “what to try” steps, then put the experiment back if it was only for learning.
7. Write your name in the table at the top of this file when the team assigns seats.
