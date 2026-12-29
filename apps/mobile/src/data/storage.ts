import AsyncStorage from '@react-native-async-storage/async-storage';
import { reportSave } from './saving';

/** Storage can be full, blocked or missing. The app keeps working from memory when it is, and says so. */
export const storage = {
  getItem: async (key: string) => { try { return await AsyncStorage.getItem(key); } catch { return null; } },
  setItem: async (key: string, value: string) => { try { await AsyncStorage.setItem(key, value); reportSave(true); } catch (e) { console.error('Saving failed', e); reportSave(false); } },
  removeItem: async (key: string) => { try { await AsyncStorage.removeItem(key); } catch { /* keep going */ } },
};
