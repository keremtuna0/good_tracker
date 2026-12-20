import { useState } from 'react';
import { FlatList, Modal, Pressable, RefreshControl, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { colors, radius } from '../theme';
import { useData } from '../data/DataContext';
import { Reservation, ReservationStatus } from '../types';
import { bookingHour, formatDate, formatRange, hh, isoDate } from '../utils/format';

const REMINDER_MINUTES = 60;
type Tab = 'Active' | 'Past';

const BADGE: Record<ReservationStatus, { label: string; bg: string; fg: string }> = {
  pending: { label: 'Pending', bg: colors.borrowedBg, fg: colors.borrowedText },
  approved: { label: 'Accepted', bg: colors.availableBg, fg: colors.availableText },
  rejected: { label: 'Declined', bg: colors.dangerBg, fg: colors.danger },
  cancelled: { label: 'Cancelled', bg: colors.warningBg, fg: colors.warningText },
  completed: { label: 'Completed', bg: colors.maintenanceBg, fg: colors.maintenanceText },
};

const minutesNow = () =>
  Number(new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/Istanbul', minute: '2-digit' }).format(new Date()));

export default function MyReservationsScreen() {
  const { equipment, reservations, cancelReservation, loading, error, refresh } = useData();
  const [tab, setTab] = useState<Tab>('Active');
  const [target, setTarget] = useState<Reservation | null>(null);
  const [saving, setSaving] = useState(false);
  const [toast, setToast] = useState('');

  const today = isoDate();
  const nowH = bookingHour();
  const nowMin = nowH * 60 + minutesNow();

  const isOver = (r: Reservation) => r.date < today || (r.date === today && r.endHour <= nowH);
  const isActive = (r: Reservation) => (r.status === 'pending' || r.status === 'approved') && !isOver(r);
  const inUse = (r: Reservation) => r.status === 'approved' && r.date === today && r.startHour <= nowH && r.endHour > nowH;

  const key = (r: Reservation) => r.date + String(r.startHour).padStart(2, '0');
  const active = reservations.filter(isActive).sort((a, b) => key(a).localeCompare(key(b)));
  const past = reservations.filter((r) => !isActive(r)).sort((a, b) => key(b).localeCompare(key(a)));
  const list = tab === 'Active' ? active : past;

  const eq = (id: string) => equipment.find((e) => e.id === id);

  // Reminder: approved today, in use and due back within an hour, or starting within an hour.
  const reminders = active
    .filter((r) => r.status === 'approved' && r.date === today)
    .map((r) => {
      const left = inUse(r) ? r.endHour * 60 - nowMin : r.startHour * 60 - nowMin;
      return { r, left, returning: inUse(r) };
    })
    .filter((x) => x.left > 0 && x.left <= REMINDER_MINUTES)
    .sort((a, b) => a.left - b.left);

  const dateLine = (r: Reservation) => {
    const d = formatDate(r.date);
    const label = r.date === today ? `Today, ${d.split(', ')[1]}` : d;
    return `${label} · ${formatRange(r.startHour, r.endHour)}`;
  };

  const confirmCancel = async () => {
    if (!target) return;
    setSaving(true);
    try {
      await cancelReservation(target.id);
      setToast('Request withdrawn');
    } catch (e) {
      setToast(e instanceof Error ? e.message : 'Could not cancel.');
    } finally {
      setSaving(false);
      setTarget(null);
    }
  };

  const banner = reminders.length > 0 ? (
    <View style={styles.banner}>
      <View style={styles.bannerIcon}>
        <Ionicons name="time-outline" size={22} color={colors.borrowedText} />
      </View>
      <View style={{ flex: 1 }}>
        <View style={styles.bannerTop}>
          <Text style={styles.bannerTitle}>
            {reminders[0].returning
              ? `Due in ${reminders[0].left} mins · ${hh(reminders[0].r.endHour)}`
              : `Starts in ${reminders[0].left} mins · ${hh(reminders[0].r.startHour)}`}
          </Text>
          {reminders.length > 1 && (
            <View style={styles.more}>
              <Text style={styles.moreText}>{`+${reminders.length - 1} more`}</Text>
            </View>
          )}
        </View>
        <Text style={styles.bannerSub}>{`${eq(reminders[0].r.equipmentId)?.name ?? reminders[0].r.equipmentId} · ${eq(reminders[0].r.equipmentId)?.lab ?? ''}`}</Text>
      </View>
    </View>
  ) : null;

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <View style={styles.header}>
        <Text style={styles.title}>My Reservations</Text>
        <View style={styles.segment}>
          {(['Active', 'Past'] as Tab[]).map((t) => (
            <Pressable key={t} onPress={() => setTab(t)} style={[styles.segItem, tab === t && styles.segActive]} accessibilityRole="button">
              <Text style={[styles.segText, tab === t && { color: colors.text }]}>{`${t} (${t === 'Active' ? active.length : past.length})`}</Text>
            </Pressable>
          ))}
        </View>
      </View>

      {error !== '' && <Text style={styles.error}>{error}</Text>}

      <FlatList
        data={list}
        keyExtractor={(r) => r.id}
        contentContainerStyle={styles.list}
        refreshControl={<RefreshControl refreshing={loading} onRefresh={refresh} tintColor={colors.primary} />}
        ListHeaderComponent={tab === 'Active' ? banner ?? undefined : undefined}
        ItemSeparatorComponent={() => <View style={{ height: 12 }} />}
        ListEmptyComponent={
          <Text style={styles.empty}>{tab === 'Active' ? 'No active reservations.\nBook something from the Equipment tab.' : 'Nothing here yet.'}</Text>
        }
        renderItem={({ item: r }) => {
          const b = BADGE[r.status];
          const e = eq(r.equipmentId);
          return (
            <View style={styles.card}>
              <View style={styles.cardTop}>
                <Text style={styles.cardName} numberOfLines={1}>{e?.name ?? r.equipmentId}</Text>
                <View style={[styles.badge, { backgroundColor: b.bg }]}>
                  <Text style={[styles.badgeText, { color: b.fg }]}>{b.label}</Text>
                </View>
              </View>
              <Text style={styles.sub}>{e ? `${e.category} · ${e.lab}` : ''}</Text>

              <View style={styles.divider} />
              <Text style={styles.date}>{dateLine(r)}</Text>

              {r.status === 'approved' && (
                <Text style={[styles.state, { color: colors.extra.blue013D72 }]}>
                  {inUse(r) ? `In use · Return by ${hh(r.endHour)}` : `Approved · Starts at ${hh(r.startHour)}`}
                </Text>
              )}
              {r.status === 'pending' && <Text style={[styles.state, { color: colors.borrowedText }]}>Waiting for staff approval</Text>}

              {r.status === 'rejected' && (
                <View style={[styles.reason, { backgroundColor: colors.dangerBg }]}>
                  <Text style={[styles.reasonTitle, { color: colors.danger }]}>{r.note ?? 'Request declined'}</Text>
                  {!!r.noteDetails && <Text style={[styles.reasonBody, { color: colors.dangerText }]}>{r.noteDetails}</Text>}
                </View>
              )}
              {r.status === 'cancelled' && (
                <View style={[styles.reason, { backgroundColor: colors.warningBg }]}>
                  <Text style={[styles.reasonTitle, { color: colors.warningText }]}>{r.note ?? 'Cancelled'}</Text>
                  {!!r.noteDetails && <Text style={[styles.reasonBody, { color: colors.warningText }]}>{r.noteDetails}</Text>}
                </View>
              )}

              {r.status === 'pending' && isActive(r) && (
                <Pressable style={styles.cancelBtn} onPress={() => setTarget(r)} accessibilityRole="button">
                  <Text style={styles.cancelText}>Cancel Request</Text>
                </Pressable>
              )}
            </View>
          );
        }}
      />

      {toast !== '' && (
        <View style={styles.toast}>
          <Text style={styles.toastText}>{toast}</Text>
          <Pressable onPress={() => setToast('')} hitSlop={12}>
            <Text style={styles.toastDismiss}>Dismiss</Text>
          </Pressable>
        </View>
      )}

      <Modal transparent animationType="fade" visible={!!target} onRequestClose={() => setTarget(null)}>
        <Pressable style={styles.overlay} onPress={saving ? undefined : () => setTarget(null)}>
          <Pressable style={styles.sheet} onPress={() => {}}>
            <View style={styles.grab} />
            <View style={styles.sheetHead}>
              <View style={styles.xCircle}>
                <Ionicons name="close" size={20} color={colors.danger} />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.sheetTitle}>Cancel this request?</Text>
                <Text style={styles.sheetBody}>Your pending request will be withdrawn and will not be sent to staff.</Text>
              </View>
            </View>
            {target && (
              <View style={styles.summary}>
                <Text style={styles.summaryName}>{eq(target.equipmentId)?.name ?? target.equipmentId}</Text>
                <Text style={styles.summaryMeta}>{`${dateLine(target)}${eq(target.equipmentId) ? ` · ${eq(target.equipmentId)!.lab}` : ''}`}</Text>
              </View>
            )}
            <Pressable style={[styles.yes, saving && { opacity: 0.6 }]} onPress={confirmCancel} disabled={saving} accessibilityRole="button">
              <Text style={styles.yesText}>Yes, Cancel Request</Text>
            </Pressable>
            <Pressable style={styles.keep} onPress={() => setTarget(null)} disabled={saving} accessibilityRole="button">
              <Text style={styles.keepText}>Keep Request</Text>
            </Pressable>
          </Pressable>
        </Pressable>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.bg },
  header: { paddingHorizontal: 20, paddingTop: 16 },
  title: { fontSize: 26, fontWeight: '700', color: colors.text, marginBottom: 14 },
  segment: { flexDirection: 'row', backgroundColor: colors.surface, borderRadius: radius.button, padding: 4, borderWidth: 1, borderColor: colors.border },
  segItem: { flex: 1, height: 38, borderRadius: 9, alignItems: 'center', justifyContent: 'center' },
  segActive: { backgroundColor: colors.card, borderWidth: 1, borderColor: colors.borderStrong },
  segText: { fontSize: 13, fontWeight: '600', color: colors.textMuted },
  error: { marginHorizontal: 20, marginTop: 10, fontSize: 13, color: colors.danger },
  list: { paddingHorizontal: 20, paddingTop: 16, paddingBottom: 90, flexGrow: 1 },
  banner: {
    flexDirection: 'row', alignItems: 'center', gap: 12, padding: 12, marginBottom: 12,
    borderRadius: radius.card, backgroundColor: colors.warningBg, borderWidth: 1, borderColor: colors.warningBorder,
  },
  bannerIcon: { width: 40, height: 40, borderRadius: 20, borderWidth: 2, borderColor: colors.borrowedDot, alignItems: 'center', justifyContent: 'center' },
  bannerTop: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  bannerTitle: { flex: 1, fontSize: 13, fontWeight: '700', color: colors.warningText },
  bannerSub: { fontSize: 12, color: colors.warningText, marginTop: 2 },
  more: { backgroundColor: colors.borrowedBg, borderRadius: 999, paddingHorizontal: 8, paddingVertical: 3 },
  moreText: { fontSize: 11, fontWeight: '700', color: colors.borrowedText },
  card: { backgroundColor: colors.card, borderWidth: 1, borderColor: colors.border, borderRadius: radius.card, padding: 16 },
  cardTop: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  cardName: { flex: 1, fontSize: 15, fontWeight: '700', color: colors.text },
  sub: { fontSize: 12, color: colors.textMuted, marginTop: 2 },
  badge: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: 999 },
  badgeText: { fontSize: 12, fontWeight: '600' },
  divider: { height: 1, backgroundColor: colors.border, marginVertical: 12 },
  date: { fontSize: 13, fontWeight: '700', color: colors.text },
  state: { fontSize: 12, fontWeight: '700', marginTop: 8 },
  reason: { marginTop: 10, padding: 10, borderRadius: 8 },
  reasonTitle: { fontSize: 12, fontWeight: '700' },
  reasonBody: { fontSize: 11, marginTop: 2 },
  cancelBtn: { marginTop: 14, height: 44, borderRadius: radius.button, backgroundColor: colors.extra.redEC2345, alignItems: 'center', justifyContent: 'center' },
  cancelText: { fontSize: 14, fontWeight: '700', color: '#fff' },
  empty: { textAlign: 'center', color: colors.textMuted, marginTop: 60, fontSize: 14, lineHeight: 20 },
  toast: {
    position: 'absolute', left: 20, right: 20, bottom: 12, minHeight: 44, borderRadius: radius.button,
    backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border,
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 14, gap: 12,
  },
  toastText: { flex: 1, fontSize: 12, fontWeight: '600', color: colors.text },
  toastDismiss: { fontSize: 12, fontWeight: '600', color: colors.textMuted },
  overlay: { flex: 1, backgroundColor: colors.overlay, justifyContent: 'flex-end' },
  sheet: { backgroundColor: colors.card, borderTopLeftRadius: 20, borderTopRightRadius: 20, paddingHorizontal: 20, paddingTop: 10, paddingBottom: 28 },
  grab: { alignSelf: 'center', width: 40, height: 4, borderRadius: 2, backgroundColor: colors.borderStrong, marginBottom: 16 },
  sheetHead: { flexDirection: 'row', gap: 12, alignItems: 'flex-start' },
  xCircle: { width: 40, height: 40, borderRadius: 20, backgroundColor: colors.dangerBg, alignItems: 'center', justifyContent: 'center' },
  sheetTitle: { fontSize: 16, fontWeight: '700', color: colors.text },
  sheetBody: { fontSize: 13, color: colors.textMuted, marginTop: 4 },
  summary: { marginTop: 16, padding: 12, borderRadius: radius.button, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border },
  summaryName: { fontSize: 14, fontWeight: '700', color: colors.text },
  summaryMeta: { fontSize: 12, color: colors.textSecondary, marginTop: 4 },
  yes: { marginTop: 16, height: 48, borderRadius: radius.button, backgroundColor: colors.extra.redEC2345, alignItems: 'center', justifyContent: 'center' },
  yesText: { fontSize: 14, fontWeight: '700', color: '#fff' },
  keep: { marginTop: 10, height: 48, borderRadius: radius.button, backgroundColor: colors.card, borderWidth: 1, borderColor: colors.borderStrong, alignItems: 'center', justifyContent: 'center' },
  keepText: { fontSize: 14, fontWeight: '700', color: colors.text },
});