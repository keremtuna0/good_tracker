import { useState } from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useNavigation, useRoute, RouteProp } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { colors, radius } from '../../theme';
import { useData } from '../../data/DataContext';
import { Reservation } from '../../types';
import { RootStackParams } from '../../navigation/types';
import { bookingHour, formatDate, formatRange, hh, initials, isoDate } from '../../utils/format';

type Tone = { label: string; bg: string; fg: string };
const AMBER: Tone = { label: '', bg: colors.borrowedBg, fg: colors.borrowedText };
const GREEN: Tone = { label: '', bg: colors.availableBg, fg: colors.availableText };
const RED: Tone = { label: '', bg: colors.dangerBg, fg: colors.danger };
const GRAY: Tone = { label: '', bg: colors.maintenanceBg, fg: colors.maintenanceText };
const tone = (t: Tone, label: string): Tone => ({ ...t, label });

export default function ItemHistoryScreen() {
  const navigation = useNavigation<NativeStackNavigationProp<RootStackParams>>();
  const { params } = useRoute<RouteProp<RootStackParams, 'ItemHistory'>>();
  const { equipment, reservations, markReturned } = useData();
  const [confirm, setConfirm] = useState<Reservation | null>(null);
  const [saving, setSaving] = useState(false);
  const [toast, setToast] = useState('');

  const item = equipment.find((e) => e.id === params.equipmentId);
  const today = isoDate();
  const now = bookingHour();

  const started = (r: Reservation) => r.date < today || (r.date === today && r.startHour <= now);
  const ended = (r: Reservation) => r.date < today || (r.date === today && r.endHour <= now);
  const key = (r: Reservation) => r.date + String(r.startHour).padStart(2, '0');

  const rows = reservations
    .filter((r) => r.equipmentId === params.equipmentId)
    .sort((a, b) => key(b).localeCompare(key(a)));

  // Approved, already started, not marked returned yet: in use now, or overdue.
  const open = rows.filter((r) => r.status === 'approved' && started(r));
  const current = open[0];
  const lastReturned = rows.find((r) => r.status === 'completed');

  const badgeFor = (r: Reservation): Tone => {
    if (r.status === 'pending') return tone(AMBER, 'Pending');
    if (r.status === 'completed') return tone(GREEN, 'Returned');
    if (r.status === 'rejected') return tone(RED, 'Declined');
    if (r.status === 'cancelled') return tone(GRAY, 'Cancelled');
    if (!started(r)) return tone(GREEN, 'Approved');
    return ended(r) ? tone(RED, 'Not returned') : tone(AMBER, 'In use');
  };

  const headBadge: Tone = !item
    ? tone(GRAY, '')
    : item.status === 'maintenance'
      ? tone(GRAY, 'Maintenance')
      : current
        ? ended(current) ? tone(RED, 'Not returned') : tone(AMBER, 'In use')
        : { label: 'Available', bg: colors.extra.cyanC7F9FE, fg: colors.extra.blue013D72 };

  const who = (r: Reservation) => ({ name: r.borrowerName ?? 'Borrower', email: r.borrowerEmail ?? '' });
  const dateLine = (r: Reservation) => `${formatDate(r.date)} · ${formatRange(r.startHour, r.endHour)}`;

  const doReturn = async () => {
    if (!confirm) return;
    setSaving(true);
    try {
      await markReturned(confirm.id);
      setToast('Marked as returned');
    } catch (e) {
      setToast(e instanceof Error ? e.message : 'Could not update the reservation.');
    } finally {
      setSaving(false);
      setConfirm(null);
    }
  };

  if (!item) {
    return (
      <SafeAreaView style={styles.safe} edges={['top']}>
        <Text style={styles.empty}>Item not found.</Text>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <View style={styles.bar}>
        <Pressable onPress={() => navigation.goBack()} hitSlop={12} accessibilityLabel="Back">
          <Ionicons name="chevron-back" size={26} color={colors.text} />
        </Pressable>
        <Text style={styles.barTitle}>Item History</Text>
        <Pressable onPress={() => navigation.navigate('EquipmentForm', { equipmentId: item.id })} hitSlop={12} accessibilityLabel="Edit item">
          <Ionicons name="create-outline" size={22} color={colors.text} />
        </Pressable>
      </View>

      <ScrollView contentContainerStyle={styles.scroll}>
        <View style={styles.card}>
          <View style={styles.rowBetween}>
            <Text style={styles.code}>{item.id}</Text>
            <View style={[styles.badge, { backgroundColor: headBadge.bg }]}>
              <Text style={[styles.badgeText, { color: headBadge.fg }]}>{headBadge.label}</Text>
            </View>
          </View>
          <Text style={styles.name}>{item.name}</Text>
          <Text style={styles.meta}>{item.category} · {item.lab}</Text>
        </View>

        {current && (
          <>
            <View style={[styles.current, ended(current) && styles.currentLate]}>
              <Text style={[styles.currentLabel, ended(current) && { color: colors.danger }]}>
                {ended(current) ? 'NOT RETURNED YET' : 'IN USE NOW'}
              </Text>
              <View style={styles.personRow}>
                <View style={[styles.avatar, { backgroundColor: colors.borrowedBg }]}>
                  <Text style={[styles.avatarText, { color: colors.borrowedText }]}>{initials(who(current).name)}</Text>
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={styles.person}>{who(current).name}</Text>
                  <Text style={styles.email}>{who(current).email}</Text>
                </View>
              </View>
              <Text style={[styles.currentTime, ended(current) && { color: colors.dangerText }]}>
                {`${dateLine(current)} · ${ended(current) ? `Was due ${hh(current.endHour)}` : `Return by ${hh(current.endHour)}`}`}
              </Text>
            </View>
            <Pressable style={styles.primary} onPress={() => setConfirm(current)} accessibilityRole="button">
              <Text style={styles.primaryText}>Mark as Returned</Text>
            </Pressable>
          </>
        )}

        {lastReturned && (
          <>
            <Text style={styles.section}>LAST RETURNED BY</Text>
            <View style={[styles.card, styles.personRow, { gap: 12 }]}>
              <View style={[styles.avatar, { backgroundColor: colors.availableBg }]}>
                <Text style={[styles.avatarText, { color: colors.availableText }]}>{initials(who(lastReturned).name)}</Text>
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.person}>{who(lastReturned).name}</Text>
                <Text style={styles.email}>{dateLine(lastReturned)}</Text>
              </View>
            </View>
          </>
        )}

        <Text style={styles.section}>HISTORY</Text>
        {rows.length === 0 && <Text style={styles.empty}>No reservations for this item yet.</Text>}
        {rows.map((r) => {
          const b = badgeFor(r);
          return (
            <View key={r.id} style={[styles.card, { marginBottom: 10, paddingVertical: 12 }]}>
              <View style={styles.rowBetween}>
                <Text style={styles.person}>{who(r).name}</Text>
                <View style={[styles.badge, { backgroundColor: b.bg }]}>
                  <Text style={[styles.badgeText, { color: b.fg }]}>{b.label}</Text>
                </View>
              </View>
              <Text style={styles.email}>{dateLine(r)}</Text>
              {!!r.note && (r.status === 'rejected' || r.status === 'cancelled') && (
                <Text style={styles.note}>{r.note}</Text>
              )}
            </View>
          );
        })}
      </ScrollView>

      {toast !== '' && (
        <View style={styles.toast}>
          <Text style={styles.toastText}>{toast}</Text>
          <Pressable onPress={() => setToast('')} hitSlop={12}>
            <Text style={styles.toastDismiss}>Dismiss</Text>
          </Pressable>
        </View>
      )}

      <Modal transparent animationType="fade" statusBarTranslucent visible={!!confirm} onRequestClose={() => setConfirm(null)}>
        <Pressable style={styles.overlay} onPress={saving ? undefined : () => setConfirm(null)}>
          <Pressable style={styles.sheet} onPress={() => {}}>
            <View style={styles.grab} />
            <View style={styles.sheetHead}>
              <View style={styles.okCircle}>
                <Ionicons name="checkmark" size={22} color={colors.availableText} />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.sheetTitle}>Mark as returned?</Text>
                <Text style={styles.sheetBody}>The item will be recorded as returned and available for new bookings.</Text>
              </View>
            </View>
            {confirm && (
              <View style={styles.summary}>
                <Text style={styles.person}>{item.name}</Text>
                <Text style={styles.email}>{`${who(confirm).name} · ${dateLine(confirm)}`}</Text>
              </View>
            )}
            <Pressable style={[styles.primary, { marginTop: 18 }, saving && { opacity: 0.6 }]} onPress={doReturn} disabled={saving} accessibilityRole="button">
              <Text style={styles.primaryText}>{saving ? 'Saving...' : 'Yes, Mark as Returned'}</Text>
            </Pressable>
            <Pressable style={styles.secondary} onPress={() => setConfirm(null)} disabled={saving} accessibilityRole="button">
              <Text style={styles.secondaryText}>Cancel</Text>
            </Pressable>
          </Pressable>
        </Pressable>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.bg },
  bar: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 16, height: 52 },
  barTitle: { fontSize: 17, fontWeight: '700', color: colors.text },
  scroll: { paddingHorizontal: 20, paddingBottom: 60 },
  card: { backgroundColor: colors.card, borderWidth: 1, borderColor: colors.border, borderRadius: radius.card, paddingHorizontal: 16, paddingVertical: 14 },
  rowBetween: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  code: { fontSize: 11, fontWeight: '600', letterSpacing: 0.5, color: colors.textMuted },
  name: { fontSize: 16, fontWeight: '700', color: colors.text, marginTop: 4 },
  meta: { fontSize: 12.5, color: colors.textMuted, marginTop: 2 },
  badge: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: 999 },
  badgeText: { fontSize: 12, fontWeight: '600' },
  current: { marginTop: 12, padding: 16, borderRadius: radius.card, backgroundColor: colors.warningBg, borderWidth: 1, borderColor: colors.warningBorder },
  currentLate: { backgroundColor: colors.dangerBg, borderColor: colors.danger },
  currentLabel: { fontSize: 10.5, fontWeight: '700', letterSpacing: 0.5, color: colors.warningText },
  currentTime: { fontSize: 12.5, fontWeight: '600', color: colors.warningText, marginTop: 12 },
  personRow: { flexDirection: 'row', alignItems: 'center', gap: 12, marginTop: 10 },
  avatar: { width: 38, height: 38, borderRadius: 19, alignItems: 'center', justifyContent: 'center' },
  avatarText: { fontSize: 16, fontWeight: '700' },
  person: { fontSize: 14.5, fontWeight: '700', color: colors.text },
  email: { fontSize: 12, color: colors.textSecondary, marginTop: 2 },
  note: { fontSize: 12, color: colors.textMuted, marginTop: 6 },
  primary: { height: 48, borderRadius: radius.button, backgroundColor: colors.primary, alignItems: 'center', justifyContent: 'center', marginTop: 12 },
  primaryText: { fontSize: 14.5, fontWeight: '700', color: '#fff' },
  secondary: { height: 48, borderRadius: radius.button, borderWidth: 1, borderColor: colors.borderStrong, backgroundColor: colors.card, alignItems: 'center', justifyContent: 'center', marginTop: 10 },
  secondaryText: { fontSize: 14.5, fontWeight: '700', color: colors.text },
  section: { fontSize: 10.5, fontWeight: '700', letterSpacing: 0.5, color: colors.textMuted, marginTop: 22, marginBottom: 8 },
  empty: { textAlign: 'center', color: colors.textMuted, marginTop: 20, fontSize: 14 },
  toast: {
    position: 'absolute', left: 20, right: 20, bottom: 12, minHeight: 44, borderRadius: radius.button,
    backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border,
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 14, gap: 12,
  },
  toastText: { flex: 1, fontSize: 12, fontWeight: '600', color: colors.text },
  toastDismiss: { fontSize: 12, fontWeight: '600', color: colors.textMuted },
  overlay: { flex: 1, backgroundColor: colors.overlay, justifyContent: 'flex-end' },
  sheet: { backgroundColor: colors.card, borderTopLeftRadius: 22, borderTopRightRadius: 22, paddingHorizontal: 20, paddingTop: 10, paddingBottom: 28 },
  grab: { alignSelf: 'center', width: 40, height: 4, borderRadius: 2, backgroundColor: colors.borderStrong, marginBottom: 16 },
  sheetHead: { flexDirection: 'row', gap: 12, alignItems: 'flex-start' },
  okCircle: { width: 40, height: 40, borderRadius: 20, backgroundColor: colors.availableBg, alignItems: 'center', justifyContent: 'center' },
  sheetTitle: { fontSize: 16.5, fontWeight: '700', color: colors.text },
  sheetBody: { fontSize: 12.5, color: colors.textMuted, marginTop: 4, lineHeight: 18 },
  summary: { marginTop: 16, padding: 12, borderRadius: radius.button, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border },
});
