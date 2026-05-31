// ============================================================
// POND IQ — MASTER GATEWAY (PRODUCTION 24/7)
// ESP32 + FIREBASE + LORA + LOCAL RELAYS
// ============================================================

#include <WiFi.h>
#include <SPI.h>
#include <LoRa.h>
#include <Firebase_ESP_Client.h>
#include <addons/TokenHelper.h>
#include <addons/RTDBHelper.h>
#include <time.h>

// ============================================================
// WIFI CONFIG
// ============================================================
#define WIFI_SSID     "Faheem 786"
#define WIFI_PASSWORD "112233444"

// ============================================================
// FIREBASE CONFIG
// ============================================================
#define API_KEY       "5ohHlIRCfy6gZO9eQQ38Ddyz2Zsq7kTJFN3f7nKf"
#define DATABASE_URL  "https://pond-iq-2-default-rtdb.asia-southeast1.firebasedatabase.app/"
#define POND_ID       "pond_001"

// ============================================================
// LOCAL RELAYS (CONTROL PANEL)
// ============================================================
#define RELAY_POWER 25
#define RELAY_LIGHT 27
#define RELAY_MOTOR 33
#define RELAY_ON    LOW
#define RELAY_OFF   HIGH

// ============================================================
// LORA PINS & SETTINGS
// ============================================================
#define LORA_SCK    18
#define LORA_MISO   19
#define LORA_MOSI   23
#define LORA_SS     5
#define LORA_RST    14
#define LORA_DIO0   26

#define LORA_FREQ           433E6
#define LORA_SYNC_WORD      0xF3
#define LORA_TX_POWER       20
#define LORA_SF             7
#define LORA_BANDWIDTH      125E3
#define LORA_CODING_RATE    5

// ============================================================
// FIREBASE OBJECTS
// ============================================================
FirebaseData fbdo;
FirebaseData stream;
FirebaseAuth auth;
FirebaseConfig config;

String receiversPath;
String statusPath;
bool streamReady = false;

// ============================================================
// TIMERS & STATE
// ============================================================
unsigned long lastHeartbeat = 0;
unsigned long lastReconnect = 0;
unsigned long lastCheckOffline = 0;

// Tracking array for automatic offline detection
#define MAX_RECEIVERS 10
struct ReceiverNode {
  String id;
  unsigned long lastRxMillis;
  bool isOnline;
};
ReceiverNode nodes[MAX_RECEIVERS];
int nodeCount = 0;

// ============================================================
// SETUP
// ============================================================
void setup() {
  Serial.begin(115200);
  delay(1000);
  Serial.println("\n================================");
  Serial.println("POND IQ MASTER GATEWAY - STARTING");
  Serial.println("================================");

  // Init Paths
  receiversPath = "/ponds/" + String(POND_ID) + "/receivers";
  statusPath = "/ponds/" + String(POND_ID) + "/status";

  // Init Relays
  pinMode(RELAY_POWER, OUTPUT);
  pinMode(RELAY_LIGHT, OUTPUT);
  pinMode(RELAY_MOTOR, OUTPUT);
  digitalWrite(RELAY_POWER, RELAY_OFF);
  digitalWrite(RELAY_LIGHT, RELAY_OFF);
  digitalWrite(RELAY_MOTOR, RELAY_OFF);

  // Init WiFi
  WiFi.mode(WIFI_STA);
  WiFi.setSleep(false); // Crucial for low latency TCP
  WiFi.begin(WIFI_SSID, WIFI_PASSWORD);
  Serial.print("Connecting WiFi");
  while (WiFi.status() != WL_CONNECTED) {
    delay(500);
    Serial.print(".");
  }
  Serial.println("\nWiFi Connected: " + WiFi.localIP().toString());

  // NTP Time Sync
  configTime(0, 0, "pool.ntp.org", "time.nist.gov");
  Serial.print("Syncing NTP Time");
  time_t nowTime = time(nullptr);
  while (nowTime < 24 * 3600) {
    delay(500);
    Serial.print(".");
    nowTime = time(nullptr);
  }
  Serial.println("\nTime Synced!");

  // Init Firebase
  config.api_key = API_KEY;
  config.database_url = DATABASE_URL;
  // Reduce BSSL buffer size for memory safety
  config.fcs.download_buffer_size = 2048;
  
  Firebase.begin(&config, &auth);
  Firebase.reconnectWiFi(true);
  Serial.println("Firebase READY");

  // Init LoRa
  SPI.begin(LORA_SCK, LORA_MISO, LORA_MOSI, LORA_SS);
  pinMode(LORA_RST, OUTPUT);
  digitalWrite(LORA_RST, LOW);
  delay(20);
  digitalWrite(LORA_RST, HIGH);
  delay(50);
  
  LoRa.setPins(LORA_SS, LORA_RST, LORA_DIO0);
  if (!LoRa.begin(LORA_FREQ)) {
    Serial.println("LoRa INIT FAILED. HALTED.");
    while (1) { delay(1000); }
  }
  
  LoRa.setSyncWord(LORA_SYNC_WORD);
  LoRa.setTxPower(LORA_TX_POWER);
  LoRa.setSpreadingFactor(LORA_SF);
  LoRa.setSignalBandwidth(LORA_BANDWIDTH);
  LoRa.setCodingRate4(LORA_CODING_RATE);
  LoRa.enableCrc();
  LoRa.receive();
  Serial.println("LoRa READY - strict RX mode");

  // Register Gateway to Firebase
  Firebase.RTDB.setString(&fbdo, statusPath + "/gatewayIP", WiFi.localIP().toString());
  Firebase.RTDB.setString(&fbdo, statusPath + "/gatewayStatus", "online");

  // Start Stream
  startStream();
  
  Serial.println("SYSTEM RUNNING");
}

// ============================================================
// MAIN LOOP (NON-BLOCKING)
// ============================================================
void loop() {
  unsigned long now = millis();

  // 1. WATCHDOG: WiFi Reconnect
  if (WiFi.status() != WL_CONNECTED) {
    Serial.println("WiFi LOST. Reconnecting...");
    WiFi.disconnect();
    WiFi.reconnect();
    delay(5000);
    return; // Skip cycle
  }

  // 2. WATCHDOG: Firebase Stream Auto-Recovery
  if (!streamReady && (now - lastReconnect > 5000)) {
    lastReconnect = now;
    startStream();
  }

  // 3. PROCESS LORA PACKETS
  receivePackets();

  // 4. GATEWAY HEARTBEAT
  if (now - lastHeartbeat > 15000) {
    lastHeartbeat = now;
    FirebaseJson json;
    json.set("online", true);
    json.set("ip", WiFi.localIP().toString());
    json.set("wifiRSSI", WiFi.RSSI());
    Firebase.RTDB.updateNode(&fbdo, statusPath, &json);
  }

  // 5. AUTOMATIC OFFLINE DETECTION (15s timeout)
  if (now - lastCheckOffline > 2000) { // Check every 2 seconds
    lastCheckOffline = now;
    for (int i = 0; i < nodeCount; i++) {
      if (nodes[i].isOnline && (now - nodes[i].lastRxMillis > 15000)) {
        nodes[i].isOnline = false;
        Serial.println("\n[OFFLINE] Device Timeout: " + nodes[i].id);
        
        // Push offline state to Firebase
        FirebaseJson json;
        json.set("status", "offline");
        Firebase.RTDB.updateNode(&fbdo, receiversPath + "/" + nodes[i].id, &json);
      }
    }
  }
}

// ============================================================
// UPDATE LOCAL TRACKER
// ============================================================
void updateNodeTracker(String id) {
  unsigned long now = millis();
  for (int i = 0; i < nodeCount; i++) {
    if (nodes[i].id == id) {
      nodes[i].lastRxMillis = now;
      nodes[i].isOnline = true;
      return;
    }
  }
  // If not found, add it
  if (nodeCount < MAX_RECEIVERS) {
    nodes[nodeCount].id = id;
    nodes[nodeCount].lastRxMillis = now;
    nodes[nodeCount].isOnline = true;
    nodeCount++;
  }
}

// ============================================================
// RECEIVE LORA STATUS PACKETS
// ============================================================
void receivePackets() {
  int packetSize = LoRa.parsePacket();
  if (!packetSize) return;

  String incoming = "";
  while (LoRa.available()) {
    incoming += (char)LoRa.read();
  }
  incoming.trim();

  // Expected Format: "generator_001|ON"
  int delimiterIndex = incoming.indexOf('|');
  if (delimiterIndex == -1) {
    LoRa.receive(); // Always return to RX
    return; 
  }

  String id = incoming.substring(0, delimiterIndex);
  String state = incoming.substring(delimiterIndex + 1);
  id.trim();
  state.trim();
  state.toUpperCase();

  Serial.println("\n[LoRa RX] " + incoming + " | RSSI: " + String(LoRa.packetRssi()));

  // 1. Update local tracker for offline detection
  updateNodeTracker(id);

  // 2. Generate double precision timestamp
  double ts = (double)time(nullptr) * 1000.0;

  // 3. Update Firebase
  FirebaseJson json;
  json.set("state", state);
  json.set("status", "online");
  json.set("lastSeen", ts);
  json.set("signalStrength", LoRa.packetRssi());

  if (Firebase.RTDB.updateNode(&fbdo, receiversPath + "/" + id, &json)) {
    Serial.println("[Firebase] Updated " + id + " to " + state);
  } else {
    Serial.println("[Firebase Error] " + fbdo.errorReason());
  }

  // 4. Return to RX mode explicitly
  LoRa.receive();
}

// ============================================================
// SEND LORA COMMAND
// ============================================================
void sendLoRaCommand(String id, bool turnOn) {
  String stateStr = turnOn ? "ON" : "OFF";
  String packet = id + ":RELAY:" + stateStr;

  Serial.println("\n[LoRa TX] Sending: " + packet);

  // Send 3 times for robust delivery
  for (int i = 0; i < 3; i++) {
    LoRa.beginPacket();
    LoRa.print(packet);
    LoRa.endPacket(); // Synchronous blocking transmission
    delay(150); // Gap between blasts
  }

  // Restore strict RX Mode
  LoRa.receive();
}

// ============================================================
// START FIREBASE STREAM
// ============================================================
void startStream() {
  Firebase.RTDB.endStream(&stream);
  delay(100);
  Serial.println("Starting Firebase Stream...");

  if (Firebase.RTDB.beginStream(&stream, receiversPath)) {
    Firebase.RTDB.setStreamCallback(&stream, streamCallback, streamTimeoutCallback);
    streamReady = true;
    Serial.println("Firebase Stream Connected.");
  } else {
    streamReady = false;
    Serial.println("Stream Error: " + stream.errorReason());
  }
}

// ============================================================
// FIREBASE STREAM CALLBACK
// ============================================================
void streamCallback(FirebaseStream data) {
  String path = data.dataPath();
  String type = data.dataType();

  // Process String (Direct State change)
  if (type == "string") {
    String value = data.stringData();
    value.trim();
    value.toUpperCase();
    bool stateOn = (value == "ON");

    // Local Relays
    if (path.indexOf("/power/state") >= 0) {
      Serial.println("[Local Relay] Power -> " + value);
      digitalWrite(RELAY_POWER, stateOn ? RELAY_ON : RELAY_OFF);
    } 
    else if (path.indexOf("/light/state") >= 0) {
      Serial.println("[Local Relay] Light -> " + value);
      digitalWrite(RELAY_LIGHT, stateOn ? RELAY_ON : RELAY_OFF);
    } 
    else if (path.indexOf("/local_motor/state") >= 0) {
      Serial.println("[Local Relay] Motor -> " + value);
      digitalWrite(RELAY_MOTOR, stateOn ? RELAY_ON : RELAY_OFF);
    }
    // Remote LoRa Receivers (Any state change triggers a blast)
    else if (path.indexOf("/state") >= 0) {
      // Extract ID: "/generator_001/state" -> "generator_001"
      int endIdx = path.lastIndexOf('/');
      String id = path.substring(1, endIdx); 
      sendLoRaCommand(id, stateOn);
    }
  }

  // Process JSON/Patch (Multiple Updates)
  else if (type == "json" || type == "patch") {
    FirebaseJson *json = data.to<FirebaseJson *>();
    FirebaseJsonData result;

    // Local Relays
    if (json->get(result, "power/state")) {
      String value = result.stringValue; value.toUpperCase();
      digitalWrite(RELAY_POWER, value == "ON" ? RELAY_ON : RELAY_OFF);
    }
    if (json->get(result, "light/state")) {
      String value = result.stringValue; value.toUpperCase();
      digitalWrite(RELAY_LIGHT, value == "ON" ? RELAY_ON : RELAY_OFF);
    }
    if (json->get(result, "local_motor/state")) {
      String value = result.stringValue; value.toUpperCase();
      digitalWrite(RELAY_MOTOR, value == "ON" ? RELAY_ON : RELAY_OFF);
    }

    // Remote LoRa check: iterate over known tracker IDs
    for (int i = 0; i < nodeCount; i++) {
      String id = nodes[i].id;
      if (json->get(result, id + "/state")) {
        String value = result.stringValue; value.toUpperCase();
        sendLoRaCommand(id, value == "ON");
      }
    }
  }
}

void streamTimeoutCallback(bool timeout) {
  if (timeout) {
    Serial.println("\n[ERROR] Firebase Stream Timeout");
    streamReady = false; // Will trigger restart in loop
  }
}
