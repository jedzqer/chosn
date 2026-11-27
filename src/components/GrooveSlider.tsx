import { useEffect, useRef, useState, type ComponentRef } from 'react';
import {
  Animated,
  Pressable,
  StyleSheet,
  Text,
  View,
  type LayoutChangeEvent,
} from 'react-native';

/**
 * A recessed track with a knob that snaps to each segment.
 *
 * Taps and drags take deliberately different paths, because mixing them on one
 * responder proved unreliable on Android:
 *
 * - A tap is handled by one `Pressable` per segment, so the index comes from
 *   *which segment was pressed* — no coordinate maths, nothing to get wrong.
 * - A drag is claimed by the container only after the finger moves past
 *   `DRAG_SLOP`, and maps `pageX` to an index using the track's measured screen
 *   position. `locationX` is avoided entirely: it is relative to whatever view
 *   happened to be the touch target (the knob, a label), which is how taps used
 *   to land on the opposite end.
 */
type Props = {
  labels: string[];
  /** Index of the selected segment, 0-based. */
  value: number;
  onChange: (index: number) => void;
};

const TRACK_HEIGHT = 40;
const KNOB_INSET = 4;
/** The knob's own height, i.e. the groove depth it has to sit inside. */
const KNOB_HEIGHT = TRACK_HEIGHT - KNOB_INSET * 2;
/** Horizontal travel before a touch counts as a drag rather than a tap. */
const DRAG_SLOP = 6;

export function GrooveSlider({ labels, value, onChange }: Props) {
  const [width, setWidth] = useState(0);
  // `useState` initialiser rather than `useRef(...).current`: creating the node
  // during render is a ref read, which `react-hooks/refs` rejects.
  const [position] = useState(() => new Animated.Value(value));
  const lastIndex = useRef(value);

  // The host instance (not a `View` value): `measureInWindow` lives on it.
  const trackRef = useRef<ComponentRef<typeof View>>(null);
  /** Screen-space left edge of the track — re-measured on every touch because the page scrolls. */
  const originX = useRef(0);
  const touchStartX = useRef(0);

  const segment = width / labels.length;

  useEffect(() => {
    if (lastIndex.current === value) return;
    lastIndex.current = value;
    Animated.timing(position, {
      toValue: value,
      duration: 160,
      useNativeDriver: true,
    }).start();
  }, [value, position]);

  const measure = () => {
    trackRef.current?.measureInWindow((x, _y, w) => {
      originX.current = x;
      if (w > 0) setWidth((prev) => (Math.abs(prev - w) < 0.5 ? prev : w));
    });
  };

  const onLayout = (e: LayoutChangeEvent) => {
    setWidth(e.nativeEvent.layout.width);
    measure();
  };

  /** Index under an absolute screen x. */
  const indexAt = (pageX: number) => {
    if (segment <= 0) return value;
    return Math.min(labels.length - 1, Math.max(0, Math.floor((pageX - originX.current) / segment)));
  };

  const pick = (next: number) => {
    if (next !== value) onChange(next);
  };

  return (
    <View
      ref={trackRef}
      style={styles.track}
      onLayout={onLayout}
      // Runs on every touch-down without taking the responder, so the origin is
      // fresh by the time a drag starts (the page may have scrolled since layout).
      onStartShouldSetResponder={(e) => {
        touchStartX.current = e.nativeEvent.pageX;
        measure();
        return false;
      }}
      // Only a horizontal move past the slop becomes our drag; anything else is
      // left to the ScrollView so the page still scrolls from here.
      onMoveShouldSetResponder={(e) => Math.abs(e.nativeEvent.pageX - touchStartX.current) > DRAG_SLOP}
      onResponderGrant={(e) => pick(indexAt(e.nativeEvent.pageX))}
      onResponderMove={(e) => pick(indexAt(e.nativeEvent.pageX))}
      onResponderTerminationRequest={() => true}
    >
      {/* The recess is one rounded rim with a dark top/side edge and a lit bottom
          edge. Drawn as borders rather than straight lines so the depth follows
          the rounded caps instead of stopping short of them. */}
      <View style={styles.grooveRim} pointerEvents="none" />

      {segment > 0 && (
        <Animated.View
          pointerEvents="none"
          style={[
            styles.knob,
            {
              width: segment - KNOB_INSET * 2,
              transform: [
                {
                  translateX: position.interpolate({
                    inputRange: labels.map((_, i) => i),
                    outputRange: labels.map((_, i) => i * segment),
                  }),
                },
              ],
            },
          ]}
        />
      )}

      {/* Rendered last so the captions sit on top of the knob. */}
      {labels.map((label, i) => (
        <Pressable
          key={label}
          style={styles.segment}
          onPress={() => pick(i)}
          accessibilityRole="button"
          accessibilityState={{ selected: i === value }}
          accessibilityLabel={label}
        >
          <Text style={[styles.label, i === value && styles.labelActive]} pointerEvents="none">
            {label}
          </Text>
        </Pressable>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  track: {
    height: TRACK_HEIGHT,
    borderRadius: TRACK_HEIGHT / 2,
    backgroundColor: '#eff2f6',
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 2,
  },
  grooveRim: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    borderRadius: TRACK_HEIGHT / 2,
    borderWidth: 1,
    borderTopColor: 'rgba(15, 23, 42, 0.13)',
    borderLeftColor: 'rgba(15, 23, 42, 0.07)',
    borderRightColor: 'rgba(15, 23, 42, 0.07)',
    borderBottomColor: 'rgba(255, 255, 255, 0.95)',
  },
  knob: {
    position: 'absolute',
    left: KNOB_INSET,
    top: KNOB_INSET,
    height: KNOB_HEIGHT,
    borderRadius: KNOB_HEIGHT / 2,
    backgroundColor: '#fff',
    borderWidth: 1,
    borderColor: '#dde3ec',
    elevation: 2,
    shadowColor: '#0f172a',
    shadowOpacity: 0.12,
    shadowRadius: 3,
    shadowOffset: { width: 0, height: 1 },
  },
  segment: {
    flex: 1,
    height: '100%',
    alignItems: 'center',
    justifyContent: 'center',
  },
  label: {
    fontSize: 14,
    color: '#8a93a2',
  },
  labelActive: { color: '#2563eb', fontWeight: '700' },
});
