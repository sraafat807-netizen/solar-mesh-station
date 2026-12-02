// =========================================================
// إعداد الربط: حالياً يعمل ببيانات تجريبية (USE_FLASK_API = false)
// عند جاهزية سيرفر Flask غيّر القيمة إلى true وضع رابط الـ API
// =========================================================
const USE_FLASK_API = false;
const FLASK_API_URL = "/api/nodes";
const REFRESH_INTERVAL_MS = 5000;

let secondsSinceSync = 0;
let autoRefreshTimer = null;

// بيانات تجريبية أولية تحاكي عقد الشبكة الشمسية
let mockNodes = [
  {
    id: "Node 1",
    role: "Root Node",
    online: true,
    temperature: 27.6,
    prevTemp: 27.4,
    humidity: 63.0,
    rssi: -54, // dBm
    batteryPercent: 88,
    batteryVoltage: 4.08,
    lastUpdate: getCurrentTimeString()
  },
  {
    id: "Node 2",
    role: "Repeater",
    online: true,
    temperature: 29.1,
    prevTemp: 29.3,
    humidity: 58.5,
    rssi: -68, // dBm
    batteryPercent: 64,
    batteryVoltage: 3.86,
    lastUpdate: getCurrentTimeString()
  },
  {
    id: "Node 3",
    role: "Repeater",
    online: false,
    temperature: 26.4,
    prevTemp: 26.4,
    humidity: 66.0,
    rssi: -89, // dBm
    batteryPercent: 21,
    batteryVoltage: 3.52,
    lastUpdate: "08:42:10"
  }
];

function getCurrentTimeString() {
  const now = new Date();
  return now.toTimeString().split(" ")[0]; // HH:MM:SS
}

// تحويل RSSI إلى وصف جودة الإشارة
function getSignalQuality(rssi, isOnline) {
  if (!isOnline) return { label: "No Link", color: "#ef4444" };
  if (rssi >= -60) return { label: "Excellent", color: "#22c55e" };
  if (rssi >= -75) return { label: "Good", color: "#38bdf8" };
  return { label: "Weak", color: "#facc15" };
}

// تحديد لون البطارية حسب النسبة
function getBatteryColor(percent) {
  if (percent >= 50) return "#22c55e";
  if (percent >= 25) return "#facc15";
  return "#ef4444";
}

// تحديد اتجاه السهم البرتقالي مثل صورة الواجهة
function getTrendArrow(current, previous, isOnline) {
  if (!isOnline) return "—";
  if (current > previous) return "↗";
  if (current < previous) return "↘";
  return "→";
}

// محاكاة تغيّر القراءات التجريبية كل 5 ثوانٍ
function simulateMockTelemetry() {
  mockNodes = mockNodes.map((node) => {
    if (!node.online) return node;

    const deltaTemp = (Math.random() - 0.48) * 0.4;
    const newTemp = +(node.temperature + deltaTemp).toFixed(1);
    const newHum = Math.min(95, Math.max(20, +(node.humidity + (Math.random() - 0.5) * 1.2).toFixed(1)));
    const newRssi = Math.min(-42, Math.max(-82, node.rssi + Math.floor(Math.random() * 5) - 2));
    const newBatt = Math.min(100, Math.max(15, node.batteryPercent + (Math.random() > 0.4 ? 1 : -1)));
    const newVolt = +(3.4 + (newBatt / 100) * 0.8).toFixed(2);

    return {
      ...node,
      prevTemp: node.temperature,
      temperature: newTemp,
      humidity: newHum,
      rssi: newRssi,
      batteryPercent: newBatt,
      batteryVoltage: newVolt,
      lastUpdate: getCurrentTimeString()
    };
  });
}

// جلب البيانات (من Flask أو من البيانات التجريبية)
async function fetchNodesData() {
  const refreshBtn = document.getElementById("refresh-btn");
  refreshBtn.classList.add("spin");
  setTimeout(() => refreshBtn.classList.remove("spin"), 350);

  let nodes = [];

  if (USE_FLASK_API) {
    try {
      const response = await fetch(FLASK_API_URL);
      nodes = await response.json();
    } catch (error) {
      console.error("Failed to fetch from Flask:", error);
      return;
    }
  } else {
    simulateMockTelemetry();
    nodes = mockNodes;
  }

  renderDashboard(nodes);
  secondsSinceSync = 0;
  updateSyncLabel();
}

// رسم البطاقات في الواجهة
function renderDashboard(nodes) {
  const grid = document.getElementById("nodes-grid");
  const onlineCountEl = document.getElementById("online-count");
  const offlineCountEl = document.getElementById("offline-count");

  const onlineCount = nodes.filter((n) => n.online).length;
  const offlineCount = nodes.length - onlineCount;

  onlineCountEl.textContent = `Online: ${onlineCount}`;
  offlineCountEl.textContent = `Offline: ${offlineCount}`;

  grid.innerHTML = nodes
    .map((node) => {
      const signal = getSignalQuality(node.rssi, node.online);
      const battColor = getBatteryColor(node.batteryPercent);
      const arrow = getTrendArrow(node.temperature, node.prevTemp, node.online);

      return `
        <article class="node-card ${node.online ? "" : "offline"}">
          <!-- Header: Node Name + Online/Offline -->
          <div class="card-header">
            <div class="node-title">
              <h2>${node.id}</h2>
              <span class="role-tag">${node.role}</span>
            </div>
            <span class="status-badge ${node.online ? "online" : "offline"}">
              <span class="status-dot"></span>
              ${node.online ? "Online" : "Offline"}
            </span>
          </div>

          <!-- Temperature & Humidity -->
          <div class="env-hero">
            <div class="temp-value">${node.temperature.toFixed(1)}°</div>
            <div class="trend-arrow">${arrow}</div>

            <div class="env-row">
              <span>Humidity</span>
              <strong>${node.humidity.toFixed(1)}%</strong>
            </div>
          </div>

          <!-- Wi-Fi Signal & Solar Battery -->
          <div class="telemetry-section">
            <div class="mini-box">
              <div class="mini-label">Wi-Fi Signal</div>
              <div class="wifi-gauge">
                <div class="gauge-arc" style="border-top-color:${signal.color}; border-right-color:${signal.color};"></div>
                <div class="gauge-reading">${node.online ? node.rssi + " dBm" : "--"}</div>
              </div>
              <div class="mini-sub" style="color:${signal.color};">${signal.label}</div>
            </div>

            <div class="mini-box">
              <div class="mini-label">Solar Battery</div>
              <div class="battery-visual">
                <div class="battery-body">
                  <div class="battery-fill" style="width:${node.batteryPercent}%; background-color:${battColor};"></div>
                </div>
                <div class="battery-cap"></div>
              </div>
              <div class="battery-text">${node.batteryPercent}% <span class="mini-sub">(${node.batteryVoltage}V)</span></div>
            </div>
          </div>

          <!-- Last Data Arrival Time -->
          <div class="card-footer">
            <span>Last update</span>
            <strong>${node.lastUpdate}</strong>
          </div>
        </article>
      `;
    })
    .join("");
}

function updateSyncLabel() {
  const label = document.getElementById("last-sync-text");
  label.textContent = `Updated ${secondsSinceSync} seconds ago`;
}

function startTimers() {
  // عداد الثواني منذ آخر تحديث
  setInterval(() => {
    secondsSinceSync++;
    updateSyncLabel();
  }, 1000);

  // التحديث التلقائي كل 5 ثوانٍ
  autoRefreshTimer = setInterval(() => {
    const isAuto = document.getElementById("auto-refresh-toggle").checked;
    if (isAuto) {
      fetchNodesData();
    }
  }, REFRESH_INTERVAL_MS);
}

// أزرار التحكم
document.getElementById("refresh-btn").addEventListener("click", fetchNodesData);

// التشغيل الأولي
renderDashboard(mockNodes);
startTimers();