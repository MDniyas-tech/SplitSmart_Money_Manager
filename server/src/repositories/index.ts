import { isSupabaseConfigured } from '../config/env.js';
import { LocalJsonStore } from './localStore.js';
import { SupabaseStore } from './supabaseStore.js';
import { DataStore } from './types.js';

export const localDemoStore = new LocalJsonStore();
export const supabaseStore = isSupabaseConfigured() ? new SupabaseStore() : null;

export function getStoreForUser(isDemo: boolean): DataStore {
  if (isDemo || !supabaseStore) {
    return localDemoStore;
  }
  return supabaseStore;
}
