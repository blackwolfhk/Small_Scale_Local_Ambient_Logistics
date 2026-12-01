// Dashboard behaviour for every role. The server still checks each action.
// Plain browser JavaScript: no build step and no framework.
// All visible text goes through t() from i18n.js so the page can switch language.

const state = {
  me: null,
  meta: null,
  orders: [],
  directory: [],
  summary: null,
  users: [],
  audit: [],
  tab: "send",
  selected: null,
  message: "",
  error: "",
  query: "",
  filterStatus: "",
  busy: false,
};

let quoteTimer = 0;

function boot() {
  // One script serves the login page and the dashboard.
  // data-page on the body decides which side starts.
  if (document.body.dataset.page === "dashboard") {
    initDashboard();
    return;
  }
  bindLogin();
}

function bindLogin() {
  // A sample account fills the form. The person still presses Log in.
  document.querySelectorAll("[data-username]").forEach((button) => {
    button.addEventListener("click", () => {
      document.querySelector("#username").value = button.dataset.username;
      if (button.dataset.password) {
        document.querySelector("#password").value = button.dataset.password;
      }
      document.querySelector("#username").focus();
    });
  });
}

function initDashboard() {
  // Listeners stay on the panel so redrawing the HTML does not drop clicks.
  // Orders are fetched after the shell is on screen.
  state.me = window.APP;
  state.tab = window.APP.default_tab || "send";
  const panel = document.querySelector("#panel");
  panel.addEventListener("click", onPanelClick);
  panel.addEventListener("submit", onSubmit);
  panel.addEventListener("input", onInput);
  panel.addEventListener("change", onChange);
  panel.innerHTML = `<p class='note'>${escapeHtml(t("loading"))}</p>`;
  loadAll().then(render).catch((error) => {
    panel.textContent = error.message;
  });
}

async function api(path, options) {
  // Every dashboard call goes through here so a failure shows in one banner.
  // The session cookie is sent, and a 401 returns the browser to login.
  const response = await fetch(path, {
    credentials: "same-origin",
    cache: "no-store",
    headers: { "Content-Type": "application/json", Accept: "application/json" },
    ...options,
  });
  let data = {};
  try {
    data = await response.json();
  } catch (error) {
    data = {};
  }
  if (response.status === 401) {
    window.location.assign("/");
    throw new Error(t("err.login"));
  }
  if (!response.ok) {
    // Server errors arrive in English and are translated for display only.
    throw new Error(data.error ? translateServerMessage(data.error) : t("err.failed"));
  }
  return data;
}

async function loadAll() {
  // Meta and orders are needed by every role.
  // Admin also loads the desk figures; customers load the receiver directory.
  state.meta = await api("/api/meta");
  state.orders = (await api("/api/orders")).orders;
  if (state.me.role === "admin") {
    state.summary = await api("/api/summary");
    state.users = (await api("/api/users")).users;
    state.audit = (await api("/api/audit")).audit;
  }
  if (state.me.role === "sender" || state.me.role === "receiver") {
    state.directory = (await api("/api/directory")).people;
  }
}

async function refresh(tracking) {
  // Reload after a write so the panels match the CSV.
  // The open detail is fetched again when that tracking number is still on screen.
  await loadAll();
  if (tracking) {
    state.selected = await api(`/api/orders/${encodeURIComponent(tracking)}`);
  }
  render();
}

async function run(work) {
  // Ignore a second click while the first request is still going.
  // Errors stay on screen instead of failing silently.
  if (state.busy) return;
  state.busy = true;
  try {
    await work();
  } catch (error) {
    state.error = error.message;
    state.message = "";
    render();
  } finally {
    state.busy = false;
  }
}

function render() {
  // Pick the screen from the role. Sender and receiver share one screen.
  // Maps are torn down first so a redraw does not leave a leaflet instance behind.
  destroyMaps();
  const panel = document.querySelector("#panel");
  if (!panel) return;
  if (state.me.role === "admin") panel.innerHTML = renderAdmin();
  else if (state.me.role === "delivery") panel.innerHTML = renderCourier();
  else panel.innerHTML = renderCustomer();
  document.title = titleFor(state.me.role);
  mountMaps();
}

function titleFor(role) {
  // The browser tab names the job, not only the product.
  if (role === "admin") return t("page.title.admin");
  if (role === "delivery") return t("page.title.courier");
  return t("page.title.customer");
}

function renderCustomer() {
  // The role only chooses the starting tab. Both tabs stay available.
  // Counts come from orders the server already limited to this login.
  const sent = state.orders.filter((order) => order.is_sender);
  const received = state.orders.filter((order) => order.is_receiver);
  const body = state.tab === "receive" ? renderReceive(received) : renderSend(sent);
  return `
    <header class="panel-head">
      <h1 id="shipments-heading">${t("customer.heading")}</h1>
    </header>
    ${banner()}${attention()}
    <div class="tabs" role="group" aria-labelledby="shipments-heading">
      <button type="button" data-action="tab" data-tab="send" aria-pressed="${state.tab === "send"}">${t("tab.send")} (${sent.length})</button>
      <button type="button" data-action="tab" data-tab="receive" aria-pressed="${state.tab === "receive"}">${t("tab.receive")} (${received.length})</button>
    </div>
    ${body}
    ${detailPanel()}
  `;
}

function renderSend(orders) {
  // The quote is filled by the estimate API while the person types a weight.
  // Creating the order is a separate call, so the quote does not reserve the van.
  const list = customerSort(orders).map(orderCard).join("") || `<p class='note'>${t("empty.send")}</p>`;
  return `
    <div class="split">
      <form data-form="create" class="card stack shipment-form" aria-labelledby="shipment-form-title">
        <header class="shipment-form-heading">
          <h2 id="shipment-form-title">${t("send.heading")}</h2>
          <p class="note">${t("form.eligibility")}</p>
        </header>
        <label>${t("form.goods")}<input name="item_desc" required maxlength="80" placeholder="${t("form.goodsPlaceholder")}"></label>
        <label>${t("form.weight")}<input id="weight" name="weight_kg" type="number" min="0.1" max="${state.meta.vehicle_max_kg}" step="0.1" aria-describedby="quote" required></label>
        <p id="quote" class="note" aria-live="polite">${t("form.quotePrompt")}</p>
        <label>${t("form.receiver")}<select name="receiver_username" required>${peopleOptions()}</select></label>
        <div class="form-row">
          <label>${t("form.deliveryDistrict")}<select name="receiver_district">${districtOptions("")}</select></label>
          <label>${t("form.deliveryAddress")}<input name="receiver_address" maxlength="120" required></label>
        </div>
        <div class="form-row">
          <label>${t("form.pickupDistrict")}<select name="sender_district">${districtOptions(state.me.district)}</select></label>
          <label>${t("form.pickupAddress")}<input name="sender_address" maxlength="120" required value="${escapeHtml(state.me.address)}"></label>
        </div>
        <label>${t("form.preferredTime")}<select name="preferred_time">${timeOptions()}</select></label>
        <label>${t("form.remarks")}<textarea name="remarks" maxlength="240"></textarea></label>
        <button class="primary" type="submit">${t("form.submit")}</button>
      </form>
      <section class="shipment-list" aria-labelledby="sent-shipments-title">
        <h2 id="sent-shipments-title">${t("shipments.sent")}</h2>
        <div class="cards">${list}</div>
      </section>
    </div>
  `;
}

function renderReceive(orders) {
  // Incoming parcels only. The sign box appears when the driver has marked arrival.
  const list = customerSort(orders).map((order) => orderCard(order) + signBox(order)).join("");
  return `<div class="cards">${list || `<p class='note'>${t("empty.receive")}</p>`}</div>`;
}

function renderCourier() {
  // Active days stay above finished ones so the next stop is not buried.
  // Stop numbers follow distance from Kwai Chung, not the time the order was opened.
  const split = courierDates(state.orders);
  return `
    <header class="panel-head">
      <h1>${t("courier.heading")}</h1>
    </header>
    ${banner()}
    ${dateSections(t("courier.activeDays"), split.open)}
    ${dateSections(t("courier.finishedDays"), split.done)}
    ${detailPanel()}
  `;
}

function renderAdmin() {
  // The desk shows every order, the real van load, and the staff trail.
  // Replan touches pending pickups only.
  const rows = visibleAdmin(state.orders).map(adminRow).join("");
  return `
    <header class="panel-head">
      <h1>${t("admin.heading")}</h1>
    </header>
    ${banner()}
    ${statCards()}
    <section class="dashboard-section" aria-labelledby="vehicle-load-title">
      <h2 id="vehicle-load-title">${t("admin.vehicleLoad")}</h2>
      <div class="loads">${loadBars(state.summary.loads)}</div>
    </section>
    <section class="dashboard-section" aria-labelledby="admin-shipments-title">
      <div class="section-toolbar">
        <h2 id="admin-shipments-title">${t("admin.shipments")}</h2>
        <div class="filters">
          <label>${t("admin.search")}<input id="search" value="${escapeHtml(state.query)}" placeholder="${t("admin.searchPlaceholder")}"></label>
          <label>${t("admin.status")}<select id="status-filter">${statusFilterOptions()}</select></label>
          <button class="ghost" type="button" data-action="replan">${t("admin.replan")}</button>
        </div>
      </div>
      ${detailPanel()}
      <div class="table-scroll">
        <table>
          <thead>
            <tr><th>${t("table.tracking")}</th><th>${t("table.placed")}</th><th>${t("table.delivery")}</th><th>${t("table.stop")}</th><th>${t("table.to")}</th><th>kg</th><th>${t("table.status")}</th><th>${t("table.driver")}</th><th></th></tr>
          </thead>
          <tbody>${rows || `<tr><td colspan='9'>${t("admin.noMatch")}</td></tr>`}</tbody>
        </table>
      </div>
    </section>
    <section class="dashboard-section" aria-labelledby="admin-people-title">
      <h2 id="admin-people-title">${t("admin.people")}</h2>
      <div class="table-scroll">
        <table>
          <thead><tr><th>${t("table.name")}</th><th>${t("table.username")}</th><th>${t("table.role")}</th><th>${t("table.district")}</th><th>${t("table.phone")}</th></tr></thead>
          <tbody>${state.users.map(userRow).join("")}</tbody>
        </table>
      </div>
    </section>
    <section class="dashboard-section" aria-labelledby="admin-audit-title">
      <h2 id="admin-audit-title">${t("admin.audit")}</h2>
      <ol class="events">${state.audit.map(auditItem).join("")}</ol>
    </section>
  `;
}

function dateSections(title, groups) {
  // Skip the heading when that half of the run is empty.
  if (!groups.length) return "";
  const body = groups.map((group) => {
    const load = dayLoad(group.orders);
    const over = load > state.meta.vehicle_max_kg;
    const warning = over ? ` ${t("load.overDay")}` : "";
    const cards = group.orders.map(stopCard).join("");
    return `
      <section class="route-group">
        <h3>${formatDate(group.date)}</h3>
        <p class="${over ? "failed" : "note"}">${t("load.onVehicle", { load, max: state.meta.vehicle_max_kg, vehicle: state.meta.vehicle_id })}${warning}</p>
        ${dayMapBlock(group.date)}
        <div class="cards">${cards}</div>
      </section>
    `;
  }).join("");
  return `<section class="dashboard-section"><h2>${title}</h2>${body}</section>`;
}

function orderCard(order) {
  // Shared summary for the send list and the receive list.
  const who = order.is_sender
    ? t("card.to", { name: escapeHtml(order.receiver_name), district: escapeHtml(districtName(order.receiver_district)) })
    : t("card.from", { name: escapeHtml(order.sender_name), district: escapeHtml(districtName(order.sender_district)) });
  return `
    <article class="card shipment-card">
      <div class="card-top"><strong>${escapeHtml(order.tracking_no)}</strong>${badge(order)}</div>
      <p>${escapeHtml(order.item_desc)} · ${kg(order.weight_kg)} · ${hkd(order.freight_hkd)}</p>
      <p>${who}</p>
      <p class="muted">${escapeHtml(relationText(order))} · ${t("card.delivery")} ${formatDate(order.delivery_date)} · ${t("card.stop")} ${order.route_sequence} · ${escapeHtml(order.courier_name)}</p>
      <button type="button" data-action="details" data-tracking="${escapeHtml(order.tracking_no)}">${t("action.details")}</button>
    </article>
  `;
}

function stopCard(order) {
  // One route stop: where to collect, where to hand over, and the next legal button.
  return `
    <article class="card stop">
      <div class="seq">${order.route_sequence || "–"}</div>
      <div class="stack">
        <div class="card-top"><strong>${escapeHtml(order.tracking_no)}</strong>${badge(order)}</div>
        <p>${escapeHtml(order.item_desc)} · ${kg(order.weight_kg)} · ${escapeHtml(kmText(order))}</p>
        <p>${t("card.pickup")} ${escapeHtml(order.sender_name)}, ${escapeHtml(districtName(order.sender_district))} ${escapeHtml(order.sender_address)} ${phoneLink(order.sender_phone)}</p>
        <p>${t("card.dropoff")} ${escapeHtml(order.receiver_name)}, ${escapeHtml(districtName(order.receiver_district))} ${escapeHtml(order.receiver_address)} ${phoneLink(order.receiver_phone)}</p>
        ${courierActions(order)}
        <button type="button" data-action="details" data-tracking="${escapeHtml(order.tracking_no)}">${t("action.details")}</button>
      </div>
    </article>
  `;
}

function courierActions(order) {
  // Buttons follow the status order. The receiver signs on their own login.
  const id = escapeHtml(order.tracking_no);
  let main = "";
  if (order.status === "pending_pickup") main = `<button class="primary" type="button" data-action="pickup" data-tracking="${id}">${t("action.pickup")}</button>`;
  else if (order.status === "picked_up") main = `<button class="primary" type="button" data-action="transit" data-tracking="${id}">${t("action.transit")}</button>`;
  else if (order.status === "in_transit") main = `<button class="primary" type="button" data-action="arrive" data-tracking="${id}">${t("action.arrive")}</button>`;
  else if (order.status === "out_for_delivery") main = `<p class="wait">${t("courier.waitingFor", { name: escapeHtml(order.receiver_name) })}</p>`;
  else if (order.status === "delivered") main = `<p class="signed">${t("courier.signedBy", { name: escapeHtml(order.pod_signed_by), when: escapeHtml(formatWhen(order.pod_signed_at)) })}</p>`;
  else if (order.status === "delivery_failed") main = `<p class="failed">${t("courier.failed", { reason: escapeHtml(failReasonText(order.fail_reason)) })}</p>`;
  const fail = ["pending_pickup", "picked_up", "in_transit", "out_for_delivery"].includes(order.status) ? failBox(order) : "";
  return main + fail;
}

function failBox(order) {
  // The reason list comes from the server so the form cannot invent a new one.
  // Values stay English for the API; only the visible text is translated.
  const id = escapeHtml(order.tracking_no);
  const options = state.meta.fail_reasons.map((reason) => `<option value="${escapeHtml(reason)}">${escapeHtml(failReasonText(reason))}</option>`).join("");
  return `<div class="fail-row"><select data-reason-for="${id}" aria-label="${escapeHtml(t("action.failReasonFor", { id }))}">${options}</select><button class="danger" type="button" data-action="fail" data-tracking="${id}">${t("action.fail")}</button></div>`;
}

function signBox(order) {
  // Only the receiver of an arrived parcel gets the signature box.
  // The typed name is what the CSV stores as the proof of delivery.
  if (!(order.is_receiver && order.status === "out_for_delivery")) return "";
  const id = escapeHtml(order.tracking_no);
  return `
    <form data-form="sign" data-tracking="${id}" class="card stack">
      <h2>${t("sign.heading", { id })}</h2>
      <label>${t("sign.label")}<input name="signer_name" required maxlength="80" value="${escapeHtml(state.me.name)}"></label>
      <button class="primary" type="submit">${t("sign.submit")}</button>
    </form>
  `;
}

function detailPanel() {
  // Timeline plus, for admin, the edit form. Other roles only read it.
  if (!state.selected) return "";
  const order = state.selected.order;
  const events = state.selected.events.map((event) => {
    return `<li><span>${escapeHtml(formatWhen(event.created_at))}</span> <strong>${escapeHtml(statusLabel(event.status))}</strong> ${escapeHtml(event.note)} <em>${escapeHtml(event.actor)}</em></li>`;
  }).join("");
  const editor = state.me.role === "admin" ? adminForm(order) : "";
  return `
    <section class="detail">
      <div class="card-top"><h2>${escapeHtml(order.tracking_no)} · ${escapeHtml(order.order_id)}</h2><button type="button" data-action="close-detail">${t("action.close")}</button></div>
      ${badge(order)}
      ${trackMapBlock(order)}
      ${orderFacts(order)}
      <h3>${t("detail.history")}</h3>
      <ol class="events">${events || `<li>${t("detail.noHistory")}</li>`}</ol>
      ${editor}
    </section>
  `;
}

function orderFacts(order) {
  // The fields a person needs to recognise the parcel without opening the CSV.
  const pod = order.pod_signed_by ? `${escapeHtml(order.pod_signed_by)} · ${escapeHtml(formatWhen(order.pod_signed_at))}` : t("facts.notSigned");
  return `
    <dl class="facts">
      <div><dt>${t("facts.goods")}</dt><dd>${escapeHtml(order.item_desc)}</dd></div>
      <div><dt>${t("facts.weight")}</dt><dd>${kg(order.weight_kg)}</dd></div>
      <div><dt>${t("facts.freight")}</dt><dd>${hkd(order.freight_hkd)} · ${escapeHtml(paymentText(order.payment))}</dd></div>
      <div><dt>${t("facts.from")}</dt><dd>${escapeHtml(order.sender_name)}, ${escapeHtml(order.sender_address)}, ${escapeHtml(districtName(order.sender_district))}</dd></div>
      <div><dt>${t("facts.to")}</dt><dd>${escapeHtml(order.receiver_name)}, ${escapeHtml(order.receiver_address)}, ${escapeHtml(districtName(order.receiver_district))}</dd></div>
      <div><dt>${t("facts.delivery")}</dt><dd>${formatDate(order.delivery_date)} · ${t("facts.stop")} ${order.route_sequence}</dd></div>
      <div><dt>${t("facts.driver")}</dt><dd>${escapeHtml(order.courier_name)}</dd></div>
      <div><dt>${t("facts.preferredTime")}</dt><dd>${escapeHtml(preferredTimeText(order.preferred_time))}</dd></div>
      <div><dt>${t("facts.pod")}</dt><dd>${pod}</dd></div>
      <div><dt>${t("facts.remarks")}</dt><dd>${escapeHtml(order.remarks || "—")}</dd></div>
      <div><dt>${t("facts.failure")}</dt><dd>${escapeHtml(order.fail_reason ? failReasonText(order.fail_reason) : "—")}</dd></div>
    </dl>
  `;
}

function adminForm(order) {
  // Admin may jump status. Marking delivered here does not invent the receiver's signature.
  const id = escapeHtml(order.tracking_no);
  return `
    <form data-form="admin" data-tracking="${id}" class="stack">
      <h3>${t("detail.edit")}</h3>
      <p class="note">${t("detail.editNote")}</p>
      <label>${t("admin.status")}<select name="status">${statusOptions(order.status)}</select></label>
      <label>${t("facts.failure")}<select name="fail_reason">${reasonOptions(order.fail_reason)}</select></label>
      <label>${t("table.driver")}<select name="courier_username">${courierOptions(order.courier_username)}</select></label>
      <label>${t("form.weight")}<input name="weight_kg" type="number" min="0.1" max="${state.meta.vehicle_max_kg}" step="0.1" required value="${escapeHtml(order.weight_kg)}"></label>
      <label>${t("form.deliveryDistrict")}<select name="receiver_district">${districtOptions(order.receiver_district)}</select></label>
      <label>${t("form.deliveryAddress")}<input name="receiver_address" maxlength="120" required value="${escapeHtml(order.receiver_address)}"></label>
      <label>${t("form.remarks")}<textarea name="remarks" maxlength="240">${escapeHtml(order.remarks)}</textarea></label>
      <button class="primary" type="submit">${t("detail.save")}</button>
    </form>
  `;
}

function adminRow(order) {
  // One table line. Details opens the editor for that tracking number.
  return `
    <tr>
      <td>${escapeHtml(order.tracking_no)}</td>
      <td>${formatDate(order.placement_date)}</td>
      <td>${formatDate(order.delivery_date)}</td>
      <td>${order.route_sequence}</td>
      <td>${escapeHtml(order.receiver_name)}, ${escapeHtml(districtName(order.receiver_district))}</td>
      <td>${kg(order.weight_kg)}</td>
      <td>${badge(order)}</td>
      <td>${escapeHtml(order.courier_name)}</td>
      <td><button type="button" data-action="details" data-tracking="${escapeHtml(order.tracking_no)}">${t("action.details")}</button></td>
    </tr>
  `;
}

function userRow(person) {
  // Passwords are not in this payload.
  return `<tr><td>${escapeHtml(person.name)}</td><td>${escapeHtml(person.username)}</td><td>${escapeHtml(t(`role.${person.role}`))}</td><td>${escapeHtml(districtName(person.district))}</td><td>${escapeHtml(person.phone)}</td></tr>`;
}

function auditItem(row) {
  // Newest staff action, already ordered by the server.
  // Audit text is a historical record, so it stays in the language it was written in.
  return `<li><span>${escapeHtml(formatWhen(row.created_at))}</span> <strong>${escapeHtml(row.actor)}</strong> ${escapeHtml(row.action)} — ${escapeHtml(row.detail)}</li>`;
}

function statCards() {
  // One tile per status, plus the total, from the summary API.
  const tiles = state.summary.status_counts.map((item) => `<article class="stat"><span>${escapeHtml(statusLabel(item.status))}</span><strong>${item.count}</strong></article>`).join("");
  return `<div class="stats"><article class="stat"><span>${t("stats.orders")}</span><strong>${state.summary.order_count}</strong></article>${tiles}</div>`;
}

function loadBars(loads) {
  // The bar stops at 100 percent. The text still shows kilograms over the limit.
  if (!loads.length) return `<p class='note'>${t("load.empty")}</p>`;
  return loads.map((load) => {
    const width = Math.min(100, (load.weight_kg / load.vehicle_max_kg) * 100);
    const warning = load.over_capacity ? ` ${t("load.overShort")}` : "";
    return `
      <div class="load">
        <div class="load-label"><span>${formatDate(load.delivery_date)}</span><span>${load.weight_kg} / ${load.vehicle_max_kg} kg · ${t("load.orders", { count: load.order_count })}.${warning}</span></div>
        <div class="bar ${load.over_capacity ? "over" : ""}"><span style="width:${width}%"></span></div>
      </div>
    `;
  }).join("");
}

function banner() {
  // Success and failure share the top of the panel.
  if (state.error) return `<p class="banner bad" role="alert">${escapeHtml(state.error)}</p>`;
  if (state.message) return `<p class="banner good" role="status">${escapeHtml(state.message)}</p>`;
  return "";
}

function attention() {
  // A sender who is also the receiver may be looking at the Send tab.
  // This line points them at parcels that are ready to sign.
  const waiting = state.orders.filter((order) => order.is_receiver && order.status === "out_for_delivery");
  if (!waiting.length) return "";
  const names = waiting.map((order) => escapeHtml(order.tracking_no)).join(", ");
  return `<p class="banner good">${t("attention", { names })}</p>`;
}

function relationText(order) {
  // A login can be the sender on one parcel and the receiver on another.
  if (order.is_sender && order.is_receiver) return t("relation.both");
  if (order.is_sender) return t("relation.sender");
  if (order.is_receiver) return t("relation.receiver");
  return "";
}

function badge(order) {
  // The status name is text, not colour alone.
  return `<span class="badge st-${escapeHtml(order.status)}">${escapeHtml(statusLabel(order.status))}</span>`;
}

function peopleOptions() {
  // Receivers are other customer accounts. The current login is already excluded.
  const rows = state.directory.map((person) => `<option value="${escapeHtml(person.username)}">${escapeHtml(person.name)} · ${escapeHtml(districtName(person.district))}</option>`);
  return `<option value="">${t("form.receiverPlaceholder")}</option>${rows.join("")}`;
}

function districtOptions(selected) {
  // Nearest districts are listed first, matching the route rule.
  // A blank choice stays until a receiver or a saved district is known.
  // Values stay English for the API; only the visible text is translated.
  const blank = selected ? "" : " selected";
  const rows = state.meta.districts.map((row) => {
    const chosen = row.district === selected ? " selected" : "";
    return `<option value="${escapeHtml(row.district)}"${chosen}>${escapeHtml(districtName(row.district))} · ${escapeHtml(regionName(row.region))}</option>`;
  }).join("");
  return `<option value=""${blank}>${t("form.chooseDistrict")}</option>${rows}`;
}

function timeOptions() {
  // Afternoon matches the server default when a form omits the field.
  return state.meta.preferred_times.map((time) => {
    const chosen = time.startsWith("Afternoon") ? " selected" : "";
    return `<option value="${escapeHtml(time)}"${chosen}>${escapeHtml(preferredTimeText(time))}</option>`;
  }).join("");
}

function statusFilterOptions() {
  // Blank means every status stays in the admin table.
  const rest = state.meta.statuses.map((item) => {
    const chosen = state.filterStatus === item.status ? " selected" : "";
    return `<option value="${escapeHtml(item.status)}"${chosen}>${escapeHtml(statusLabel(item.status))}</option>`;
  }).join("");
  return `<option value="">${t("admin.allStatuses")}</option>${rest}`;
}

function statusOptions(selected) {
  // Admin status list in the edit form. Values stay as the server codes.
  return state.meta.statuses.map((item) => {
    const chosen = item.status === selected ? " selected" : "";
    return `<option value="${escapeHtml(item.status)}"${chosen}>${escapeHtml(statusLabel(item.status))}</option>`;
  }).join("");
}

function courierOptions(selected) {
  // Only delivery accounts can be assigned to a stop.
  const drivers = state.users.filter((person) => person.role === "delivery");
  return drivers.map((person) => {
    const chosen = person.username === selected ? " selected" : "";
    return `<option value="${escapeHtml(person.username)}"${chosen}>${escapeHtml(person.name)}</option>`;
  }).join("");
}

function reasonOptions(selected) {
  // Blank is allowed until the status is actually failed.
  const rows = state.meta.fail_reasons.map((reason) => {
    const chosen = reason === selected ? " selected" : "";
    return `<option value="${escapeHtml(reason)}"${chosen}>${escapeHtml(failReasonText(reason))}</option>`;
  });
  return `<option value="">${t("detail.noFailure")}</option>${rows.join("")}`;
}

function customerSort(list) {
  // Parcels waiting for a signature stay above delivered history.
  const priority = { out_for_delivery: 0, pending_pickup: 1, picked_up: 2, in_transit: 3, delivery_failed: 4, delivered: 5 };
  return list.slice().sort((a, b) => {
    return (priority[a.status] ?? 9) - (priority[b.status] ?? 9)
      || String(a.delivery_date).localeCompare(String(b.delivery_date))
      || a.route_sequence - b.route_sequence;
  });
}

function compareRoute(a, b) {
  // Driver order is the delivery day, then the stop number.
  return String(a.delivery_date).localeCompare(String(b.delivery_date))
    || Number(a.route_sequence) - Number(b.route_sequence)
    || String(a.order_id).localeCompare(String(b.order_id));
}

function courierDates(orders) {
  // A day is finished only when every stop on it is delivered or failed.
  // Those days drop below the active run.
  const groups = groupByDate(orders.slice().sort(compareRoute));
  const open = [];
  const done = [];
  groups.forEach((group) => {
    const finished = group.orders.every((order) => order.status === "delivered" || order.status === "delivery_failed");
    (finished ? done : open).push(group);
  });
  return { open, done };
}

function groupByDate(list) {
  // The list must already be sorted by date. Each date becomes one section.
  const groups = [];
  list.forEach((order) => {
    const last = groups[groups.length - 1];
    if (!last || last.date !== order.delivery_date) {
      groups.push({ date: order.delivery_date, orders: [order] });
      return;
    }
    last.orders.push(order);
  });
  return groups;
}

function dayLoad(list) {
  // Failed stops do not count toward the kilograms on that day.
  return list.filter((order) => order.status !== "delivery_failed").reduce((sum, order) => sum + Number(order.weight_kg), 0);
}

function visibleAdmin(orders) {
  // Search and the status menu filter the table in the browser.
  // The server has already returned every order to admin.
  // Translated district and status names are searchable alongside the English.
  const query = state.query.trim().toLowerCase();
  return orders.filter((order) => {
    if (state.filterStatus && order.status !== state.filterStatus) return false;
    if (!query) return true;
    const haystack = [
      order.tracking_no, order.order_id, order.sender_name, order.receiver_name,
      order.receiver_district, order.sender_district, order.item_desc, order.courier_name,
      districtName(order.receiver_district), districtName(order.sender_district), statusLabel(order.status),
    ].join(" ").toLowerCase();
    return haystack.includes(query);
  });
}

function formatDate(value) {
  // Proposal-style dates such as 2 Jan 2027, or 2027年1月2日 in Chinese.
  // Only the first ten characters are read, so no timezone conversion is applied.
  if (!value) return "—";
  const [year, month, day] = String(value).slice(0, 10).split("-");
  const months = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  const index = Number(month) - 1;
  if (!year || !months[index]) return String(value);
  if (getLang() === "en") return `${Number(day)} ${months[index]} ${year}`;
  return t("date.format", { year, month: Number(month), day: Number(day) });
}

function formatWhen(value) {
  // Event clocks are already Hong Kong local time, stored without a zone suffix.
  // Slicing avoids the browser shifting them into another timezone.
  if (!value) return "—";
  const time = String(value).slice(11, 16);
  return time ? `${formatDate(value)} ${time}` : formatDate(value);
}

function kg(value) {
  // Whole kilograms stay whole. A fraction keeps one decimal.
  const number = Number(value);
  if (Number.isInteger(number)) return `${number} kg`;
  return `${number.toFixed(1)} kg`;
}

function hkd(value) {
  // Freight is always shown with cents.
  return `HK$${Number(value).toFixed(2)}`;
}

function kmText(order) {
  // Distance is the teaching figure used to order the stops.
  if (order.km_from_warehouse == null || order.km_from_warehouse === "") return "";
  return t("km.fromWarehouse", { km: order.km_from_warehouse });
}

function phoneLink(phone) {
  // The visible number can contain spaces. The link keeps digits only.
  const digits = String(phone || "").replace(/[^\d+]/g, "");
  if (!digits) return "";
  return `<a href="tel:${escapeHtml(digits)}">${escapeHtml(phone)}</a>`;
}

function escapeHtml(value) {
  // Every CSV field is text. This stops a remark from becoming markup.
  return String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function formValues(form) {
  // Copy the form into a plain object for JSON APIs.
  const data = {};
  new FormData(form).forEach((value, key) => {
    data[key] = value;
  });
  return data;
}

function applyReceiver(username) {
  // Choosing a person fills their district and address. Both can still be edited.
  const person = state.directory.find((item) => item.username === username);
  const district = document.querySelector("[name=receiver_district]");
  const address = document.querySelector("[name=receiver_address]");
  if (!person || !district || !address) return;
  district.value = person.district;
  address.value = person.address;
}

function scheduleQuote() {
  // Wait a moment so each keystroke does not call the estimate API.
  window.clearTimeout(quoteTimer);
  quoteTimer = window.setTimeout(updateQuote, 250);
}

async function updateQuote() {
  // The numbers come from the estimate API; the sentence is built here
  // so it follows the chosen language.
  const weight = document.querySelector("#weight");
  const district = document.querySelector("[name=receiver_district]");
  const quote = document.querySelector("#quote");
  if (!quote) return;
  if (!weight || !weight.value) {
    quote.textContent = t("form.quotePrompt");
    return;
  }
  try {
    const data = await api("/api/estimate", {
      method: "POST",
      body: JSON.stringify({
        weight_kg: weight.value,
        receiver_district: district ? district.value : "",
      }),
    });
    let text = t("quote.line", { fee: hkd(data.freight_hkd), kg: kg(weight.value), date: formatDate(data.delivery_date) });
    if (district && district.value && data.km_from_warehouse != null) {
      text += ` ${t("quote.distance", { district: districtName(district.value), km: data.km_from_warehouse })}`;
    }
    quote.textContent = text;
  } catch (error) {
    quote.textContent = error.message;
  }
}

function rerenderKeepingFocus() {
  // Admin search redraws the table without dropping the cursor.
  const active = document.activeElement;
  const id = active && active.id;
  const start = active && active.selectionStart;
  render();
  if (!id) return;
  const next = document.getElementById(id);
  if (!next) return;
  next.focus();
  if (typeof start === "number" && next.setSelectionRange) {
    next.setSelectionRange(start, start);
  }
}

async function onPanelClick(event) {
  // Clicks bubble to the panel. The button's data-action names the job.
  const button = event.target.closest("[data-action]");
  if (!button) return;
  const action = button.dataset.action;
  if (action === "tab") {
    state.tab = button.dataset.tab;
    state.selected = null;
    state.message = "";
    state.error = "";
    render();
    document.querySelector('[data-action="tab"][aria-pressed="true"]')?.focus();
    return;
  }
  if (action === "close-detail") {
    state.selected = null;
    render();
    return;
  }
  if (action === "details") {
    const tracking = button.dataset.tracking;
    if (state.selected && state.selected.order.tracking_no === tracking) {
      state.selected = null;
      render();
      return;
    }
    await run(async () => {
      state.selected = await api(`/api/orders/${encodeURIComponent(tracking)}`);
      state.error = "";
      render();
      const detail = document.querySelector(".detail");
      if (detail) detail.scrollIntoView({ behavior: "smooth", block: "start" });
    });
    return;
  }
  const stage = { pickup: "msg.pickup", transit: "msg.transit", arrive: "msg.arrive" };
  if (stage[action]) {
    const tracking = button.dataset.tracking;
    await run(async () => {
      await api(`/api/orders/${encodeURIComponent(tracking)}/${action}`, { method: "POST" });
      state.message = t(stage[action]);
      state.error = "";
      await refresh(tracking);
    });
    return;
  }
  if (action === "fail") {
    const tracking = button.dataset.tracking;
    const select = document.querySelector(`[data-reason-for="${CSS.escape(tracking)}"]`);
    await run(async () => {
      await api(`/api/orders/${encodeURIComponent(tracking)}/fail`, {
        method: "POST",
        body: JSON.stringify({ reason: select ? select.value : "" }),
      });
      state.message = t("msg.fail");
      state.error = "";
      await refresh(tracking);
    });
    return;
  }
  if (action === "replan") {
    if (!window.confirm(t("confirm.replan"))) return;
    await run(async () => {
      const result = await api("/api/replan", { method: "POST" });
      state.message = t("msg.replanned", { count: result.updated });
      state.error = "";
      state.selected = null;
      await refresh();
    });
  }
}

function onSubmit(event) {
  // Forms are sent as JSON. The browser's normal post is cancelled.
  const form = event.target;
  if (!(form instanceof HTMLFormElement) || !form.dataset.form) return;
  event.preventDefault();
  const kind = form.dataset.form;
  if (kind === "create") {
    run(async () => {
      const created = await api("/api/orders", { method: "POST", body: JSON.stringify(formValues(form)) });
      state.message = t("msg.placed", { tracking: created.order.tracking_no, date: formatDate(created.order.delivery_date), stop: created.order.route_sequence });
      state.error = "";
      state.tab = "send";
      await refresh(created.order.tracking_no);
    });
    return;
  }
  if (kind === "sign") {
    const tracking = form.dataset.tracking;
    run(async () => {
      await api(`/api/orders/${encodeURIComponent(tracking)}/pod`, {
        method: "POST",
        body: JSON.stringify(formValues(form)),
      });
      state.message = t("msg.podSaved");
      state.error = "";
      state.tab = "receive";
      await refresh(tracking);
    });
    return;
  }
  if (kind === "admin") {
    const tracking = form.dataset.tracking;
    run(async () => {
      await api(`/api/orders/${encodeURIComponent(tracking)}/update`, {
        method: "POST",
        body: JSON.stringify(formValues(form)),
      });
      state.message = t("msg.saved", { tracking });
      state.error = "";
      await refresh(tracking);
    });
  }
}

function onInput(event) {
  // Weight updates the quote only. Search redraws the admin table.
  if (event.target.id === "weight") scheduleQuote();
  if (event.target.id === "search") {
    state.query = event.target.value;
    rerenderKeepingFocus();
  }
}

function onChange(event) {
  // Picking a receiver copies their address, then the quote includes that district.
  const target = event.target;
  if (target.name === "receiver_username") {
    applyReceiver(target.value);
    scheduleQuote();
    return;
  }
  if (target.name === "receiver_district") {
    scheduleQuote();
    return;
  }
  if (target.id === "status-filter") {
    state.filterStatus = target.value;
    rerenderKeepingFocus();
  }
}

// How far along the pickup-to-drop-off road the parcel sits for each stage.
// A small wobble keeps an in-progress van moving without jumping back to the start.
const PARCEL_PROGRESS = {
  pending_pickup: { at: 0.04, wobble: 0 },
  picked_up: { at: 0.14, wobble: 0.03 },
  in_transit: { at: 0.55, wobble: 0.07 },
  out_for_delivery: { at: 0.9, wobble: 0.035 },
  delivered: { at: 1, wobble: 0 },
  delivery_failed: { at: 0.5, wobble: 0, failed: true },
};

// Offline stand-in used only when the free driving service does not answer.
// A new district with coordinates still gets a road from that service.
const ROAD_LINKS = [
  ["Kwai Chung", "Tsuen Wan", [[22.3670, 114.1220]]],
  ["Kwai Chung", "Tsing Yi", [[22.3575, 114.1140]]],
  ["Kwai Chung", "Sham Shui Po", [[22.3510, 114.1280], [22.3410, 114.1400], [22.3355, 114.1500]]],
  ["Kwai Chung", "Shatin", [[22.3720, 114.1500], [22.3780, 114.1700]]],
  ["Tsuen Wan", "Tuen Mun", [[22.3700, 114.0800], [22.3750, 114.0300], [22.3850, 113.9900]]],
  ["Tuen Mun", "Yuen Long", [[22.4050, 113.9800], [22.4250, 114.0000]]],
  ["Sham Shui Po", "Mong Kok", [[22.3245, 114.1680]]],
  ["Mong Kok", "Yau Ma Tei", [[22.3152, 114.1700]]],
  ["Yau Ma Tei", "Tsim Sha Tsui", [[22.3048, 114.1716]]],
  ["Tsim Sha Tsui", "Wan Chai", [[22.3005, 114.1775], [22.2995, 114.1825], [22.2910, 114.1810], [22.2835, 114.1785]]],
  ["Tsim Sha Tsui", "Central", [[22.3000, 114.1650], [22.3030, 114.1555], [22.2930, 114.1505], [22.2860, 114.1525]]],
  ["Central", "Wan Chai", [[22.2798, 114.1650]]],
  ["Wan Chai", "Causeway Bay", [[22.2785, 114.1785]]],
  ["Causeway Bay", "North Point", [[22.2845, 114.1910]]],
  ["Sham Shui Po", "Kowloon City", [[22.3295, 114.1750]]],
  ["Mong Kok", "Kowloon City", [[22.3225, 114.1780], [22.3245, 114.1850]]],
  ["Kowloon City", "Wong Tai Sin", [[22.3340, 114.1925]]],
  ["Wong Tai Sin", "Kwun Tong", [[22.3350, 114.2050], [22.3230, 114.2140]]],
  ["Kowloon City", "Kwun Tong", [[22.3235, 114.2050], [22.3170, 114.2150]]],
  ["Wong Tai Sin", "Shatin", [[22.3450, 114.1900], [22.3550, 114.1855], [22.3700, 114.1860]]],
  ["Shatin", "Ma On Shan", [[22.3950, 114.2050], [22.4100, 114.2200]]],
  ["Shatin", "Tai Po", [[22.4000, 114.1950], [22.4200, 114.1800], [22.4350, 114.1720]]],
  ["Tai Po", "Fanling", [[22.4680, 114.1600], [22.4800, 114.1480]]],
];

let mapHandles = [];

function trackMapBlock(order) {
  // One parcel: the road from the pickup district to the drop-off district.
  const from = districtName(order.sender_district);
  const to = districtName(order.receiver_district);
  const progress = t(`map.progress.${order.status}`, { from, to });
  return `
    <h3>${t("map.heading")}</h3>
    <p class="note">${progress}</p>
    <div class="track-map" data-map="parcel" role="img" aria-label="${escapeHtml(progress)}"></div>
    <ul class="map-legend">
      <li><i class="swatch warehouse"></i>${t("map.warehouse")}</li>
      <li><i class="swatch pickup"></i>${t("map.pickup")}</li>
      <li><i class="swatch dropoff"></i>${t("map.dropoff")}</li>
      <li><i class="swatch travelled"></i>${t("map.travelled")}</li>
      <li><i class="swatch remaining"></i>${t("map.remaining")}</li>
      <li><i class="swatch parcel"></i>${t("map.parcel")}</li>
    </ul>
  `;
}

function dayMapBlock(date) {
  // The driver's stops for one day, joined in stop order from the warehouse.
  const label = t("map.day");
  return `
    <div class="track-map" data-map="day" data-date="${escapeHtml(date)}" role="img" aria-label="${escapeHtml(label)}"></div>
    <ul class="map-legend">
      <li><i class="swatch warehouse"></i>${t("map.warehouse")}</li>
      <li><i class="swatch travelled"></i>${t("map.road")}</li>
      <li><i class="swatch stop"></i>${t("map.stop")}</li>
    </ul>
  `;
}

function destroyMaps() {
  // render() replaces the panel HTML, so the previous map objects must go first.
  mapHandles.forEach((handle) => {
    if (handle.timer) cancelAnimationFrame(handle.timer);
    handle.map.remove();
  });
  mapHandles = [];
}

function mountMaps() {
  // Each data-map block becomes a leaflet map after the HTML is in the page.
  document.querySelectorAll("[data-map]").forEach((el) => {
    if (!window.L) {
      el.textContent = t("map.unavailable");
      return;
    }
    if (el.dataset.map === "parcel" && state.selected) mountParcelMap(el, state.selected.order);
    if (el.dataset.map === "day") mountDayMap(el);
  });
}

function mountParcelMap(el, order) {
  const warehouse = state.meta.warehouse_district || "Kwai Chung";
  const points = roadPoints(order.sender_district, order.receiver_district);
  if (!points.length) {
    el.textContent = t("map.unavailable");
    return;
  }
  const map = makeMap(el);
  const band = PARCEL_PROGRESS[order.status] || PARCEL_PROGRESS.pending_pickup;
  const doneColor = band.failed ? "#8d2b2b" : "#1d3c31";
  const restColor = band.failed ? "#8d2b2b" : "#a33b16";
  const hub = placeCoord(warehouse);
  const pickupAt = placeCoord(order.sender_district);
  const dropAt = placeCoord(order.receiver_district);
  const stops = [pickupAt, dropAt];
  const shown = knownDrivingLine(stops) || points;
  const casing = L.polyline(shown, { color: "#fffdf8", weight: 9, opacity: 0.95, lineCap: "round", lineJoin: "round" }).addTo(map);
  const done = L.polyline([], { color: doneColor, weight: 5, lineCap: "round", lineJoin: "round" }).addTo(map);
  const rest = L.polyline([], { color: restColor, weight: 5, dashArray: "2 10", lineCap: "round", lineJoin: "round" }).addTo(map);
  addPlaceMarker(map, hub, "warehouse", "KC", t("warehouse.name"));
  addPlaceMarker(map, nudge(pickupAt, samePoint(pickupAt, hub) ? 1 : 0), "pickup", "", tip(t("map.pickup"), order.sender_district, order.sender_address));
  const dropNudge = (samePoint(dropAt, hub) ? 1 : 0) + (samePoint(dropAt, pickupAt) ? 1 : 0);
  addPlaceMarker(map, nudge(dropAt, dropNudge), band.failed ? "failed" : "dropoff", "", tip(t("map.dropoff"), order.receiver_district, order.receiver_address));
  const moving = band.wobble > 0;
  const parcel = L.marker(shown[0], {
    icon: pinIcon("parcel", "", moving),
    zIndexOffset: 1000,
    title: t("map.parcel"),
  }).addTo(map);
  parcel.bindTooltip(escapeHtml(order.tracking_no), { direction: "top" });
  const handle = { map, timer: 0, casing, done, rest, parcel, points: shown, band, hub };
  mapHandles.push(handle);
  frameMap(map, framePoints(shown, hub));
  drawParcel(handle, shown, band, 0);
  if (moving) handle.timer = requestAnimationFrame((now) => rollParcel(handle, band, now));
  refreshDrivingLine(handle, stops);
}

function mountDayMap(el) {
  // Stop numbers follow the same nearest-first order as the cards under the map.
  const date = el.dataset.date;
  const warehouse = state.meta.warehouse_district || "Kwai Chung";
  const orders = state.orders
    .filter((order) => order.delivery_date === date)
    .slice()
    .sort((a, b) => (Number(a.route_sequence) || 0) - (Number(b.route_sequence) || 0));
  const names = [warehouse];
  orders.forEach((order) => {
    if (order.receiver_district && names[names.length - 1] !== order.receiver_district) {
      names.push(order.receiver_district);
    }
  });
  const stops = names.map(placeCoord);
  const points = knownDrivingLine(stops) || chainRoads(names);
  if (!points.length) {
    el.textContent = t("map.unavailable");
    return;
  }
  const map = makeMap(el);
  const casing = L.polyline(points, { color: "#fffdf8", weight: 9, opacity: 0.95, lineCap: "round", lineJoin: "round" }).addTo(map);
  const road = L.polyline(points, { color: "#1d3c31", weight: 5, opacity: 0.95, lineCap: "round", lineJoin: "round" }).addTo(map);
  const hub = placeCoord(warehouse);
  addPlaceMarker(map, hub, "warehouse", "KC", t("warehouse.name"));
  const seen = new Map();
  orders.forEach((order) => {
    const base = placeCoord(order.receiver_district);
    if (!base) return;
    const count = seen.get(order.receiver_district) || 0;
    seen.set(order.receiver_district, count + 1);
    const shift = count + (samePoint(base, hub) ? 1 : 0);
    const marker = L.marker(base, {
      icon: pinIcon("stop", String(order.route_sequence || count + 1), false, shift),
      zIndexOffset: 400 + count,
    }).addTo(map);
    marker.bindTooltip(tip(order.tracking_no, order.receiver_district, order.receiver_address), { direction: "top" });
  });
  const handle = { map, timer: 0, casing, road, points };
  mapHandles.push(handle);
  frameMap(map, points);
  refreshDrivingLine(handle, stops);
}

function rollParcel(handle, band, now) {
  drawParcel(handle, handle.points, band, now || 0);
  handle.timer = requestAnimationFrame((next) => rollParcel(handle, band, next));
}

function drawParcel(handle, points, band, now) {
  // The travelled stretch is solid. The rest of the road stays dotted.
  const wobble = band.wobble ? Math.sin(now / 700) * band.wobble : 0;
  const fraction = Math.min(1, Math.max(0, band.at + wobble));
  const cut = pointAlong(points, fraction);
  handle.done.setLatLngs(cut.done);
  handle.rest.setLatLngs(cut.rest);
  handle.parcel.setLatLng(cut.at);
}

function makeMap(el) {
  // Light grey streets, no API key, so the demo map stays readable in class.
  const map = L.map(el, { scrollWheelZoom: false });
  const attribution = 'Tiles &copy; Esri &mdash; Esri, DeLorme, NAVTEQ';
  const base = "https://server.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Light_Gray_Base/MapServer/tile/{z}/{y}/{x}";
  const labels = "https://server.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Light_Gray_Reference/MapServer/tile/{z}/{y}/{x}";
  L.tileLayer(base, { attribution, maxZoom: 16 }).addTo(map);
  L.tileLayer(labels, { attribution, maxZoom: 16 }).addTo(map);
  return map;
}

function frameMap(map, points) {
  // Keep the whole road in view, and do not zoom into a single street.
  const unique = [];
  points.forEach((point) => {
    if (point && !unique.some((item) => samePoint(item, point))) unique.push(point);
  });
  if (unique.length >= 2) {
    map.fitBounds(L.latLngBounds(unique).pad(0.18), { padding: [28, 28], maxZoom: 13 });
  } else if (unique.length === 1) {
    map.setView(unique[0], 13);
  }
  requestAnimationFrame(() => map.invalidateSize());
}

function addPlaceMarker(map, at, kind, text, label) {
  if (!at) return;
  const marker = L.marker(at, { icon: pinIcon(kind, text, false), zIndexOffset: kind === "warehouse" ? 500 : 300 }).addTo(map);
  if (label) marker.bindTooltip(label, { direction: "top" });
}

function pinIcon(kind, text, moving, shift) {
  // A shared district keeps both stop numbers readable without moving them off the town.
  const face = moving ? `${kind} moving` : kind;
  const size = kind === "parcel" ? 18 : 32;
  const anchor = size / 2 - (shift || 0) * 20;
  return L.divIcon({
    className: "map-pin",
    html: `<span class="map-pin-face ${face}">${escapeHtml(text || "")}</span>`,
    iconSize: [size, size],
    iconAnchor: [anchor, size / 2],
  });
}

function tip(title, district, address) {
  return `<strong>${escapeHtml(title)}</strong><br>${escapeHtml(districtName(district))}<br>${escapeHtml(address || "")}`;
}

function nudge(at, steps) {
  // Identical district centres would hide one pin, so later pins step aside.
  if (!at || !steps) return at;
  return [at[0] + steps * 0.0045, at[1] + steps * 0.0045];
}

function samePoint(a, b) {
  if (!a || !b) return false;
  return Math.abs(a[0] - b[0]) < 0.0001 && Math.abs(a[1] - b[1]) < 0.0001;
}

const drivingReady = new Map();
const drivingJobs = new Map();

function routeKey(stops) {
  const unique = [];
  (stops || []).forEach((point) => {
    if (!point) return;
    const last = unique[unique.length - 1];
    if (last && samePoint(last, point)) return;
    unique.push(point);
  });
  if (unique.length < 2) return "";
  return unique.map((point) => `${Number(point[0]).toFixed(5)},${Number(point[1]).toFixed(5)}`).join(";");
}

function knownDrivingLine(stops) {
  // A line already fetched in this visit, so a redraw does not flash the stand-in road.
  const key = routeKey(stops);
  return key ? drivingReady.get(key) || null : null;
}

function refreshDrivingLine(handle, stops) {
  // Replace the stand-in with the driving service's road once it arrives.
  // A closed map is ignored, so a slow answer cannot draw on the next screen.
  const key = routeKey(stops);
  if (!key || drivingReady.has(key)) return;
  if (!drivingJobs.has(key)) {
    const job = api(`/api/route?points=${encodeURIComponent(key)}`)
      .then((data) => (Array.isArray(data.line) && data.line.length >= 2 ? data.line : null))
      .catch(() => null);
    drivingJobs.set(key, job);
    job.then((line) => {
      if (!line) drivingJobs.delete(key);
    });
  }
  drivingJobs.get(key).then((line) => {
    if (line) drivingReady.set(key, line);
    if (!line || !mapHandles.includes(handle)) return;
    handle.points = line;
    if (handle.casing) handle.casing.setLatLngs(line);
    if (handle.road) handle.road.setLatLngs(line);
    if (handle.parcel) drawParcel(handle, line, handle.band, 0);
    frameMap(handle.map, framePoints(line, handle.hub));
  });
}

function framePoints(line, hub) {
  const frame = line.slice();
  if (hub) frame.push(hub);
  return frame;
}

function placeCoord(name) {
  // District centres come from the server so the map matches the CSV.
  const row = (state.meta.districts || []).find((item) => item.district === name);
  if (!row) return null;
  const lat = Number(row.latitude);
  const lng = Number(row.longitude);
  if (!Number.isFinite(lat) || !Number.isFinite(lng)) return null;
  return [lat, lng];
}

function chainRoads(names) {
  // Join each leg and drop the repeated joint so the line does not double back on itself.
  const line = [];
  for (let i = 0; i < names.length - 1; i += 1) {
    roadPoints(names[i], names[i + 1]).forEach((point, index) => {
      if (line.length && index === 0) return;
      line.push(point);
    });
  }
  if (!line.length && names.length) {
    const only = placeCoord(names[0]);
    if (only) line.push(only);
  }
  return line;
}

function roadPoints(from, to) {
  // Local stand-in until the driving service returns. An unknown district is a straight segment.
  const start = placeCoord(from);
  const end = placeCoord(to);
  if (!start) return end ? [end] : [];
  if (!end || from === to) return [start];
  const path = roadNames(from, to);
  if (!path || path.length < 2) return [start, end];
  const line = [];
  for (let i = 0; i < path.length - 1; i += 1) {
    linkPoints(path[i], path[i + 1]).forEach((point, index) => {
      if (line.length && index === 0) return;
      line.push(point);
    });
  }
  return line.length ? line : [start, end];
}

function roadNames(from, to) {
  // Shortest road by distance, not by the teaching kilometres used to number stops.
  const nodes = new Set();
  ROAD_LINKS.forEach(([a, b]) => {
    nodes.add(a);
    nodes.add(b);
  });
  if (!nodes.has(from) || !nodes.has(to)) return null;
  const dist = new Map();
  const prev = new Map();
  nodes.forEach((name) => dist.set(name, Infinity));
  dist.set(from, 0);
  const queue = new Set(nodes);
  while (queue.size) {
    let current = null;
    queue.forEach((name) => {
      if (current === null || dist.get(name) < dist.get(current)) current = name;
    });
    if (current === null || dist.get(current) === Infinity) break;
    queue.delete(current);
    if (current === to) break;
    ROAD_LINKS.forEach(([a, b]) => {
      const next = a === current ? b : b === current ? a : null;
      if (!next || !queue.has(next)) return;
      const score = dist.get(current) + pathLength(linkPoints(current, next));
      if (score < dist.get(next)) {
        dist.set(next, score);
        prev.set(next, current);
      }
    });
  }
  if (from !== to && !prev.has(to)) return null;
  const names = [to];
  while (names[0] !== from && names.length <= nodes.size) {
    const earlier = prev.get(names[0]);
    if (!earlier) return null;
    names.unshift(earlier);
  }
  return names[0] === from ? names : null;
}

function linkPoints(a, b) {
  const start = placeCoord(a);
  const end = placeCoord(b);
  if (!start || !end) return [];
  const link = ROAD_LINKS.find((item) => (item[0] === a && item[1] === b) || (item[0] === b && item[1] === a));
  if (!link) return [start, end];
  const mids = link[0] === a ? link[2] : link[2].slice().reverse();
  return [start, ...mids, end];
}

function pointAlong(points, fraction) {
  if (!points.length) return { done: [], rest: [], at: null };
  if (points.length === 1 || fraction <= 0) return { done: [points[0]], rest: points.slice(), at: points[0] };
  const steps = [];
  let total = 0;
  for (let i = 1; i < points.length; i += 1) {
    const length = haversine(points[i - 1], points[i]);
    steps.push(length);
    total += length;
  }
  if (total === 0 || fraction >= 1) {
    const last = points[points.length - 1];
    return { done: points.slice(), rest: [last], at: last };
  }
  let remain = total * fraction;
  const done = [points[0]];
  for (let i = 1; i < points.length; i += 1) {
    if (remain > steps[i - 1]) {
      done.push(points[i]);
      remain -= steps[i - 1];
      continue;
    }
    const ratio = steps[i - 1] === 0 ? 0 : remain / steps[i - 1];
    const at = [
      points[i - 1][0] + (points[i][0] - points[i - 1][0]) * ratio,
      points[i - 1][1] + (points[i][1] - points[i - 1][1]) * ratio,
    ];
    done.push(at);
    return { done, rest: [at, ...points.slice(i)], at };
  }
  const last = points[points.length - 1];
  return { done: points.slice(), rest: [last], at: last };
}

function pathLength(points) {
  let total = 0;
  for (let i = 1; i < points.length; i += 1) total += haversine(points[i - 1], points[i]);
  return total;
}

function haversine(a, b) {
  if (!a || !b) return 0;
  const radius = 6371;
  const dLat = ((b[0] - a[0]) * Math.PI) / 180;
  const dLng = ((b[1] - a[1]) * Math.PI) / 180;
  const lat1 = (a[0] * Math.PI) / 180;
  const lat2 = (b[0] * Math.PI) / 180;
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(lat1) * Math.cos(lat2) * Math.sin(dLng / 2) ** 2;
  return 2 * radius * Math.asin(Math.min(1, Math.sqrt(h)));
}

// Switching language redraws the open dashboard without losing the tab or detail.
document.addEventListener("langchange", () => {
  if (document.body.dataset.page === "dashboard" && state.me) {
    render();
  }
});

document.addEventListener("DOMContentLoaded", boot);
