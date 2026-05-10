const fs = require('fs');
const path = require('path');

const sampleRate = 44100;
const duration = 5; // seconds
const numSamples = sampleRate * duration;
const buffer = Buffer.alloc(44 + numSamples * 2);

// WAV Header
buffer.write('RIFF', 0);
buffer.writeUInt32LE(36 + numSamples * 2, 4);
buffer.write('WAVE', 8);
buffer.write('fmt ', 12);
buffer.writeUInt32LE(16, 16);
buffer.writeUInt16LE(1, 20);
buffer.writeUInt16LE(1, 22);
buffer.writeUInt32LE(sampleRate, 24);
buffer.writeUInt32LE(sampleRate * 2, 28);
buffer.writeUInt16LE(2, 32);
buffer.writeUInt16LE(16, 34);
buffer.write('data', 36);
buffer.writeUInt32LE(numSamples * 2, 40);

// Siren Sound (sweep between 400 and 800Hz)
for (let i = 0; i < numSamples; i++) {
  const time = i / sampleRate;
  const freq = 600 + 200 * Math.sin(2 * Math.PI * 2 * time);
  const sample = Math.round(32767 * Math.sin(2 * Math.PI * freq * time));
  buffer.writeInt16LE(sample, 44 + i * 2);
}

// Beep Sound (1000Hz)
const beepBuffer = Buffer.alloc(44 + sampleRate * 1 * 2);
beepBuffer.write('RIFF', 0);
beepBuffer.writeUInt32LE(36 + sampleRate * 1 * 2, 4);
beepBuffer.write('WAVE', 8);
beepBuffer.write('fmt ', 12);
beepBuffer.writeUInt32LE(16, 16);
beepBuffer.writeUInt16LE(1, 20);
beepBuffer.writeUInt16LE(1, 22);
beepBuffer.writeUInt32LE(sampleRate, 24);
beepBuffer.writeUInt32LE(sampleRate * 2, 28);
beepBuffer.writeUInt16LE(2, 32);
beepBuffer.writeUInt16LE(16, 34);
beepBuffer.write('data', 36);
beepBuffer.writeUInt32LE(sampleRate * 1 * 2, 40);

for (let i = 0; i < sampleRate * 1; i++) {
  const time = i / sampleRate;
  const sample = Math.round(32767 * Math.sin(2 * Math.PI * 1000 * time));
  beepBuffer.writeInt16LE(sample, 44 + i * 2);
}

const rawDir = path.join(__dirname, 'android', 'app', 'src', 'main', 'res', 'raw');
const publicDir = path.join(__dirname, 'public');

if (!fs.existsSync(rawDir)) fs.mkdirSync(rawDir, { recursive: true });
if (!fs.existsSync(publicDir)) fs.mkdirSync(publicDir, { recursive: true });

fs.writeFileSync(path.join(rawDir, 'power_alarm.wav'), buffer);
fs.writeFileSync(path.join(publicDir, 'power_alarm.wav'), buffer);
fs.writeFileSync(path.join(publicDir, 'device_alarm.wav'), beepBuffer);
fs.writeFileSync(path.join(publicDir, 'warning_beep.wav'), beepBuffer);

console.log("Audio files successfully generated and placed in public/ and android/ raw/ directories!");
