import React, { useEffect, useState } from "react";
import {
  View,
  StyleSheet,
  ActivityIndicator,
  Alert,
  Text,
  Image,
  Modal,
  Pressable,
  ScrollView,
} from "react-native";
import { getEvents } from "../api/api";

interface Event {
  id: number;
  name: string;
  description: string;
  coordinates: string;
  img_link?: string;
}

export default function MapScreen() {
  const [events, setEvents] = useState<Event[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedEvent, setSelectedEvent] = useState<Event | null>(null);
  const [modalVisible, setModalVisible] = useState(false);

  const fetchEvents = async () => {
    try {
      setLoading(true);
      const data = await getEvents();
      setEvents(Array.isArray(data?.events) ? data.events : []);
    } catch (error: any) {
      console.error("Failed to load events:", error?.message || error);
      Alert.alert("Error", "Failed to load events.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchEvents();
  }, []);

  const openModal = (event: Event) => {
    setSelectedEvent(event);
    setModalVisible(true);
  };

  return (
    <View style={styles.container}>
      {loading ? (
        <ActivityIndicator size="large" color="#4A148C" />
      ) : (
        <>
          <Text style={styles.title}>Events</Text>
          <ScrollView contentContainerStyle={styles.list}>
            {events.map((event) => (
              <Pressable key={event.id} style={styles.card} onPress={() => openModal(event)}>
                <Text style={styles.cardTitle}>{event.name}</Text>
                <Text style={styles.cardCoords}>{event.coordinates}</Text>
              </Pressable>
            ))}
          </ScrollView>

          <Modal
            animationType="slide"
            transparent
            visible={modalVisible}
            onRequestClose={() => setModalVisible(false)}
          >
            <View style={styles.modalOverlay}>
              <View style={styles.modalContent}>
                {selectedEvent && (
                  <ScrollView>
                    <Text style={styles.modalTitle}>{selectedEvent.name}</Text>
                    <Image
                      source={{
                        uri: selectedEvent.img_link || "https://via.placeholder.com/300",
                      }}
                      style={styles.modalImage}
                    />
                    <Text style={styles.modalDescription}>{selectedEvent.description}</Text>
                  </ScrollView>
                )}
                <Pressable style={styles.closeButton} onPress={() => setModalVisible(false)}>
                  <Text style={styles.closeButtonText}>Close</Text>
                </Pressable>
              </View>
            </View>
          </Modal>
        </>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    padding: 16,
    backgroundColor: "#F4F0FF",
  },
  title: {
    fontSize: 24,
    fontWeight: "bold",
    color: "#4A148C",
    marginBottom: 12,
  },
  list: {
    gap: 10,
    paddingBottom: 20,
  },
  card: {
    backgroundColor: "#FFFFFF",
    borderRadius: 12,
    padding: 14,
    borderColor: "#DDD2FF",
    borderWidth: 1,
  },
  cardTitle: {
    fontSize: 17,
    fontWeight: "600",
    color: "#4A148C",
    marginBottom: 6,
  },
  cardCoords: {
    color: "#7E57C2",
    fontSize: 14,
  },
  modalOverlay: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    backgroundColor: "rgba(0,0,0,0.5)",
  },
  modalContent: {
    width: "90%",
    backgroundColor: "#FFF",
    borderRadius: 15,
    padding: 20,
    alignItems: "center",
  },
  modalTitle: {
    fontSize: 24,
    fontWeight: "bold",
    color: "#4A148C",
    marginBottom: 15,
    textAlign: "center",
  },
  modalImage: {
    width: 300,
    height: 200,
    resizeMode: "cover",
    borderRadius: 10,
    marginBottom: 15,
  },
  modalDescription: {
    fontSize: 16,
    color: "#4A148C",
    textAlign: "center",
    marginBottom: 15,
  },
  closeButton: {
    backgroundColor: "#7E57C2",
    borderRadius: 15,
    paddingVertical: 10,
    paddingHorizontal: 20,
    alignItems: "center",
    marginTop: 10,
  },
  closeButtonText: {
    color: "#FFF",
    fontSize: 16,
    fontWeight: "bold",
  },
});
