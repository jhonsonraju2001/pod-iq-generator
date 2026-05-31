// ============================================================
// POND IQ — GATEWAY / SENDER (MODIFIED & FIXED)
// ESP32 + SX1278 + Firebase
// ============================================================

#include <WiFi.h>
#include <SPI.h>
#include <LoRa.h>
#include <Firebase_ESP_Client.h>
#include <time.h>

// ============================================================
// WIFI
// ============================================================
#define WIFI_SSID     "Faheem 786"
#define WIFI_PASSWORD "112233444"

// ============================================================
// FIREBASE
// ============================================================
#define FIREBASE_HOST "pond-iq-2-default-rtdb.asia-southeast1.firebasedatabase.app"
#define FIREBASE_AUTH "5ohHlIRCfy6gZO9eQQ38Ddyz2Zsq7kTJFN3f7nKf"

// ============================================================
// LORA PINS
// ============================================================
#define LORA_SCK    18
#define LORA_MISO   19
#define LORA_MOSI   23
#define LORA_SS     5
#define LORA_RST    14
#define LORA_DIO0   2

// ============================================================
// POND INFO
// ============================================================
#define POND_ID       "pond_001"
#define POND_NAME     "Main Fish Pond"
#define LOCATION_NAME "North Farm"

// ============================================================
// FIREBASE OBJECTS
// ============================================================
FirebaseData fbdo;
FirebaseData fbCmd;

FirebaseAuth auth;
FirebaseConfig config;

// ============================================================
// TIMERS
// ============================================================
unsigned long lastHeartbeat = 0;
unsigned long lastCommand   = 0;
unsigned long lastReceive   = 0;

#define HEARTBEAT_MS 30000
#define COMMAND_MS    1000
#define RECEIVE_MS     100

// ============================================================
// RECEIVER DEVICE IDS
// ============================================================
const char* receivers[] = {
  "generator_001",
  "aerator_001",
  "motor_001"
};

// ============================================================
// LAST STATES
// ============================================================
bool lastStates[3] = {
  false,
  false,
  false
};

bool firstRun = true;

// ============================================================
// SETUP
// ============================================================
void setup() {

  Serial.begin(115200);

  delay(500);

  Serial.println();
  Serial.println("================================");
  Serial.println("POND IQ GATEWAY STARTING");
  Serial.println("================================");

  // =========================================================
  // WIFI
  // =========================================================
  WiFi.begin(WIFI_SSID, WIFI_PASSWORD);

  Serial.print("Connecting WiFi");

  while (WiFi.status() != WL_CONNECTED) {

    delay(500);

    Serial.print(".");
  }

  Serial.println();

  Serial.print("WiFi Connected: ");

  Serial.println(WiFi.localIP());

  // =========================================================
  // TIME
  // =========================================================
  configTime(19800, 0, "pool.ntp.org");

  // =========================================================
  // FIREBASE
  // =========================================================
  config.database_url = FIREBASE_HOST;

  config.signer.tokens.legacy_token = FIREBASE_AUTH;

  Firebase.begin(&config, &auth);

  Firebase.reconnectWiFi(true);

  Serial.println("Firebase Initialized");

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

  LoRa.setSPIFrequency(1E6);

  Serial.println("Starting LoRa...");

  if (!LoRa.begin(433E6)) {

    Serial.println("LoRa FAILED");

    while (1) {

      delay(1000);
    }
  }

  // =========================================================
  // LORA SETTINGS
  // =========================================================
  LoRa.setSyncWord(0xF3);

  LoRa.setSpreadingFactor(7);

  LoRa.setSignalBandwidth(125E3);

  LoRa.setCodingRate4(5);

  LoRa.setTxPower(20);

  // =========================================================
  // ENTER RX MODE
  // =========================================================
  LoRa.receive();

  Serial.println("LoRa READY");

  // =========================================================
  // REGISTER POND
  // =========================================================
  registerPond();

  Serial.println("================================");
  Serial.println("Gateway Running");
  Serial.println("================================");
}

// ============================================================
// LOOP
// ============================================================
void loop() {

  Firebase.ready();

  unsigned long now = millis();

  // =========================================================
  // RECEIVE STATUS PACKETS
  // =========================================================
  if (now - lastReceive > RECEIVE_MS) {

    receivePackets();

    lastReceive = millis();
  }

  // =========================================================
  // CHECK FIREBASE COMMANDS
  // =========================================================
  if (now - lastCommand > COMMAND_MS) {

    checkCommands();

    lastCommand = millis();
  }

  // =========================================================
  // HEARTBEAT
  // =========================================================
  if (now - lastHeartbeat > HEARTBEAT_MS) {

    sendHeartbeat();

    lastHeartbeat = millis();
  }
}

// ============================================================
// REGISTER POND
// ============================================================
void registerPond() {

  String base = "/senders/" + String(POND_ID) + "/";

  Firebase.RTDB.setString(
    &fbdo,
    base + "info/name",
    POND_NAME
  );

  Firebase.RTDB.setString(
    &fbdo,
    base + "info/location",
    LOCATION_NAME
  );

  Firebase.RTDB.setString(
    &fbdo,
    base + "info/status",
    "online"
  );

  Firebase.RTDB.setString(
    &fbdo,
    base + "info/ip",
    WiFi.localIP().toString()
  );

  fbdo.clear(); // FIX: Clear buffer

  // =========================================================
  // RECEIVERS
  // =========================================================
  struct Device {
    const char* id;
    const char* name;
  };

  Device devs[] = {

    { "generator_001", "Generator" },
    { "aerator_001",   "Aerator"   },
    { "motor_001",     "Motor"     }
  };

  for (auto& d : devs) {

    String rb = base + "receivers/" + d.id + "/";

    Firebase.RTDB.setString(
      &fbdo,
      rb + "name",
      d.name
    );

    Firebase.RTDB.setString(
      &fbdo,
      rb + "status",
      "offline"
    );

    // Create default state only if not exists
    if (!Firebase.RTDB.getString(
          &fbdo,
          rb + "state"
        )) {

      Firebase.RTDB.setString(
        &fbdo,
        rb + "state",
        "OFF"
      );
    }
    fbdo.clear(); // FIX: Clear buffer
  }

  Serial.println("Pond Registered");
}

// ============================================================
// HEARTBEAT
// ============================================================
void sendHeartbeat() {

  double ts = (double)time(nullptr) * 1000.0;

  if (Firebase.RTDB.setDouble(
        &fbdo,
        "/senders/" + String(POND_ID) + "/info/lastSync",
        ts
      )) {

    Serial.println("Heartbeat OK");
  }

  else {

    Serial.print("Heartbeat FAIL: ");

    Serial.println(fbdo.errorReason());
  }
  
  fbdo.clear(); // FIX: Clear buffer
}

// ============================================================
// CHECK FIREBASE COMMANDS
// ============================================================
void checkCommands() {

  for (int i = 0; i < 3; i++) {

    String id = String(receivers[i]);

    String path =
      "/senders/" +
      String(POND_ID) +
      "/receivers/" +
      id +
      "/state";

    if (Firebase.RTDB.getString(
          &fbCmd,
          path
        )) {

      String raw = fbCmd.stringData();

      raw.trim();

      raw.replace("\"", "");

      raw.toUpperCase();

      bool wantON = (raw == "ON");

      Serial.printf(
        "[%s] Firebase state: %s\n",
        id.c_str(),
        raw.c_str()
      );

      if (wantON != lastStates[i] || firstRun) {

        lastStates[i] = wantON;

        sendLoRaCommand(
          id,
          wantON ? "ON" : "OFF"
        );
      }
    }

    else {

      Serial.printf(
        "[%s] Firebase read FAIL: %s\n",
        id.c_str(),
        fbCmd.errorReason().c_str()
      );
    }
    
    // FIX 1: Clear the data object buffer!
    // This prevents the Firebase socket from choking when making 
    // rapid synchronous requests in a for-loop.
    fbCmd.clear(); 
  }

  firstRun = false;
}

// ============================================================
// SEND LORA COMMAND
// ============================================================
void sendLoRaCommand(
  String id,
  String value
) {

  String packet =
    id +
    ":RELAY:" +
    value;

  Serial.println();
  Serial.println("========================");

  Serial.println("SENDING LORA COMMAND");

  Serial.println(packet);

  // Send 3 times for reliability
  for (int t = 0; t < 3; t++) {

    LoRa.beginPacket();

    LoRa.print(packet);

    // FIX 2: REMOVE 'true' from LoRa.endPacket(true)!
    // If you use 'true' it sends asynchronously, and then LoRa.receive() 
    // at the bottom immediately overrides it and aborts the transmission!
    // We want it to block until the transmission finishes completely.
    LoRa.endPacket();

    Serial.printf(
      "TX Attempt %d DONE\n",
      t + 1
    );

    delay(150);
  }

  // Return RX mode
  LoRa.receive();

  Serial.println("Back to RX mode");

  Serial.println("========================");
}

// ============================================================
// RECEIVE STATUS PACKETS
// ============================================================
void receivePackets() {

  int packetSize = LoRa.parsePacket();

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

  Serial.print("RSSI: ");

  Serial.println(LoRa.packetRssi());

  Serial.println("========================");

  // =========================================================
  // FORMAT:
  // generator_001|ON
  // =========================================================
  int p = incoming.indexOf('|');

  if (p == -1) {

    Serial.println("Bad packet");

    return;
  }

  String id = incoming.substring(0, p);

  String state = incoming.substring(p + 1);

  id.trim();

  state.trim();

  state.toUpperCase();

  String base =
    "/senders/" +
    String(POND_ID) +
    "/receivers/" +
    id;

  double ts =
    (double)time(nullptr) * 1000.0;

  // FIX 3: Combine all 4 separate requests into ONE JSON update!
  // Writing 4 strings individually locks up the ESP32 network stack 
  // for too long, making it miss incoming LoRa heartbeats.
  FirebaseJson json;
  json.set("state", state);
  json.set("status", "online");
  json.set("rssi", LoRa.packetRssi());
  json.set("lastSeen", ts);

  if (Firebase.RTDB.updateNode(&fbdo, base, &json)) {
    Serial.printf(
      "Firebase Updated: %s = %s\n",
      id.c_str(),
      state.c_str()
    );
  } else {
    Serial.printf(
      "Firebase Update FAIL: %s\n",
      fbdo.errorReason().c_str()
    );
  }
  
  fbdo.clear(); // Clear buffer

  // Return RX mode
  LoRa.receive();
}
