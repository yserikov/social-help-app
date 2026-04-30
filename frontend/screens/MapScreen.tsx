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
import MapView, { Marker } from "react-native-maps";
import { getEvents } from "../api/api";

interface Event {
  id: number;
  name: string;
  description: string;
  coordinates: string; // Координаты в формате "latitude,longitude"
  img_link?: string;   // Ссылка на изображение события
}

export default function MapScreen() {
  const [events, setEvents] = useState<Event[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedEvent, setSelectedEvent] = useState<Event | null>(null); // Для хранения текущего события
  const [modalVisible, setModalVisible] = useState(false);

  // Получение событий
  const fetchEvents = async () => {
    try {
      setLoading(true);
      const data = await getEvents();
      setEvents(Array.isArray(data?.events) ? data.events : []);
    } catch (error: any) {
      console.error("Не удалось загрузить события:", error.message);
      Alert.alert("Ошибка", "Не удалось загрузить события.");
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
          <MapView
            style={styles.map}
            initialRegion={{
              latitude: 55.751244,
              longitude: 37.618423,
              latitudeDelta: 0.1,
              longitudeDelta: 0.1,
            }}
          >
            {events.map((event) => {
              try {
                if (!event.coordinates) return null;
                const [latitude, longitude] = event.coordinates
                  .split(",")
                  .map((coord) => parseFloat(coord.trim()));

                if (isNaN(latitude) || isNaN(longitude)) return null;

                return (
                  <Marker
                    key={event.id}
                    coordinate={{ latitude, longitude }}
                    onPress={() => openModal(event)}
                  />
                );
              } catch (error) {
                console.error("Ошибка обработки события:", event, error);
                return null;
              }
            })}
          </MapView>

          {/* Масштабируемое окно (Modal) */}
          <Modal
            animationType="slide"
            transparent={true}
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
                <Pressable
                  style={styles.closeButton}
                  onPress={() => setModalVisible(false)}
                >
                  <Text style={styles.closeButtonText}>Закрыть</Text>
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
  },
  map: {
    flex: 1,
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
    shadowColor: "#000",
    shadowOpacity: 0.2,
    shadowOffset: { width: 0, height: 3 },
    elevation: 3,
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
