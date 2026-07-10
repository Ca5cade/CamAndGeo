
import cv2
import base64
import numpy as np
import paho.mqtt.client as mqtt
import json
import threading
import time

# MQTT Configuration
BROKER = "broker.emqx.io"
PORT = 1883
TOPIC_CAMERA = "camera/stream"
TOPIC_LOCATION = "gps/location"

# Global Variables
current_frame = None
current_location = {"lat": 0.0, "lon": 0.0, "speed": 0.0}
is_running = True
frame_counter = 0

def on_connect(client, userdata, flags, rc):
    if rc == 0:
        print("Connected to MQTT Broker!")
        client.subscribe([(TOPIC_CAMERA, 0), (TOPIC_LOCATION, 0)])
    else:
        print(f"Failed to connect, return code {rc}")

def on_message(client, userdata, msg):
    global current_frame, current_location, frame_counter
    
    try:
        if msg.topic == TOPIC_CAMERA:
            # Direct decode - no chunking
            img_data = base64.b64decode(msg.payload)
            nparr = np.frombuffer(img_data, np.uint8)
            img = cv2.imdecode(nparr, cv2.IMREAD_COLOR)
            
            if img is not None:
                current_frame = img
                frame_counter += 1
                if frame_counter % 30 == 0:
                    print(f"Received {frame_counter} frames. Last size: {len(msg.payload)} bytes")

        elif msg.topic == TOPIC_LOCATION:
            data = json.loads(msg.payload.decode())
            current_location = data

    except Exception as e:
        print(f"Callback Error: {e}")

def mqtt_thread():
    client = mqtt.Client()
    client.on_connect = on_connect
    client.on_message = on_message

    print(f"Connecting to {BROKER}...")
    try:
        client.connect(BROKER, PORT, 60)
        client.loop_start()
        while is_running:
            time.sleep(0.1)
        client.loop_stop()
        client.disconnect()
    except Exception as e:
        print(f"MQTT Connection Error: {e}")

def main():
    global is_running, frame_counter
    
    # Start MQTT in a separate thread
    threading.Thread(target=mqtt_thread, daemon=True).start()

    print("Receiver started. Waiting for stream...")
    print("Press 'q' to quit.")
    
    last_frame_count = 0
    last_time = time.time()

    # Create window immediately
    cv2.namedWindow("CamAndGeo Live Feed", cv2.WINDOW_NORMAL)

    while True:
        current_time = time.time()
        
        # Display frames or placeholder
        if current_frame is not None:
            display_frame = current_frame.copy()
        else:
            # Placeholder black frame
            display_frame = np.zeros((480, 640, 3), dtype=np.uint8)
            cv2.putText(display_frame, "Waiting for stream...", (150, 240), 
                        cv2.FONT_HERSHEY_SIMPLEX, 1, (0, 0, 255), 2)

        # Minimal overlay for speed
        speed_kmh = (current_location.get('speed', 0) * 3.6) if current_location.get('speed') else 0
        
        # Calculate FPS
        elapsed = current_time - last_time
        if elapsed >= 1.0:
            fps = (frame_counter - last_frame_count) / elapsed
            last_frame_count = frame_counter
            last_time = current_time
        else:
            fps = 0
        
        # Minimal text
        cv2.putText(display_frame, f"FPS: {fps:.0f} | {speed_kmh:.0f} km/h", 
                   (10, 30), cv2.FONT_HERSHEY_SIMPLEX, 0.7, (0, 255, 0), 2)

        cv2.imshow("CamAndGeo Live Feed", display_frame)

        # Minimal delay for responsiveness
        if cv2.waitKey(1) & 0xFF == ord('q'):
            is_running = False
            break
            
    cv2.destroyAllWindows()

if __name__ == "__main__":
    main()
