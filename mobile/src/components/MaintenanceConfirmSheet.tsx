import { Modal, Pressable, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { colors, radius } from '../theme';
import { Equipment } from '../types';

interface Props {
  visible: boolean;
  item: Equipment | null;
  bookingCount: number;
  busy?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}

export default function MaintenanceConfirmSheet({ visible, item, bookingCount, busy, onConfirm, onCancel }: Props) {
  return (
    <Modal transparent animationType="fade" statusBarTranslucent visible={visible} onRequestClose={onCancel}>
      <View style={styles.overlay}>
        <View style={styles.sheet}>
          <View style={styles.head}>
            <View style={styles.iconBox}>
              <Ionicons name="warning-outline" size={22} color={colors.extra.redA60000} />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={styles.title}>Set to Maintenance?</Text>
              <Text style={styles.text}>
                This item has {bookingCount} upcoming {bookingCount === 1 ? 'reservation' : 'reservations'}. Changing
                status will cancel {bookingCount === 1 ? 'it' : 'them'}.
              </Text>
            </View>
          </View>

          {item && (
            <View style={styles.box}>
              <Text style={styles.boxTitle}>{item.name} ({item.id})</Text>
              <Text style={styles.boxLine}>• {bookingCount} upcoming {bookingCount === 1 ? 'booking' : 'bookings'} will be cancelled</Text>
              <Text style={styles.boxLine}>• This action cannot be undone</Text>
            </View>
          )}

          <Pressable style={[styles.danger, busy && { opacity: 0.6 }]} onPress={onConfirm} disabled={busy}>
            <Text style={styles.dangerText}>{busy ? 'Saving...' : 'Set to Maintenance & Cancel Bookings'}</Text>
          </Pressable>
          <Pressable style={styles.secondary} onPress={onCancel} disabled={busy}>
            <Text style={styles.secondaryText}>Keep Available</Text>
          </Pressable>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: { flex: 1, backgroundColor: colors.overlay, justifyContent: 'flex-end' },
  sheet: { backgroundColor: colors.card, borderTopLeftRadius: 20, borderTopRightRadius: 20, padding: 20, paddingBottom: 28 },
  head: { flexDirection: 'row', gap: 12, alignItems: 'flex-start' },
  iconBox: { width: 40, height: 40, borderRadius: 10, backgroundColor: colors.warningBg, alignItems: 'center', justifyContent: 'center' },
  title: { fontSize: 17, fontWeight: '700', color: colors.text },
  text: { fontSize: 13, lineHeight: 19, color: colors.textSecondary, marginTop: 4 },
  box: {
    marginTop: 16, padding: 12, borderRadius: radius.button,
    backgroundColor: colors.warningBg, borderWidth: 1, borderColor: colors.warningBorder, gap: 4,
  },
  boxTitle: { fontSize: 13, fontWeight: '700', color: colors.warningText },
  boxLine: { fontSize: 12, color: colors.warningText },
  danger: { height: 50, borderRadius: radius.button, backgroundColor: colors.extra.redEC2345, alignItems: 'center', justifyContent: 'center', marginTop: 18 },
  dangerText: { color: '#fff', fontSize: 15, fontWeight: '700' },
  secondary: {
    height: 50, borderRadius: radius.button, borderWidth: 1, borderColor: colors.borderStrong,
    alignItems: 'center', justifyContent: 'center', marginTop: 10, backgroundColor: colors.card,
  },
  secondaryText: { color: colors.text, fontSize: 15, fontWeight: '600' },
});