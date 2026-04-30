import React, { useMemo, useState } from 'react';
import { View, Text, StyleSheet, TouchableOpacity, FlatList } from 'react-native';

type Tab = 'incoming' | 'outgoing';

export default function ApplicationsScreen() {
  const [tab, setTab] = useState<Tab>('incoming'); // ✅ по умолчанию входящие

  // Заглушки (потом заменишь на данные с API)
  const incomingData = useMemo(
    () => [
      { id: '1', title: 'Входящая заявка #1 (заглушка)' },
      { id: '2', title: 'Входящая заявка #2 (заглушка)' },
    ],
    []
  );

  const outgoingData = useMemo(
    () => [
      { id: '1', title: 'Исходящая заявка #1 (заглушка)' },
      { id: '2', title: 'Исходящая заявка #2 (заглушка)' },
    ],
    []
  );

  const data = tab === 'incoming' ? incomingData : outgoingData;

  return (
    <View style={styles.container}>
      <Text style={styles.pageTitle}>Заявки</Text>

      {/* Tabs */}
      <View style={styles.tabs}>
        <TouchableOpacity
          style={[styles.tab, tab === 'incoming' && styles.tabActive]}
          onPress={() => setTab('incoming')}
          activeOpacity={0.85}
        >
          <Text style={[styles.tabText, tab === 'incoming' && styles.tabTextActive]}>
            Входящие
          </Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={[styles.tab, tab === 'outgoing' && styles.tabActive]}
          onPress={() => setTab('outgoing')}
          activeOpacity={0.85}
        >
          <Text style={[styles.tabText, tab === 'outgoing' && styles.tabTextActive]}>
            Исходящие
          </Text>
        </TouchableOpacity>
      </View>

      {/* Content */}
      <View style={styles.card}>
        <Text style={styles.cardTitle}>
          {tab === 'incoming' ? 'Входящие заявки' : 'Исходящие заявки'}
        </Text>
        <Text style={styles.cardSub}>
          {tab === 'incoming'
            ? 'Пока что отображается заглушка входящих заявок.'
            : 'Пока что отображается заглушка исходящих заявок.'}
        </Text>
      </View>

      <FlatList
        data={data}
        keyExtractor={(i) => i.id}
        contentContainerStyle={styles.list}
        renderItem={({ item }) => (
          <View style={styles.item}>
            <Text style={styles.itemText} numberOfLines={2}>
              {item.title}
            </Text>
          </View>
        )}
        ListEmptyComponent={
          <Text style={styles.empty}>
            {tab === 'incoming' ? 'Входящих заявок нет' : 'Исходящих заявок нет'}
          </Text>
        }
        showsVerticalScrollIndicator={false}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#f2f2f2', padding: 16 },
  pageTitle: { fontSize: 22, fontWeight: '800', color: '#222', marginBottom: 12 },

  tabs: {
    flexDirection: 'row',
    backgroundColor: '#fff',
    borderRadius: 12,
    padding: 6,
    elevation: 2,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.08,
    shadowRadius: 4,
    marginBottom: 12,
  },
  tab: {
    flex: 1,
    paddingVertical: 12,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  tabActive: { backgroundColor: '#007bff' },
  tabText: { fontSize: 14, fontWeight: '700', color: '#333' },
  tabTextActive: { color: '#fff' },

  card: {
    backgroundColor: '#fff',
    borderRadius: 12,
    padding: 16,
    elevation: 2,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.08,
    shadowRadius: 4,
    marginBottom: 12,
  },
  cardTitle: { fontSize: 16, fontWeight: '800', color: '#222', marginBottom: 6 },
  cardSub: { fontSize: 13, color: '#666', lineHeight: 18 },

  list: { paddingBottom: 24 },
  item: {
    backgroundColor: '#fff',
    borderRadius: 12,
    padding: 14,
    marginBottom: 10,
    elevation: 1,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.06,
    shadowRadius: 3,
  },
  itemText: { fontSize: 14, fontWeight: '600', color: '#222' },
  empty: { textAlign: 'center', color: '#999', marginTop: 24, fontSize: 14 },
});
