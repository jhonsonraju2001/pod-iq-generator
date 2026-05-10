#include <WiFi.h>
#include <Firebase_ESP_Client.h>
#include <addons/TokenHelper.h>
#include <addons/RTDBHelper.h>
#include <esp_task_wdt.h>

/* ───────── CONFIGURATION ───────── */
// ⚠️ CHANGE THESE FOR EACH DEVICE

#define WIFI_SSID       "Sai_Ram_1st_Floor"
#define WIFI_PASSWORD   "66668881"

#define API_KEY         "AIzaSyAPqYXxU_3AhpEIDCQBtK1Om_48ViwMROs"
#define DATABASE_URL    "https://iot-aquaculture-monitoring-default-rtdb.firebaseio.com/"
#define USER_EMAIL      "baluaddagalla2001@gmail.com"
#define USER_PASSWORD   "123456789"

// ⚠️ UNIQUE ID FOR EACH POND
const char* POND_ID = "POND_IQ_JP008"; 

/* ───────── RELAYS ───────── */
#define RELAY_POWER 14
#define RELAY_LIGHT 27
#define RELAY_MOTOR 26
#define RELAY_ON LOW
#define RELAY_OFF HIGH

/* ───────── TIMING ───────── */
#define HEARTBEAT_INTERVAL 7000   // 7 sec heartbeat (Strictly < 90s for App Offline logic)
#define WDT_TIMEOUT 60            // 60s Hardware Watchdog
#define DAILY_RESTART_MS 86400000 // Daily reset for ultimate stability

/* ───────── GLOBALS ───────── */
FirebaseData fbdo;
FirebaseData stream;
FirebaseAuth auth;
FirebaseConfig config;

unsigned long lastHeartbeat = 0;
unsigned long bootTime = 0;
unsigned long lastWifiAttempt = 0;
unsigned long lastStreamAttempt = 0;

bool streamActive = false;
bool needsSync = true; // Start with sync needed

char devPath[60];
char statusPath[60];

/* ══════════════════════════════════════
   INIT & RELAY CONTROL
══════════════════════════════════════ */
void initPaths() {
  snprintf(devPath, sizeof(devPath), "ponds/%s/devices", POND_ID);
  snprintf(statusPath, sizeof(statusPath), "ponds/%s/status", POND_ID);
}

void initRelays() {
  pinMode(RELAY_POWER, OUTPUT);
  pinMode(RELAY_LIGHT, OUTPUT);
  pinMode(RELAY_MOTOR, OUTPUT);

  digitalWrite(RELAY_POWER, RELAY_OFF);
  digitalWrite(RELAY_LIGHT, RELAY_OFF);
  digitalWrite(RELAY_MOTOR, RELAY_OFF);
  Serial.println("✅ Relays Initialized (OFF)");
}

void controlRelay(const char* key, bool state) {
  int pin = -1;
  if (strcmp(key, "power") == 0) pin = RELAY_POWER;
  else if (strcmp(key, "light") == 0) pin = RELAY_LIGHT;
  else if (strcmp(key, "motor") == 0) pin = RELAY_MOTOR;

  if (pin != -1) {
    digitalWrite(pin, state ? RELAY_ON : RELAY_OFF);
    Serial.printf("🔌 Relay [%s] -> %s\n", key, state ? "ON" : "OFF");
  }
}

/* ══════════════════════════════════════
   FIREBASE STREAM LOGIC
══════════════════════════════════════ */
void streamCallback(FirebaseStream data) {
  esp_task_wdt_reset();
  String path = data.dataPath();
  String dataType = data.dataType();

  Serial.printf("📡 Stream Event: %s (%s)\n", path.c_str(), dataType.c_str());

  if (dataType == "boolean" && path.endsWith("/state")) {
    int lastSlash = path.lastIndexOf('/');
    String key = path.substring(1, lastSlash);
    controlRelay(key.c_str(), data.boolData());
  } 
  else if (dataType == "json") {
    // If we get a full JSON update (e.g. on first connect), trigger a full sync
    needsSync = true;
  }
}

void streamTimeoutCallback(bool timeout) {
  if (timeout) {
    Serial.println("⚠️ Stream timeout... flagged for safety restart.");
    streamActive = false;
  }
}

void startStream() {
  Firebase.RTDB.endStream(&stream);
  delay(100);

  if (Firebase.RTDB.beginStream(&stream, devPath)) {
    Firebase.RTDB.setStreamCallback(&stream, streamCallback, streamTimeoutCallback);
    streamActive = true;
    Serial.println("✅ Firebase Stream Started");
  } else {
    streamActive = false;
    Serial.printf("❌ Stream Start Failed: %s\n", stream.errorReason().c_str());
  }
}

/* ══════════════════════════════════════
   STATE SYNCHRONIZATION
══════════════════════════════════════ */
void syncRelays() {
  Serial.println("🔄 Syncing state from Database...");
  FirebaseJson json;
  FirebaseJsonData result;

  if (!Firebase.RTDB.getJSON(&fbdo, devPath, &json)) {
    Serial.printf("❌ Sync failed: %s\n", fbdo.errorReason().c_str());
    return;
  }

  if (json.get(result, "power/state")) controlRelay("power", result.boolValue);
  if (json.get(result, "light/state")) controlRelay("light", result.boolValue);
  if (json.get(result, "motor/state")) controlRelay("motor", result.boolValue);

  Serial.println("✅ State Synced successfully");
  needsSync = false;
}

void updateHeartbeat() {
  FirebaseJson json;
  json.set("online", true);
  json.set("lastSeen/.sv", "timestamp"); // Server-side timestamp
  json.set("rssi", WiFi.RSSI());
  json.set("freeHeap", ESP.getFreeHeap());

  if (Firebase.RTDB.updateNode(&fbdo, statusPath, &json)) {
    Serial.println("❤️ Heartbeat Sent");
  } else {
    Serial.printf("❌ Heartbeat Failed: %s\n", fbdo.errorReason().c_str());
  }
}


/* ══════════════════════════════════════
   ARDUINO CORE
══════════════════════════════════════ */
void setup() {
  Serial.begin(115200);
  delay(1000);

  // Initialize Watchdog
  esp_task_wdt_init(WDT_TIMEOUT, true);
  esp_task_wdt_add(NULL);

  initPaths();
  initRelays();

  WiFi.setSleep(false);
  WiFi.begin(WIFI_SSID, WIFI_PASSWORD);
  Serial.print("Connecting to WiFi");
  
  unsigned long wifiStart = millis();
  while (WiFi.status() != WL_CONNECTED && millis() - wifiStart < 15000) {
    delay(500);
    Serial.print(".");
    esp_task_wdt_reset();
  }

  if (WiFi.status() == WL_CONNECTED) {
    Serial.println("\n✅ Initial WiFi OK");
  } else {
    Serial.println("\n⚠️ Initial WiFi connect failed. Will seamlessly retry in loop.");
  }

  config.api_key = API_KEY;
  config.database_url = DATABASE_URL;
  auth.user.email = USER_EMAIL;
  auth.user.password = USER_PASSWORD;

  // Let Firebase auto-manage its internal routines during disconnects
  Firebase.reconnectWiFi(true);
  Firebase.begin(&config, &auth);

  if (WiFi.status() == WL_CONNECTED) {
    while (!Firebase.ready() && millis() - wifiStart < 30000) {
      delay(100);
      esp_task_wdt_reset();
    }
    Serial.println("🔥 Firebase Connected!");
    startStream();
  }

  bootTime = millis();
}

void loop() {
  esp_task_wdt_reset();

  // Daily Stability Restart
  if (millis() - bootTime > DAILY_RESTART_MS) {
    Serial.println("🔄 Scheduled Stability Restart");
    ESP.restart();
  }

  // Memory Safety
  if (ESP.getFreeHeap() < 25000) {
    Serial.println("⚠️ Critically Low Memory -> Safety Restart");
    ESP.restart();
  }

  // 100% NON-BLOCKING WIFI RECONNECTION
  if (WiFi.status() != WL_CONNECTED) {
    if (millis() - lastWifiAttempt > 15000) {
      lastWifiAttempt = millis();
      Serial.println("⚠️ WiFi Disconnected! Continuing smoothly -> Background reconnect...");
      WiFi.disconnect();
      WiFi.reconnect();
      streamActive = false; // ensure stream restarts when wifi returns
    }
    return; // End loop early, wait for background OS to connect WiFi
  }

  // Wait for Firebase to stabilize
  if (!Firebase.ready()) return;

  // NON-BLOCKING STREAM WATCHDOG
  if (!streamActive) {
    if (millis() - lastStreamAttempt > 5000) { // Throttle retries to 5s
      lastStreamAttempt = millis();
      Serial.println("🔄 Stream disconnected. Attempting to restart...");
      startStream();
      if (streamActive) needsSync = true;
    }
  }

  // Periodic Sync if needed
  if (needsSync && streamActive) {
    syncRelays();
  }

  // Periodic Heartbeat
  if (millis() - lastHeartbeat >= HEARTBEAT_INTERVAL) {
    lastHeartbeat = millis();
    updateHeartbeat();
  }
}