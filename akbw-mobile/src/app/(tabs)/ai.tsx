import { notifyError } from '@/lib/notify';
import { Image } from 'expo-image';
import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  Keyboard,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Button } from '@/components/ui';
import { api } from '@/lib/api';
import { AI_ERRORS, AssistantError, streamChat } from '@/lib/assistant';
import { useT } from '@/lib/i18n';
import { useAuth } from '@/lib/auth';
import { formatPrice } from '@/lib/format';
import { chipText, F, label, useColors, useStyles, useTabBarSpace, type Palette } from '@/lib/theme';
import type { AssistantMe, AssistantProduct, AssistantSize, ChatRole, ChatRow, ChatStatus } from '@/lib/types';

type Msg = {
  key: string;
  id?: number;
  role: ChatRole;
  text: string;
  admin?: string;
  product?: ChatRow['ui']['product'];
  cards?: AssistantProduct[];
  size?: AssistantSize | null;
  pending?: boolean;
  error?: boolean;
};

const fromRow = (m: ChatRow): Msg => ({
  key: `h${m.id}`,
  id: m.id,
  role: m.role,
  text: m.ui?.text ?? '',
  admin: m.ui?.admin,
  product: m.ui?.product,
  cards: m.ui?.cards,
  size: m.ui?.size,
});
const lastId = (l: Msg[]) => l.reduce((mx, m) => (m.id && m.id > mx ? m.id : mx), 0);

const SUGGEST = ['Menga qaysi o‘lcham to‘g‘ri keladi?', 'Ofis uchun kiyim tavsiya qil', 'Yangi kelgan kiyimlarni ko‘rsat', 'Qishga nima kiyay?'];

const TOOL_LABEL: Record<string, string> = {
  search_products: 'Katalogdan qidiryapman…',
  get_product: "Mahsulotni ko'ryapman…",
  recommend_size: "O'lchamni hisoblayapman…",
  get_my_orders: "Buyurtmalaringizni ko'ryapman…",
  remember: 'Eslab qolyapman…',
  forget: "Unutyapman…",
};

export default function Assistant() {
  const t = useT();
  const c = useColors();
  const s = useStyles(mk);
  const tabSpace = useTabBarSpace();
  const [kb, setKb] = useState(false);

  // klaviatura ochiq bo'lsa pastki menyu yashiringan — yozish qatori klaviaturaga yopishadi
  useEffect(() => {
    const show = Keyboard.addListener('keyboardWillShow', () => setKb(true));
    const hide = Keyboard.addListener('keyboardWillHide', () => setKb(false));
    return () => {
      show.remove();
      hide.remove();
    };
  }, []);
  const insets = useSafeAreaInsets();
  const token = useAuth((s) => s.token);
  const params = useLocalSearchParams<{ productId?: string; ask?: string; operator?: string }>();
  const [me, setMe] = useState<AssistantMe | null>(null);
  const [msgs, setMsgs] = useState<Msg[]>([]);
  const [threadId, setThreadId] = useState<string | null>(null);
  const [input, setInput] = useState('');
  const [busy, setBusy] = useState(false);
  const [tool, setTool] = useState<string | null>(null);
  const [history, setHistory] = useState(false);
  const [status, setStatus] = useState<ChatStatus>('AI');
  const [loaded, setLoaded] = useState(false);
  const fresh = useRef(false); // «Yangi» bosildi
  const msgsRef = useRef<Msg[]>([]);
  useEffect(() => {
    msgsRef.current = msgs;
  }, [msgs]);
  const handled = useRef<string | null>(null);
  const listRef = useRef<FlatList<Msg>>(null);
  const abortRef = useRef<AbortController | null>(null);
  const seq = useRef(0);
  const productId = params.productId ? Number(params.productId) : null;

  const loadMe = useCallback(() => {
    if (!token) return;
    api.assistantMe().then(setMe).catch(notifyError);
  }, [token]);

  useFocusEffect(loadMe);

  /** Serverdagi holat (javob tugagach — vaqtinchalik kalitlar haqiqiy id bilan almashadi) */
  const sync = useCallback(async (id: string) => {
    const r = await api.assistantThread(id).catch(() => null);
    if (!r) return;
    setMsgs(r.messages.map(fromRow));
    setStatus(r.thread.status);
  }, []);

  // Bitta umumiy chat: ochilganda joriy suhbat
  useEffect(() => {
    if (!token || loaded) return;
    api
      .chatCurrent()
      .then((r) => {
        if (r.thread) {
          setThreadId(r.thread.id);
          setStatus(r.thread.status);
          setMsgs(r.messages.map(fromRow));
        }
      })
      .catch(() => {})
      .finally(() => setLoaded(true));
  }, [token, loaded]);

  // Operator javoblari: operator bilan — 5 s, AI bilan — 20 s
  useFocusEffect(
    useCallback(() => {
      if (!token || !threadId || busy) return;
      const ms = status === 'WAITING' || status === 'OPERATOR' ? 5000 : 20000;
      const timer = setInterval(async () => {
        const r = await api.assistantThread(threadId, lastId(msgsRef.current)).catch(() => null);
        if (!r) return;
        setStatus(r.thread.status);
        if (r.messages.length)
          setMsgs((l) => [...l, ...r.messages.filter((m) => !l.some((x) => x.id === m.id)).map(fromRow)]);
      }, ms);
      return () => clearInterval(timer);
    }, [token, threadId, busy, status]),
  );

  const callOperator = useCallback(async () => {
    try {
      const r = await api.chatOperator(threadId);
      fresh.current = false;
      setThreadId(r.threadId);
      sync(r.threadId);
    } catch (e) {
      notifyError(e);
    }
  }, [threadId, sync]);

  useEffect(() => () => abortRef.current?.abort(), []);

  const send = async (text?: string, ask?: boolean) => {
    const q = (text ?? input).trim();
    if (!q || busy) return;
    let tid = threadId;
    setInput('');
    setBusy(true);
    const n = ++seq.current;
    const aKey = `a${n}`;
    setMsgs((l) => [...l, { key: `u${n}`, role: 'user', text: q }, { key: aKey, role: 'assistant', text: '', pending: true }]);
    const patch = (fn: (m: Msg) => Msg) => setMsgs((l) => l.map((m) => (m.key === aKey ? fn(m) : m)));
    const ac = new AbortController();
    abortRef.current = ac;
    try {
      await streamChat(
        { message: q, threadId, productId, ask, newThread: fresh.current && !threadId },
        (ev, data) => {
          if (ev === 'meta') {
            tid = data.threadId;
            fresh.current = false;
            setThreadId(data.threadId);
          } else if (ev === 'handoff') {
            // AI javob bermaydi — xabar operatorga tushdi
            setStatus(data.status);
            setMsgs((l) => l.filter((m) => m.key !== aKey));
          }
          else if (ev === 'text') {
            setTool(null);
            patch((m) => ({ ...m, text: m.text + data.delta }));
          } else if (ev === 'tool') setTool(data.name);
          else if (ev === 'cards')
            patch((m) => ({
              ...m,
              cards: [...(m.cards ?? []), ...data.products.filter((p: AssistantProduct) => !m.cards?.some((c) => c.id === p.id))],
            }));
          else if (ev === 'size') patch((m) => ({ ...m, size: data }));
          else if (ev === 'error') patch((m) => ({ ...m, error: true, text: m.text || t(AI_ERRORS[data.code] || AI_ERRORS.AI_ERROR) }));
          else if (ev === 'notice') patch((m) => ({ ...m, text: m.text || t(AI_ERRORS.REFUSAL) }));
          else if (ev === 'done' && data?.left != null) setMe((x) => (x ? { ...x, left: data.left } : x));
        },
        ac.signal,
      );
    } catch (e) {
      if (!ac.signal.aborted) {
        const code = e instanceof AssistantError ? e.code : 'AI_ERROR';
        patch((m) => ({ ...m, error: true, text: t(AI_ERRORS[code] ?? AI_ERRORS.AI_ERROR) }));
      }
    } finally {
      patch((m) => ({ ...m, pending: false }));
      setTool(null);
      setBusy(false);
      if (tid && !ac.signal.aborted) sync(tid);
    }
  };

  // Mahsulot sahifasidan «Savol berish» yoki profildan «Operator» — bir marta
  useEffect(() => {
    if (!token || !loaded || busy) return;
    const key = `${params.productId ?? ''}|${params.ask ?? ''}|${params.operator ?? ''}`;
    if (handled.current === key) return;
    handled.current = key;
    if (params.operator) callOperator();
    else if (params.ask && params.productId) send(t('Shu mahsulot haqida savolim bor'), true);
  }, [token, loaded, busy, params.productId, params.ask, params.operator]); // eslint-disable-line react-hooks/exhaustive-deps

  const openThread = async (id: string) => {
    setHistory(false);
    try {
      const r = await api.assistantThread(id);
      setThreadId(id);
      setStatus(r.thread.status);
      setMsgs(r.messages.map(fromRow));
    } catch (e) {
      notifyError(e);
    }
  };

  const newChat = () => {
    abortRef.current?.abort();
    fresh.current = true;
    setMsgs([]);
    setThreadId(null);
    setStatus('AI');
  };

  if (!token)
    return (
      <View style={[s.center, { paddingTop: insets.top }]}>
        <Text style={s.brand}>AKBW CHAT</Text>
        <Text style={s.lead}>{t("Shaxsiy moda yordamchingiz: o'lcham, kiyim tanlash va uslub bo'yicha maslahat beradi.")}</Text>
        <Button title={t('Kirish')} onPress={() => router.push('/login')} style={{ alignSelf: 'stretch' }} />
      </View>
    );

  const aiOff = !!me && !me.enabled;
  const withOperator = status === 'WAITING' || status === 'OPERATOR';

  return (
    <KeyboardAvoidingView
      style={{ flex: 1, backgroundColor: c.bg, backgroundImage: c.glow }}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      keyboardVerticalOffset={Platform.OS === 'ios' ? 0 : 0}>
      <View style={[s.header, { paddingTop: insets.top + 6 }]}>
        <Pressable hitSlop={10} onPress={() => setHistory(true)}>
          <Text style={s.headBtn}>{t('Tarix')}</Text>
        </Pressable>
        <View style={{ alignItems: 'center' }}>
          <Text style={s.brandSmall}>{t('AKBW CHAT')}</Text>
          {withOperator && (
            <Text style={s.status}>
              {t(status === 'WAITING' ? 'Operator kutilmoqda · tez orada shu yerda javob beradi' : 'Operator suhbatda')}
            </Text>
          )}
        </View>
        <View style={{ flexDirection: 'row', gap: 16 }}>
          {!withOperator && (
            <Pressable hitSlop={10} onPress={callOperator}>
              <Text style={s.headBtn}>{t('Operator')}</Text>
            </Pressable>
          )}
          <Pressable hitSlop={10} onPress={newChat}>
            <Text style={s.headBtn}>{t('Yangi')}</Text>
          </Pressable>
        </View>
      </View>

      {
        <FlatList
          ref={listRef}
          data={msgs}
          keyExtractor={(m) => m.key}
          contentContainerStyle={{ padding: 16, gap: 12, flexGrow: 1 }}
          onContentSizeChange={() => listRef.current?.scrollToEnd({ animated: true })}
          keyboardDismissMode="interactive"
          ListEmptyComponent={
            <View style={{ flex: 1, justifyContent: 'center', gap: 14 }}>
              <Text style={s.hello}>{t('AKBW CHAT')}</Text>
              <Text style={s.lead}>
                {aiOff
                  ? t('Savol yozing — AKBW operatori shu yerda javob beradi.')
                  : t("Avval AI javob beradi, kerak bo'lsa AKBW operatori shu yerning o'zida qo'shiladi.")}
              </Text>
              <View style={{ gap: 8, marginTop: 8 }}>
                {!aiOff && SUGGEST.map((q) => (
                  <Pressable key={q} onPress={() => send(t(q))} style={({ pressed }) => [s.suggest, pressed && { opacity: 0.6 }]}>
                    <Text style={s.suggestText}>{t(q)}</Text>
                  </Pressable>
                ))}
              </View>
            </View>
          }
          renderItem={({ item }) => <Bubble m={item} tool={item.pending ? tool : null} />}
        />
      }

      {!aiOff && !withOperator && !!me && <Text style={s.left}>{t('Bugun qoldi: {a} / {b}', { a: me.left, b: me.limit })}</Text>}
      {(
        <View style={[s.inputBar, { paddingBottom: kb ? 10 : tabSpace }]}>
          <TextInput
            value={input}
            onChangeText={setInput}
            placeholder={t('Savol yozing…')}
            placeholderTextColor={c.mute}
            style={s.input}
            multiline
            maxLength={2000}
          />
          <Pressable
            onPress={() => send()}
            disabled={!input.trim() || busy}
            style={({ pressed }) => [s.send, (!input.trim() || busy) && { opacity: 0.35 }, pressed && { opacity: 0.6 }]}>
            {busy ? <ActivityIndicator color={c.onIvory} size="small" /> : <Text style={s.sendText}>↑</Text>}
          </Pressable>
        </View>
      )}

      <Modal visible={history} animationType="slide" presentationStyle="pageSheet" onRequestClose={() => setHistory(false)}>
        <View style={{ flex: 1, backgroundColor: c.bg, backgroundImage: c.glow, padding: 16 }}>
          <View style={[s.header, { paddingTop: 0, paddingHorizontal: 0 }]}>
            <Text style={s.brandSmall}>{t('Suhbatlar')}</Text>
            <Text style={s.headBtn} onPress={() => setHistory(false)}>
              {t('Yopish')}
            </Text>
          </View>
          <ScrollView contentContainerStyle={{ gap: 8 }}>
            {(me?.threads ?? []).length === 0 && <Text style={s.lead}>{t("Hali suhbat yo'q")}</Text>}
            {me?.threads.map((th) => (
              <Pressable key={th.id} onPress={() => openThread(th.id)} style={({ pressed }) => [s.thread, pressed && { opacity: 0.6 }]}>
                <Text style={{ fontSize: 16, color: c.text }} numberOfLines={1}>
                  {th.title || t('Suhbat')}
                </Text>
                <Text style={{ fontSize: 12, color: c.mute }}>{new Date(th.updatedAt).toLocaleDateString()}</Text>
              </Pressable>
            ))}
            {!!me?.memories?.length && (
              <View style={{ marginTop: 20, gap: 6 }}>
                <Text style={{ fontSize: 14, fontWeight: '700', color: c.mute }}>{t('AI siz haqingizda eslab qolgan')}</Text>
                {me.memories.map((m) => (
                  <Text key={m.id} style={{ fontSize: 14, color: c.text }}>
                    • {m.fact}
                  </Text>
                ))}
              </View>
            )}
          </ScrollView>
        </View>
      </Modal>
    </KeyboardAvoidingView>
  );
}

function Bubble({ m, tool }: { m: Msg; tool: string | null }) {
  const t = useT();
  const c = useColors();
  const s = useStyles(mk);
  const mine = m.role === 'user';
  if (m.role === 'system')
    return (
      <View style={{ alignItems: 'center' }}>
        <Text style={s.system}>{m.text}</Text>
      </View>
    );
  const op = m.role === 'operator';
  return (
    <View style={{ alignItems: mine ? 'flex-end' : 'flex-start', gap: 8 }}>
      {m.product && (
        <Pressable
          onPress={() => router.push({ pathname: '/product/[id]', params: { id: String(m.product!.id) } })}
          style={({ pressed }) => [s.productCard, pressed && { opacity: 0.7 }]}>
          <Image source={m.product.image} style={s.productImg} contentFit="cover" />
          <View style={{ flexShrink: 1 }}>
            <Text style={{ fontSize: 11, color: c.mute }}>{m.product.brand}</Text>
            <Text style={s.cardName} numberOfLines={2}>
              {m.product.name}
            </Text>
            <Text style={s.cardPrice}>{formatPrice(m.product.price)}</Text>
          </View>
        </Pressable>
      )}
      {op && <Text style={s.opName}>{t('{name} · AKBW operatori', { name: m.admin ?? '' })}</Text>}
      {(!!m.text || m.pending) && (
        <View style={[s.bubble, mine ? s.mine : op ? s.operator : s.theirs, m.error && { backgroundColor: 'rgba(224,137,111,0.14)' }]}>
          {m.text ? (
            <Text style={[s.msg, mine && { color: c.onIvory }, m.error && { color: c.sale }]}>{m.text}</Text>
          ) : (
            <Text style={[s.msg, { color: c.mute }]}>{tool ? t(TOOL_LABEL[tool] ?? 'Ishlayapman…') : t('Yozyapti…')}</Text>
          )}
        </View>
      )}
      {m.size && (
        <View style={s.size}>
          <Text style={s.sizeBig}>{m.size.size}</Text>
          <Text style={s.sizeText}>
            {m.size.product_name ? `${m.size.product_name}\n` : ''}
            {t("{n} o'tirish", { n: t(m.size.fit === 'tight' ? 'Tor' : m.size.fit === 'loose' ? 'Keng' : 'Odatiy') })}
            {m.size.between_sizes ? t(" · o'lchamlar orasida") : ''}
          </Text>
        </View>
      )}
      {!!m.cards?.length && (
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 10 }} style={{ alignSelf: 'stretch' }}>
          {m.cards.map((p) => (
            <Pressable
              key={p.id}
              onPress={() => router.push({ pathname: '/product/[id]', params: { id: String(p.id) } })}
              style={({ pressed }) => [s.card, pressed && { opacity: 0.7 }]}>
              <Image source={p.image} style={s.cardImg} contentFit="cover" />
              <Text style={s.cardName} numberOfLines={2}>
                {p.name}
              </Text>
              <Text style={s.cardPrice}>{formatPrice(p.price)}</Text>
            </Pressable>
          ))}
        </ScrollView>
      )}
    </View>
  );
}

const mk = (c: Palette) =>
  StyleSheet.create({
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 24, gap: 16, backgroundColor: c.bg, backgroundImage: c.glow },
  brand: { fontFamily: F.display, fontSize: 32, letterSpacing: 3, color: c.text },
  brandSmall: { fontFamily: F.display, fontSize: 20, letterSpacing: 2, color: c.text },
  lead: { fontSize: 16, color: c.mute, textAlign: 'center', lineHeight: 23 },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingBottom: 10,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: c.line,
  },
  headBtn: { ...chipText(), color: c.text },
  hello: { fontFamily: F.serif, fontSize: 28, color: c.text, textAlign: 'center' },
  suggest: { backgroundColor: c.s1, borderRadius: 16, borderWidth: 1, borderColor: c.line, paddingHorizontal: 16, paddingVertical: 12 },
  suggestText: { fontSize: 14, color: c.text },
  bubble: { maxWidth: '85%', borderRadius: 18, paddingHorizontal: 14, paddingVertical: 10 },
  mine: { backgroundColor: c.ivory, borderBottomRightRadius: 6 },
  theirs: { backgroundColor: c.s1, borderBottomLeftRadius: 6 },
  msg: { fontSize: 16, lineHeight: 22, color: c.text },
  size: { flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: c.s1, borderRadius: 16, padding: 12, borderWidth: 1, borderColor: c.line },
  sizeBig: { fontSize: 24, fontWeight: '800', color: c.text, minWidth: 44, textAlign: 'center' },
  sizeText: { fontSize: 14, color: c.mute, lineHeight: 19 },
  card: { width: 140, backgroundColor: c.s1, borderRadius: 14, padding: 8 },
  cardImg: { width: '100%', height: 160, borderRadius: 10, backgroundColor: c.s2 },
  cardName: { fontSize: 12, color: c.text, marginTop: 6 },
  cardPrice: { fontSize: 14, fontWeight: '700', color: c.text, marginTop: 2 },
  inputBar: { flexDirection: 'row', alignItems: 'flex-end', gap: 8, paddingHorizontal: 12, paddingTop: 8, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: c.line },
  input: {
    flex: 1,
    minHeight: 44,
    maxHeight: 120,
    backgroundColor: c.s1,
    borderRadius: 22,
    borderWidth: 1,
    borderColor: c.line,
    paddingHorizontal: 16,
    paddingTop: 12,
    paddingBottom: 12,
    fontSize: 16,
    color: c.text,
  },
  send: { width: 44, height: 44, borderRadius: 22, backgroundColor: c.ivory, alignItems: 'center', justifyContent: 'center' },
  sendText: { color: c.onIvory, fontSize: 20, fontWeight: '700' },
  thread: { backgroundColor: c.s1, borderRadius: 14, padding: 14, gap: 4 },
  left: { fontSize: 11, color: c.mute, textAlign: 'center', paddingBottom: 6 },
  status: { fontSize: 11, color: c.mute, marginTop: 2 },
  system: { fontSize: 12, color: c.mute, borderWidth: 1, borderStyle: 'dashed', borderColor: c.line, borderRadius: 999, paddingHorizontal: 12, paddingVertical: 4, textAlign: 'center' },
  operator: { backgroundColor: 'rgba(138,98,67,0.28)', borderWidth: 1, borderColor: 'rgba(138,98,67,0.6)', borderBottomLeftRadius: 6 },
  opName: { fontSize: 11, color: '#d9b48f', marginBottom: -4 },
  productCard: { flexDirection: 'row', gap: 10, alignItems: 'center', maxWidth: '85%', backgroundColor: c.s1, borderRadius: 14, padding: 8, borderWidth: 1, borderColor: c.line },
  productImg: { width: 44, height: 56, borderRadius: 8, backgroundColor: c.s2 },
});
