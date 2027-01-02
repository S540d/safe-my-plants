import * as Haptics from 'expo-haptics'
import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react'
import { DEFAULT_PLANTS } from '../constants/defaultPlants'
import { PLANT_TEMPLATES } from '../constants/plantTemplates'
import {
  addCareAction,
  addCareActions,
  getPlants,
  getSchemaVersion,
  savePlants,
  saveSchemaVersion,
} from '../services/storage'
import { getSnoozeDays } from '../hooks/useCareStatus'
import { notifyCareLogUpdate } from '../hooks/useCareLog'
import { CareAction } from '../types/careLog'
import { Plant } from '../types/plant'
import { generateId } from '../utils/id'
import { normalizePhotos } from '../utils/plantMigration'

/** `read`: storage not readable (maybe temporary), `corrupted`: content unusable. */
export type PlantLoadError = 'read' | 'corrupted'

interface PlantContextValue {
  plants: Plant[]
  isLoaded: boolean
  loadError: PlantLoadError | null
  reload: () => Promise<void>
  resetToSamples: () => Promise<void>
  /** Adds plants that do not exist yet and returns how many were added. */
  importPlants: (plants: Plant[], careLog?: CareAction[]) => Promise<number>
  addPlant: (plant: Plant) => Promise<void>
  updatePlant: (plant: Plant) => Promise<void>
  deletePlant: (id: string) => Promise<void>
  markWatered: (id: string) => Promise<void>
  markFertilized: (id: string) => Promise<void>
  snoozeWatering: (id: string) => Promise<void>
}

const PlantContext = createContext<PlantContextValue | null>(null)

async function runMigrations(plants: Plant[]): Promise<Plant[]> {
  const version = await getSchemaVersion()
  let current = plants

  // v1 → v2: migrate lastWatered/lastFertilized to CareLog entries
  if (version < 2) {
    const entries: CareAction[] = []

    for (const plant of plants) {
      if (plant.lastWatered) {
        entries.push({
          id: `migration-water-${plant.id}`,
          plantId: plant.id,
          type: 'water',
          timestamp: plant.lastWatered,
        })
      }
      if (plant.lastFertilized) {
        entries.push({
          id: `migration-fertilize-${plant.id}`,
          plantId: plant.id,
          type: 'fertilize',
          timestamp: plant.lastFertilized,
        })
      }
    }

    await addCareActions(entries)
    await saveSchemaVersion(2)
  }

  // v2 → v3: migrate photos: string[] to photos: PlantPhoto[]
  if (version < 3) {
    current = current.map(normalizePhotos)
    await savePlants(current)
    await saveSchemaVersion(3)
  }

  // v3 → v4: add room field (optional string, no data transform; undefined = "Ohne Raum")
  if (version < 4) {
    await saveSchemaVersion(4)
  }

  // v4 → v5: backfill template imageUrl as first photo for plants without photos
  if (version < 5) {
    const templateByName = new Map(PLANT_TEMPLATES.filter((t) => t.imageUrl).map((t) => [t.name, t.imageUrl!]))
    const now = new Date().toISOString()
    const migrated = current.map((plant) => {
      if (plant.photos.length > 0) return plant
      const imageUrl = templateByName.get(plant.name)
      if (!imageUrl) return plant
      return { ...plant, photos: [{ uri: imageUrl, takenAt: now }] }
    })
    const changed = migrated.some((p, i) => p !== current[i])
    if (changed) {
      current = migrated
      await savePlants(current)
    }
    await saveSchemaVersion(5)
  }

  return current
}

export function PlantProvider({ children }: { children: React.ReactNode }) {
  const [plants, setPlants] = useState<Plant[]>([])
  const [isLoaded, setIsLoaded] = useState(false)

  const [loadError, setLoadError] = useState<PlantLoadError | null>(null)

  // Loading and saving run strictly one after the other, and every change builds on the
  // latest state. `null` = not loaded: nothing is written then, because that would
  // overwrite plants we do not know about (#237).
  const latest = useRef<Plant[] | null>(null)
  const queue = useRef<Promise<unknown>>(Promise.resolve())

  const enqueue = useCallback(<T,>(op: () => Promise<T>): Promise<T> => {
    const run = queue.current.then(op)
    queue.current = run.catch(() => {})
    return run
  }, [])

  const store = useCallback(async (updated: Plant[]) => {
    latest.current = updated
    setPlants(updated)
    await savePlants(updated)
  }, [])

  const load = useCallback(async () => {
    try {
      const stored = await getPlants()
      if (stored.length === 0) await savePlants(DEFAULT_PLANTS)
      const migrated = await runMigrations(stored.length === 0 ? DEFAULT_PLANTS : stored)
      latest.current = migrated
      setPlants(migrated)
      setLoadError(null)
    } catch (error) {
      console.error('Loading plants failed:', error)
      latest.current = null
      setLoadError((error as Error).message === 'STORAGE_CORRUPTED' ? 'corrupted' : 'read')
    }
    setIsLoaded(true)
  }, [])

  const reload = useCallback(() => enqueue(load), [enqueue, load])

  useEffect(() => {
    reload()
  }, [reload])

  const resetToSamples = useCallback(
    () =>
      enqueue(async () => {
        await savePlants(DEFAULT_PLANTS)
        await load()
      }),
    [enqueue, load]
  )

  const change = useCallback(
    (update: (current: Plant[]) => Plant[]) =>
      enqueue(async () => {
        if (!latest.current) throw new Error('plants_not_loaded')
        await store(update(latest.current))
      }),
    [enqueue, store]
  )

  const importPlants = useCallback(
    async (imported: Plant[], careLog: CareAction[] = []) => {
      let added = 0
      await change((current) => {
        const existingIds = new Set(current.map((p) => p.id))
        const newPlants = imported.filter((p) => !existingIds.has(p.id))
        added = newPlants.length
        return [...current, ...newPlants]
      })
      await addCareActions(careLog)
      notifyCareLogUpdate()
      return added
    },
    [change]
  )

  const addPlant = useCallback(
    async (plant: Plant) => {
      await change((current) => [...current, plant])
    },
    [change]
  )

  const updatePlant = useCallback(
    async (plant: Plant) => {
      await change((current) => current.map((p) => (p.id === plant.id ? plant : p)))
    },
    [change]
  )

  const deletePlant = useCallback(
    async (id: string) => {
      await change((current) => current.filter((p) => p.id !== id))
    },
    [change]
  )

  const markWatered = useCallback(
    async (id: string) => {
      const now = new Date().toISOString()
      await change((current) =>
        current.map((p) =>
          p.id === id ? { ...p, lastWatered: now, wateringSnoozedUntil: undefined, updatedAt: now } : p
        )
      )
      await addCareAction({
        id: generateId(),
        plantId: id,
        type: 'water',
        timestamp: now,
      })
      notifyCareLogUpdate()
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {})
    },
    [change]
  )

  const markFertilized = useCallback(
    async (id: string) => {
      const now = new Date().toISOString()
      await change((current) => current.map((p) => (p.id === id ? { ...p, lastFertilized: now, updatedAt: now } : p)))
      await addCareAction({
        id: generateId(),
        plantId: id,
        type: 'fertilize',
        timestamp: now,
      })
      notifyCareLogUpdate()
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => {})
    },
    [change]
  )

  // "Soil still moist": push the watering reminder back instead of watering too early.
  const snoozeWatering = useCallback(
    async (id: string) => {
      const now = new Date()
      await change((current) =>
        current.map((p) => {
          if (p.id !== id) return p
          const days = getSnoozeDays(p.careInfo.wateringFrequencyDays)
          const until = new Date(now.getTime() + days * 24 * 60 * 60 * 1000).toISOString()
          return { ...p, wateringSnoozedUntil: until, updatedAt: now.toISOString() }
        })
      )
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {})
    },
    [change]
  )

  return (
    <PlantContext.Provider
      value={{
        plants,
        isLoaded,
        loadError,
        reload,
        resetToSamples,
        importPlants,
        addPlant,
        updatePlant,
        deletePlant,
        markWatered,
        markFertilized,
        snoozeWatering,
      }}
    >
      {children}
    </PlantContext.Provider>
  )
}

export function usePlants(): PlantContextValue {
  const ctx = useContext(PlantContext)
  if (!ctx) throw new Error('usePlants must be used within PlantProvider')
  return ctx
}
