// Language support: English (default), Traditional Chinese, Simplified Chinese.
// The choice is stored in localStorage so every page opens in the same language.
// Static template text uses data-i18n attributes; app.js calls t() for dynamic screens.

const LANGS = { en: "English", "zh-Hant": "繁體中文", "zh-Hans": "简体中文" };
const HTML_LANG = { en: "en", "zh-Hant": "zh-HK", "zh-Hans": "zh-CN" };
const DEFAULT_LANG = "en";

const STRINGS = {
  en: {
    loading: "Loading the dashboard…",
    "brand.subtitle": "Kwai Chung warehouse",
    "nav.skip": "Skip to content",
    "nav.logout": "Log out",
    "lang.label": "Language",
    "page.title.login": "Log in · Ambient Logistics",
    "page.title.customer": "Send and receive · Ambient Logistics",
    "page.title.courier": "Delivery run · Ambient Logistics",
    "page.title.admin": "Operations desk · Ambient Logistics",
    "login.eyebrow": "COMP 8500SEF · room temperature",
    "login.lede": "One warehouse in Kwai Chung, one 200 kg vehicle, and goods that stay at room temperature.",
    "login.step1": "Sender places an order after login.",
    "login.step2": "Delivery person picks up the goods and follows the nearest stop first.",
    "login.step3": "Receiver checks the status and signs the proof of delivery.",
    "login.heading": "Log in",
    "login.username": "Username",
    "login.password": "Password",
    "login.submit": "Log in",
    "login.hint": "Demo password for every account:",
    "login.noscript": "This dashboard needs JavaScript to load orders from the server.",
    "role.sender": "Sender",
    "role.receiver": "Receiver",
    "role.delivery": "Delivery person",
    "role.admin": "Admin",
    "roleNote.sender": "Opens on Send. The same person can switch to Receive and sign for incoming goods.",
    "roleNote.receiver": "Opens on Receive. The same person can switch to Send and place an order.",
    "roleNote.delivery": "Sees only the stops assigned to them, in nearest-first route order.",
    "roleNote.admin": "Sees every order, vehicle load, user, and audit line.",
    "customer.heading": "Send and receive",
    "customer.note": "This login can place an order and also sign for goods addressed to you.",
    "tab.send": "Send",
    "tab.receive": "Receive",
    "send.heading": "Place an order",
    "form.goods": "Goods",
    "form.goodsPlaceholder": "Packaged snacks, clothes, books",
    "form.weight": "Weight (kg)",
    "form.quotePrompt": "Enter a weight to see freight and the earliest delivery day.",
    "form.receiver": "Receiver",
    "form.receiverPlaceholder": "Choose a receiver",
    "form.deliveryDistrict": "Delivery district",
    "form.deliveryAddress": "Delivery address",
    "form.pickupDistrict": "Pickup district",
    "form.pickupAddress": "Pickup address",
    "form.preferredTime": "Preferred time",
    "form.remarks": "Remarks",
    "form.submit": "Place order",
    "form.chooseDistrict": "Choose a district",
    "empty.send": "You have not placed an order yet.",
    "empty.receive": "No incoming shipments yet.",
    "courier.heading": "Delivery run",
    "courier.note": "You see only stops assigned to you. Pick up from the sender, then hand the parcel to the receiver for a signature.",
    "courier.activeDays": "Active days",
    "courier.finishedDays": "Finished days",
    "courier.waitingFor": "Waiting for {name} to sign.",
    "courier.signedBy": "Signed by {name} · {when}",
    "courier.failed": "Failed: {reason}",
    "admin.heading": "Operations desk",
    "admin.vehicleLoad": "Vehicle load",
    "admin.search": "Search",
    "admin.searchPlaceholder": "Tracking, name, district",
    "admin.status": "Status",
    "admin.allStatuses": "All statuses",
    "admin.replan": "Replan pending orders",
    "admin.people": "People",
    "admin.audit": "Audit",
    "admin.noMatch": "No orders match.",
    "table.tracking": "Tracking",
    "table.placed": "Placed",
    "table.delivery": "Delivery",
    "table.stop": "Stop",
    "table.to": "To",
    "table.status": "Status",
    "table.driver": "Driver",
    "table.name": "Name",
    "table.username": "Username",
    "table.role": "Role",
    "table.district": "District",
    "table.phone": "Phone",
    "status.pending_pickup": "Pending pickup",
    "status.picked_up": "Picked up",
    "status.in_transit": "In transit",
    "status.out_for_delivery": "Out for delivery",
    "status.delivered": "Delivered",
    "status.delivery_failed": "Delivery failed",
    "fail.noOne": "No one available to sign",
    "fail.wrongAddress": "Wrong address",
    "fail.refused": "Refused by receiver",
    "fail.damaged": "Damaged goods",
    "fail.pickupMissed": "Pickup missed",
    "time.morning": "Morning (09:00-12:00)",
    "time.afternoon": "Afternoon (12:00-18:00)",
    "time.evening": "Evening (18:00-21:00)",
    "action.details": "Details",
    "action.close": "Close",
    "action.pickup": "Confirm pickup",
    "action.transit": "Mark in transit",
    "action.arrive": "Arrive for signature",
    "action.fail": "Report failure",
    "action.failReasonFor": "Failure reason for {id}",
    "sign.heading": "Sign {id}",
    "sign.label": "Type your name to sign",
    "sign.submit": "Sign proof of delivery",
    "detail.history": "History",
    "detail.noHistory": "No history yet.",
    "detail.edit": "Edit",
    "detail.editNote": "A signature is still taken on the receiver's login. This form can correct the record around that.",
    "detail.save": "Save changes",
    "detail.noFailure": "No failure",
    "facts.goods": "Goods",
    "facts.weight": "Weight",
    "facts.freight": "Freight",
    "facts.from": "From",
    "facts.to": "To",
    "facts.delivery": "Delivery",
    "facts.driver": "Driver",
    "facts.preferredTime": "Preferred time",
    "facts.pod": "Proof of delivery",
    "facts.remarks": "Remarks",
    "facts.failure": "Failure",
    "facts.notSigned": "Not signed",
    "facts.stop": "stop",
    "card.to": "To {name}, {district}",
    "card.from": "From {name}, {district}",
    "card.delivery": "Delivery",
    "card.stop": "stop",
    "card.pickup": "Pickup:",
    "card.dropoff": "Drop-off:",
    "relation.both": "You send and receive this",
    "relation.sender": "You are the sender",
    "relation.receiver": "You are the receiver",
    "stats.orders": "Orders",
    "load.onVehicle": "{load} / {max} kg on {vehicle}.",
    "load.orders": "{count} orders",
    "load.overDay": "This day is above the vehicle limit, so new orders will not join it.",
    "load.overShort": "Over the vehicle limit.",
    "load.empty": "No delivery days yet.",
    "attention": "Waiting for your signature: {names}. Open Receive to sign.",
    "ruleNote": "Room temperature only. {warehouse} and {vehicle} ({kg} kg). A new order is planned {days} days later, then stops are ordered nearest to Kwai Chung first.",
    "footer": "COMP 8500SEF demo · CSV database · not for production",
    "warehouse.name": "Kwai Chung Warehouse",
    "km.fromWarehouse": "{km} km from the warehouse",
    "quote.line": "Estimated freight {fee} for {kg}. Earliest delivery day with van capacity: {date}.",
    "quote.distance": "{district} is {km} km from the Kwai Chung warehouse.",
    "msg.pickup": "Pickup confirmed.",
    "msg.transit": "Marked in transit.",
    "msg.arrive": "Arrival recorded. The receiver can sign now.",
    "msg.fail": "Failure recorded.",
    "msg.replanned": "Replanned {count} pending orders.",
    "msg.placed": "Placed {tracking}. Delivery {date}, stop {stop}.",
    "msg.podSaved": "Proof of delivery saved.",
    "msg.saved": "Saved {tracking}.",
    "confirm.replan": "Replan every pending pickup with the 200 kg rule? Parcels already picked up stay on their day.",
    "err.login": "Please log in.",
    "err.failed": "Request failed.",
    "payment.cod": "Cash on delivery",
    "date.format": "{day} {month} {year}",
    "server.json": "Send a JSON object.",
    "server.notFound": "That address was not found.",
    "server.needCredentials": "Enter both username and password.",
    "server.badCredentials": "Username or password is not recognised.",
    "server.weightNumber": "Weight must be a number.",
    "server.weightRange": "Weight must be between 0.1 and {max} kg.",
    "server.district": "Choose a district we deliver to.",
    "server.capacity": "No vehicle capacity in the next 21 days.",
    "server.noDriver": "Add a delivery person before planning a route.",
    "server.orderNotFound": "Order not found.",
    "server.onlyCustomerOrder": "Only a sender or receiver can place an order.",
    "server.onlyAdmin": "Only admin can open this.",
    "server.chooseReceiverAccount": "Choose a sender or receiver account as the receiver.",
    "server.chooseOtherReceiver": "Choose another person as the receiver.",
    "server.describeGoods": "Describe the goods in a few words.",
    "server.chooseTime": "Choose a preferred time.",
    "server.onlyDriverStage": "Only a delivery person or admin can move this stage.",
    "server.cannotMove": "This order is {current} and cannot move to {target}.",
    "server.onlyReceiverSign": "Only the receiver can sign the proof of delivery.",
    "server.notArrived": "The delivery person has not marked this parcel as arrived yet.",
    "server.chooseFailReason": "Choose a failure reason from the list.",
    "server.onlyDriverFail": "Only a delivery person or admin can report a failure.",
    "server.alreadyFinished": "This order is already finished.",
    "server.chooseDriver": "Choose a delivery person.",
    "server.chooseStatus": "Choose a valid status.",
    "server.chooseFailReasonShort": "Choose a failure reason.",
    "server.badDate": "A date in the order file is not valid.",
    "server.enterField": "Enter the {field}.",
    "field.goods description": "goods description",
    "field.pickup address": "pickup address",
    "field.delivery address": "delivery address",
    "field.signature name": "signature name",
    "field.generic": "required field",
  },
  "zh-Hant": {
    loading: "正在載入儀表板…",
    "brand.subtitle": "葵涌貨倉",
    "nav.skip": "跳到主要內容",
    "nav.logout": "登出",
    "lang.label": "語言",
    "page.title.login": "登入 · Ambient Logistics",
    "page.title.customer": "寄件與收件 · Ambient Logistics",
    "page.title.courier": "派送路線 · Ambient Logistics",
    "page.title.admin": "營運工作台 · Ambient Logistics",
    "login.eyebrow": "COMP 8500SEF · 常溫貨件",
    "login.lede": "一個位於葵涌的貨倉、一輛載重 200 公斤的貨車，以及只需常溫保存的貨物。",
    "login.step1": "寄件人登入後下單。",
    "login.step2": "送貨員上門取件，並按由近至遠的順序派送。",
    "login.step3": "收件人查看狀態並簽收貨件。",
    "login.heading": "登入",
    "login.username": "用戶名稱",
    "login.password": "密碼",
    "login.submit": "登入",
    "login.hint": "所有示範帳戶的密碼：",
    "login.noscript": "此儀表板需要 JavaScript 才能從伺服器載入訂單。",
    "role.sender": "寄件人",
    "role.receiver": "收件人",
    "role.delivery": "送貨員",
    "role.admin": "管理員",
    "roleNote.sender": "預設開啟「寄件」。同一人可切換至「收件」並簽收寄給自己的貨件。",
    "roleNote.receiver": "預設開啟「收件」。同一人可切換至「寄件」下單。",
    "roleNote.delivery": "只會看到指派給自己的站點，按由近至遠排序。",
    "roleNote.admin": "可查看所有訂單、車輛載重、用戶及審計紀錄。",
    "customer.heading": "寄件與收件",
    "customer.note": "此帳戶可以下單，也可以簽收寄給你的貨件。",
    "tab.send": "寄件",
    "tab.receive": "收件",
    "send.heading": "建立訂單",
    "form.goods": "貨物",
    "form.goodsPlaceholder": "包裝零食、衣物、書籍",
    "form.weight": "重量（公斤）",
    "form.quotePrompt": "輸入重量以查看運費及最早送達日期。",
    "form.receiver": "收件人",
    "form.receiverPlaceholder": "選擇收件人",
    "form.deliveryDistrict": "送貨地區",
    "form.deliveryAddress": "送貨地址",
    "form.pickupDistrict": "取件地區",
    "form.pickupAddress": "取件地址",
    "form.preferredTime": "偏好時段",
    "form.remarks": "備註",
    "form.submit": "提交訂單",
    "form.chooseDistrict": "選擇地區",
    "empty.send": "你尚未建立任何訂單。",
    "empty.receive": "暫時沒有寄給你的貨件。",
    "courier.heading": "派送路線",
    "courier.note": "你只會看到指派給你的站點。先向寄件人取件，再交給收件人簽收。",
    "courier.activeDays": "進行中的日子",
    "courier.finishedDays": "已完成的日子",
    "courier.waitingFor": "等待 {name} 簽收。",
    "courier.signedBy": "已由 {name} 簽收 · {when}",
    "courier.failed": "失敗：{reason}",
    "admin.heading": "營運工作台",
    "admin.vehicleLoad": "車輛載重",
    "admin.search": "搜尋",
    "admin.searchPlaceholder": "追蹤編號、姓名、地區",
    "admin.status": "狀態",
    "admin.allStatuses": "所有狀態",
    "admin.replan": "重新規劃待取件訂單",
    "admin.people": "用戶",
    "admin.audit": "審計紀錄",
    "admin.noMatch": "沒有符合的訂單。",
    "table.tracking": "追蹤編號",
    "table.placed": "下單日期",
    "table.delivery": "送達日期",
    "table.stop": "站點",
    "table.to": "收件人",
    "table.status": "狀態",
    "table.driver": "送貨員",
    "table.name": "姓名",
    "table.username": "用戶名稱",
    "table.role": "角色",
    "table.district": "地區",
    "table.phone": "電話",
    "status.pending_pickup": "待取件",
    "status.picked_up": "已取件",
    "status.in_transit": "運輸中",
    "status.out_for_delivery": "派送中",
    "status.delivered": "已送達",
    "status.delivery_failed": "派送失敗",
    "fail.noOne": "無人簽收",
    "fail.wrongAddress": "地址錯誤",
    "fail.refused": "收件人拒收",
    "fail.damaged": "貨物損壞",
    "fail.pickupMissed": "未能取件",
    "time.morning": "上午 (09:00-12:00)",
    "time.afternoon": "下午 (12:00-18:00)",
    "time.evening": "晚上 (18:00-21:00)",
    "action.details": "詳情",
    "action.close": "關閉",
    "action.pickup": "確認取件",
    "action.transit": "標記為運輸中",
    "action.arrive": "到達待簽收",
    "action.fail": "回報失敗",
    "action.failReasonFor": "{id} 的失敗原因",
    "sign.heading": "簽收 {id}",
    "sign.label": "輸入你的姓名以簽收",
    "sign.submit": "簽收貨件",
    "detail.history": "紀錄",
    "detail.noHistory": "暫時沒有紀錄。",
    "detail.edit": "編輯",
    "detail.editNote": "簽收仍須在收件人帳戶進行。此表格只用作更正其他紀錄。",
    "detail.save": "儲存變更",
    "detail.noFailure": "沒有失敗",
    "facts.goods": "貨物",
    "facts.weight": "重量",
    "facts.freight": "運費",
    "facts.from": "寄件人",
    "facts.to": "收件人",
    "facts.delivery": "送達日期",
    "facts.driver": "送貨員",
    "facts.preferredTime": "偏好時段",
    "facts.pod": "簽收紀錄",
    "facts.remarks": "備註",
    "facts.failure": "失敗原因",
    "facts.notSigned": "尚未簽收",
    "facts.stop": "站點",
    "card.to": "寄給 {name}，{district}",
    "card.from": "來自 {name}，{district}",
    "card.delivery": "送達",
    "card.stop": "站點",
    "card.pickup": "取件：",
    "card.dropoff": "派送：",
    "relation.both": "你既是寄件人也是收件人",
    "relation.sender": "你是寄件人",
    "relation.receiver": "你是收件人",
    "stats.orders": "訂單",
    "load.onVehicle": "{vehicle} 已載 {load} / {max} 公斤。",
    "load.orders": "{count} 張訂單",
    "load.overDay": "當日已超出車輛載重上限，新訂單不會加入當日。",
    "load.overShort": "超出車輛上限。",
    "load.empty": "暫時沒有派送日。",
    "attention": "等待你簽收：{names}。請開啟「收件」簽收。",
    "ruleNote": "只限常溫貨物。{warehouse}及{vehicle}（{kg} 公斤）。新訂單會安排在 {days} 天後，站點按距離葵涌由近至遠排序。",
    "footer": "COMP 8500SEF 示範 · CSV 資料庫 · 不適用於正式環境",
    "warehouse.name": "葵涌貨倉",
    "km.fromWarehouse": "距離貨倉 {km} 公里",
    "quote.line": "預計運費 {fee}（{kg}）。有車輛容量的最早送達日期：{date}。",
    "quote.distance": "{district}距離葵涌貨倉 {km} 公里。",
    "msg.pickup": "已確認取件。",
    "msg.transit": "已標記為運輸中。",
    "msg.arrive": "已記錄到達，收件人現在可以簽收。",
    "msg.fail": "已記錄失敗。",
    "msg.replanned": "已重新規劃 {count} 張待取件訂單。",
    "msg.placed": "已建立 {tracking}。送達日期 {date}，站點 {stop}。",
    "msg.podSaved": "簽收紀錄已儲存。",
    "msg.saved": "已儲存 {tracking}。",
    "confirm.replan": "按 200 公斤規則重新規劃所有待取件訂單？已取件的貨件會維持原定日期。",
    "err.login": "請先登入。",
    "err.failed": "請求失敗。",
    "payment.cod": "貨到付款",
    "date.format": "{year}年{month}月{day}日",
    "server.json": "請傳送 JSON 物件。",
    "server.notFound": "找不到該地址。",
    "server.needCredentials": "請輸入用戶名稱及密碼。",
    "server.badCredentials": "用戶名稱或密碼不正確。",
    "server.weightNumber": "重量必須是數字。",
    "server.weightRange": "重量必須介乎 0.1 至 {max} 公斤。",
    "server.district": "請選擇我們派送的地區。",
    "server.capacity": "未來 21 天沒有車輛容量。",
    "server.noDriver": "請先新增送貨員再規劃路線。",
    "server.orderNotFound": "找不到訂單。",
    "server.onlyCustomerOrder": "只有寄件人或收件人可以下單。",
    "server.onlyAdmin": "只有管理員可以開啟此頁。",
    "server.chooseReceiverAccount": "請選擇一個寄件人或收件人帳戶作為收件人。",
    "server.chooseOtherReceiver": "請選擇其他人作為收件人。",
    "server.describeGoods": "請用幾個字描述貨物。",
    "server.chooseTime": "請選擇偏好時段。",
    "server.onlyDriverStage": "只有送貨員或管理員可以推進此階段。",
    "server.cannotMove": "此訂單狀態為「{current}」，不能改為「{target}」。",
    "server.onlyReceiverSign": "只有收件人可以簽收貨件。",
    "server.notArrived": "送貨員尚未標記此貨件為已到達。",
    "server.chooseFailReason": "請從清單中選擇失敗原因。",
    "server.onlyDriverFail": "只有送貨員或管理員可以回報失敗。",
    "server.alreadyFinished": "此訂單已完結。",
    "server.chooseDriver": "請選擇送貨員。",
    "server.chooseStatus": "請選擇有效狀態。",
    "server.chooseFailReasonShort": "請選擇失敗原因。",
    "server.badDate": "訂單檔案中的日期無效。",
    "server.enterField": "請輸入{field}。",
    "field.goods description": "貨物描述",
    "field.pickup address": "取件地址",
    "field.delivery address": "送貨地址",
    "field.signature name": "簽收姓名",
    "field.generic": "必填欄位",
  },
  "zh-Hans": {
    loading: "正在加载仪表板…",
    "brand.subtitle": "葵涌货仓",
    "nav.skip": "跳到主要内容",
    "nav.logout": "退出登录",
    "lang.label": "语言",
    "page.title.login": "登录 · Ambient Logistics",
    "page.title.customer": "寄件与收件 · Ambient Logistics",
    "page.title.courier": "派送路线 · Ambient Logistics",
    "page.title.admin": "运营工作台 · Ambient Logistics",
    "login.eyebrow": "COMP 8500SEF · 常温货物",
    "login.lede": "一个位于葵涌的货仓、一辆载重 200 公斤的货车，以及只需常温保存的货物。",
    "login.step1": "寄件人登录后下单。",
    "login.step2": "送货员上门取件，并按由近至远的顺序派送。",
    "login.step3": "收件人查看状态并签收货物。",
    "login.heading": "登录",
    "login.username": "用户名",
    "login.password": "密码",
    "login.submit": "登录",
    "login.hint": "所有演示账户的密码：",
    "login.noscript": "此仪表板需要 JavaScript 才能从服务器加载订单。",
    "role.sender": "寄件人",
    "role.receiver": "收件人",
    "role.delivery": "送货员",
    "role.admin": "管理员",
    "roleNote.sender": "默认打开“寄件”。同一人可切换至“收件”并签收寄给自己的货物。",
    "roleNote.receiver": "默认打开“收件”。同一人可切换至“寄件”下单。",
    "roleNote.delivery": "只会看到指派给自己的站点，按由近至远排序。",
    "roleNote.admin": "可查看所有订单、车辆载重、用户及审计记录。",
    "customer.heading": "寄件与收件",
    "customer.note": "此账户可以下单，也可以签收寄给你的货物。",
    "tab.send": "寄件",
    "tab.receive": "收件",
    "send.heading": "创建订单",
    "form.goods": "货物",
    "form.goodsPlaceholder": "包装零食、衣物、书籍",
    "form.weight": "重量（公斤）",
    "form.quotePrompt": "输入重量以查看运费及最早送达日期。",
    "form.receiver": "收件人",
    "form.receiverPlaceholder": "选择收件人",
    "form.deliveryDistrict": "送货地区",
    "form.deliveryAddress": "送货地址",
    "form.pickupDistrict": "取件地区",
    "form.pickupAddress": "取件地址",
    "form.preferredTime": "偏好时段",
    "form.remarks": "备注",
    "form.submit": "提交订单",
    "form.chooseDistrict": "选择地区",
    "empty.send": "你尚未创建任何订单。",
    "empty.receive": "暂时没有寄给你的货物。",
    "courier.heading": "派送路线",
    "courier.note": "你只会看到指派给你的站点。先向寄件人取件，再交给收件人签收。",
    "courier.activeDays": "进行中的日子",
    "courier.finishedDays": "已完成的日子",
    "courier.waitingFor": "等待 {name} 签收。",
    "courier.signedBy": "已由 {name} 签收 · {when}",
    "courier.failed": "失败：{reason}",
    "admin.heading": "运营工作台",
    "admin.vehicleLoad": "车辆载重",
    "admin.search": "搜索",
    "admin.searchPlaceholder": "追踪编号、姓名、地区",
    "admin.status": "状态",
    "admin.allStatuses": "所有状态",
    "admin.replan": "重新规划待取件订单",
    "admin.people": "用户",
    "admin.audit": "审计记录",
    "admin.noMatch": "没有符合的订单。",
    "table.tracking": "追踪编号",
    "table.placed": "下单日期",
    "table.delivery": "送达日期",
    "table.stop": "站点",
    "table.to": "收件人",
    "table.status": "状态",
    "table.driver": "送货员",
    "table.name": "姓名",
    "table.username": "用户名",
    "table.role": "角色",
    "table.district": "地区",
    "table.phone": "电话",
    "status.pending_pickup": "待取件",
    "status.picked_up": "已取件",
    "status.in_transit": "运输中",
    "status.out_for_delivery": "派送中",
    "status.delivered": "已送达",
    "status.delivery_failed": "派送失败",
    "fail.noOne": "无人签收",
    "fail.wrongAddress": "地址错误",
    "fail.refused": "收件人拒收",
    "fail.damaged": "货物损坏",
    "fail.pickupMissed": "未能取件",
    "time.morning": "上午 (09:00-12:00)",
    "time.afternoon": "下午 (12:00-18:00)",
    "time.evening": "晚上 (18:00-21:00)",
    "action.details": "详情",
    "action.close": "关闭",
    "action.pickup": "确认取件",
    "action.transit": "标记为运输中",
    "action.arrive": "到达待签收",
    "action.fail": "报告失败",
    "action.failReasonFor": "{id} 的失败原因",
    "sign.heading": "签收 {id}",
    "sign.label": "输入你的姓名以签收",
    "sign.submit": "签收货物",
    "detail.history": "记录",
    "detail.noHistory": "暂时没有记录。",
    "detail.edit": "编辑",
    "detail.editNote": "签收仍须在收件人账户进行。此表格只用作更正其他记录。",
    "detail.save": "保存更改",
    "detail.noFailure": "没有失败",
    "facts.goods": "货物",
    "facts.weight": "重量",
    "facts.freight": "运费",
    "facts.from": "寄件人",
    "facts.to": "收件人",
    "facts.delivery": "送达日期",
    "facts.driver": "送货员",
    "facts.preferredTime": "偏好时段",
    "facts.pod": "签收记录",
    "facts.remarks": "备注",
    "facts.failure": "失败原因",
    "facts.notSigned": "尚未签收",
    "facts.stop": "站点",
    "card.to": "寄给 {name}，{district}",
    "card.from": "来自 {name}，{district}",
    "card.delivery": "送达",
    "card.stop": "站点",
    "card.pickup": "取件：",
    "card.dropoff": "派送：",
    "relation.both": "你既是寄件人也是收件人",
    "relation.sender": "你是寄件人",
    "relation.receiver": "你是收件人",
    "stats.orders": "订单",
    "load.onVehicle": "{vehicle} 已载 {load} / {max} 公斤。",
    "load.orders": "{count} 张订单",
    "load.overDay": "当日已超出车辆载重上限，新订单不会加入当日。",
    "load.overShort": "超出车辆上限。",
    "load.empty": "暂时没有派送日。",
    "attention": "等待你签收：{names}。请打开“收件”签收。",
    "ruleNote": "只限常温货物。{warehouse}及{vehicle}（{kg} 公斤）。新订单会安排在 {days} 天后，站点按距离葵涌由近至远排序。",
    "footer": "COMP 8500SEF 演示 · CSV 数据库 · 不适用于生产环境",
    "warehouse.name": "葵涌货仓",
    "km.fromWarehouse": "距离货仓 {km} 公里",
    "quote.line": "预计运费 {fee}（{kg}）。有车辆容量的最早送达日期：{date}。",
    "quote.distance": "{district}距离葵涌货仓 {km} 公里。",
    "msg.pickup": "已确认取件。",
    "msg.transit": "已标记为运输中。",
    "msg.arrive": "已记录到达，收件人现在可以签收。",
    "msg.fail": "已记录失败。",
    "msg.replanned": "已重新规划 {count} 张待取件订单。",
    "msg.placed": "已创建 {tracking}。送达日期 {date}，站点 {stop}。",
    "msg.podSaved": "签收记录已保存。",
    "msg.saved": "已保存 {tracking}。",
    "confirm.replan": "按 200 公斤规则重新规划所有待取件订单？已取件的货物会维持原定日期。",
    "err.login": "请先登录。",
    "err.failed": "请求失败。",
    "payment.cod": "货到付款",
    "date.format": "{year}年{month}月{day}日",
    "server.json": "请发送 JSON 对象。",
    "server.notFound": "找不到该地址。",
    "server.needCredentials": "请输入用户名及密码。",
    "server.badCredentials": "用户名或密码不正确。",
    "server.weightNumber": "重量必须是数字。",
    "server.weightRange": "重量必须介于 0.1 至 {max} 公斤。",
    "server.district": "请选择我们派送的地区。",
    "server.capacity": "未来 21 天没有车辆容量。",
    "server.noDriver": "请先新增送货员再规划路线。",
    "server.orderNotFound": "找不到订单。",
    "server.onlyCustomerOrder": "只有寄件人或收件人可以下单。",
    "server.onlyAdmin": "只有管理员可以打开此页。",
    "server.chooseReceiverAccount": "请选择一个寄件人或收件人账户作为收件人。",
    "server.chooseOtherReceiver": "请选择其他人作为收件人。",
    "server.describeGoods": "请用几个字描述货物。",
    "server.chooseTime": "请选择偏好时段。",
    "server.onlyDriverStage": "只有送货员或管理员可以推进此阶段。",
    "server.cannotMove": "此订单状态为“{current}”，不能改为“{target}”。",
    "server.onlyReceiverSign": "只有收件人可以签收货物。",
    "server.notArrived": "送货员尚未标记此货物为已到达。",
    "server.chooseFailReason": "请从列表中选择失败原因。",
    "server.onlyDriverFail": "只有送货员或管理员可以报告失败。",
    "server.alreadyFinished": "此订单已完结。",
    "server.chooseDriver": "请选择送货员。",
    "server.chooseStatus": "请选择有效状态。",
    "server.chooseFailReasonShort": "请选择失败原因。",
    "server.badDate": "订单文件中的日期无效。",
    "server.enterField": "请输入{field}。",
    "field.goods description": "货物描述",
    "field.pickup address": "取件地址",
    "field.delivery address": "送货地址",
    "field.signature name": "签收姓名",
    "field.generic": "必填栏位",
  },
};

// Hong Kong district and region names, keyed by the English stored in districts.csv.
const DISTRICT_ZH = {
  "Kwai Chung": ["葵涌", "葵涌"],
  "Tsuen Wan": ["荃灣", "荃湾"],
  "Tsing Yi": ["青衣", "青衣"],
  "Sham Shui Po": ["深水埗", "深水埗"],
  "Mong Kok": ["旺角", "旺角"],
  "Yau Ma Tei": ["油麻地", "油麻地"],
  "Shatin": ["沙田", "沙田"],
  "Kowloon City": ["九龍城", "九龙城"],
  "Wong Tai Sin": ["黃大仙", "黄大仙"],
  "Tsim Sha Tsui": ["尖沙咀", "尖沙咀"],
  "Kwun Tong": ["觀塘", "观塘"],
  "Ma On Shan": ["馬鞍山", "马鞍山"],
  "Tai Po": ["大埔", "大埔"],
  "Wan Chai": ["灣仔", "湾仔"],
  "Causeway Bay": ["銅鑼灣", "铜锣湾"],
  "Tuen Mun": ["屯門", "屯门"],
  "Central": ["中環", "中环"],
  "North Point": ["北角", "北角"],
  "Yuen Long": ["元朗", "元朗"],
  "Fanling": ["粉嶺", "粉岭"],
};

const REGION_ZH = {
  "New Territories": ["新界", "新界"],
  "Kowloon": ["九龍", "九龙"],
  "Hong Kong Island": ["香港島", "香港岛"],
};

// Server vocabularies stay in English in the CSV. These maps translate display only.
const FAIL_REASON_KEYS = {
  "No one available to sign": "fail.noOne",
  "Wrong address": "fail.wrongAddress",
  "Refused by receiver": "fail.refused",
  "Damaged goods": "fail.damaged",
  "Pickup missed": "fail.pickupMissed",
};

const TIME_KEYS = {
  "Morning (09:00-12:00)": "time.morning",
  "Afternoon (12:00-18:00)": "time.afternoon",
  "Evening (18:00-21:00)": "time.evening",
};

// Exact server error messages mapped to translation keys.
const SERVER_ERROR_KEYS = {
  "Please log in.": "err.login",
  "Send a JSON object.": "server.json",
  "That address was not found.": "server.notFound",
  "Enter both username and password.": "server.needCredentials",
  "Username or password is not recognised.": "server.badCredentials",
  "Weight must be a number.": "server.weightNumber",
  "Choose a district we deliver to.": "server.district",
  "No vehicle capacity in the next 21 days.": "server.capacity",
  "Add a delivery person before planning a route.": "server.noDriver",
  "Order not found.": "server.orderNotFound",
  "Only a sender or receiver can place an order.": "server.onlyCustomerOrder",
  "Only admin can open this.": "server.onlyAdmin",
  "Choose a sender or receiver account as the receiver.": "server.chooseReceiverAccount",
  "Choose another person as the receiver.": "server.chooseOtherReceiver",
  "Describe the goods in a few words.": "server.describeGoods",
  "Choose a preferred time.": "server.chooseTime",
  "Only a delivery person or admin can move this stage.": "server.onlyDriverStage",
  "Only the receiver can sign the proof of delivery.": "server.onlyReceiverSign",
  "The delivery person has not marked this parcel as arrived yet.": "server.notArrived",
  "Choose a failure reason from the list.": "server.chooseFailReason",
  "Only a delivery person or admin can report a failure.": "server.onlyDriverFail",
  "This order is already finished.": "server.alreadyFinished",
  "Choose a delivery person.": "server.chooseDriver",
  "Choose a valid status.": "server.chooseStatus",
  "Choose a failure reason.": "server.chooseFailReasonShort",
  "A date in the order file is not valid.": "server.badDate",
};

// English status labels back to codes, for the "cannot move" server message.
const STATUS_CODES_BY_LABEL = {
  "Pending pickup": "pending_pickup",
  "Picked up": "picked_up",
  "In transit": "in_transit",
  "Out for delivery": "out_for_delivery",
  "Delivered": "delivered",
  "Delivery failed": "delivery_failed",
};

function getLang() {
  // Anything outside the three supported languages falls back to English.
  const saved = window.localStorage.getItem("lang");
  return LANGS[saved] ? saved : DEFAULT_LANG;
}

function setLang(lang) {
  if (LANGS[lang]) window.localStorage.setItem("lang", lang);
}

function t(key, vars) {
  // Current language first, then English, then the key itself so a miss is visible.
  const table = STRINGS[getLang()] || {};
  let text = table[key] || STRINGS[DEFAULT_LANG][key] || key;
  if (vars) {
    Object.keys(vars).forEach((name) => {
      text = text.replaceAll(`{${name}}`, String(vars[name]));
    });
  }
  return text;
}

function districtName(name) {
  // Districts are proper nouns stored in English. Chinese shows the local name.
  const pair = DISTRICT_ZH[name];
  if (!pair || getLang() === "en") return name;
  return getLang() === "zh-Hant" ? pair[0] : pair[1];
}

function regionName(name) {
  const pair = REGION_ZH[name];
  if (!pair || getLang() === "en") return name;
  return getLang() === "zh-Hant" ? pair[0] : pair[1];
}

function warehouseName(name) {
  return name === "Kwai Chung Warehouse" ? t("warehouse.name") : name;
}

function statusLabel(code) {
  // Meta sends the status code with an English label. The code drives the translation.
  const key = `status.${code}`;
  const table = STRINGS[getLang()] || {};
  return table[key] || STRINGS[DEFAULT_LANG][key] || code;
}

function failReasonText(reason) {
  const key = FAIL_REASON_KEYS[reason];
  return key ? t(key) : reason;
}

function preferredTimeText(time) {
  const key = TIME_KEYS[time];
  return key ? t(key) : time;
}

function paymentText(payment) {
  return payment === "Cash on delivery" ? t("payment.cod") : payment;
}

function translateServerMessage(message) {
  // API errors arrive in English. Known messages are translated; the rest pass through.
  const text = String(message || "");
  if (!text) return text;
  const exact = SERVER_ERROR_KEYS[text];
  if (exact) return t(exact);
  let match = text.match(/^Enter the (.+)\.$/);
  if (match) return t("server.enterField", { field: t(`field.${match[1]}`) });
  match = text.match(/^Weight must be between 0\.1 and ([\d.]+) kg\.$/);
  if (match) return t("server.weightRange", { max: match[1] });
  match = text.match(/^This order is (.+) and cannot move to (.+)\.$/);
  if (match) {
    const current = STATUS_CODES_BY_LABEL[match[1]];
    const target = STATUS_CODES_BY_LABEL[match[2]];
    return t("server.cannotMove", {
      current: current ? statusLabel(current) : match[1],
      target: target ? statusLabel(target) : match[2],
    });
  }
  return text;
}

function applyStaticTranslations() {
  // Templates carry data-i18n hooks so server-rendered pages can switch language too.
  document.documentElement.lang = HTML_LANG[getLang()];
  document.querySelectorAll("[data-i18n]").forEach((el) => {
    el.textContent = t(el.dataset.i18n);
  });
  document.querySelectorAll("[data-i18n-placeholder]").forEach((el) => {
    el.setAttribute("placeholder", t(el.dataset.i18nPlaceholder));
  });
  document.querySelectorAll("[data-i18n-aria-label]").forEach((el) => {
    el.setAttribute("aria-label", t(el.dataset.i18nAriaLabel));
  });
  document.querySelectorAll("[data-role-label]").forEach((el) => {
    el.textContent = t(`role.${el.dataset.roleLabel}`);
  });
  document.querySelectorAll("[data-role-title]").forEach((el) => {
    el.textContent = t(`role.${el.dataset.roleTitle}`);
  });
  document.querySelectorAll("[data-role-note]").forEach((el) => {
    el.textContent = t(`roleNote.${el.dataset.roleNote}`);
  });
  document.querySelectorAll("[data-server-error]").forEach((el) => {
    // Keep the English original so switching back and forth stays correct.
    if (!el.dataset.original) el.dataset.original = el.textContent;
    el.textContent = translateServerMessage(el.dataset.original);
  });
  if (document.body.dataset.page === "login") {
    document.title = t("page.title.login");
  }
}

function initI18n() {
  // Bind every language select, then translate the server-rendered shell.
  document.querySelectorAll(".lang-select").forEach((select) => {
    select.value = getLang();
    select.addEventListener("change", () => {
      setLang(select.value);
      applyStaticTranslations();
      document.dispatchEvent(new CustomEvent("langchange"));
    });
  });
  applyStaticTranslations();
}

document.addEventListener("DOMContentLoaded", initI18n);
