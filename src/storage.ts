import * as SecureStore from 'expo-secure-store';

const KEY = 'openrouter_api_key';
const MODEL_KEY = 'openrouter_model';

export const DEFAULT_MODEL = 'typesafe/jev-1.14';

const set = (key: string, value: string) =>
  value ? SecureStore.setItemAsync(key, value) : SecureStore.deleteItemAsync(key);

export const loadApiKey = () => SecureStore.getItemAsync(KEY);
export const saveApiKey = (value: string) => set(KEY, value);

export const loadSavedModel = () => SecureStore.getItemAsync(MODEL_KEY);
export const loadModel = async () => (await loadSavedModel()) || DEFAULT_MODEL;
export const saveModel = (value: string) => set(MODEL_KEY, value);
