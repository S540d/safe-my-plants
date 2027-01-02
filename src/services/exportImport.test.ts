import { parseBackup, SCHEMA_VERSION } from './exportImport'

jest.mock('expo-document-picker', () => ({}))
jest.mock('expo-file-system/legacy', () => ({}))
jest.mock('expo-sharing', () => ({}))
jest.mock('@react-native-async-storage/async-storage', () => require('../testUtils/memoryStorage').memoryStorage)

const plant = { id: 'p1', name: 'Ficus', photos: [], careInfo: {}, createdAt: '2026-01-01T00:00:00.000Z' }
const backup = (overrides: object) =>
  JSON.stringify({ smpSchemaVersion: SCHEMA_VERSION, plants: [plant], careLog: [], ...overrides })

describe('parseBackup', () => {
  it('uses the schema version the app stores', () => {
    expect(SCHEMA_VERSION).toBe(5)
  })

  it('converts photos of old backups to the current format', () => {
    const raw = backup({ smpSchemaVersion: 2, plants: [{ ...plant, photos: ['file://a.jpg'] }] })
    expect(parseBackup(raw).plants[0].photos).toEqual([{ uri: 'file://a.jpg', takenAt: plant.createdAt }])
  })

  it('accepts a backup without care log', () => {
    expect(parseBackup(backup({ careLog: undefined })).careLog).toEqual([])
  })

  it.each([
    ['invalid_json', '{"plants":['],
    ['invalid_format', 'null'],
    ['invalid_format', backup({ plants: 'x' })],
    ['invalid_format', backup({ plants: [{ id: 'p1' }] })],
    ['invalid_format', backup({ smpSchemaVersion: 'x' })],
    ['unsupported_version', backup({ smpSchemaVersion: SCHEMA_VERSION + 1 })],
  ])('rejects with %s', (message, raw) => {
    expect(() => parseBackup(raw)).toThrow(message)
  })
})
