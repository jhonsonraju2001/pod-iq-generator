// ============================================================
// POND IQ — FINAL WORKING GATEWAY
// ESP32 + FIREBASE + LORA + LOCAL RELAYS
// ============================================================

#include <WiFi.h>
#include <SPI.h>
#include <LoRa.h>
#include <Firebase_ESP_Client.h>
#include <addons/TokenHelper.h>
#include <addons/RTDBHelper.h>
#include <time.h> // Added for epoch time

// ============================================================
// WIFI
// ============================================================

#define WIFI_SSID     "Faheem 786"
#define WIFI_PASSWORD "112233444"

// ============================================================
// FIREBASE
// ============================================================

#define API_KEY       "5ohHlIRCfy6gZO9eQQ38Ddyz2Zsq7kTJFN3f7nKf"

#define DATABASE_URL  "https://pond-iq-2-default-rtdb.asia-southeast1.firebasedatabase.app/"

// ============================================================
// POND
// ============================================================

#define POND_ID "pond_001"

// ============================================================
// LOCAL RELAYS (CONTROL PANEL)
// ============================================================

#define RELAY_POWER 25
#define RELAY_LIGHT 27
#define RELAY_MOTOR 33

#define RELAY_ON  LOW
#define RELAY_OFF HIGH

// ============================================================
// LORA PINS
// ============================================================

#define LORA_SCK   18
#define LORA_MISO  19
#define LORA_MOSI  23
#define LORA_SS    5
#define LORA_RST   14
#define LORA_DIO0  26

// ============================================================
// FIREBASE OBJECTS
// ============================================================

FirebaseData fbdo;
FirebaseData stream;

FirebaseAuth auth;
FirebaseConfig config;

// ============================================================
// PATHS
// ============================================================

String receiversPath;
String statusPath;

// ============================================================
// TIMERS
// ============================================================

unsigned long lastHeartbeat = 0;
unsigned long lastReconnect = 0;

// ============================================================
// FLAGS
// ============================================================

bool streamReady = false;

// ============================================================
// SETUP
// ============================================================

void setup() {

  Serial.begin(115200);

  delay(1000);

  Serial.println();
  Serial.println("================================");
  Serial.println("POND IQ FINAL GATEWAY");
  Serial.println("================================");

  // =========================================================
  // PATHS
  // =========================================================

  receiversPath =
    "/ponds/" + String(POND_ID) + "/receivers";

  statusPath =
    "/ponds/" + String(POND_ID) + "/status";

  // =========================================================
  // LOCAL RELAYS
  // =========================================================

  pinMode(RELAY_POWER, OUTPUT);
  pinMode(RELAY_LIGHT, OUTPUT);
  pinMode(RELAY_MOTOR, OUTPUT);

  digitalWrite(RELAY_POWER, RELAY_OFF);
  digitalWrite(RELAY_LIGHT, RELAY_OFF);
  digitalWrite(RELAY_MOTOR, RELAY_OFF);

  // =========================================================
  // WIFI
  // =========================================================

  WiFi.mode(WIFI_STA);

  WiFi.setSleep(false);

  WiFi.begin(
    WIFI_SSID,
    WIFI_PASSWORD
  );

  Serial.print("Connecting WiFi");

  while (WiFi.status() != WL_CONNECTED) {

    delay(500);

    Serial.print(".");
  }

  Serial.println();

  Serial.print("WiFi Connected: ");

  Serial.println(WiFi.localIP());

  // =========================================================
  // TIME INIT (FOR ACCURATE LAST SEEN TIMESTAMP)
  // =========================================================
  configTime(0, 0, "pool.ntp.org");

  // =========================================================
  // FIREBASE
  // =========================================================

  config.api_key = API_KEY;

  config.database_url = DATABASE_URL;

  Firebase.begin(&config, &auth);

  Firebase.reconnectWiFi(true);

  Serial.println("Firebase READY");

  // =========================================================
  // SPI
  // =========================================================

  SPI.begin(
    LORA_SCK,
    LORA_MISO,
    LORA_MOSI,
    LORA_SS
  );

  // =========================================================
  // LORA RESET
  // =========================================================

  pinMode(LORA_RST, OUTPUT);

  digitalWrite(LORA_RST, LOW);

  delay(20);

  digitalWrite(LORA_RST, HIGH);

  delay(20);

  // =========================================================
  // LORA INIT
  // =========================================================

  LoRa.setPins(
    LORA_SS,
    LORA_RST,
    LORA_DIO0
  );

  Serial.println("Starting LoRa");

  while (!LoRa.begin(433E6)) {

    Serial.println("LoRa FAILED");

    delay(1000);
  }

  LoRa.setSyncWord(0xF3);

  LoRa.setTxPower(20);

  LoRa.setSpreadingFactor(7);

  LoRa.setSignalBandwidth(125E3);

  LoRa.setCodingRate4(5);

  LoRa.enableCrc();

  LoRa.receive();

  Serial.println("LoRa READY");

  // =========================================================
  // FIREBASE REGISTER
  // =========================================================

  Firebase.RTDB.setString(
    &fbdo,
    statusPath + "/gatewayIP",
    WiFi.localIP().toString()
  );

  Firebase.RTDB.setString(
    &fbdo,
    statusPath + "/gatewayStatus",
    "online"
  );

  Serial.println("Firebase Registered");

  // =========================================================
  // START STREAM
  // =========================================================

  startStream();

  Serial.println();
  Serial.println("SYSTEM READY");
}

// ============================================================
// LOOP
// ============================================================

void loop() {

  // =========================================================
  // WIFI CHECK
  // =========================================================

  if (WiFi.status() != WL_CONNECTED) {

    Serial.println("WiFi LOST");

    WiFi.disconnect();

    WiFi.reconnect();

    delay(5000);

    return;
  }

  // =========================================================
  // STREAM RECOVERY
  // =========================================================

  if (!streamReady) {

    if (millis() - lastReconnect > 5000) {

      lastReconnect = millis();

      startStream();
    }
  }

  // =========================================================
  // RECEIVE LORA
  // =========================================================

  receivePackets();

  // =========================================================
  // HEARTBEAT
  // =========================================================

  if (millis() - lastHeartbeat > 10000) {

    lastHeartbeat = millis();

    FirebaseJson json;

    json.set("online", true);

    json.set("ip", WiFi.localIP().toString());

    json.set("wifiRSSI", WiFi.RSSI());
    
    double ts = (double)time(nullptr) * 1000.0;
    json.set("lastSeen", ts);

    Firebase.RTDB.updateNode(
      &fbdo,
      statusPath,
      &json
    );

    Serial.println("Heartbeat OK");
  }
}

// ============================================================
// START STREAM
// ============================================================

void startStream() {

  Firebase.RTDB.endStream(&stream);

  delay(100);

  Serial.println("Starting Firebase Stream...");

  if (Firebase.RTDB.beginStream(
        &stream,
        receiversPath
      )) {

    Firebase.RTDB.setStreamCallback(
      &stream,
      streamCallback,
      streamTimeoutCallback
    );

    streamReady = true;

    Serial.println("Firebase Stream READY");
  }

  else {

    streamReady = false;

    Serial.print("Stream ERROR: ");

    Serial.println(stream.errorReason());
  }
}

// ============================================================
// STREAM CALLBACK
// ============================================================

void streamCallback(FirebaseStream data) {

  Serial.println();
  Serial.println("========================");
  Serial.println("FIREBASE EVENT");
  Serial.println("========================");

  Serial.print("PATH: ");
  Serial.println(data.dataPath());

  Serial.print("TYPE: ");
  Serial.println(data.dataType());

  Serial.print("DATA: ");
  Serial.println(data.stringData());

  Serial.println("========================");

  String path = data.dataPath();

  // =========================================================
  // STRING EVENT
  // =========================================================

  if (data.dataType() == "string") {

    String value = data.stringData();

    value.trim();

    value.toUpperCase();

    bool state = (value == "ON");
    
    // =====================================================
    // LOCAL RELAYS (CONTROL PANEL)
    // =====================================================
    
    if (path.indexOf("/power/state") >= 0) {
      Serial.println("LOCAL POWER COMMAND");
      digitalWrite(RELAY_POWER, state ? RELAY_ON : RELAY_OFF);
    }
    
    else if (path.indexOf("/light/state") >= 0) {
      Serial.println("LOCAL LIGHT COMMAND");
      digitalWrite(RELAY_LIGHT, state ? RELAY_ON : RELAY_OFF);
    }
    
    else if (path.indexOf("/local_motor/state") >= 0) {
      Serial.println("LOCAL MOTOR COMMAND");
      digitalWrite(RELAY_MOTOR, state ? RELAY_ON : RELAY_OFF);
    }

    // =====================================================
    // GENERATOR
    // =====================================================

    else if (path.indexOf("/generator_001/state") >= 0) {

      Serial.println("GENERATOR COMMAND");

      sendLoRaCommand(
        "generator_001",
        state
      );
    }

    // =====================================================
    // AERATOR
    // =====================================================

    else if (path.indexOf("/aerator_001/state") >= 0) {

      Serial.println("AERATOR COMMAND");

      sendLoRaCommand(
        "aerator_001",
        state
      );
    }

    // =====================================================
    // MOTOR
    // =====================================================

    else if (path.indexOf("/motor_001/state") >= 0) {

      Serial.println("MOTOR COMMAND");

      sendLoRaCommand(
        "motor_001",
        state
      );
    }
  }

  // =========================================================
  // PATCH EVENT
  // =========================================================

  else if (
    data.dataType() == "json" ||
    data.dataType() == "patch"
  ) {

    FirebaseJson *json = data.to<FirebaseJson *>();

    FirebaseJsonData result;
    
    // =====================================================
    // LOCAL RELAYS (CONTROL PANEL)
    // =====================================================

    if (json->get(result, "power/state")) {
      String value = result.stringValue;
      value.toUpperCase();
      Serial.println("LOCAL POWER PATCH COMMAND");
      digitalWrite(RELAY_POWER, value == "ON" ? RELAY_ON : RELAY_OFF);
    }
    
    if (json->get(result, "light/state")) {
      String value = result.stringValue;
      value.toUpperCase();
      Serial.println("LOCAL LIGHT PATCH COMMAND");
      digitalWrite(RELAY_LIGHT, value == "ON" ? RELAY_ON : RELAY_OFF);
    }
    
    if (json->get(result, "local_motor/state")) {
      String value = result.stringValue;
      value.toUpperCase();
      Serial.println("LOCAL MOTOR PATCH COMMAND");
      digitalWrite(RELAY_MOTOR, value == "ON" ? RELAY_ON : RELAY_OFF);
    }

    // =====================================================
    // GENERATOR
    // =====================================================

    if (json->get(result, "generator_001/state")) {

      String value = result.stringValue;

      value.toUpperCase();

      Serial.println("GENERATOR PATCH COMMAND");

      sendLoRaCommand(
        "generator_001",
        value == "ON"
      );
    }

    // =====================================================
    // AERATOR
    // =====================================================

    if (json->get(result, "aerator_001/state")) {

      String value = result.stringValue;

      value.toUpperCase();

      Serial.println("AERATOR PATCH COMMAND");

      sendLoRaCommand(
        "aerator_001",
        value == "ON"
      );
    }

    // =====================================================
    // MOTOR
    // =====================================================

    if (json->get(result, "motor_001/state")) {

      String value = result.stringValue;

      value.toUpperCase();

      Serial.println("MOTOR PATCH COMMAND");

      sendLoRaCommand(
        "motor_001",
        value == "ON"
      );
    }
  }
}

// ============================================================
// STREAM TIMEOUT
// ============================================================

void streamTimeoutCallback(bool timeout) {

  if (timeout) {

    Serial.println("Firebase Stream Timeout");

    streamReady = false;
  }
}

// ============================================================
// SEND LORA COMMAND
// ============================================================

void sendLoRaCommand(
  String id,
  bool state
) {

  String value =
    state ? "ON" : "OFF";

  String packet =
    id + ":RELAY:" + value;

  Serial.println();
  Serial.println("========================");

  Serial.print("SEND: ");

  Serial.println(packet);

  Serial.println("========================");

  for (int i = 0; i < 3; i++) {

    LoRa.beginPacket();

    LoRa.print(packet);

    LoRa.endPacket();

    delay(200);
  }

  LoRa.receive();
}

// ============================================================
// RECEIVE LORA STATUS
// ============================================================

void receivePackets() {

  int packetSize =
    LoRa.parsePacket();

  if (!packetSize) return;

  String incoming = "";

  while (LoRa.available()) {

    incoming += (char)LoRa.read();
  }

  incoming.trim();

  Serial.println();
  Serial.println("========================");

  Serial.print("RECEIVED: ");

  Serial.println(incoming);

  Serial.println("========================");

  int p = incoming.indexOf('|');

  if (p == -1) {

    LoRa.receive();

    return;
  }

  String id =
    incoming.substring(0, p);

  String state =
    incoming.substring(p + 1);

  state.trim();

  FirebaseJson json;

  json.set("state", state);

  json.set("status", "online");
  
  double ts = (double)time(nullptr) * 1000.0;
  json.set("lastSeen", ts);

  json.set("rssi", LoRa.packetRssi());

  Firebase.RTDB.updateNode(
    &fbdo,
    receiversPath + "/" + id,
    &json
  );

  Serial.println("Firebase Updated");

  LoRa.receive();
}
