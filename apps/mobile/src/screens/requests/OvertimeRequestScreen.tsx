import { useState } from 'react';
import {
  View, Text, TouchableOpacity, ScrollView,
  StyleSheet, Alert, ActivityIndicator,
  KeyboardAvoidingView, Keyboard, Platform, TextInput, Modal,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useNavigation } from '@react-navigation/native';
import { Colors } from '@/constants/colors';
import api from '@/lib/api';
import DatePickerField from '@/components/DatePickerField';
import TimePickerField from '@/components/TimePickerField';

const OVERTIME_TYPES = [
  'Làm thêm ngày thường',
  'Làm thêm ngày nghỉ hằng tuần',
  'Làm thêm ngày lễ',
];

export default function OvertimeRequestScreen() {
  const navigation = useNavigation();

  const [overtimeType, setOvertimeType]       = useState('');
  const [showTypePicker, setShowTypePicker]   = useState(false);
  const [date, setDate]                       = useState<Date | null>(null);
  const [startTime, setStartTime]             = useState('');
  const [endTime, setEndTime]                 = useState('');
  const [reason, setReason]                   = useState('');
  const [loading, setLoading]                 = useState(false);
  const [errors, setErrors]                   = useState<Record<string, string>>({});

  /* ── Validation ── */
  const validate = () => {
    const e: Record<string, string> = {};
    if (!overtimeType)      e.overtimeType = 'Vui lòng chọn loại tăng ca';
    if (!date)              e.date         = 'Vui lòng chọn ngày';
    if (!startTime)         e.startTime    = 'Vui lòng chọn giờ bắt đầu';
    if (!endTime)           e.endTime      = 'Vui lòng chọn giờ kết thúc';
    if (!reason.trim())     e.reason       = 'Vui lòng nhập lý do';
    setErrors(e);
    return Object.keys(e).length === 0;
  };

  /* ── Submit ── */
  const handleSubmit = async () => {
    if (!validate()) return;
    setLoading(true);
    try {
      await api.post('/requests', {
        type:  'overtime',
        title: `Tăng ca - ${overtimeType}`,
        payload: {
          overtime_type:  overtimeType,
          date:           date!.toISOString().slice(0, 10),
          start_time:     startTime,
          end_time:       endTime,
          reason,
        },
      });
      Alert.alert('✅ Đã gửi', 'Yêu cầu tăng ca đã được gửi, chờ duyệt.', [
        { text: 'OK', onPress: () => navigation.goBack() },
      ]);
    } catch (err: any) {
      Alert.alert('Lỗi', err?.response?.data?.message || err?.message || 'Không thể gửi yêu cầu.');
    } finally {
      setLoading(false);
    }
  };

  const clearErr = (key: string) => setErrors(e => ({ ...e, [key]: '' }));

  /* ── UI ── */
  return (
    <SafeAreaView style={S.safe} edges={['top']}>
      {/* Header */}
      <View style={S.header}>
        <TouchableOpacity onPress={() => navigation.goBack()} style={S.backBtn}>
          <Text style={S.backIcon}>←</Text>
        </TouchableOpacity>
        <Text style={S.headerTitle}>Tăng ca</Text>
        <View style={{ width: 36 }} />
      </View>

      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView
          contentContainerStyle={S.content}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
          onScrollBeginDrag={Keyboard.dismiss}
        >
          <View style={S.card}>
            <Text style={S.cardTitle}>Chi tiết yêu cầu</Text>

            {/* Loại tăng ca */}
            <View style={S.fieldGroup}>
              <Text style={S.label}>
                Loại tăng ca <Text style={S.req}>*</Text>
              </Text>
              <TouchableOpacity
                style={[S.selectBox, errors.overtimeType ? S.selectBoxErr : null]}
                onPress={() => setShowTypePicker(true)}
                activeOpacity={0.8}
              >
                <Text style={[S.selectText, !overtimeType && S.placeholder]}>
                  {overtimeType || 'Chọn loại tăng ca'}
                </Text>
                <Text style={S.arrow}>›</Text>
              </TouchableOpacity>
              {errors.overtimeType ? <Text style={S.errText}>{errors.overtimeType}</Text> : null}
            </View>

            {/* Ngày */}
            <DatePickerField
              label="Ngày tăng ca"
              value={date}
              onChange={(d) => { setDate(d); clearErr('date'); }}
              required
              error={errors.date}
            />

            {/* Giờ bắt đầu + kết thúc */}
            <View style={S.timeRow}>
              <TimePickerField
                label="Giờ bắt đầu"
                value={startTime}
                onChange={v => { setStartTime(v); clearErr('startTime'); }}
                required
                error={errors.startTime}
              />
              <View style={{ width: 12 }} />
              <TimePickerField
                label="Giờ kết thúc"
                value={endTime}
                onChange={v => { setEndTime(v); clearErr('endTime'); }}
                required
                error={errors.endTime}
              />
            </View>

            {/* Lý do */}
            <View style={S.fieldGroup}>
              <Text style={S.label}>
                Lý do <Text style={S.req}>*</Text>
              </Text>
              <TextInput
                style={[S.textarea, errors.reason ? S.inputErr : null]}
                value={reason}
                onChangeText={v => { setReason(v); clearErr('reason'); }}
                placeholder="VD: Hoàn thành đơn hàng gấp, hỗ trợ dự án..."
                placeholderTextColor={Colors.gray400}
                multiline
                numberOfLines={4}
                textAlignVertical="top"
              />
              {errors.reason ? <Text style={S.errText}>{errors.reason}</Text> : null}
            </View>
          </View>

          <View style={{ height: 16 }} />
        </ScrollView>
      </KeyboardAvoidingView>

      {/* Footer */}
      <View style={S.footer}>
        <TouchableOpacity style={S.cancelBtn} onPress={() => navigation.goBack()} disabled={loading}>
          <Text style={S.cancelText}>Hủy</Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={[S.submitBtn, loading && S.submitDisabled]}
          onPress={handleSubmit}
          disabled={loading}
          activeOpacity={0.88}
        >
          {loading
            ? <ActivityIndicator color={Colors.white} size="small" />
            : <><Text style={{ fontSize: 16 }}>📤</Text><Text style={S.submitText}>Gửi yêu cầu</Text></>
          }
        </TouchableOpacity>
      </View>

      <Modal visible={showTypePicker} transparent animationType="slide" statusBarTranslucent>
        <View style={M.overlay}>
          <View style={M.sheet}>
            <View style={M.handle} />
            <View style={M.sheetHeader}>
              <TouchableOpacity onPress={() => setShowTypePicker(false)} style={M.closeBtn}>
                <Text style={M.closeText}>✕</Text>
              </TouchableOpacity>
              <Text style={M.sheetTitle}>Chọn</Text>
              <View style={{ width: 32 }} />
            </View>
            {OVERTIME_TYPES.map(t => (
              <TouchableOpacity
                key={t}
                style={M.item}
                onPress={() => {
                  setOvertimeType(t);
                  clearErr('overtimeType');
                  setShowTypePicker(false);
                }}
                activeOpacity={0.7}
              >
                <Text style={[M.itemText, overtimeType === t && M.itemTextActive]}>{t}</Text>
              </TouchableOpacity>
            ))}
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

const S = StyleSheet.create({
  safe:        { flex: 1, backgroundColor: '#f7f8fa' },
  header: {
    backgroundColor: Colors.primary, flexDirection: 'row', alignItems: 'center',
    justifyContent: 'space-between', paddingHorizontal: 16, height: 56,
  },
  backBtn:     { width: 36, height: 36, justifyContent: 'center' },
  backIcon:    { fontSize: 22, color: Colors.white, fontWeight: '700' },
  headerTitle: { flex: 1, fontSize: 17, fontWeight: '700', color: Colors.white, textAlign: 'center' },

  content: { padding: 16, gap: 14, paddingBottom: 32 },

  card: {
    backgroundColor: Colors.white, borderRadius: 14, padding: 16,
    borderWidth: 1, borderColor: Colors.gray200,
    shadowColor: '#000', shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05, shadowRadius: 6, elevation: 1,
  },
  cardTitle: { fontSize: 17, fontWeight: '700', color: Colors.gray900, marginBottom: 16 },

  fieldGroup:  { marginBottom: 14 },
  label:       { fontSize: 13, fontWeight: '600', color: Colors.gray700, marginBottom: 6 },
  req:         { color: Colors.error },
  errText:     { fontSize: 12, color: Colors.error, marginTop: 4 },
  inputErr:    { borderColor: Colors.error },

  selectBox: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
    borderWidth: 1.5, borderColor: Colors.gray300, borderRadius: 10,
    paddingHorizontal: 14, height: 48, backgroundColor: Colors.white,
  },
  selectBoxErr: { borderColor: Colors.error },
  selectText:   { fontSize: 15, color: Colors.gray900 },
  placeholder:  { color: Colors.gray400 },
  arrow:        { fontSize: 20, color: Colors.gray400, marginTop: -2 },

  timeRow: { flexDirection: 'row', alignItems: 'flex-start', marginBottom: 14 },

  textarea: {
    borderWidth: 1.5, borderColor: Colors.gray300, borderRadius: 10,
    padding: 13, fontSize: 15, color: Colors.gray900,
    minHeight: 100, textAlignVertical: 'top', backgroundColor: Colors.white,
  },

  footer: {
    flexDirection: 'row', gap: 10,
    paddingHorizontal: 16,
    paddingBottom: Platform.OS === 'ios' ? 28 : 16,
    paddingTop: 12,
    backgroundColor: Colors.white,
    borderTopWidth: 1, borderTopColor: Colors.gray200,
  },
  cancelBtn:     { flex: 1, height: 52, borderRadius: 12, borderWidth: 1.5, borderColor: Colors.gray300, justifyContent: 'center', alignItems: 'center' },
  cancelText:    { fontSize: 15, fontWeight: '600', color: Colors.gray700 },
  submitBtn: {
    flex: 2, backgroundColor: Colors.primary, borderRadius: 12, height: 52,
    flexDirection: 'row', justifyContent: 'center', alignItems: 'center', gap: 8,
  },
  submitDisabled: { opacity: 0.55 },
  submitText:     { fontSize: 15, fontWeight: '600', color: Colors.white },
});

const M = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.35)',
    justifyContent: 'flex-end',
  },
  sheet: {
    backgroundColor: Colors.white,
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    paddingTop: 0,
    paddingBottom: Platform.OS === 'ios' ? 34 : 24,
  },
  handle: {
    width: 40, height: 4, borderRadius: 2,
    backgroundColor: Colors.gray300,
    alignSelf: 'center',
    marginTop: 10, marginBottom: 4,
  },
  sheetHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingVertical: 14,
    borderBottomWidth: 1,
    borderBottomColor: Colors.gray100,
  },
  sheetTitle:  { fontSize: 17, fontWeight: '700', color: Colors.gray900 },
  closeBtn:    { width: 32, height: 32, justifyContent: 'center', alignItems: 'center' },
  closeText:   { fontSize: 16, color: Colors.gray500, fontWeight: '600' },
  item: {
    paddingHorizontal: 24,
    paddingVertical: 18,
    borderBottomWidth: 1,
    borderBottomColor: Colors.gray100,
  },
  itemText:       { fontSize: 16, color: Colors.primary },
  itemTextActive: { fontWeight: '700' },
});
