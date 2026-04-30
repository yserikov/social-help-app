import React from 'react';
import { View, Text, StyleSheet } from 'react-native';

export default function MyRatingScreen() {
  return (
    <View style={styles.container}>
      <Text style={styles.title}>Мой рейтинг (заглушка)</Text>
      <Text style={styles.text}>Здесь будет информация о вашем рейтинге в будущем.</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#f2f2f2',
    padding: 16,
  },
  title: {
    fontSize: 24,
    fontWeight: 'bold',
    marginBottom: 16,
  },
  text: {
    fontSize: 16,
    textAlign: 'center',
    color: '#666',
  },
});