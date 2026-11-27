import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { ActivityIndicator, Keyboard, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { KeyboardAwareScrollView } from 'react-native-keyboard-controller';
import { SafeAreaView } from 'react-native-safe-area-context';
import { DEFAULT_MODEL, loadApiKey, loadSavedModel, saveApiKey, saveModel } from '../storage';

export default function SettingsScreen() {
  const [key, setKey] = useState('');
  const [model, setModel] = useState('');
  const [ready, setReady] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    Promise.all([loadApiKey(), loadSavedModel()])
      .then(([storedKey, storedModel]) => {
        if (!active) return;
        setKey(storedKey ?? '');
        setModel(storedModel ?? '');
        setReady(true);
      })
      .catch(() => {
        if (active) setError('无法读取设置，请返回后重试。');
      });
    return () => { active = false; };
  }, []);

  const save = async () => {
    if (!ready || saving) return;
    setSaving(true);
    setError(null);
    Keyboard.dismiss();
    try {
      await Promise.all([saveApiKey(key.trim()), saveModel(model.trim())]);
      router.dismissTo('/');
    } catch {
      setError('无法保存设置，请重试。');
      setSaving(false);
    }
  };

  return (
    <SafeAreaView edges={['bottom', 'left', 'right']} style={styles.root}>
      <KeyboardAwareScrollView
        bottomOffset={20}
        contentContainerStyle={styles.content}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
      >
        <Text style={styles.label}>OpenRouter API 密钥</Text>
        <TextInput
          accessibilityLabel="OpenRouter API 密钥"
          style={styles.input}
          value={key}
          onChangeText={setKey}
          placeholder="sk-or-..."
          secureTextEntry
          autoCapitalize="none"
          autoCorrect={false}
          editable={ready && !saving}
        />
        <Text style={styles.label}>模型</Text>
        <TextInput
          accessibilityLabel="模型"
          style={styles.input}
          value={model}
          onChangeText={setModel}
          placeholder={DEFAULT_MODEL}
          autoCapitalize="none"
          autoCorrect={false}
          editable={ready && !saving}
        />
        <Text style={styles.note}>密钥保存在本机的加密存储中。模型留空时使用默认值。</Text>
        {error && <Text style={styles.error}>{error}</Text>}
        <View style={styles.actions}>
          <Pressable
            accessibilityRole="button"
            disabled={saving}
            onPress={() => router.dismissTo('/')}
            style={styles.action}
          >
            <Text style={styles.cancel}>取消</Text>
          </Pressable>
          <Pressable
            accessibilityRole="button"
            disabled={!ready || saving}
            onPress={save}
            style={[styles.action, styles.save, (!ready || saving) && styles.disabled]}
          >
            {saving ? <ActivityIndicator color="#fff" /> : <Text style={styles.saveText}>保存</Text>}
          </Pressable>
        </View>
      </KeyboardAwareScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  content: { padding: 20 },
  label: { fontSize: 14, color: '#555', marginTop: 16, marginBottom: 6 },
  input: { borderWidth: 1, borderColor: '#ccc', borderRadius: 8, padding: 10, fontSize: 16 },
  note: { color: '#64748b', fontSize: 13, marginTop: 10 },
  error: { color: '#dc2626', marginTop: 12 },
  actions: { flexDirection: 'row', justifyContent: 'flex-end', gap: 8, marginTop: 24 },
  action: { minWidth: 72, minHeight: 44, paddingHorizontal: 16, alignItems: 'center', justifyContent: 'center' },
  cancel: { color: '#2563eb', fontSize: 16 },
  save: { backgroundColor: '#2563eb', borderRadius: 8 },
  disabled: { opacity: 0.5 },
  saveText: { color: '#fff', fontSize: 16, fontWeight: '600' },
});
