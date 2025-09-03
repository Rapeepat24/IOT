<template>
  <admin-layout>
    <v-container fluid class="dashboard-container">
      <!-- แถวบน: Title + Status ของ WS และ MQTT -->
      <v-row class="mb-6">
        <v-col cols="12" class="d-flex align-center justify-space-between">
          <h1 class="dashboard-title">Smart Dashboard</h1>

          <!-- แสดงสถานะการเชื่อมต่อ WebSocket และ MQTT -->
          <div class="d-flex ga-2">
            <v-chip :color="wsConnected ? 'green' : 'red'" variant="flat" class="mr-2">
              WS: {{ wsConnected ? 'Connected' : 'Disconnected' }}
            </v-chip>
            <v-chip :color="mqttConnected ? 'green' : 'red'" variant="flat">
              MQTT: {{ mqttConnected ? 'Connected' : 'Disconnected' }}
            </v-chip>
          </div>
        </v-col>
      </v-row>

      <v-row>
        <!-- คอลัมน์ซ้าย: Lamp Control -->
        <v-col cols="12" md="4">
          <v-card class="glass-card pa-6 text-center">
            <v-card-title class="justify-center">
              <!-- ไอคอนหลอดไฟ -->
              <v-icon color="amber" icon="mdi-lightbulb-on" size="40"></v-icon>
              <span class="ml-2">ควบคุมหลอดไฟ</span>
            </v-card-title>
            <v-divider />

            <!-- แสดงหลอดไฟจริง (สี/เงาตามสถานะ) -->
            <div :class="{ 'lamp-on': lampStatus === '1' }" :style="lampStyle"></div>

            <!-- Switch toggle เปิด/ปิดไฟ -->
            <label class="switch">
              <input type="checkbox" :checked="lampStatus === '1'" @change="toggleSwitch" />
              <span class="slider"></span>
            </label>

            <!-- ข้อความบอกสถานะหลอดไฟ -->
            <p class="mt-4">{{ lampStatus === '1' ? 'หลอดไฟติด' : 'หลอดไฟดับ' }}</p>
          </v-card>
        </v-col>

        <!-- คอลัมน์ขวา: ตารางสมาชิก -->
        <v-col cols="12" md="8">
          <v-card class="glass-card pa-6">
            <v-card-title class="justify-space-between align-center">
              <div class="d-flex align-center">
                <v-icon color="primary" icon="mdi-account-group" size="34"></v-icon>
                <span class="ml-2">สมาชิก</span>
              </div>
              <v-btn color="primary" variant="tonal" @click="$router.push('/login')">
                ไปยังหน้าจัดการสมาชิก
              </v-btn>
            </v-card-title>
            <v-divider />

            <!-- Data Table แสดงสมาชิก -->
            <v-data-table
              :headers="memberHeaders"
              :items="members"
              density="compact"
              :items-per-page="5"
              class="mt-4"
              :hide-default-footer="members.length <= 5"
            />

            <!-- แสดงเวลาที่อัพเดตสมาชิกล่าสุด -->
            <div class="text-right mt-2 text-caption">
              อัพเดตล่าสุด: {{ lastUsersUpdate || '—' }}
            </div>
          </v-card>
        </v-col>
      </v-row>

      <!-- แถวล่าง: Temperature และ Humidity -->
      <v-row class="mt-6">
        <!-- Temperature Card -->
        <v-col cols="12" md="6">
          <v-card class="glass-card pa-6">
            <v-card-title class="justify-space-between align-center">
              <div class="d-flex align-center">
                <v-icon color="deep-orange" icon="mdi-thermometer" size="34"></v-icon>
                <span class="ml-2">อุณหภูมิ</span>
              </div>
              <v-chip color="deep-orange" variant="flat" size="large">
                {{ latestTemp ?? '—' }} °C
              </v-chip>
            </v-card-title>
            <v-divider />
            <!-- Sparkline Graph แสดงประวัติอุณหภูมิ -->
            <div class="mt-4">
              <v-sparkline :value="tempHistory" auto-draw smooth />
            </div>
            <div class="text-right mt-2 text-caption">
              อัพเดตล่าสุด: {{ lastSensorsUpdate || '—' }}
            </div>
          </v-card>
        </v-col>

        <!-- Humidity Card -->
        <v-col cols="12" md="6">
          <v-card class="glass-card pa-6">
            <v-card-title class="justify-space-between align-center">
              <div class="d-flex align-center">
                <v-icon color="cyan" icon="mdi-water-percent" size="34"></v-icon>
                <span class="ml-2">ความชื้น</span>
              </div>
              <v-chip color="cyan" variant="flat" size="large">
                {{ latestHum ?? '—' }} %
              </v-chip>
            </v-card-title>
            <v-divider />
            <!-- Sparkline Graph แสดงประวัติความชื้น -->
            <div class="mt-4">
              <v-sparkline :value="humHistory" auto-draw smooth />
            </div>
            <div class="text-right mt-2 text-caption">
              อัพเดตล่าสุด: {{ lastSensorsUpdate || '—' }}
            </div>
          </v-card>
        </v-col>
      </v-row>
    </v-container>
  </admin-layout>
</template>

<script>
import mqtt from "mqtt"; // MQTT Client
import { io } from "socket.io-client"; // Socket.IO Client
import AdminLayout from "@/layouts/admin.vue";

export default {
  components: { AdminLayout },
  data() {
    return {
      // MQTT
      mqttClient: null,
      mqttConnected: false,
      lampStatus: "0", // 0=ปิด, 1=เปิด

      // WebSocket (Socket.IO)
      socket: null,
      wsConnected: false,

      // สมาชิก
      members: [],
      lastUsersUpdate: null,
      memberHeaders: [
        { title: "ID", key: "id", width: 70 },
        { title: "E-mail", key: "email" },
        { title: "Status", key: "status", width: 120 },
        { title: "Department", key: "dep", width: 160 },
      ],

      // Sensor Data
      latestTemp: null,
      latestHum: null,
      tempHistory: [],
      humHistory: [],
      lastSensorsUpdate: null,
    };
  },
  computed: {
    // แสดงหลอดไฟแบบวงกลม มีเงาและ animation ตามสถานะ
    lampStyle() {
      const on = this.lampStatus === "1";
      return {
        width: "100px",
        height: "100px",
        borderRadius: "50%",
        margin: "20px auto",
        background: on ? "yellow" : "#ccc",
        boxShadow: on
          ? "0 0 40px yellow, 0 0 80px rgba(255,255,0,0.4)"
          : "0 0 10px #aaa",
        transition: "all 0.3s",
      };
    },
  },
  mounted() {
    const token = localStorage.getItem("token");
    if (!token) {
      this.$router.push("/login"); // ถ้าไม่ล็อกอิน ให้ไปหน้า login
      return;
    }

    // -------- MQTT --------
    this.mqttClient = mqtt.connect("wss://broker.hivemq.com:8884/mqtt");
    this.mqttClient.on("connect", () => {
      this.mqttConnected = true;
      this.mqttClient.subscribe("re_rapeepat_control_it"); // subscribe topic อัปเดตสถานะหลอดไฟ
    });
    this.mqttClient.on("message", (topic, payload) => {
      if (topic === "re_rapeepat_control_it") {
        this.lampStatus = payload.toString(); // อัปเดตสถานะหลอดไฟ
      }
    });
    this.mqttClient.on("close", () => (this.mqttConnected = false));

    // -------- WebSocket (Socket.IO) --------
    this.socket = io("http://localhost:7000");
    this.socket.on("connect", () => (this.wsConnected = true));
    this.socket.on("disconnect", () => (this.wsConnected = false));

    // รับอัปเดตสมาชิก
    this.socket.on("users_update", (data) => {
      if (Array.isArray(data)) this.members = data;
      this.lastUsersUpdate = new Date().toLocaleTimeString();
    });

    // รับอัปเดต Sensor Data
    this.socket.on("sensors_update", (data) => {
      if (Array.isArray(data)) this.ingestSensorArray(data);
      else if (data && typeof data === "object") this.ingestOneSensor(data);
      this.lastSensorsUpdate = new Date().toLocaleTimeString();
    });
  },
  beforeUnmount() {
    // ปิดการเชื่อมต่อเมื่อออกจากหน้า
    if (this.socket) this.socket.disconnect();
    if (this.mqttClient) this.mqttClient.end();
  },
  methods: {
    // Toggle Switch ของหลอดไฟ
    toggleSwitch(e) {
      if (e.target.checked) this.turnOn();
      else this.turnOff();
    },
    turnOn() {
      if (this.mqttConnected) this.mqttClient.publish("rapeepat_control_it", "1"); // ส่งค่า "1" ไป MQTT
      this.lampStatus = "1";
    },
    turnOff() {
      if (this.mqttConnected) this.mqttClient.publish("rapeepat_control_it", "0"); // ส่งค่า "0" ไป MQTT
      this.lampStatus = "0";
    },
    // ประมวลผล Array ของ Sensor Data
    ingestSensorArray(arr) {
      const temps = [];
      const hums = [];
      arr.forEach((row) => {
        const v = parseFloat(row.value);
        if (row.type === "temp") temps.push(isNaN(v) ? null : v);
        if (row.type === "humidity") hums.push(isNaN(v) ? null : v);
      });
      const sliceLast = (a) => a.filter((x) => x !== null).slice(-20);
      this.tempHistory = sliceLast(temps);
      this.humHistory = sliceLast(hums);
      if (this.tempHistory.length) this.latestTemp = this.tempHistory.at(-1);
      if (this.humHistory.length) this.latestHum = this.humHistory.at(-1);
    },
    // ประมวลผล Sensor Data ตัวเดียว
    ingestOneSensor(row) {
      const v = parseFloat(row.value);
      if (row.type === "temp" && !isNaN(v)) {
        this.tempHistory.push(v);
        if (this.tempHistory.length > 20) this.tempHistory.shift();
        this.latestTemp = v;
      }
      if (row.type === "humidity" && !isNaN(v)) {
        this.humHistory.push(v);
        if (this.humHistory.length > 20) this.humHistory.shift();
        this.latestHum = v;
      }
    },
  },
};
</script>

<style scoped>
/* Background Gradient ของ Dashboard */
.dashboard-container {
  min-height: 100vh;
  padding: 30px;
  background: linear-gradient(135deg, #f6d365 0%, #fda085 100%);
}

/* Title Dashboard */
.dashboard-title {
  font-size: 2rem;
  font-weight: bold;
  color: white;
  text-shadow: 1px 1px 3px rgba(0,0,0,0.2);
}

/* Glassmorphism Card */
.glass-card {
  background: rgba(255, 255, 255, 0.2);
  backdrop-filter: blur(8px);
  border-radius: 20px;
  box-shadow: 0 8px 20px rgba(0,0,0,0.15);
  transition: transform 0.3s;
}
.glass-card:hover { transform: translateY(-5px); }

/* Switch CSS */
.switch {
  position: relative;
  display: inline-block;
  width: 60px; height: 34px; margin-top: 10px;
}
.switch input { opacity: 0; width: 0; height: 0; }
.slider {
  position: absolute; cursor: pointer; inset: 0;
  background-color: #ccc; transition: 0.4s; border-radius: 34px;
}
.slider:before {
  position: absolute; content: "";
  height: 26px; width: 26px; left: 4px; bottom: 4px;
  background-color: white; transition: 0.4s; border-radius: 50%;
}
input:checked + .slider { background-color: #27ae60; box-shadow: 0 0 10px #2ecc71; }
input:checked + .slider:before { transform: translateX(26px); }

/* Animation ของหลอดไฟเมื่อเปิด */
@keyframes lampBlink {
  0%, 100% { box-shadow: 0 0 40px yellow, 0 0 80px rgba(255,255,0,0.4); }
  50% { box-shadow: 0 0 20px yellow, 0 0 40px rgba(255,255,0,0.2); }
}
.lamp-on { animation: lampBlink 1s infinite; }
</style>
