# CamAndGeo: Real-Time Mobile Video & Telemetry Streaming

CamAndGeo is a full-stack, real-time telemetry and video streaming solution. It consists of a cross-platform mobile application (built with Expo / React Native) that streams live camera frames and high-frequency GPS coordinate packets over MQTT, and a desktop-based Python receiver that displays the video feed with live-updating telemetry overlays.

This setup is ideal for vehicle tracking, remote telemetry observation, or DIY smart dashcams.

---

## System Architecture

```
┌────────────────────────┐                   ┌────────────────────────┐
│                        │                   │                        │
│   Expo Mobile App      │ ─── MQTT (WS) ──> │   Public MQTT Broker   │
│   (Camera + GPS)       │                   │   (broker.emqx.io)     │
│                        │                   │                        │
└────────────────────────┘                   └───────────┬────────────┘
                                                         │
                                                     MQTT (TCP)
                                                         │
                                                         ▼
                                             ┌────────────────────────┐
                                             │                        │
                                             │   Python Receiver      │
                                             │   (OpenCV Render)      │
                                             │                        │
                                             └────────────────────────┘
```

---

## Features

### 📱 Mobile Application (Expo / React Native)
* **Real-Time Video Streaming**: Seamlessly captures camera frames, base64 encodes them, and publishes them over WebSockets MQTT on `camera/stream`.
* **High-Precision GPS Tracking**: Configured with `BestForNavigation` accuracy and tight loop intervals (500ms) to log speed, heading, altitude, and coordinate precision directly to the broker.
* **Stealth Mode**: Toggleable mode allowing video capture without high-power display brightness or distraction.
* **Keep-Awake Integration**: Prevents the phone screen from sleeping during long-duration drives or capture sessions.

### 💻 Desktop Receiver (Python)
* **High-Performance Decoders**: Multithreaded receiver architecture decoding Base64 JPEG frames in real-time.
* **Interactive OpenCV Overlay**: Real-time rendering window displaying current connection frames, telemetry metrics, current FPS, and vehicle speed (automatically converted to km/h).
* **Graceful Fallbacks**: Renders a waiting placeholder screen when the stream is inactive or disconnected.

---

## Repository Structure

```
CamAndGeo/
├── App.js                 # Main Expo Application and MQTT event loops
├── app.json               # Expo configurations
├── assets/                # App icons and resources
├── index.js               # App entrypoint
├── package.json           # Node dependencies
├── polyfills.js           # JavaScript environment polyfills
└── receiver.py            # Python OpenCV visualization client
```

---

## Getting Started

### 1. Running the Mobile App

Ensure you have **Node.js** and **Expo Go** installed on your mobile device.

1. Navigate to the project directory:
   ```bash
   cd CamAndGeo
   ```
2. Install npm packages:
   ```bash
   npm install
   ```
3. Start the Expo server:
   ```bash
   npm run start
   ```
4. Scan the QR code using your phone's camera (iOS) or the Expo Go app (Android).
5. Input your MQTT WebSocket Broker URL (defaults to `ws://broker.emqx.io:8083/mqtt`) and tap **Connect**. Once connected, tap **Start Stream** to begin broadcasting.

---

## 2. Running the Python Receiver

Ensure you have Python 3.8+ installed on your desktop.

1. Navigate to the project directory:
   ```bash
   cd CamAndGeo
   ```
2. Install required packages:
   ```bash
   pip install opencv-python numpy paho-mqtt
   ```
3. Run the receiver client:
   ```bash
   python receiver.py
   ```
4. The receiver will open a window named **"CamAndGeo Live Feed"** and display the raw streams along with current speed and FPS telemetry. Press `q` to quit the rendering window.
