import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { KeyboardProvider } from 'react-native-keyboard-controller';

export default function RootLayout() {
  return (
    <KeyboardProvider>
      <Stack screenOptions={{ contentStyle: { backgroundColor: '#fff' }, headerTintColor: '#0f172a' }}>
        <Stack.Screen name="index" options={{ headerShown: false }} />
        <Stack.Screen name="settings" options={{ title: '设置' }} />
        <Stack.Screen name="history/index" options={{ title: '决策历史' }} />
        <Stack.Screen name="history/[id]" options={{ title: '决策详情' }} />
      </Stack>
      <StatusBar style="dark" />
    </KeyboardProvider>
  );
}
