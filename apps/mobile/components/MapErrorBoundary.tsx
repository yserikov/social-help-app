import React, { Component, type ReactNode } from 'react';
import { View, Text, StyleSheet } from 'react-native';

type Props = { children: ReactNode; fallback?: ReactNode };
type State = { hasError: boolean };

export class MapErrorBoundary extends Component<Props, State> {
  state: State = { hasError: false };

  static getDerivedStateFromError(): State {
    return { hasError: true };
  }

  componentDidCatch(error: Error) {
    console.warn('MapErrorBoundary:', error.message);
  }

  render() {
    if (this.state.hasError) {
      return (
        this.props.fallback ?? (
          <View style={styles.box}>
            <Text style={styles.text}>Карта временно недоступна. Остальные разделы работают.</Text>
          </View>
        )
      );
    }
    return this.props.children;
  }
}

const styles = StyleSheet.create({
  box: { flex: 1, justifyContent: 'center', padding: 24 },
  text: { textAlign: 'center', fontSize: 15, color: '#888' },
});
