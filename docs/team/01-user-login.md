# 1. User Login System（登入系統）

[Back to team overview](../../TEAM_GUIDE.md)

**Members:** Yip Cho Ngat, CHEN Zhi Jie, Will.

Your area answers: who is logged in, how do they log out, and what may they access?

## Read in this order

| File | Functions / section | What to understand |
| --- | --- | --- |
| [login.html](../../client/templates/login.html) | Login form, demo buttons | HTML form posts username/password to `/login` |
| [app.js](../../client/static/app.js) | `boot`, `bindLogin` | Demo buttons fill fields; the user submits the form |
| [app.py](../../server/app.py) | `login_page`, `login_context`, `account_groups`, `login_submit`, `logout` | Page flow, login result, audit entries, session clearing |
| [services.py](../../server/services.py) | `find_user`, `authenticate`, `public_user`, `demo_people`, `password_hint` | Account lookup, password comparison and public profile |
| [app.py](../../server/app.py) | `current_user`, `endpoint`, `dashboard_page`, `current_profile` | Shared authentication gate and dashboard profile |
| [services.py](../../server/services.py) | `CUSTOMER_ROLES`, `can_see`, `ensure_customer`, `ensure_admin` | Role and parcel permissions shared with other groups |

## Trace a login

```text
login.html form -> POST /login -> login_submit()
  -> authenticate() -> find_user() -> users.csv
  -> record_audit() -> clear old session -> session["username"]
  -> redirect /dashboard -> current_user() -> public_user()
  -> dashboard.html window.APP -> initDashboard() in app.js
```

The session stores only the username. `current_user()` rereads the account on requests, so changed roles apply without embedding an old role in the session. A deleted account clears its session. Flask signs the session cookie using `AMBIENT_SECRET` or the classroom fallback key.

## Pages and APIs

| Method | Path | Result |
| --- | --- | --- |
| GET | `/` | Login page, or redirect if already signed in |
| POST | `/login` | Validate credentials, record login, start session |
| POST | `/logout` | Record logout and clear session |
| GET | `/dashboard` | Shared authenticated page |
| GET | `/api/me` | Public profile and initial tab |
| GET | `/api/users` | Admin-only public account list |

`endpoint()` wraps JSON APIs: no login returns HTTP 401; `AppError` becomes a JSON error with its status. `api()` in JavaScript redirects to login after a 401. Dashboard guests are redirected directly.

## Data and permissions

`users.csv` uses `USER_FIELDS`: username, password, role, name, phone, email, district and address. `public_user()` removes the password. `seed_data.py` → `build_users()` supplies sample accounts.

| Role | Current permissions |
| --- | --- |
| `sender` / `receiver` | Both may create orders and see parcels where they are sender or receiver |
| `delivery` | Sees assigned orders; changes stages of assigned parcels |
| `admin` | Sees all orders, summary, public accounts and audit; can edit/replan |

Parcel visibility is enforced through `orders_for()` and `can_see()`. A hidden parcel detail returns 404. Signing requires being the actual receiver of an arrived parcel; that rule belongs to the tracking group.

This demo has no registration, password reset, or account-editing API. Passwords are plaintext classroom data; account lists in the browser use public profiles. `password_hint()` shows the common password only when all accounts still use `demo123`.

## Try it and explain the result

1. Open `/dashboard` while logged out: expect a login redirect.
2. Enter a wrong password: expect the form with an error and no signed-in session.
3. Log in as `chan.tm`: Send opens first; Receive remains available.
4. Log in as `wong.ml`: Receive opens first; Send remains available.
5. Log out: dashboard access should require login again.
6. Explain where the server would reject a customer calling an admin-only API.

## Work with the other groups

Coordinate account fields and roles with placement, courier assignment with sorting, and visibility/signing rules with tracking. The admin people table (`userRow`) and login translations in `i18n.js` are also relevant. A small first task is to improve a login explanation in all three languages, then check valid and invalid login flows.
