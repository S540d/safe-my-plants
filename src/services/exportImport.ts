import * as DocumentPicker from 'expo-document-picker'
import * as FileSystem from 'expo-file-system/legacy'
import * as Sharing from 'expo-sharing'
import { CareAction } from '../types/careLog'
import { Plant } from '../types/plant'
import { normalizePhotos, SCHEMA_VERSION } from '../utils/plantMigration'
import { getCareLog, getPlants } from './storage'

export { SCHEMA_VERSION }

interface BackupPayload {
  smpSchemaVersion: number
  exportedAt: string
  plants: Plant[]
  careLog: CareAction[]
}

export async function exportData(): Promise<void> {
  const plants = await getPlants()
  const careLog = await getCareLog()

  const payload: BackupPayload = {
    smpSchemaVersion: SCHEMA_VERSION,
    exportedAt: new Date().toISOString(),
    plants,
    careLog,
  }

  const date = new Date().toISOString().slice(0, 10)
  const path = `${FileSystem.cacheDirectory}safe-my-plants-backup-${date}.json`
  await FileSystem.writeAsStringAsync(path, JSON.stringify(payload, null, 2), {
    encoding: FileSystem.EncodingType.UTF8,
  })

  await Sharing.shareAsync(path, { mimeType: 'application/json', dialogTitle: 'Safe My Plants Backup' })
}

function isImportablePlant(value: unknown): value is Plant {
  const p = value as Plant | null
  return (
    typeof p?.id === 'string' &&
    typeof p.name === 'string' &&
    Array.isArray(p.photos) &&
    typeof p.careInfo === 'object' &&
    p.careInfo !== null
  )
}

/** Validates a backup file and brings its plants to the current schema. */
export function parseBackup(raw: string): Pick<BackupPayload, 'plants' | 'careLog'> {
  let payload: Partial<BackupPayload> | null
  try {
    payload = JSON.parse(raw) as Partial<BackupPayload> | null
  } catch {
    throw new Error('invalid_json')
  }

  if (!Array.isArray(payload?.plants) || !payload.plants.every(isImportablePlant)) {
    throw new Error('invalid_format')
  }
  if (typeof payload.smpSchemaVersion !== 'number') {
    throw new Error('invalid_format')
  }
  if (payload.smpSchemaVersion > SCHEMA_VERSION) {
    throw new Error('unsupported_version')
  }

  return {
    plants: payload.plants.map(normalizePhotos),
    careLog: Array.isArray(payload.careLog) ? payload.careLog : [],
  }
}

/** Lets the user pick a backup file. Saving is up to PlantContext, which owns the plants. */
export async function pickBackup(): Promise<Pick<BackupPayload, 'plants' | 'careLog'>> {
  const result = await DocumentPicker.getDocumentAsync({
    type: 'application/json',
    copyToCacheDirectory: true,
  })

  if (result.canceled || !result.assets?.[0]) {
    throw new Error('cancelled')
  }

  const raw = await FileSystem.readAsStringAsync(result.assets[0].uri, {
    encoding: FileSystem.EncodingType.UTF8,
  })
  return parseBackup(raw)
}
