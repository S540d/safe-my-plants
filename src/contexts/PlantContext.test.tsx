import AsyncStorage from '@react-native-async-storage/async-storage'
import React from 'react'
import { act, create } from 'react-test-renderer'
import { Plant } from '../types/plant'
import { PlantProvider, usePlants } from './PlantContext'

jest.mock('@react-native-async-storage/async-storage', () => require('../testUtils/memoryStorage').memoryStorage)
jest.mock('expo-haptics', () => ({
  notificationAsync: async () => {},
  impactAsync: async () => {},
  NotificationFeedbackType: {},
  ImpactFeedbackStyle: {},
}))

const plant = (id: string): Plant => ({
  id,
  name: `Plant ${id}`,
  description: '',
  photos: [],
  location: 'indoor',
  careInfo: {
    wateringFrequencyDays: 7,
    wateringTips: '',
    fertilizingFrequencyDays: 30,
    fertilizingTips: '',
    locationTips: '',
    temperature: { min: 10, max: 25 },
    humidity: 'low',
  },
  diseases: [],
  createdAt: '2026-12-01T08:00:00.000Z',
  updatedAt: '2026-12-01T08:00:00.000Z',
})

const seed = async (...plants: Plant[]) => {
  await AsyncStorage.setItem('smp-schema-version', '5')
  await AsyncStorage.setItem('smp-plants', JSON.stringify(plants))
}
const storedIds = async () =>
  (JSON.parse((await AsyncStorage.getItem('smp-plants')) ?? '[]') as Plant[]).map((p) => p.id)

async function mount() {
  const ref = { current: null as unknown as ReturnType<typeof usePlants> }
  const Probe = () => {
    ref.current = usePlants()
    return null
  }
  await act(async () => {
    create(
      <PlantProvider>
        <Probe />
      </PlantProvider>
    )
  })
  return ref
}

beforeAll(() => {
  ;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true
})

beforeEach(async () => {
  jest.restoreAllMocks()
  jest.spyOn(console, 'error').mockImplementation(() => {})
  await AsyncStorage.clear()
})

// #237: stored plants must never be replaced because of a storage failure.
describe('PlantProvider', () => {
  it('starts with sample plants on first launch', async () => {
    const ctx = await mount()
    expect(ctx.current.isLoaded).toBe(true)
    expect(ctx.current.plants.length).toBeGreaterThan(0)
  })

  it('leaves corrupt data untouched and reports it', async () => {
    await AsyncStorage.setItem('smp-plants', '[{"id":"1","na')
    const ctx = await mount()
    expect(ctx.current.loadError).toBe('corrupted')
    expect(await AsyncStorage.getItem('smp-plants')).toBe('[{"id":"1","na')
  })

  it('keeps the plants on a read failure and recovers via reload', async () => {
    await seed(plant('mine'))
    jest.spyOn(AsyncStorage, 'getItem').mockRejectedValueOnce(new Error('io'))
    const ctx = await mount()
    expect(ctx.current.loadError).toBe('read')

    await act(async () => {
      await expect(ctx.current.addPlant(plant('early'))).rejects.toThrow()
    })
    expect(await storedIds()).toEqual(['mine'])

    await act(async () => ctx.current.reload())
    expect(ctx.current.loadError).toBeNull()
    expect(ctx.current.plants.map((p) => p.id)).toEqual(['mine'])
  })

  it('starts over with sample plants only on request', async () => {
    await AsyncStorage.setItem('smp-plants', 'kaputt')
    const ctx = await mount()
    await act(async () => ctx.current.resetToSamples())
    expect(ctx.current.loadError).toBeNull()
    expect(ctx.current.plants.length).toBeGreaterThan(0)
    expect(await AsyncStorage.getItem('smp-plants-backup')).toBe('kaputt')
  })

  it('keeps both of two quick changes', async () => {
    await seed(plant('a'), plant('b'))
    const ctx = await mount()
    await act(async () => {
      await Promise.all([ctx.current.markWatered('a'), ctx.current.markWatered('b')])
    })
    expect(ctx.current.plants.every((p) => p.lastWatered)).toBe(true)
    expect(JSON.parse((await AsyncStorage.getItem('smp-carelog'))!)).toHaveLength(2)
  })

  it('keeps imported plants when the next change is saved', async () => {
    await seed(plant('a'))
    const ctx = await mount()
    let added = 0
    await act(async () => {
      added = await ctx.current.importPlants([plant('a'), plant('new')])
    })
    expect(added).toBe(1)
    await act(async () => ctx.current.markWatered('a'))
    expect(await storedIds()).toEqual(['a', 'new'])
  })

  it('does not migrate again when the schema version cannot be read', async () => {
    await seed(plant('a'))
    const original = AsyncStorage.getItem
    jest
      .spyOn(AsyncStorage, 'getItem')
      .mockImplementation((key) => (key === 'smp-schema-version' ? Promise.reject(new Error('io')) : original(key)))
    const ctx = await mount()
    expect(ctx.current.loadError).toBe('read')
  })
})
