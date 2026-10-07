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
  // A demo button fills the username and password. The person still presses Log in.
  // The shared password is also printed beside the form.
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
  const panel = document.querySelector("#panel");
  if (!panel) return;
  if (state.me.role === "admin") panel.innerHTML = renderAdmin();
  else if (state.me.role === "delivery") panel.innerHTML = renderCourier();
  else panel.innerHTML = renderCustomer();
  document.title = titleFor(state.me.role);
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
    <section class="panel-head">
      <h1>${t("customer.heading")}</h1>
      ${ruleNote()}
      <p class="note">${t("customer.note")}</p>
    </section>
    ${banner()}${attention()}
    <div class="tabs" role="tablist">
      <button type="button" data-action="tab" data-tab="send" aria-pressed="${state.tab === "send"}">${t("tab.send")} (${sent.length})</button>
      <button type="button" data-action="tab" data-tab="receive" aria-pressed="${state.tab === "receive"}">${t("tab.receive")} (${received.length})</button>
    </div>
    ${body}
    ${detailPanel()}
    ${footer()}
  `;
}

function renderSend(orders) {
  // The quote is filled by the estimate API while the person types a weight.
  // Creating the order is a separate call, so the quote does not reserve the van.
  const list = customerSort(orders).map(orderCard).join("") || `<p class='note'>${t("empty.send")}</p>`;
  return `
    <div class="split">
      <form data-form="create" class="card stack">
        <h2>${t("send.heading")}</h2>
        <label>${t("form.goods")}<input name="item_desc" required maxlength="80" placeholder="${t("form.goodsPlaceholder")}"></label>
        <label>${t("form.weight")}<input id="weight" name="weight_kg" type="number" min="0.1" max="${state.meta.vehicle_max_kg}" step="0.1" required></label>
        <p id="quote" class="note">${t("form.quotePrompt")}</p>
        <label>${t("form.receiver")}<select name="receiver_username" required>${peopleOptions()}</select></label>
        <label>${t("form.deliveryDistrict")}<select name="receiver_district">${districtOptions("")}</select></label>
        <label>${t("form.deliveryAddress")}<input name="receiver_address" maxlength="120" required></label>
        <label>${t("form.pickupDistrict")}<select name="sender_district">${districtOptions(state.me.district)}</select></label>
        <label>${t("form.pickupAddress")}<input name="sender_address" maxlength="120" required value="${escapeHtml(state.me.address)}"></label>
        <label>${t("form.preferredTime")}<select name="preferred_time">${timeOptions()}</select></label>
        <label>${t("form.remarks")}<textarea name="remarks" maxlength="240"></textarea></label>
        <button class="primary" type="submit">${t("form.submit")}</button>
      </form>
      <div class="cards">${list}</div>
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
    <section class="panel-head">
      <h1>${t("courier.heading")}</h1>
      ${ruleNote()}
      <p class="note">${t("courier.note")}</p>
    </section>
    ${banner()}
    ${dateSections(t("courier.activeDays"), split.open)}
    ${dateSections(t("courier.finishedDays"), split.done)}
    ${detailPanel()}
    ${footer()}
  `;
}

function renderAdmin() {
  // The desk shows every order, the real van load, and the staff trail.
  // Replan touches pending pickups only.
  const rows = visibleAdmin(state.orders).map(adminRow).join("");
  return `
    <section class="panel-head">
      <h1>${t("admin.heading")}</h1>
      ${ruleNote()}
    </section>
    ${banner()}
    ${statCards()}
    <h2>${t("admin.vehicleLoad")}</h2>
    <div class="loads">${loadBars(state.summary.loads)}</div>
    <div class="filters">
      <label>${t("admin.search")}<input id="search" value="${escapeHtml(state.query)}" placeholder="${t("admin.searchPlaceholder")}"></label>
      <label>${t("admin.status")}<select id="status-filter">${statusFilterOptions()}</select></label>
      <button type="button" data-action="replan">${t("admin.replan")}</button>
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
    <h2>${t("admin.people")}</h2>
    <div class="table-scroll">
      <table>
        <thead><tr><th>${t("table.name")}</th><th>${t("table.username")}</th><th>${t("table.role")}</th><th>${t("table.district")}</th><th>${t("table.phone")}</th></tr></thead>
        <tbody>${state.users.map(userRow).join("")}</tbody>
      </table>
    </div>
    <h2>${t("admin.audit")}</h2>
    <ol class="events">${state.audit.map(auditItem).join("")}</ol>
    ${footer()}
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
      <section>
        <h2>${formatDate(group.date)}</h2>
        <p class="${over ? "failed" : "note"}">${t("load.onVehicle", { load, max: state.meta.vehicle_max_kg, vehicle: state.meta.vehicle_id })}${warning}</p>
        <div class="cards">${cards}</div>
      </section>
    `;
  }).join("");
  return `<h2>${title}</h2>${body}`;
}

function orderCard(order) {
  // Shared summary for the send list and the receive list.
  const who = order.is_sender
    ? t("card.to", { name: escapeHtml(order.receiver_name), district: escapeHtml(districtName(order.receiver_district)) })
    : t("card.from", { name: escapeHtml(order.sender_name), district: escapeHtml(districtName(order.sender_district)) });
  return `
    <article class="card">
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

function ruleNote() {
  // The numbers come from the server so the page cannot drift from the planner.
  const meta = state.meta;
  return `<p class="note">${t("ruleNote", { warehouse: escapeHtml(warehouseName(meta.warehouse)), vehicle: escapeHtml(meta.vehicle_id), kg: meta.vehicle_max_kg, days: meta.lag_days })}</p>`;
}

function footer() {
  // Reminds the viewer this is a coursework demo, not a live carrier.
  return `<p class="foot">${t("footer")}</p>`;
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

// Switching language redraws the open dashboard without losing the tab or detail.
document.addEventListener("langchange", () => {
  if (document.body.dataset.page === "dashboard" && state.me) {
    render();
  }
});

document.addEventListener("DOMContentLoaded", boot);
