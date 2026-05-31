// ============================================================
// POND IQ — RECEIVER NODE (PRODUCTION 24/7)
// ESP32 + SX1278 + RELAY
// ============================================================

#include <SPI.h>
#include <LoRa.h>

// ============================================================
// DEVICE CONFIG
// ============================================================
String deviceId = "generator_001"; // Change per node

#define RELAY_PIN   27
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
#define LORA_DIO0   2

#define LORA_FREQ           433E6
#define LORA_SYNC_WORD      0xF3
#define LORA_TX_POWER       20
#define LORA_SF             7
#define LORA_BANDWIDTH      125E3
#define LORA_CODING_RATE    5

// ============================================================
// STATE & TIMERS
// ============================================================
bool relayState = false;
unsigned long lastHeartbeat = 0;
unsigned long lastReceiveCheck = 0;

#define HEARTBEAT_INTERVAL_MS 5000 // Send heartbeat every 5s

// ============================================================
// SETUP
// ============================================================
void setup() {
  Serial.begin(115200);
  delay(500);

  Serial.println("\n================================");
  Serial.println("POND IQ RECEIVER NODE - STARTING");
  Serial.println("DEVICE ID: " + deviceId);
  Serial.println("================================\n");

  // Init Relay
  pinMode(RELAY_PIN, OUTPUT);
  digitalWrite(RELAY_PIN, RELAY_OFF);
  relayState = false;
  Serial.println("Relay Initialized: OFF");

  // Init LoRa SPI
  SPI.begin(LORA_SCK, LORA_MISO, LORA_MOSI, LORA_SS);

  // Hard Reset LoRa Module
  pinMode(LORA_RST, OUTPUT);
  digitalWrite(LORA_RST, LOW);
  delay(20);
  digitalWrite(LORA_RST, HIGH);
  delay(50);

  // Init LoRa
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

  // Send Initial State
  delay(100);
  sendHeartbeat();
  Serial.println("SYSTEM RUNNING");
}

// ============================================================
// MAIN LOOP (NON-BLOCKING)
// ============================================================
void loop() {
  unsigned long now = millis();

  // 1. RECEIVE LORA COMMANDS (Priority 1)
  if (now - lastReceiveCheck > 50) {
    receiveCommands();
    lastReceiveCheck = now;
  }

  // 2. TIMED HEARTBEAT (Priority 2)
  if (now - lastHeartbeat > HEARTBEAT_INTERVAL_MS) {
    sendHeartbeat();
    lastHeartbeat = now;
  }
}

// ============================================================
// RECEIVE & PROCESS LORA COMMANDS
// ============================================================
void receiveCommands() {
  int packetSize = LoRa.parsePacket();
  if (!packetSize) return; // No packet

  String incoming = "";
  while (LoRa.available()) {
    incoming += (char)LoRa.read();
  }
  incoming.trim();

  Serial.println("\n[LoRa RX] " + incoming + " | RSSI: " + String(LoRa.packetRssi()));

  // Process Command. Format: "generator_001:RELAY:ON"
  int firstColon = incoming.indexOf(':');
  int secondColon = incoming.indexOf(':', firstColon + 1);

  if (firstColon != -1 && secondColon != -1) {
    String targetId = incoming.substring(0, firstColon);
    
    // Only process if it matches our device ID
    if (targetId == deviceId) {
      String value = incoming.substring(secondColon + 1);
      value.trim();
      value.toUpperCase();

      if (value == "ON") {
        relayState = true;
        digitalWrite(RELAY_PIN, RELAY_ON);
        Serial.println(">>> RELAY TURNED ON <<<");
        delay(50); // Small settle time for physical relay bounce
        
        // Instant feedback
        sendHeartbeat();
      } 
      else if (value == "OFF") {
        relayState = false;
        digitalWrite(RELAY_PIN, RELAY_OFF);
        Serial.println(">>> RELAY TURNED OFF <<<");
        delay(50);
        
        // Instant feedback
        sendHeartbeat();
      }
    } else {
      Serial.println("Ignored. Target: " + targetId);
    }
  }

  // EXTREMELY CRITICAL: ALWAYS return to RX mode!
  LoRa.receive();
}

// ============================================================
// SEND STATUS HEARTBEAT
// ============================================================
void sendHeartbeat() {
  String stateStr = relayState ? "ON" : "OFF";
  String packet = deviceId + "|" + stateStr;

  Serial.println("[LoRa TX] Sending Heartbeat: " + packet);

  LoRa.beginPacket();
  LoRa.print(packet);
  
  // CRITICAL FIX: Ensure 'true' is NOT passed here so it blocks synchronously
  LoRa.endPacket();

  // EXTREMELY CRITICAL: Return to RX mode
  LoRa.receive();
}
