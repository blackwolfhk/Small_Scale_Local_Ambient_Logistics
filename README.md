# Small Scale Local Ambient Logistics

A classroom demo for COMP 8500SEF. It is a small website for room-temperature parcels: one warehouse in Kwai Chung and one vehicle that holds 200 kg.

The screens follow the project proposal and the user roles agreed on 2 Oct 2026.

- **Sender** places an order and checks status.
- **Receiver** checks status and signs the proof of delivery.
- **Delivery person (送貨員)** sees assigned pickups and drop-offs, nearest stop first.
- **Admin** sees every order, the vehicle load, the accounts, and the audit trail.

A sender login and a receiver login use the **same dashboard**. Each can switch between Send and Receive. The role only chooses which tab opens first. Someone who usually sends can still sign for a parcel addressed to them.

## Team learning guides

Start with [the four-area team guide](TEAM_GUIDE.md) for Login, Order Placement, Package Sorting, and Status Tracking. Each area has its own code reading guide and walkthrough. For collaboration, use the [simple Git guide for Mac and Windows](GIT_GUIDE.md).

## Run it

The demo needs Python 3.10 or newer. Install and run inside the project virtual environment so every command uses the same Python.

### macOS

On this Mac, `pip` is Python 3.12 and `python3` is Homebrew Python 3.14.

```bash
cd Small_Scale_Local_Ambient_Logistics
python3 -m venv .venv
source .venv/bin/activate
python -m pip install -r server/requirements.txt
python server/seed_data.py --yes
python server/app.py
```

### Windows

Use PowerShell or Command Prompt. If `python` is not found, install Python from [python.org](https://www.python.org/downloads/) and tick **Add python.exe to PATH** during setup.

```powershell
cd Small_Scale_Local_Ambient_Logistics
python -m venv .venv
.venv\Scripts\activate
python -m pip install -r server/requirements.txt
python server/seed_data.py --yes
python server/app.py
```

In PowerShell, if activation is blocked by the execution policy, run this once and then activate again:

```powershell
Set-ExecutionPolicy -ExecutionPolicy RemoteSigned -Scope CurrentUser
```

### Linux (Debian / Ubuntu)

Install Python and the venv module first if they are missing:

```bash
sudo apt update
sudo apt install python3 python3-venv python3-pip
```

Then set up and run:

```bash
cd Small_Scale_Local_Ambient_Logistics
python3 -m venv .venv
source .venv/bin/activate
python -m pip install -r server/requirements.txt
python server/seed_data.py --yes
python server/app.py
```

On other distributions use the matching package manager (`dnf`, `pacman`, …) to install Python 3 and its venv package, then follow the same commands.

### After setup

The prompt shows `(.venv)` once the environment is active. Open http://127.0.0.1:5050

The virtual environment stays in this folder. To start again later, activate it and run the app:

- macOS / Linux: `source .venv/bin/activate`
- Windows: `.venv\Scripts\activate`

```bash
python server/app.py
```

Port 5050 is used because macOS often reserves port 5000. Set `PORT` if you need another one, e.g. `PORT=8000 python server/app.py` on macOS/Linux, or `set PORT=8000` (CMD) / `$env:PORT=8000` (PowerShell) before `python server/app.py` on Windows.

`python server/seed_data.py --yes` rewrites `server/data/*.csv`. Run it again any time you want the sample orders back. It deletes orders created during a demo.

## Demo accounts

Password for every account: `demo123`

| Username | Name | Role | What to look at |
| --- | --- | --- | --- |
| `chan.tm` | Chan Tai Man | Sender | Opens on Send. Switch to Receive to sign `tracking001`. |
| `cheung.cy` | Cheung Chi Yuen | Sender | Has both sent and incoming parcels. |
| `wong.ml` | Wong Mei Ling | Receiver | Opens on Receive. Switch to Send to place an order. |
| `lam.kh` | Lam Ka Hei | Receiver | Incoming and sent samples. |
| `ho.sy` | Ho Siu Yan | Receiver | Wan Chai drop-off on 3 Jan. |
| `tse.wh` | Tse Wai Hang | Receiver | One incoming parcel, nothing sent yet. |
| `lee.kf` | Lee Ka Fai | Delivery person | 2 Jan run, already on the road. `tracking001` is waiting for a signature. |
| `ng.sy` | Ng Siu Ying | Delivery person | 3 Jan pickups, not started. The day is 230 kg. |
| `admin` | Admin Staff | Admin | All orders, the load bars, people, and audit. |

Click an account on the login page to fill the form, then press Log in.

## Suggested demo

1. Log in as **Chan Tai Man**. Place a small order to Wong Mei Ling, or open **Receive** and sign `tracking001`.
2. Log in as **Lee Ka Fai**. The 2 Jan stops run Mong Kok, then Shatin, then Yuen Long.
3. Log in as **Ng Siu Ying**. Confirm a pickup, then mark it in transit, then arrive for signature.
4. Log in as the receiver of that parcel and sign.
5. Log in as **admin**. The 3 Jan bar is over 200 kg. **Replan pending orders** splits that day so pending parcels fit the vehicle. Parcels already on Lee's van stay on 2 Jan.

## What a new order does

1. The placement date is today in Hong Kong.
2. The first delivery day is five days later (28 Dec 2026 becomes 2 Jan 2027 in the sample).
3. If that day is already at 200 kg, the parcel moves to the next day.
4. Stops on a day are numbered from the warehouse: nearest first. The same distance keeps the earlier order id.
5. One delivery person covers a day. A brand-new day goes to the person with fewer open stops.
6. Freight is HK$8 per kg, cash on delivery. There is no online payment.

The nine proposal orders are stored as published, including **3 Jan 2027 at 230 kg**. That is over the 200 kg assumption, and the admin screen flags it. New orders will not be added to that day. The proposal slide listed Wan Chai before Kwun Tong; this demo follows the written rule instead, so Kwun Tong (14 km) comes before Wan Chai (16 km).

## Parcel stages

`Pending pickup` → `Picked up` → `In transit` → `Out for delivery` → `Delivered`

The receiver can sign only at **Out for delivery**. That signature stores their name and the time. A delivery person can report a failure before delivery: no one to sign, wrong address, refused, damaged, or pickup missed.

## Files

| File | Role |
| --- | --- |
| `server/app.py` | Pages and JSON APIs. The session stores the username only. |
| `server/services.py` | CSV access, capacity, route order, and who may do what. |
| `server/seed_data.py` | Writes the sample CSV files. |
| `server/data/users.csv` | Accounts. Passwords are plaintext for the demo. |
| `server/data/orders.csv` | One row per parcel. |
| `server/data/districts.csv` | District, region, and kilometres from Kwai Chung. |
| `server/data/status_log.csv` | Parcel timeline. |
| `server/data/audit_log.csv` | Staff actions such as login, create, and replan. |
| `client/templates/` | Login page and dashboard shell. |
| `client/static/i18n.js` | English, Traditional Chinese, and Simplified Chinese text. The top bar switch stores the choice in the browser. |
| `client/static/app.js` | Role screens. |
| `client/static/style.css` | Layout. |

Comments in `server/app.py`, `server/services.py`, and `client/static/app.js` sit on each function and state the rule that function applies.

## API

All `/api/` routes need a login cookie. A hidden parcel is reported as not found.

| Method | Path | Who | Purpose |
| --- | --- | --- | --- |
| POST | `/login` | guest | Start a session. |
| POST | `/logout` | any | End it. |
| GET | `/api/me` | any | Profile without the password. |
| GET | `/api/meta` | any | Warehouse, 200 kg, rate, districts, statuses. |
| GET | `/api/directory` | any | Other sender and receiver accounts. |
| GET | `/api/orders` | any | Parcels this login may see. |
| GET | `/api/orders/<tracking>` | any | One parcel and its timeline. |
| POST | `/api/estimate` | any | Freight and the earliest day with capacity. |
| POST | `/api/orders` | sender, receiver | Place an order. |
| POST | `/api/orders/<tracking>/pickup` | assigned driver, admin | Confirm pickup. |
| POST | `/api/orders/<tracking>/transit` | assigned driver, admin | Mark in transit. |
| POST | `/api/orders/<tracking>/arrive` | assigned driver, admin | Ready for signature. |
| POST | `/api/orders/<tracking>/pod` | the receiver | Sign proof of delivery. |
| POST | `/api/orders/<tracking>/fail` | assigned driver, admin | Record a failure reason. |
| POST | `/api/orders/<tracking>/update` | admin | Edit weight, address, driver, status, remarks. |
| POST | `/api/replan` | admin | Pack pending pickups under 200 kg again. |
| GET | `/api/summary` | admin | Counts and kilograms per day. |
| GET | `/api/users` | admin | Accounts without passwords. |
| GET | `/api/audit` | admin | Newest staff actions. |

## Out of scope

Email, map navigation, GPS, QR codes, online payment, parcel size, more than one vehicle, and more than one warehouse. Those were left for later in the proposal and the 2 Oct meeting.
