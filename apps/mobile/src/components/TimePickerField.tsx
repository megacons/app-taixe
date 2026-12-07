import { useState, useRef, useCallback } from 'react';
import {
  View, Text, TouchableOpacity, StyleSheet, Modal, ScrollView,
} from 'react-native';
import { Colors } from '@/constants/colors';

interface Props {
  label:     string;
  value:     string;
  onChange:  (time: string) => void;
  required?: boolean;
  error?:    string;
}

const ITEM_H  = 50;
const VISIBLE = 5;
const PAD     = Math.floor(VISIBLE / 2);

const HOURS   = Array.from({ length: 24 }, (_, i) => i);
const MINUTES = Array.from({ length: 60 }, (_, i) => i);

// 3 lần lặp — luôn ở khối giữa
const makeData = (arr: number[]) => [...arr, ...arr, ...arr];

function WheelColumn({ items, selected, onSelect }: {
  items: number[]; selected: number; onSelect: (v: number) => void;
}) {
  const data   = makeData(items);
  const selIdx = Math.max(0, items.indexOf(selected));
  const initY  = (items.length + selIdx) * ITEM_H;

  const ref    = useRef<ScrollView>(null);
  const timer  = useRef<ReturnType<typeof setTimeout> | null>(null);
  const moving = useRef(false);

  const snap = useCallback((y: number) => {
    moving.current = false;
    if (timer.current) clearTimeout(timer.current);
    const idx  = Math.round(y / ITEM_H);
    const c    = Math.max(0, Math.min(idx, data.length - 1));
    const val  = data[c];
    const midY = (items.length + Math.max(0, items.indexOf(val))) * ITEM_H;
    ref.current?.scrollTo({ y: midY, animated: false });
    onSelect(val);
  }, [data, items, onSelect]);

  return (
    <View style={W.col}>
      <View pointerEvents="none" style={W.band} />
      <ScrollView
        ref={ref}
        showsVerticalScrollIndicator={false}
        snapToInterval={ITEM_H}
        decelerationRate={0.92}
        contentOffset={{ x: 0, y: initY }}
        contentContainerStyle={{ paddingVertical: ITEM_H * PAD }}
        scrollEventThrottle={16}
        style={W.list}
        onMomentumScrollBegin={() => { moving.current = true; }}
        onMomentumScrollEnd={e => snap(e.nativeEvent.contentOffset.y)}
        onScrollEndDrag={e => {
          const y = e.nativeEvent.contentOffset.y;
          timer.current = setTimeout(() => {
            if (!moving.current) snap(y);
          }, 60);
        }}
      >
        {data.map((val, i) => (
          <View key={i} style={W.item}>
            <Text style={[W.txt, val === selected && W.txActive]}>
              {String(val).padStart(2, '0')}
            </Text>
          </View>
        ))}
      </ScrollView>
    </View>
  );
}

export default function TimePickerField({ label, value, onChange, required, error }: Props) {
  const [show, setShow] = useState(false);
  const parse = (t: string) => {
    const [h, m] = (t || '').split(':');
    return { h: parseInt(h) || 0, m: parseInt(m) || 0 };
  };
  const [selH, setSelH] = useState(() => parse(value).h);
  const [selM, setSelM] = useState(() => parse(value).m);

  const open = () => {
    const { h, m } = parse(value);
    setSelH(h); setSelM(m);
    setShow(true);
  };
  const confirm = () => {
    onChange(`${String(selH).padStart(2, '0')}:${String(selM).padStart(2, '0')}`);
    setShow(false);
  };

  return (
    <View style={S.wrapper}>
      <Text style={S.label}>
        {label}{required && <Text style={S.req}> *</Text>}
      </Text>
      <TouchableOpacity style={[S.field, error ? S.fieldErr : null]} onPress={open} activeOpacity={0.8}>
        <Text style={S.icon}>🕐</Text>
        <Text style={[S.val, !value && { color: Colors.gray400 }]}>{value || '--:--'}</Text>
        <Text style={S.arrow}>▾</Text>
      </TouchableOpacity>
      {error ? <Text style={S.errTxt}>{error}</Text> : null}

      <Modal visible={show} transparent animationType="fade" onRequestClose={() => setShow(false)}>
        {/* Overlay đơn giản — không có responder, không có TouchableOpacity bọc ngoài */}
        <View style={S.overlay}>
          <View style={S.card}>

            <View style={S.liveRow}>
              <Text style={S.liveTxt}>
                {String(selH).padStart(2, '0')}
                <Text style={S.liveSep}>:</Text>
                {String(selM).padStart(2, '0')}
              </Text>
            </View>

            <View style={S.colLabels}>
              <Text style={S.colLbl}>Giờ</Text>
              <View style={{ width: 20 }} />
              <Text style={S.colLbl}>Phút</Text>
            </View>

            <View style={S.drums}>
              <WheelColumn items={HOURS}   selected={selH} onSelect={setSelH} />
              <Text style={S.sep}>:</Text>
              <WheelColumn items={MINUTES} selected={selM} onSelect={setSelM} />
            </View>

            <View style={S.footer}>
              <TouchableOpacity style={S.btnNo}  onPress={() => setShow(false)}>
                <Text style={S.btnNoTxt}>Hủy</Text>
              </TouchableOpacity>
              <TouchableOpacity style={S.btnYes} onPress={confirm}>
                <Text style={S.btnYesTxt}>Xác nhận</Text>
              </TouchableOpacity>
            </View>

          </View>
        </View>
      </Modal>
    </View>
  );
}

const W = StyleSheet.create({
  col:  { flex: 1 },
  band: {
    position: 'absolute', top: ITEM_H * PAD, left: 4, right: 4, height: ITEM_H,
    backgroundColor: 'rgba(255,255,255,0.08)',
    borderTopWidth: 1, borderBottomWidth: 1,
    borderColor: 'rgba(255,255,255,0.18)', borderRadius: 8,
  },
  list:     { height: ITEM_H * VISIBLE },
  item:     { height: ITEM_H, justifyContent: 'center', alignItems: 'center' },
  txt:      { fontSize: 20, color: 'rgba(255,255,255,0.28)' },
  txActive: { fontSize: 30, color: '#fff', fontWeight: '700' },
});

const S = StyleSheet.create({
  wrapper: { flex: 1 },
  label:   { fontSize: 13, fontWeight: '600', color: Colors.gray700, marginBottom: 6 },
  req:     { color: Colors.error },
  field:   { flexDirection: 'row', alignItems: 'center', borderWidth: 1, borderColor: Colors.gray300, borderRadius: 8, paddingHorizontal: 12, paddingVertical: 12, backgroundColor: Colors.white, minHeight: 46 },
  fieldErr:{ borderColor: Colors.error },
  icon:    { fontSize: 16, marginRight: 8 },
  val:     { flex: 1, fontSize: 15, color: Colors.gray900 },
  arrow:   { fontSize: 13, color: Colors.gray500 },
  errTxt:  { fontSize: 12, color: Colors.error, marginTop: 4 },

  overlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.55)', justifyContent: 'center', alignItems: 'center' },
  card:    { backgroundColor: '#1c1c2e', borderRadius: 20, width: 300, elevation: 14, shadowColor: '#000', shadowOffset: { width: 0, height: 10 }, shadowOpacity: 0.4, shadowRadius: 24 },

  liveRow: { alignItems: 'center', paddingTop: 20, paddingBottom: 6 },
  liveTxt: { fontSize: 44, fontWeight: '800', color: '#fff', letterSpacing: 4 },
  liveSep: { color: 'rgba(255,255,255,0.35)' },

  colLabels: { flexDirection: 'row', paddingHorizontal: 12, paddingBottom: 4 },
  colLbl:    { flex: 1, textAlign: 'center', fontSize: 11, fontWeight: '700', color: 'rgba(255,255,255,0.35)', letterSpacing: 1.5, textTransform: 'uppercase' },

  drums: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 12 },
  sep:   { fontSize: 26, fontWeight: '800', color: 'rgba(255,255,255,0.25)', marginHorizontal: 2 },

  footer:    { flexDirection: 'row', padding: 16, gap: 10, borderTopWidth: 1, borderTopColor: 'rgba(255,255,255,0.08)' },
  btnNo:     { flex: 1, paddingVertical: 12, borderRadius: 10, borderWidth: 1, borderColor: 'rgba(255,255,255,0.2)', alignItems: 'center' },
  btnNoTxt:  { fontSize: 15, fontWeight: '600', color: 'rgba(255,255,255,0.6)' },
  btnYes:    { flex: 1, paddingVertical: 12, borderRadius: 10, backgroundColor: Colors.primary, alignItems: 'center' },
  btnYesTxt: { fontSize: 15, fontWeight: '700', color: '#fff' },
});
