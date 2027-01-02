import React from 'react'
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native'
import { Radius, Spacing, Typography } from '../constants/theme'
import { usePlants } from '../contexts/PlantContext'
import { usePreferences } from '../hooks/usePreferences'
import { useThemeColors } from '../hooks/useThemeColors'
import { t } from '../i18n/translations'

/** Replaces the app while the plants could not be loaded, so nobody edits an empty list (#237). */
export function PlantLoadErrorGate({ children }: { children: React.ReactNode }) {
  const { loadError, reload, resetToSamples } = usePlants()
  const { language } = usePreferences()
  const colors = useThemeColors()

  if (!loadError) return <>{children}</>

  const corrupted = loadError === 'corrupted'

  // No Alert.alert here: it does nothing on the web. The damaged data stays in the backup key.
  const startOver = () => {
    resetToSamples().catch((error) => console.error('Reset failed:', error))
  }

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      <Text style={[styles.title, { color: colors.text }]}>{t(language, 'load_error_title')}</Text>
      <Text style={[styles.body, { color: colors.textMuted }]}>
        {t(language, corrupted ? 'load_error_corrupted' : 'load_error_read')}
      </Text>
      <TouchableOpacity
        accessibilityRole="button"
        style={[styles.button, { backgroundColor: colors.primary }]}
        onPress={reload}
      >
        <Text style={[styles.buttonLabel, { color: colors.textOnPrimary }]}>{t(language, 'load_error_retry')}</Text>
      </TouchableOpacity>
      {corrupted && (
        <>
          <TouchableOpacity accessibilityRole="button" style={styles.button} onPress={startOver}>
            <Text style={[styles.buttonLabel, { color: colors.text }]}>{t(language, 'load_error_reset')}</Text>
          </TouchableOpacity>
          <Text style={[styles.hint, { color: colors.textMuted }]}>{t(language, 'load_error_reset_hint')}</Text>
        </>
      )}
    </View>
  )
}

const styles = StyleSheet.create({
  container: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: Spacing.lg, gap: Spacing.md },
  title: { ...Typography.title, textAlign: 'center' },
  body: { fontSize: 16, textAlign: 'center' },
  hint: { fontSize: 14, textAlign: 'center' },
  button: { paddingVertical: Spacing.md, paddingHorizontal: Spacing.lg, borderRadius: Radius.md },
  buttonLabel: { fontSize: 16, fontWeight: '700' },
})
