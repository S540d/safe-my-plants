import AsyncStorage from '@react-native-async-storage/async-storage'
import { CareAction } from '../types/careLog'
import { addCareAction, addCareActions, getCareLog, getPlants } from './storage'

jest.mock('@react-native-async-storage/async-storage', () => require('../testUtils/memoryStorage').memoryStorage)

const action = (id: string): CareAction => ({
  id,
  plantId: 'p1',
  type: 'water',
  timestamp: '2026-12-01T08:00:00.000Z',
})

beforeEach(async () => {
  jest.restoreAllMocks()
  jest.spyOn(console, 'error').mockImplementation(() => {})
  await AsyncStorage.clear()
})

describe('getPlants', () => {
  it('returns an empty list only when nothing is stored', async () => {
    expect(await getPlants()).toEqual([])
  })

  it('reports a read failure instead of an empty list', async () => {
    jest.spyOn(AsyncStorage, 'getItem').mockRejectedValueOnce(new Error('io'))
    await expect(getPlants()).rejects.toThrow('STORAGE_READ_FAILED')
  })

  it.each(['[{"id":"1","na', '{"id":"1"}'])('reports corrupt data and keeps a raw backup: %s', async (raw) => {
    await AsyncStorage.setItem('smp-plants', raw)
    await expect(getPlants()).rejects.toThrow('STORAGE_CORRUPTED')
    expect(await AsyncStorage.getItem('smp-plants')).toBe(raw)
    expect(await AsyncStorage.getItem('smp-plants-backup')).toBe(raw)
  })
})

describe('care log', () => {
  it('does not replace the log when it cannot be read', async () => {
    await addCareAction(action('a'))
    jest.spyOn(AsyncStorage, 'getItem').mockRejectedValueOnce(new Error('io'))
    await expect(addCareAction(action('b'))).rejects.toThrow('STORAGE_READ_FAILED')
    expect((await getCareLog()).map((a) => a.id)).toEqual(['a'])
  })

  it('backs up a corrupt log and continues with a new one', async () => {
    await AsyncStorage.setItem('smp-carelog', 'kaputt')
    await addCareAction(action('a'))
    expect((await getCareLog()).map((a) => a.id)).toEqual(['a'])
    expect(await AsyncStorage.getItem('smp-carelog-backup')).toBe('kaputt')
  })

  it('keeps both entries when two are added at the same time', async () => {
    await Promise.all([addCareAction(action('a')), addCareAction(action('b'))])
    expect((await getCareLog()).map((a) => a.id).sort()).toEqual(['a', 'b'])
  })

  it('skips actions that already exist', async () => {
    await addCareAction(action('a'))
    await addCareActions([action('a'), action('b')])
    expect((await getCareLog()).map((a) => a.id).sort()).toEqual(['a', 'b'])
  })
})
