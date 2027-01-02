import AsyncStorage from '@react-native-async-storage/async-storage'
import { CareAction } from '../types/careLog'
import { Plant } from '../types/plant'

const KEYS = {
  plants: 'smp-plants',
  legacyAdminPin: 'smp-admin-pin',
  legacyStreak: 'smp-streak',
  language: 'smp-language',
  theme: 'smp-theme',
  careLog: 'smp-carelog',
  schemaVersion: 'smp-schema-version',
  reminders: 'smp-reminders',
}

async function get<T>(key: string): Promise<T | null> {
  try {
    const raw = await AsyncStorage.getItem(key)
    return raw ? (JSON.parse(raw) as T) : null
  } catch {
    return null
  }
}

/**
 * Reads user data that must never be lost: a storage failure throws instead of looking
 * like "nothing stored", otherwise the caller would overwrite it (#237).
 */
async function readRaw(key: string): Promise<string | null> {
  try {
    return await AsyncStorage.getItem(key)
  } catch (error) {
    throw new Error('STORAGE_READ_FAILED', { cause: error })
  }
}

/** Parses a stored list; unusable content is copied to `<key>-backup` and throws. */
async function getList<T>(key: string): Promise<T[]> {
  const raw = await readRaw(key)
  if (!raw) return []
  let parsed: unknown = null
  try {
    parsed = JSON.parse(raw)
  } catch {
    // handled below like any other unusable content
  }
  if (Array.isArray(parsed)) return parsed as T[]
  await AsyncStorage.setItem(`${key}-backup`, raw)
  throw new Error('STORAGE_CORRUPTED')
}

async function set<T>(key: string, value: T): Promise<void> {
  await AsyncStorage.setItem(key, JSON.stringify(value))
}

export async function getPlants(): Promise<Plant[]> {
  return getList<Plant>(KEYS.plants)
}

export async function savePlants(plants: Plant[]): Promise<void> {
  await set(KEYS.plants, plants)
}

/** Admin PIN and daily streak were removed; drop the values older installs may still hold. */
export async function clearLegacyKeys(): Promise<void> {
  try {
    await Promise.all([AsyncStorage.removeItem(KEYS.legacyAdminPin), AsyncStorage.removeItem(KEYS.legacyStreak)])
  } catch {
    // best effort – a leftover key is harmless
  }
}

export async function getLanguage(): Promise<'de' | 'en' | null> {
  return get<'de' | 'en'>(KEYS.language)
}

export async function saveLanguage(lang: 'de' | 'en'): Promise<void> {
  await set(KEYS.language, lang)
}

export async function getTheme(): Promise<'light' | 'dark' | 'system' | null> {
  return get<'light' | 'dark' | 'system'>(KEYS.theme)
}

export async function saveTheme(theme: 'light' | 'dark' | 'system'): Promise<void> {
  await set(KEYS.theme, theme)
}

/** A corrupt log is backed up and starts over: it is history only, the plants stay usable. */
export async function getCareLog(): Promise<CareAction[]> {
  try {
    return await getList<CareAction>(KEYS.careLog)
  } catch (error) {
    if ((error as Error).message === 'STORAGE_CORRUPTED') return []
    throw error
  }
}

let careLogQueue: Promise<unknown> = Promise.resolve()

/** Adds actions the log does not contain yet. Runs one at a time so no entry gets lost. */
export function addCareActions(actions: CareAction[]): Promise<void> {
  const run = careLogQueue.then(async () => {
    const existing = await getCareLog()
    const existingIds = new Set(existing.map((a) => a.id))
    const added = actions.filter((a) => !existingIds.has(a.id))
    if (added.length > 0) await set(KEYS.careLog, [...added, ...existing])
  })
  careLogQueue = run.catch(() => {})
  return run
}

export function addCareAction(action: CareAction): Promise<void> {
  return addCareActions([action])
}

export async function getSchemaVersion(): Promise<number> {
  const version = Number(await readRaw(KEYS.schemaVersion))
  return version >= 1 ? version : 1
}

export async function saveSchemaVersion(version: number): Promise<void> {
  await set(KEYS.schemaVersion, version)
}

export interface ReminderSettings {
  enabled: boolean
  time: string // 'HH:mm'
}

const DEFAULT_REMINDER_SETTINGS: ReminderSettings = { enabled: false, time: '09:00' }

function isValidReminderSettings(obj: unknown): obj is ReminderSettings {
  return (
    typeof obj === 'object' &&
    obj !== null &&
    typeof (obj as ReminderSettings).enabled === 'boolean' &&
    typeof (obj as ReminderSettings).time === 'string' &&
    /^\d{2}:\d{2}$/.test((obj as ReminderSettings).time)
  )
}

export async function getReminderSettings(): Promise<ReminderSettings> {
  const parsed = await get<unknown>(KEYS.reminders)
  if (isValidReminderSettings(parsed)) return parsed
  return DEFAULT_REMINDER_SETTINGS
}

export async function saveReminderSettings(settings: ReminderSettings): Promise<void> {
  await set(KEYS.reminders, settings)
}
