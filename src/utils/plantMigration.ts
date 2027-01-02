import { Plant, PlantPhoto } from '../types/plant'

/** Schema version of the stored data and of exported backups. */
export const SCHEMA_VERSION = 5

/** Up to schema v2, photos were plain URIs. */
export function normalizePhotos(plant: Plant): Plant {
  const rawPhotos = plant.photos as unknown as (string | PlantPhoto)[]
  return {
    ...plant,
    photos: rawPhotos.map((p) => (typeof p === 'string' ? { uri: p, takenAt: plant.createdAt } : p)),
  }
}
