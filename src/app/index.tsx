import { randomUUID } from 'expo-crypto';
import * as ImagePicker from 'expo-image-picker';
import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Image,
  Keyboard,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { KeyboardAwareScrollView } from 'react-native-keyboard-controller';
import { SafeAreaView } from 'react-native-safe-area-context';
import { DecisionResults } from '../components/DecisionResults';
import { GrooveSlider } from '../components/GrooveSlider';
import { decide } from '../decide';
import { restoreDecision, saveDecision } from '../history';
import { loadApiKey, loadModel } from '../storage';
import { MODE_LABELS, type DecisionDraft, type DraftOption, type Mode, type Option, type Photo, type Result } from '../types';

const MODES: Mode[] = ['yesno', 'choice', 'multi'];

/**
 * Tightest per-request image cap across the Decisions adapters (4 for the Cloudflare
 * Clef models, 16 for Mercury/Baseten, 128 for Luna). Staying at the floor means
 * switching models in settings can never turn a valid request into a 400.
 */
const MAX_PHOTOS = 4;

export default function EditorScreen() {
  const { restore: restoreId } = useLocalSearchParams<{ restore?: string }>();
  const [situation, setSituation] = useState('');
  const [question, setQuestion] = useState('');
  const [modeIndex, setModeIndex] = useState(0);
  const [yes, setYes] = useState('');
  const [no, setNo] = useState('');
  const [items, setItems] = useState<DraftOption[]>([
    { id: '1', label: '', when: '', whenNot: '' },
    { id: '2', label: '', when: '', whenNot: '' },
  ]);
  const [optionsOpen, setOptionsOpen] = useState(true);
  const [photos, setPhotos] = useState<Photo[]>([]);
  const [results, setResults] = useState<Result[] | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const sending = useRef(false);
  const releaseDraftPhotos = useRef<(() => void) | null>(null);

  useEffect(() => () => releaseDraftPhotos.current?.(), []);

  useEffect(() => {
    if (!restoreId || loading) return;
    let active = true;
    restoreDecision(restoreId)
      .then((entry) => {
        if (!active) {
          entry?.releasePhotos();
          return;
        }
        if (!entry) {
          setError('这条决策记录已不存在。');
          return;
        }
        const { draft } = entry;
        releaseDraftPhotos.current?.();
        releaseDraftPhotos.current = entry.releasePhotos;
        setSituation(draft.situation);
        setQuestion(draft.question);
        setModeIndex(MODES.indexOf(draft.mode));
        setYes(draft.yes);
        setNo(draft.no);
        setItems(draft.items);
        setPhotos(entry.photos);
        setResults(entry.results);
        setOptionsOpen(true);
        setError(null);
      })
      .catch(() => {
        if (active) setError('无法恢复决策记录或图片，请重试。');
      })
      .finally(() => {
        if (active) router.setParams({ restore: undefined });
      });
    return () => { active = false; };
  }, [loading, restoreId]);

  const mode = MODES[modeIndex];
  const listOptions: Option[] = items
    .filter((i) => i.label.trim())
    .map((i) => ({
      label: i.label.trim(),
      when: i.when.trim() || undefined,
      whenNot: mode === 'multi' ? i.whenNot.trim() || undefined : undefined,
    }));
  const hasDuplicate = new Set(listOptions.map((o) => o.label)).size !== listOptions.length;
  const optionsValid = mode === 'yesno' || (listOptions.length >= 2 && !hasDuplicate);
  const canSend = question.trim().length > 0 && optionsValid && !loading && !restoreId;

  const options =
    mode === 'yesno'
      ? [{ label: yes.trim() || 'yes' }, { label: no.trim() || 'no' }]
      : listOptions;

  const send = async () => {
    if (sending.current) return;
    sending.current = true;
    Keyboard.dismiss();
    setLoading(true);
    setError(null);
    const draft: DecisionDraft = { mode, situation, question, yes, no, items };
    try {
      const [apiKey, model] = await Promise.all([loadApiKey(), loadModel()]);
      if (!apiKey) {
        router.push('/settings');
        return;
      }
      const decision = await decide({ mode, situation, question: question.trim(), options, photos }, apiKey, model);
      setResults(decision);
      setOptionsOpen(false);
      try {
        await saveDecision(draft, photos, decision);
      } catch {
        setError('决策已完成，但未能保存到历史记录。');
      }
    } catch (e) {
      setResults(null);
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      sending.current = false;
      setLoading(false);
    }
  };

  const edit = <T,>(setter: (v: T) => void) => (v: T) => {
    setResults(null);
    setter(v);
  };

  const addPhotos = async () => {
    const room = MAX_PHOTOS - photos.length;
    if (room <= 0) return;
    try {
      const picked = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ['images'],
        allowsMultipleSelection: true,
        selectionLimit: room,
        // Compress hard: the payload travels as base64 inside the JSON request, and
        // each base64 char costs a byte on the wire, so a 12MP photo is ~8MB of
        // text. 0.6 keeps the detail the model needs at a fraction of that.
        quality: 0.6,
        base64: true,
      });
      if (picked.canceled) return;
      const added = picked.assets.flatMap(({ base64, uri }) => {
        if (!base64) return [];
        const png = base64.startsWith('iVBORw0KGgo');
        return [{
          id: randomUUID(),
          uri,
          base64,
          mimeType: png ? 'image/png' : 'image/jpeg',
        }];
      });
      if (added.length) {
        setResults(null);
        setPhotos((prev) => [...prev, ...added].slice(0, MAX_PHOTOS));
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    }
  };

  return (
    <SafeAreaView style={styles.root}>
      {/* `always`, not `handled`: with a keyboard up, `handled` lets the ScrollView
          swallow the first tap on plain views, so taps on the mode track and the
          send button silently did nothing until you tapped twice. */}
      <KeyboardAwareScrollView
        bottomOffset={20}
        contentContainerStyle={styles.container}
        keyboardShouldPersistTaps="always"
        keyboardDismissMode="on-drag"
      >
        <View style={styles.header}>
          <Text style={styles.title}>chosn</Text>
          <View style={styles.headerActions}>
            <Pressable
              accessibilityRole="button"
              disabled={loading || !!restoreId}
              onPress={() => {
                Keyboard.dismiss();
                router.push('/history');
              }}
              style={styles.headerButton}
            >
              <Text style={styles.link}>历史</Text>
            </Pressable>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="设置"
              onPress={() => {
                Keyboard.dismiss();
                router.push('/settings');
              }}
              style={styles.headerButton}
            >
              <Text style={styles.gear}>⚙</Text>
            </Pressable>
          </View>
        </View>

        {restoreId && <ActivityIndicator style={styles.restoreProgress} accessibilityLabel="正在恢复决策" />}
        <View pointerEvents={loading || restoreId ? 'none' : 'auto'}>
          <Text style={styles.label}>情景</Text>
          <TextInput
            style={[styles.input, styles.big]}
            multiline
            value={situation}
            onChangeText={edit(setSituation)}
            placeholder="描述当前的情况(可选)"
            textAlignVertical="top"
          />

          {/* The Decisions API reads images from `state` next to the text, so the
              photos are part of the situation rather than a separate field. */}
          <View style={styles.photoRow}>
            {photos.map((p) => (
              <View key={p.id} style={styles.thumbWrap}>
                <Image source={{ uri: p.uri }} style={styles.thumb} />
                <Pressable
                  style={styles.thumbRemove}
                  hitSlop={6}
                  onPress={() => {
                    setResults(null);
                    setPhotos((prev) => prev.filter((x) => x.id !== p.id));
                  }}
                >
                  <Text style={styles.thumbRemoveText}>×</Text>
                </Pressable>
              </View>
            ))}
            {photos.length < MAX_PHOTOS && (
              <Pressable style={styles.addPhoto} onPress={addPhotos}>
                <Text style={styles.addPhotoText}>＋图片</Text>
              </Pressable>
            )}
          </View>

          <Text style={styles.label}>问题</Text>
          <TextInput
            style={[styles.input, styles.big]}
            multiline
            value={question}
            onChangeText={edit(setQuestion)}
            placeholder="你想决定什么?"
            textAlignVertical="top"
          />

          <Text style={styles.label}>模式</Text>
          <GrooveSlider
            labels={MODES.map((m) => MODE_LABELS[m])}
            value={modeIndex}
            onChange={(v) => {
              setResults(null);
              setModeIndex(v);
              setOptionsOpen(true);
            }}
          />

          <Pressable style={styles.optionsHeader} onPress={() => setOptionsOpen((o) => !o)}>
            <Text style={styles.label}>选项 {optionsOpen ? '▾' : '▸'}</Text>
            {!optionsOpen && <Text style={styles.summary}>{options.map((o) => o.label).join(' / ')}</Text>}
          </Pressable>

          {optionsOpen && mode === 'yesno' && (
            <View style={styles.row}>
              <TextInput
                style={[styles.input, styles.flex, styles.gap]}
                value={yes}
                onChangeText={edit(setYes)}
                placeholder="yes"
              />
              <TextInput
                style={[styles.input, styles.flex]}
                value={no}
                onChangeText={edit(setNo)}
                placeholder="no"
              />
            </View>
          )}

          {optionsOpen && mode !== 'yesno' && (
            <>
              {items.map((o, i) => (
                <View key={o.id} style={styles.card}>
                  <View style={styles.row}>
                    <TextInput
                      style={[styles.input, styles.flex]}
                      value={o.label}
                      onChangeText={(t) => {
                        setResults(null);
                        setItems((os) => os.map((x) => (x.id === o.id ? { ...x, label: t } : x)));
                      }}
                      placeholder={`选项 ${i + 1} 名称`}
                    />
                    {items.length > 2 && (
                      <Pressable
                        style={styles.remove}
                        onPress={() => {
                          setResults(null);
                          setItems((os) => os.filter((x) => x.id !== o.id));
                        }}
                      >
                        <Text style={styles.removeText}>×</Text>
                      </Pressable>
                    )}
                  </View>
                  <TextInput
                    style={styles.input}
                    value={o.when}
                    onChangeText={(t) => {
                      setResults(null);
                      setItems((os) => os.map((x) => (x.id === o.id ? { ...x, when: t } : x)));
                    }}
                    placeholder={mode === 'multi' ? '适用条件:什么时候成立(可选)' : '选择条件:什么时候选它(可选)'}
                  />
                  {mode === 'multi' && (
                    <TextInput
                      style={[styles.input, styles.gapTop]}
                      value={o.whenNot}
                      onChangeText={(t) => {
                        setResults(null);
                        setItems((os) => os.map((x) => (x.id === o.id ? { ...x, whenNot: t } : x)));
                      }}
                      placeholder="不适用条件:什么时候不成立(可选)"
                    />
                  )}
                </View>
              ))}
              <Pressable
                onPress={() => {
                  setResults(null);
                  const id = randomUUID();
                  setItems((os) => [...os, { id, label: '', when: '', whenNot: '' }]);
                }}
              >
                <Text style={styles.link}>+ 添加选项</Text>
              </Pressable>
              {hasDuplicate && <Text style={styles.error}>选项不能重复</Text>}
            </>
          )}

          <Pressable
            onPress={send}
            disabled={!canSend}
            style={[styles.button, !canSend && styles.buttonDisabled]}
          >
            {loading ? <ActivityIndicator color="#fff" /> : <Text style={styles.buttonText}>发送</Text>}
          </Pressable>

          {error && <Text style={styles.error}>{error}</Text>}

          {results && (
            <View style={styles.results}>
              <DecisionResults mode={mode} results={results} />
            </View>
          )}
        </View>
      </KeyboardAwareScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#fff' },
  container: { padding: 20, paddingBottom: 32 },
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  headerActions: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  headerButton: { minWidth: 44, minHeight: 44, alignItems: 'center', justifyContent: 'center' },
  restoreProgress: { marginTop: 12 },
  title: { fontSize: 28, fontWeight: '700' },
  gear: { fontSize: 26, color: '#444' },
  label: { fontSize: 14, color: '#555', marginTop: 16, marginBottom: 6 },
  input: { borderWidth: 1, borderColor: '#ccc', borderRadius: 8, padding: 10, fontSize: 16 },
  big: { minHeight: 110 },
  flex: { flex: 1 },
  gap: { marginRight: 8 },
  card: { marginBottom: 12 },
  row: { flexDirection: 'row', alignItems: 'center', marginBottom: 6 },
  photoRow: { flexDirection: 'row', flexWrap: 'wrap', marginTop: 8 },
  thumbWrap: { marginRight: 8, marginBottom: 8 },
  thumb: { width: 64, height: 64, borderRadius: 8, backgroundColor: '#eee' },
  thumbRemove: {
    position: 'absolute',
    top: -6,
    right: -6,
    width: 20,
    height: 20,
    borderRadius: 10,
    backgroundColor: '#0f172a',
    alignItems: 'center',
    justifyContent: 'center',
  },
  thumbRemoveText: { color: '#fff', fontSize: 14, lineHeight: 16 },
  addPhoto: {
    width: 64,
    height: 64,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#ccc',
    borderStyle: 'dashed',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 8,
  },
  addPhotoText: { color: '#666', fontSize: 12 },
  optionsHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  summary: { flex: 1, textAlign: 'right', color: '#888', marginTop: 16, marginLeft: 12 },
  remove: { paddingHorizontal: 12 },
  removeText: { fontSize: 24, color: '#999' },
  link: { color: '#2563eb', fontSize: 16 },
  button: { backgroundColor: '#2563eb', borderRadius: 8, padding: 14, alignItems: 'center', marginTop: 24 },
  buttonDisabled: { backgroundColor: '#9db8f0' },
  buttonText: { color: '#fff', fontSize: 16, fontWeight: '600' },
  error: { color: '#dc2626', marginTop: 12 },
  gapTop: { marginTop: 8 },
  results: { marginTop: 24 },
});
