import './polyfills';
import React, { useState, useEffect, useRef } from 'react';
import { StyleSheet, Text, View, TouchableOpacity, Dimensions, TextInput, Button, Alert } from 'react-native';
import { CameraView, useCameraPermissions } from 'expo-camera';
import * as Location from 'expo-location';
import { useKeepAwake } from 'expo-keep-awake';
import mqtt from 'mqtt';
import * as ImageManipulator from 'expo-image-manipulator';

export default function App() {
  useKeepAwake(); // Keep screen on

  const [permission, requestPermission] = useCameraPermissions();
  const [locationPermission, requestLocationPermission] = Location.useForegroundPermissions();

  const [cameraRef, setCameraRef] = useState(null);
  const [isStealth, setIsStealth] = useState(false);
  const [mqttClient, setMqttClient] = useState(null);
  const [isConnected, setIsConnected] = useState(false);
  const [brokerUrl, setBrokerUrl] = useState('ws://broker.emqx.io:8083/mqtt'); // Default public broker
  const [statusLog, setStatusLog] = useState('Idle');
  const [isStreaming, setIsStreaming] = useState(false);

  // Refs for loop management
  const streamingInterval = useRef(null);
  const locationSubscription = useRef(null);

  useEffect(() => {
    (async () => {
      if (!permission?.granted) await requestPermission();
      if (!locationPermission?.granted) await requestLocationPermission();
    })();
  }, []);

  const connectToBroker = () => {
    setStatusLog('Connecting to MQTT...');
    try {
      const client = mqtt.connect(brokerUrl);

      client.on('connect', () => {
        setIsConnected(true);
        setStatusLog('Connected to Broker');
        setMqttClient(client);
      });

      client.on('error', (err) => {
        setStatusLog(`MQTT Error: ${err.message}`);
        setIsConnected(false);
      });

      client.on('offline', () => {
        setIsConnected(false);
        setStatusLog('MQTT Offline');
      })

    } catch (error) {
      setStatusLog(`Connection Error: ${error.message}`);
    }
  };

  const isStreamingRef = useRef(false);

  const startStreaming = async () => {
    if (!mqttClient || !isConnected) {
      Alert.alert("Error", "Connect to MQTT broker first.");
      return;
    }
    if (!cameraRef) return;

    setIsStreaming(true);
    isStreamingRef.current = true;
    setStatusLog('Starting Stream...');

    // 1. Location Updates - OPTIMIZED FOR MOVING VEHICLE
    locationSubscription.current = await Location.watchPositionAsync(
      {
        accuracy: Location.Accuracy.BestForNavigation, // Best for moving vehicles
        timeInterval: 500, // Update every 500ms for smooth tracking
        distanceInterval: 0 // No distance threshold - capture all movement
      },
      (location) => {
        const payload = JSON.stringify({
          lat: location.coords.latitude,
          lon: location.coords.longitude,
          speed: location.coords.speed || 0,
          heading: location.coords.heading || 0, // Direction of travel
          altitude: location.coords.altitude || 0,
          accuracy: location.coords.accuracy || 0,
          timestamp: location.timestamp
        });
        mqttClient.publish('gps/location', payload);
      }
    );

    // 2. MAXIMUM SMOOTHNESS - Ultra optimized
    let frameCounter = 0;
    const TARGET_FPS = 15; // Lower FPS = more consistent
    const FRAME_INTERVAL = 1000 / TARGET_FPS;

    const streamLoop = async () => {
      if (!isStreamingRef.current || !cameraRef) return;

      try {
        const photo = await cameraRef.takePictureAsync({
          quality: 0.2,
          base64: false, // Changed to false to allow manipulation
          shutterSound: false,
          imageType: 'jpg',
          skipProcessing: true,
        });

        if (photo.uri && isStreamingRef.current) {
          ImageManipulator.manipulateAsync(
            photo.uri,
            [{ resize: { width: 480 } }], // Resize to stay within MQTT limits
            { compress: 0.3, format: ImageManipulator.SaveFormat.JPEG, base64: true }
          ).then(result => {
            if (result.base64 && isStreamingRef.current && mqttClient) {
              frameCounter++;
              mqttClient.publish('camera/stream', result.base64, { qos: 0, retain: false });
              if (frameCounter % 30 === 0) console.log(`Sent ${frameCounter} frames`);
            }
          }).catch(e => console.log("Processing Error:", e.message));
        }
      } catch (e) {
        console.log("Capture Error:", e.message);
      }

      if (isStreamingRef.current) {
        setTimeout(streamLoop, FRAME_INTERVAL);
      }
    };

    // Start the loop
    streamLoop();
  };

  const stopStreaming = () => {
    setIsStreaming(false);
    isStreamingRef.current = false;
    setStatusLog('Streaming Stopped');

    if (streamingInterval.current) {
      clearInterval(streamingInterval.current);
      streamingInterval.current = null;
    }

    if (locationSubscription.current) {
      locationSubscription.current.remove();
      locationSubscription.current = null;
    }
  };

  const toggleStealth = () => {
    setIsStealth(!isStealth);
  };

  // Auto-Start Logic
  useEffect(() => {
    if (permission?.granted && locationPermission?.granted) {
      if (!isConnected) {
        connectToBroker(); // Auto-connect
      }
    }
  }, [permission, locationPermission]); // Retry when permissions granted

  // Auto-stream when connected
  useEffect(() => {
    if (isConnected && !isStreaming) {
      startStreaming();
    }
  }, [isConnected]);

  if (!permission || !locationPermission) {
    return <View style={styles.container} />;
  }

  if (!permission.granted || !locationPermission.granted) {
    return (
      <View style={styles.container}>
        <Text style={{ textAlign: 'center', color: 'white' }}>Requesting permissions...</Text>
        <Button onPress={requestPermission} title="Click if not auto-granted" />
      </View>
    );
  }

  return (
    <View style={styles.container}>
      {/* Camera Layer - Must be present but can be covered */}
      <CameraView
        style={StyleSheet.absoluteFill}
        facing="back"
        mode="picture"
        ref={(ref) => setCameraRef(ref)}
        onMountError={(e) => console.log("Camera Error", e)}
      />

      {/* Stealth Overlay - Default to Black */}
      <TouchableOpacity
        style={styles.stealthOverlay}
        activeOpacity={1}
        onPress={() => {
          // Optional: temporary toggle to check status if needed
          // or just keep it simple: always black
          console.log("Stealth Mode Active. Streaming: " + isStreaming);
        }}
      >
        <View style={{ flex: 1, backgroundColor: 'black', justifyContent: 'center', alignItems: 'center' }}>
          {/* Minimal Status Indicator (Tiny dot) */}
          <View style={{
            width: 10,
            height: 10,
            borderRadius: 5,
            backgroundColor: isStreaming ? 'green' : 'red',
            opacity: 0.2 // Very dim
          }} />
        </View>
      </TouchableOpacity>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#000',
  },
  stealthOverlay: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'black',
    zIndex: 999,
  }
});
