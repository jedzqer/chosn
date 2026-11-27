import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { ActivityIndicator, Alert, Image, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { DecisionResults } from '../../components/DecisionResults';
import { deleteDecision, loadDecision, type HistoryEntry } from '../../history';
import { MODE_LABELS } from '../../types';

export default function HistoryDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const [entry, setEntry] = useState<HistoryEntry | null | undefined>();
  const [error, setError] = useState<string | null>(null);
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    let active = true;
    loadDecision(id)
      .then((record) => {
        if (active) setEntry(record);
      })
      .catch(() => {
        if (!active) return;
        setEntry(null);
        setError('无法读取这条记录，请返回后重试。');
      });
    return () => { active = false; };
  }, [id]);

  const remove = async () => {
    setDeleting(true);
    setError(null);
    try {
      await deleteDecision(id);
      router.dismissTo('/history');
    } catch {
      setError('无法删除这条记录，请重试。');
      setDeleting(false);
    }
  };

  const confirmDelete = () => Alert.alert('删除这条决策？', '这条记录及其中的图片都会被删除。', [
    { text: '取消', style: 'cancel' },
    { text: '删除', style: 'destructive', onPress: remove },
  ]);

  return (
    <SafeAreaView edges={['bottom', 'left', 'right']} style={styles.root}>
      <ScrollView contentContainerStyle={styles.content}>
        {entry === undefined && <ActivityIndicator />}
        {entry === null && !error && <Text style={styles.meta}>这条决策记录已不存在。</Text>}
        {entry && (
          <>
            <Text style={styles.question}>{entry.draft.question.trim()}</Text>
            <Text style={styles.meta}>
              {MODE_LABELS[entry.draft.mode]} · {new Date(entry.createdAt).toLocaleString()}
            </Text>
            <Text style={styles.heading}>决策结果</Text>
            <DecisionResults mode={entry.draft.mode} results={entry.results} />

            {!!entry.draft.situation.trim() && (
              <>
                <Text style={styles.heading}>情景</Text>
                <Text style={styles.body}>{entry.draft.situation}</Text>
              </>
            )}
            {entry.photos.length > 0 && (
              <>
                <Text style={styles.heading}>图片</Text>
                <ScrollView horizontal contentContainerStyle={styles.photos}>
                  {entry.photos.map((photo, index) => (
                    <Image
                      key={photo.id}
                      source={{ uri: photo.uri }}
                      accessible
                      accessibilityLabel={`情景图片 ${index + 1}`}
                      resizeMode="contain"
                      resizeMethod="resize"
                      style={styles.photo}
                    />
                  ))}
                </ScrollView>
              </>
            )}
            {entry.draft.mode !== 'yesno' && (
              <>
                <Text style={styles.heading}>选项</Text>
                <View style={styles.options}>
                  {entry.draft.items.filter((item) => item.label.trim()).map((item) => (
                    <View key={item.id} style={styles.option}>
                      <Text style={styles.optionTitle}>{item.label}</Text>
                      {!!item.when.trim() && (
                        <Text style={styles.body}>
                          {entry.draft.mode === 'multi' ? '适用条件' : '选择条件'}　{item.when}
                        </Text>
                      )}
                      {entry.draft.mode === 'multi' && !!item.whenNot.trim() && (
                        <Text style={styles.body}>不适用条件　{item.whenNot}</Text>
                      )}
                    </View>
                  ))}
                </View>
              </>
            )}
            <Pressable
              accessibilityRole="button"
              disabled={deleting}
              onPress={() => router.dismissTo({ pathname: '/', params: { restore: entry.id } })}
              style={[styles.restore, deleting && styles.disabled]}
            >
              <Text style={styles.restoreText}>恢复到编辑器</Text>
            </Pressable>
            <Pressable accessibilityRole="button" disabled={deleting} onPress={confirmDelete} style={styles.remove}>
              <Text style={[styles.error, deleting && styles.disabled]}>
                {deleting ? '正在删除…' : '删除这条记录'}
              </Text>
            </Pressable>
          </>
        )}
        {error && <Text style={styles.error}>{error}</Text>}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  content: { padding: 20, paddingBottom: 32 },
  question: { color: '#0f172a', fontSize: 24, fontWeight: '700', marginBottom: 8 },
  meta: { color: '#475569', fontSize: 14 },
  heading: { color: '#0f172a', fontSize: 16, fontWeight: '600', marginTop: 24, marginBottom: 10 },
  body: { color: '#334155', fontSize: 15, lineHeight: 22 },
  photos: { gap: 10 },
  photo: { backgroundColor: '#f1f5f9', borderRadius: 8, width: 176, height: 176 },
  options: { gap: 8 },
  option: { borderWidth: 1, borderColor: '#e2e8f0', borderRadius: 8, padding: 12, gap: 4 },
  optionTitle: { color: '#0f172a', fontSize: 16, fontWeight: '600' },
  restore: { backgroundColor: '#2563eb', borderRadius: 8, padding: 14, alignItems: 'center', marginTop: 24 },
  restoreText: { color: '#fff', fontSize: 16, fontWeight: '600' },
  remove: { alignItems: 'center', padding: 14, marginTop: 8 },
  error: { color: '#b91c1c' },
  disabled: { opacity: 0.5 },
});
