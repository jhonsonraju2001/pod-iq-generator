// ============================================================
// POND IQ — RECEIVER NODE (MODIFIED & FIXED)
// ESP32 + SX1278 + RELAY
// ============================================================

#include <SPI.h>
#include <LoRa.h>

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
// DEVICE ID — change per receiver node
// ============================================================
String deviceId = "generator_001";

// ============================================================
// RELAY PIN
// Most relay modules: LOW = ON, HIGH = OFF
// If your relay is the opposite, swap the two lines below
// ============================================================
#define RELAY_PIN 27
#define RELAY_ON  LOW   // active-low relay
#define RELAY_OFF HIGH

bool relayState = false;

// ============================================================
// TIMERS
// ============================================================
unsigned long lastHeartbeat = 0;
unsigned long lastReceive   = 0;

#define HEARTBEAT_MS 5000
#define RECEIVE_MS    100

// ============================================================
// SETUP
// ============================================================
void setup() {

  Serial.begin(115200);
  delay(500);

  Serial.println();
  Serial.println("========================");
  Serial.println("POND IQ RECEIVER");
  Serial.print("Device ID: ");
  Serial.println(deviceId);
  Serial.println("========================");

  // ----------------------------------------------------------
  // RELAY — start OFF
  // ----------------------------------------------------------
  pinMode(RELAY_PIN, OUTPUT);
  digitalWrite(RELAY_PIN, RELAY_OFF);
  relayState = false;
  Serial.println("Relay initialized: OFF");

  // ----------------------------------------------------------
  // SPI + LORA
  // ----------------------------------------------------------
  SPI.begin(LORA_SCK, LORA_MISO, LORA_MOSI, LORA_SS);

  // Hard reset
  pinMode(LORA_RST, OUTPUT);
  digitalWrite(LORA_RST, LOW);
  delay(20);
  digitalWrite(LORA_RST, HIGH);
  delay(20);

  LoRa.setPins(LORA_SS, LORA_RST, LORA_DIO0);
  LoRa.setSPIFrequency(1E6);

  Serial.println("Starting LoRa...");

  if (!LoRa.begin(433E6)) {
    Serial.println("LoRa FAILED — check wiring");
    while (1) { delay(1000); }
  }

  // Must match sender exactly
  LoRa.setSyncWord(0xF3);
  LoRa.setSpreadingFactor(7);
  LoRa.setSignalBandwidth(125E3);
  LoRa.setCodingRate4(5);

  // FIX: Explicitly enter RX mode after init
  LoRa.receive();

  Serial.println("LoRa READY — in RX mode");

  // Send initial status so gateway knows we're online
  delay(200);
  sendStatus();
}

// ============================================================
// LOOP
// ============================================================
void loop() {

  unsigned long now = millis();

  // ----------------------------------------------------------
  // RECEIVE COMMANDS (highest priority)
  // ----------------------------------------------------------
  if (now - lastReceive > RECEIVE_MS) {
    receiveCommands();
    lastReceive = millis();
  }

  // ----------------------------------------------------------
  // HEARTBEAT — tell gateway we're alive
  // ----------------------------------------------------------
  if (now - lastHeartbeat > HEARTBEAT_MS) {
    sendStatus();
    lastHeartbeat = millis();
  }
}

// ============================================================
// RECEIVE & PROCESS COMMANDS
// ============================================================
void receiveCommands() {

  int packetSize = LoRa.parsePacket();
  if (!packetSize) return;

  String incoming = "";
  while (LoRa.available()) {
    incoming += (char)LoRa.read();
  }
  incoming.trim();

  Serial.println("========================");
  Serial.print("COMMAND RECEIVED: ");
  Serial.println(incoming);
  Serial.printf("RSSI: %d dBm\n", LoRa.packetRssi());
  Serial.println("========================");

  processCommand(incoming);
  
  // FIX 1: ALWAYS RETURN TO RX MODE!
  // If the packet was meant for a different device, processCommand() 
  // returns early. If we don't call LoRa.receive() here, the radio stays 
  // in Standby mode forever and goes completely deaf!
  LoRa.receive();
}

// ============================================================
// PROCESS COMMAND
// Expected format: "device_id:RELAY:ON" or "device_id:RELAY:OFF"
// ============================================================
void processCommand(String cmd) {

  int p1 = cmd.indexOf(':');
  int p2 = cmd.indexOf(':', p1 + 1);

  if (p1 == -1 || p2 == -1) {
    Serial.println("Bad command format — ignoring");
    return;
  }

  String targetId = cmd.substring(0, p1);
  targetId.trim();

  // Ignore packets not meant for this device
  if (targetId != deviceId) {
    Serial.printf("Not for me (target: %s, me: %s)\n",
                  targetId.c_str(), deviceId.c_str());
    return;
  }

  String value = cmd.substring(p2 + 1);
  value.trim();
  value.toUpperCase();

  Serial.print("Command value: ");
  Serial.println(value);

  // ----------------------------------------------------------
  // TURN ON
  // ----------------------------------------------------------
  if (value == "ON") {

    relayState = true;
    digitalWrite(RELAY_PIN, RELAY_ON);
    Serial.println(">>> RELAY ON <<<");
    delay(50); // small settle time
    sendStatus();
  }

  // ----------------------------------------------------------
  // TURN OFF
  // ----------------------------------------------------------
  else if (value == "OFF") {

    relayState = false;
    digitalWrite(RELAY_PIN, RELAY_OFF);
    Serial.println(">>> RELAY OFF <<<");
    delay(50);
    sendStatus();
  }

  else {
    Serial.print("Unknown command value: ");
    Serial.println(value);
  }
}

// ============================================================
// SEND STATUS BACK TO GATEWAY
// ============================================================
void sendStatus() {

  String packet = deviceId + "|" + (relayState ? "ON" : "OFF");

  LoRa.beginPacket();
  LoRa.print(packet);
  
  // FIX 2: REMOVE THE 'true' ARGUMENT!
  // LoRa.endPacket(true) causes an asynchronous background transmission. 
  // If you call LoRa.receive() immediately after, it aborts the transmission!
  // Removing 'true' makes it block until the heartbeat is fully sent.
  LoRa.endPacket(); 

  // Return to RX mode after TX
  LoRa.receive();

  Serial.println("========================");
  Serial.print("STATUS SENT: ");
  Serial.println(packet);
  Serial.println("========================");
}
