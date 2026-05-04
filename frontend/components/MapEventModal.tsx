import React, { useEffect, useMemo as useReactMemo, useState } from 'react';
import {
  Modal,
  View,
  ScrollView,
  Text,
  Image,
  Pressable,
  StyleSheet,
  Dimensions,
  ActivityIndicator,
} from 'react-native';
import { useAppTheme, type AppTheme } from '../theme/AppThemeContext';
import { buildEventImageUrl } from '../utils/eventImageUrl';
import { formatPlacemarkBody } from '../utils/mapPlacemarkText';
import { getEventById } from '../api/api';

export type MapEventBrief = {
  id: number;
  name: string;
  description?: string;
  img_link?: string;
  address?: string;
  date_time?: string | number;
  coordinates?: string;
};

type Props = {
  visible: boolean;
  event: MapEventBrief | null;
  onClose: () => void;
  /** id события с экрана деталей — подгрузка полных данных при заглушке id: -1 */
  detailEventId?: number | null;
};

const maxScrollH = Math.min(Dimensions.get('window').height * 0.48, 380);

function apiToBrief(data: Record<string, unknown>): MapEventBrief {
  const dt = data.date_time;
  return {
    id: Number(data.id),
    name: String(data.name ?? ''),
    description: data.description != null ? String(data.description) : undefined,
    img_link: data.img_link != null ? String(data.img_link) : undefined,
    address: data.address != null ? String(data.address) : undefined,
    date_time: dt != null ? (typeof dt === 'string' || typeof dt === 'number' ? dt : String(dt)) : undefined,
    coordinates: data.coordinates != null ? String(data.coordinates) : undefined,
  };
}

export function MapEventModal({ visible, event, onClose, detailEventId }: Props) {
  const theme = useAppTheme();
  const styles = useReactMemo(() => createMapModalStyles(theme), [theme.themeId]);
  const [imageFailed, setImageFailed] = useState(false);
  const [enriched, setEnriched] = useState<MapEventBrief | null>(null);
  const [loadingDetail, setLoadingDetail] = useState(false);

  const loadId = useReactMemo(() => {
    if (!event) return null;
    if (event.id >= 1) return event.id;
    if (detailEventId != null && detailEventId >= 1) return detailEventId;
    return null;
  }, [event, detailEventId]);

  useEffect(() => {
    setImageFailed(false);
  }, [event?.id, visible]);

  useEffect(() => {
    if (!visible) {
      setEnriched(null);
      setLoadingDetail(false);
      return;
    }
    if (loadId == null) {
      setEnriched(null);
      setLoadingDetail(false);
      return;
    }

    if (
      event &&
      event.id === loadId &&
      event.id >= 1 &&
      event.description?.trim() &&
      buildEventImageUrl(event.img_link)
    ) {
      setEnriched(null);
      setLoadingDetail(false);
      return;
    }

    let cancelled = false;
    setLoadingDetail(true);
    (async () => {
      try {
        const full = await getEventById(loadId);
        if (!cancelled && full && typeof full === 'object') {
          setEnriched(apiToBrief(full as Record<string, unknown>));
        }
      } catch {
        if (!cancelled) setEnriched(null);
      } finally {
        if (!cancelled) setLoadingDetail(false);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [visible, loadId, event?.id, event?.description, event?.img_link]);

  const display = useReactMemo((): MapEventBrief | null => {
    if (!event) return null;
    if (!enriched) return event;
    return {
      ...event,
      ...enriched,
      name: enriched.name || event.name,
    };
  }, [event, enriched]);

  const imageUri = display ? buildEventImageUrl(display.img_link) : null;
  const showImage = Boolean(imageUri && !imageFailed);
  const textBlock = display
    ? display.description?.trim() || formatPlacemarkBody(display)
    : '';

  return (
    <Modal animationType="slide" transparent visible={visible} onRequestClose={onClose}>
      <View style={styles.overlay}>
        <View style={styles.sheet}>
          {display ? (
            <>
              <ScrollView
                style={[styles.scroll, { maxHeight: maxScrollH }]}
                contentContainerStyle={styles.scrollContent}
                showsVerticalScrollIndicator={false}
                keyboardShouldPersistTaps="handled"
              >
                <Text style={styles.title}>{display.name}</Text>
                {loadingDetail && !enriched ? (
                  <ActivityIndicator style={styles.loader} size="small" color={theme.colors.accent} />
                ) : null}
                {showImage ? (
                  <Image
                    source={{ uri: imageUri! }}
                    style={styles.image}
                    resizeMode="cover"
                    onError={() => setImageFailed(true)}
                  />
                ) : null}
                <Text style={styles.description}>{textBlock}</Text>
              </ScrollView>
              <View style={styles.footer}>
                <Pressable style={styles.closeButton} onPress={onClose}>
                  <Text style={styles.closeButtonText}>Закрыть</Text>
                </Pressable>
              </View>
            </>
          ) : null}
        </View>
      </View>
    </Modal>
  );
}

function createMapModalStyles({ colors, radii }: AppTheme) {
  return StyleSheet.create({
  overlay: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: colors.overlayDark,
    padding: 16,
  },
  sheet: {
    width: '100%',
    maxWidth: 400,
    backgroundColor: colors.sheet,
    borderRadius: radii.sheet,
    borderWidth: 1,
    borderColor: colors.borderGlassSoft,
    overflow: 'hidden',
  },
  scroll: {
    width: '100%',
  },
  scrollContent: {
    paddingHorizontal: 18,
    paddingTop: 18,
    paddingBottom: 12,
    alignItems: 'stretch',
  },
  loader: {
    marginBottom: 10,
  },
  title: {
    fontSize: 20,
    fontWeight: '800',
    color: colors.textPrimary,
    marginBottom: 12,
    textAlign: 'center',
  },
  image: {
    width: '100%',
    height: 168,
    borderRadius: radii.button,
    marginBottom: 12,
    backgroundColor: colors.imagePlaceholder,
  },
  description: {
    fontSize: 15,
    color: colors.textSecondary,
    lineHeight: 22,
    textAlign: 'left',
  },
  footer: {
    paddingHorizontal: 18,
    paddingBottom: 16,
    paddingTop: 4,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.divider,
  },
  closeButton: {
    backgroundColor: colors.accentDeep,
    borderRadius: radii.buttonLarge,
    paddingVertical: 12,
    alignItems: 'center',
  },
  closeButtonText: {
    color: colors.textOnAccent,
    fontSize: 16,
    fontWeight: '700',
  },
});
}
