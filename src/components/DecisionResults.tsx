import { StyleSheet, Text, View } from 'react-native';
import type { Mode, Result } from '../types';

const MULTI_THRESHOLD = 0.5;

/** Green for the dominant option(s), red for the rest; stronger the further from the boundary. */
function resultColor(mode: Mode, p: number, max: number): string {
  const dominant = mode === 'multi' ? p > MULTI_THRESHOLD : p === max;
  if (dominant) {
    const t = mode === 'multi' ? (p - MULTI_THRESHOLD) / (1 - MULTI_THRESHOLD) : p;
    return `hsl(142, 65%, ${62 - 30 * Math.min(1, Math.max(0, t))}%)`;
  }
  const ref = mode === 'multi' ? MULTI_THRESHOLD : max || 1;
  const t = 1 - Math.min(1, Math.max(0, p / ref));
  return `hsl(0, 75%, ${62 - 20 * t}%)`;
}

export function DecisionResults({ mode, results }: { mode: Mode; results: Result[] }) {
  const max = Math.max(...results.map((result) => result.probability));
  return (
    <View style={styles.results}>
      {results.map(({ label, probability }, index) => {
        const color = resultColor(mode, probability, max);
        const width = `${Math.min(1, Math.max(0, probability)) * 100}%` as const;
        return (
          <View key={index} style={styles.result}>
            <View style={styles.head}>
              <Text style={styles.label}>{label}</Text>
              <Text style={[styles.percentage, { color }]}>{(probability * 100).toFixed(1)}%</Text>
            </View>
            <View style={styles.track}>
              <View style={[styles.bar, { width, backgroundColor: color }]} />
            </View>
          </View>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  results: { gap: 14 },
  result: { gap: 4 },
  head: { flexDirection: 'row', justifyContent: 'space-between', gap: 8 },
  label: { fontSize: 16, flexShrink: 1 },
  percentage: { fontSize: 16, fontWeight: '600' },
  track: { height: 12, backgroundColor: '#eee', borderRadius: 6, overflow: 'hidden' },
  bar: { height: '100%' },
});
