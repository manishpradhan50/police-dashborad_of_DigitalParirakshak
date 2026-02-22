import React, { useEffect, useRef, useState } from "react";
import { db } from "./firebase";
import {
  collection,
  onSnapshot,
  query,
  where,
} from "firebase/firestore";

import {
  MapContainer,
  TileLayer,
  Marker,
  Popup,
  Polyline,
  useMap,
} from "react-leaflet";

import L from "leaflet";
import "leaflet/dist/leaflet.css";

/* ================= FIX LEAFLET ICON ================= */
delete L.Icon.Default.prototype._getIconUrl;
L.Icon.Default.mergeOptions({
  iconRetinaUrl:
    "https://unpkg.com/leaflet@1.7.1/dist/images/marker-icon-2x.png",
  iconUrl:
    "https://unpkg.com/leaflet@1.7.1/dist/images/marker-icon.png",
  shadowUrl:
    "https://unpkg.com/leaflet@1.7.1/dist/images/marker-shadow.png",
});

/* ================= AUTO FIT ROUTE ================= */
function FitBounds({ route }) {
  const map = useMap();

  useEffect(() => {
    if (route && route.length > 0) {
      const bounds = L.latLngBounds(route);
      map.fitBounds(bounds, { padding: [50, 50] });
    }
  }, [route, map]);

  return null;
}

function App() {
  const [alerts, setAlerts] = useState([]);
  const [incomingAlert, setIncomingAlert] = useState(null);
  const [policeLocation, setPoliceLocation] = useState(null);
  const [routeCoordinates, setRouteCoordinates] = useState([]);
  const [showModal, setShowModal] = useState(false);

  const previousAlertCount = useRef(0);
  const audioRef = useRef(null);

  /* ================= POLICE GPS ================= */
  useEffect(() => {
    const watchId = navigator.geolocation.watchPosition(
      (position) => {
        setPoliceLocation([
          position.coords.latitude,
          position.coords.longitude,
        ]);
      },
      (error) => console.log(error),
      { enableHighAccuracy: true }
    );

    return () => navigator.geolocation.clearWatch(watchId);
  }, []);

  /* ================= FIRESTORE LISTENER ================= */
  useEffect(() => {
    const q = query(
      collection(db, "sos_alerts"),
      where("status", "==", "ACTIVE")
    );

    const unsubscribe = onSnapshot(q, (snapshot) => {
      const newAlerts = snapshot.docs.map((doc) => ({
        id: doc.id,
        ...doc.data(),
      }));

      // Detect NEW alert safely
      if (newAlerts.length > previousAlertCount.current) {
        const latestAlert = newAlerts[newAlerts.length - 1];
        setIncomingAlert(latestAlert);

        if (audioRef.current) {
          audioRef.current.currentTime = 0;
          audioRef.current.play().catch(() => {});
        }
      }

      previousAlertCount.current = newAlerts.length;
      setAlerts(newAlerts);
    });

    return () => unsubscribe();
  }, []);

  /* ================= ROUTE FETCH ================= */
  const fetchRoute = async (police, victim) => {
    try {
      const response = await fetch(
        `https://router.project-osrm.org/route/v1/driving/${police[1]},${police[0]};${victim[1]},${victim[0]}?overview=full&geometries=geojson`
      );

      const data = await response.json();

      if (data.routes && data.routes.length > 0) {
        const coords = data.routes[0].geometry.coordinates.map(
          (coord) => [coord[1], coord[0]]
        );

        setRouteCoordinates(coords);
      }
    } catch (error) {
      console.log("Routing error:", error);
    }
  };

  return (
    <div style={styles.appContainer}>
      {/* NAVBAR */}
      <div style={styles.navbar}>
        <div style={styles.logo}>🚔 Police Control Center</div>
        <div>
          Active Alerts:{" "}
          <span style={styles.alertCount}>{alerts.length}</span>
        </div>
      </div>

      <div style={styles.layout}>
        {/* SIDEBAR */}
        <div style={styles.sidebar}>
          <h3>Emergency Alerts</h3>

          {alerts.length === 0 && (
            <p style={{ color: "#94a3b8" }}>No active alerts</p>
          )}

          {alerts.map((alertItem) => {
            const lat = Number(alertItem.latitude);
            const lng = Number(alertItem.longitude);

            return (
              <div key={alertItem.id} style={styles.alertCard}>
                <div style={{ color: "#ef4444", fontWeight: "bold" }}>
                  🚨 SOS ALERT
                </div>

                <p>
                  <strong>Alert ID:</strong> {alertItem.id}
                </p>

                <p>
                  <strong>Lat:</strong> {lat}
                  <br />
                  <strong>Lng:</strong> {lng}
                </p>

                <button
                  style={styles.trackButton}
                  onClick={() => {
                    if (!policeLocation) {
                      setShowModal(true);
                      return;
                    }
                    fetchRoute(policeLocation, [lat, lng]);
                  }}
                >
                  🗺 Track on Dashboard
                </button>

                <a
                  href={`https://www.google.com/maps/dir/?api=1&destination=${lat},${lng}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  style={styles.googleButton}
                >
                  📍 Open in Google Maps
                </a>
              </div>
            );
          })}
        </div>

        {/* MAP */}
        <div style={styles.mapContainer}>
          <MapContainer
            center={[20.5937, 78.9629]}
            zoom={5}
            style={{ height: "100%", width: "100%" }}
          >
            <TileLayer
              attribution="© OpenStreetMap contributors"
              url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
            />

            {alerts.map((alertItem) => (
              <Marker
                key={alertItem.id}
                position={[
                  Number(alertItem.latitude),
                  Number(alertItem.longitude),
                ]}
              >
                <Popup>
                  <strong>Alert ID:</strong> {alertItem.id}
                </Popup>
              </Marker>
            ))}

            {policeLocation && (
              <Marker position={policeLocation}>
                <Popup>🚔 Police Location</Popup>
              </Marker>
            )}

            {routeCoordinates.length > 0 && (
              <>
                <Polyline
                  positions={routeCoordinates}
                  pathOptions={{ color: "red", weight: 6 }}
                />
                <FitBounds route={routeCoordinates} />
              </>
            )}
          </MapContainer>
        </div>
      </div>

      {/* GPS NOT READY MODAL */}
      {showModal && (
        <div style={styles.modalOverlay}>
          <div style={styles.modalBox}>
            <h3>Location Not Ready</h3>
            <p>Police GPS location not available yet.</p>
            <button
              style={styles.modalButton}
              onClick={() => setShowModal(false)}
            >
              Close
            </button>
          </div>
        </div>
      )}

      {/* 🚨 NEW ALERT POPUP */}
      {incomingAlert && (
        <div style={styles.alertOverlay}>
          <div style={styles.alertPopup}>
            <h2>🚨 NEW SOS ALERT!</h2>
            <p>
              <strong>Alert ID:</strong> {incomingAlert.id}
            </p>
            <p>
              Location: {incomingAlert.latitude},{" "}
              {incomingAlert.longitude}
            </p>

            <button
              style={styles.acceptButton}
              onClick={() => {
                setIncomingAlert(null);
                if (audioRef.current) {
                  audioRef.current.pause();
                }
              }}
            >
              Acknowledge
            </button>
          </div>
        </div>
      )}

      <audio
        ref={audioRef}
        src="https://actions.google.com/sounds/v1/alarms/alarm_clock.ogg"
        preload="auto"
      />
    </div>
  );
}

/* ================= STYLES ================= */
const styles = {
  appContainer: {
    height: "100vh",
    display: "flex",
    flexDirection: "column",
    background: "#0f172a",
    color: "white",
  },
  navbar: {
    height: "60px",
    background: "#1e293b",
    display: "flex",
    justifyContent: "space-between",
    alignItems: "center",
    padding: "0 25px",
  },
  logo: { fontWeight: "600" },
  alertCount: { color: "#ef4444", fontWeight: "bold" },
  layout: { display: "flex", flex: 1 },
  sidebar: {
    width: "320px",
    background: "#0f172a",
    padding: "20px",
    overflowY: "auto",
  },
  alertCard: {
    background: "#1e293b",
    padding: "15px",
    borderRadius: "10px",
    marginBottom: "15px",
  },
  trackButton: {
    width: "100%",
    padding: "10px",
    borderRadius: "6px",
    border: "none",
    background: "#ef4444",
    color: "white",
    cursor: "pointer",
    marginTop: "10px",
  },
  googleButton: {
    display: "block",
    textAlign: "center",
    marginTop: "10px",
    padding: "10px",
    borderRadius: "6px",
    background: "#22c55e",
    color: "white",
    textDecoration: "none",
  },
  mapContainer: { flex: 1 },
  modalOverlay: {
    position: "fixed",
    inset: 0,
    background: "rgba(0,0,0,0.6)",
    display: "flex",
    justifyContent: "center",
    alignItems: "center",
  },
  modalBox: {
    background: "#1e293b",
    padding: "25px",
    borderRadius: "10px",
    textAlign: "center",
  },
  modalButton: {
    marginTop: "15px",
    padding: "8px 14px",
    borderRadius: "6px",
    border: "none",
    background: "#ef4444",
    color: "white",
    cursor: "pointer",
  },
  alertOverlay: {
    position: "fixed",
    inset: 0,
    background: "rgba(0,0,0,0.85)",
    display: "flex",
    justifyContent: "center",
    alignItems: "center",
    zIndex: 9999,
  },
  alertPopup: {
    background: "#1e293b",
    padding: "40px",
    borderRadius: "20px",
    textAlign: "center",
  },
  acceptButton: {
    marginTop: "20px",
    padding: "12px 20px",
    borderRadius: "8px",
    border: "none",
    background: "#ef4444",
    color: "white",
    fontWeight: "bold",
    cursor: "pointer",
  },
};

export default App;