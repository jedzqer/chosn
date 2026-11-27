import { Link, useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { ActivityIndicator, Alert, FlatList, Pressable, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { clearDecisions, listDecisions, type HistoryEntry } from '../../history';
import { MODE_LABELS } from '../../types';

export default function HistoryScreen() {
  const [entries, setEntries] = useState<HistoryEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [clearing, setClearing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useFocusEffect(useCallback(() => {
    let active = true;
    setLoading(true);
    setError(null);
    listDecisions()
      .then((records) => {
        if (active) setEntries(records);
      })
      .catch(() => {
        if (active) setError('无法读取决策历史，请返回后重试。');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => { active = false; };
  }, []));

  const clear = async () => {
    setClearing(true);
    setError(null);
    try {
      await clearDecisions();
      setEntries([]);
    } catch {
      setError('无法清空全部历史，请重试。');
    } finally {
      setClearing(false);
    }
  };

  const confirmClear = () => Alert.alert('清空决策历史？', '全部历史记录和其中的图片都会被删除。', [
    { text: '取消', style: 'cancel' },
    { text: '清空', style: 'destructive', onPress: clear },
  ]);

  return (
    <SafeAreaView edges={['bottom', 'left', 'right']} style={styles.root}>
      <FlatList
        data={loading ? [] : entries}
        contentContainerStyle={styles.content}
        keyExtractor={(entry) => entry.id}
        ItemSeparatorComponent={() => <View style={styles.separator} />}
        ListHeaderComponent={
          <>
            {entries.length > 0 && (
              <Pressable
                accessibilityRole="button"
                disabled={loading || clearing}
                onPress={confirmClear}
                style={styles.clear}
              >
                <Text style={[styles.clearText, (loading || clearing) && styles.disabled]}>
                  {clearing ? '正在清空…' : '清空历史'}
                </Text>
              </Pressable>
            )}
            {error && <Text style={styles.error}>{error}</Text>}
          </>
        }
        ListEmptyComponent={
          loading ? <ActivityIndicator /> : (
            error ? undefined : <Text style={styles.empty}>暂无决策历史。完成一次决策后，记录会显示在这里。</Text>
          )
        }
        renderItem={({ item }) => (
          <Link href={{ pathname: '/history/[id]', params: { id: item.id } }} asChild>
            <Pressable accessibilityRole="button" disabled={clearing} style={styles.record}>
              <View style={styles.recordBody}>
                <Text numberOfLines={2} style={styles.question}>{item.draft.question.trim()}</Text>
                <Text style={styles.meta}>
                  {MODE_LABELS[item.draft.mode]} · {new Date(item.createdAt).toLocaleString()}
                  {item.photos.length > 0 && ` · ${item.photos.length} 张图片`}
                </Text>
              </View>
              <Text accessible={false} style={styles.chevron}>›</Text>
            </Pressable>
          </Link>
        )}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  content: { padding: 20 },
  separator: { height: 10 },
  clear: { alignSelf: 'flex-end', minHeight: 44, justifyContent: 'center', paddingHorizontal: 12 },
  clearText: { color: '#b91c1c', fontSize: 15, fontWeight: '600' },
  disabled: { opacity: 0.5 },
  error: { color: '#b91c1c', marginBottom: 12 },
  empty: { color: '#475569', textAlign: 'center', marginTop: 24, lineHeight: 22 },
  record: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    padding: 14,
    borderWidth: 1,
    borderColor: '#e2e8f0',
    borderRadius: 8,
  },
  recordBody: { flex: 1, gap: 6 },
  question: { color: '#0f172a', fontSize: 17, fontWeight: '600' },
  meta: { color: '#475569', fontSize: 13 },
  chevron: { color: '#64748b', fontSize: 24 },
});
