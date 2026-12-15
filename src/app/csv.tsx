import * as DocumentPicker from 'expo-document-picker'
import { router, useLocalSearchParams } from 'expo-router'
import { useMemo, useState } from 'react'
import { Platform, ScrollView, Share, StyleSheet, Text, TextInput, View } from 'react-native'
import { Btn, Card, Row, Segmented } from '@/components/ui'
import { pushToast } from '@/features/ui/uiSlice'
import { confirmAction } from '@/lib/confirm'
import { useAppDispatch, useAppSelector } from '@/store/hooks'
import { cgApi } from '@/tracker/cgApi'
import { CSV_HEADER, parseLots, toCsv, type ParsedRow } from '@/tracker/csv'
import { today } from '@/tracker/format'
import { importLots } from '@/tracker/portfolioSlice'
import type { CoinRef, Lot } from '@/tracker/types'
import { Banner, SubPage } from '@/tracker/ui'
import { C, mono, R, S, T } from '@/theme'

export default function CsvScreen() {
  const params = useLocalSearchParams<{ tab?: string }>()
  const [tab, setTab] = useState<'export' | 'import'>(params.tab === 'export' ? 'export' : 'import')
  return (
    <SubPage title="Import & export CSV" maxWidth={760}>
      <Segmented
        label="CSV mode"
        value={tab}
        onChange={setTab}
        options={[
          { value: 'import', label: 'Import' },
          { value: 'export', label: 'Export' },
        ]}
      />
      {tab === 'export' ? <Export /> : <Import />}
    </SubPage>
  )
}

function Export() {
  const dispatch = useAppDispatch()
  const lots = useAppSelector((s) => s.portfolio.lots)
  const csv = useMemo(() => toCsv(lots), [lots])
  const name = `pocket-portfolio-${today()}.csv`

  async function download() {
    if (Platform.OS === 'web') {
      const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }))
      const a = document.createElement('a')
      a.href = url
      a.download = name
      document.body.appendChild(a)
      a.click()
      a.remove()
      setTimeout(() => URL.revokeObjectURL(url), 1000)
      dispatch(pushToast({ tone: 'success', text: `Downloaded ${name}` }))
    } else {
      await Share.share({ title: name, message: csv }).catch(() => undefined)
    }
  }

  return (
    <Card style={{ gap: S.md }} title={`Export ${lots.length} lot${lots.length === 1 ? '' : 's'}`}>
      <Text style={T.small}>One row per purchase, with prices in the currency you entered them in. Keep it as a backup or open it in a spreadsheet; Pocket can import it again on any device.</Text>
      <Btn icon={Platform.OS === 'web' ? 'download' : 'share'} label={Platform.OS === 'web' ? `Download ${name}` : 'Share CSV'} onPress={download} disabled={!lots.length} />
      <Text style={T.label}>Preview</Text>
      <ScrollView horizontal style={styles.preview}>
        <Text style={styles.code} selectable>
          {csv.split('\n').slice(0, 12).join('\n')}
          {lots.length > 11 ? '\n…' : ''}
        </Text>
      </ScrollView>
    </Card>
  )
}

type Lookup = Record<string, CoinRef | null>

function Import() {
  const dispatch = useAppDispatch()
  const currency = useAppSelector((s) => s.portfolio.prefs.currency)
  const existing = useAppSelector((s) => s.portfolio.lots.length)
  const [text, setText] = useState('')
  const [lookup, setLookup] = useState<Lookup>({})
  const [busy, setBusy] = useState<string | null>(null)
  const parsed = useMemo(() => (text.trim() ? parseLots(text, currency) : null), [text, currency])

  const resolved = useMemo(() => {
    if (!parsed) return { ok: [] as Omit<Lot, 'id'>[], bad: [] as ParsedRow[], pending: [] as string[] }
    const ok: Omit<Lot, 'id'>[] = []
    const bad: ParsedRow[] = []
    const pending = new Set<string>()
    for (const r of parsed.rows) {
      if (r.error || !r.lot) bad.push(r)
      else if (r.needsLookup) {
        const key = r.needsLookup.toLowerCase()
        const hit = lookup[key]
        if (hit) ok.push({ ...r.lot, coin: hit })
        else if (hit === null) bad.push({ ...r, error: `no coin found for symbol "${r.needsLookup}"` })
        else pending.add(key)
      } else ok.push(r.lot)
    }
    return { ok, bad, pending: [...pending] }
  }, [parsed, lookup])

  async function pickFile() {
    const res = await DocumentPicker.getDocumentAsync({ type: ['text/csv', 'text/comma-separated-values', 'text/plain', 'application/vnd.ms-excel'], copyToCacheDirectory: true })
    if (res.canceled || !res.assets?.[0]) return
    const asset = res.assets[0]
    try {
      const body = asset.file ? await asset.file.text() : await (await fetch(asset.uri)).text()
      setText(body)
      setLookup({})
    } catch {
      dispatch(pushToast({ tone: 'error', text: "Couldn't read that file." }))
    }
  }

  /** Match symbols to CoinGecko ids, one search at a time to stay inside the rate limit. Picks the highest-ranked exact symbol match. */
  async function resolveSymbols() {
    const next: Lookup = { ...lookup }
    for (const sym of resolved.pending) {
      setBusy(sym.toUpperCase())
      const sub = dispatch(cgApi.endpoints.search.initiate(sym))
      try {
        const coins = await sub.unwrap()
        const exact = coins.filter((c) => c.symbol.toLowerCase() === sym).sort((a, b) => (a.market_cap_rank ?? 1e9) - (b.market_cap_rank ?? 1e9))[0]
        next[sym] = exact ? { id: exact.id, symbol: exact.symbol.toLowerCase(), name: exact.name, image: exact.large } : null
      } catch {
        // Leave it pending; the user can retry once the rate limit clears.
      } finally {
        sub.unsubscribe()
      }
      setLookup({ ...next })
    }
    setBusy(null)
  }

  async function doImport(replace: boolean) {
    if (replace && existing && !(await confirmAction('Replace your portfolio?', `This deletes your ${existing} current lot(s) and keeps only the ${resolved.ok.length} imported. Watchlist and alerts stay.`, 'Replace'))) return
    dispatch(importLots({ lots: resolved.ok, replace }))
    dispatch(pushToast({ tone: 'success', text: `Imported ${resolved.ok.length} lot${resolved.ok.length === 1 ? '' : 's'}` }))
    router.replace('/')
  }

  return (
    <>
      <Card style={{ gap: S.md }} title="Import lots">
        <Text style={T.small}>Use a CSV exported from Pocket, or any file with these column names. coin_id is the CoinGecko id (e.g. bitcoin); without it, Pocket looks the symbol up.</Text>
        <Text style={[styles.code, styles.header]} selectable>
          {CSV_HEADER.join(',')}
        </Text>
        <Row gap={S.sm} style={{ flexWrap: 'wrap' }}>
          <Btn small icon="upload" label="Choose CSV file" onPress={pickFile} />
          {text ? <Btn small variant="ghost" label="Clear" onPress={() => (setText(''), setLookup({}))} /> : null}
        </Row>
        <Text style={T.label}>Or paste CSV</Text>
        <TextInput
          value={text}
          onChangeText={(t) => {
            setText(t)
            setLookup({})
          }}
          multiline
          placeholder={`coin_id,symbol,name,amount,price,currency,date,fee,note\nbitcoin,btc,Bitcoin,0.05,60000,usd,2024-03-01,2.5,`}
          placeholderTextColor={C.subtle}
          accessibilityLabel="CSV text"
          autoCapitalize="none"
          autoCorrect={false}
          style={styles.textarea}
        />
      </Card>

      {parsed ? (
        <Card style={{ gap: S.md }} title="Preview">
          {parsed.headerError ? (
            <Banner tone="warn" icon="alert">
              {parsed.headerError}
            </Banner>
          ) : (
            <>
              <Text style={T.body}>
                {resolved.ok.length} ready · {resolved.bad.length} with problems{resolved.pending.length ? ` · ${resolved.pending.length} symbol(s) to look up` : ''}
              </Text>
              {resolved.pending.length ? (
                <View style={{ gap: S.xs }}>
                  <Text style={T.small}>
                    Rows without coin_id need a lookup: {resolved.pending.map((s) => s.toUpperCase()).join(', ')}. Each is one CoinGecko search, done slowly to respect the free rate limit.
                  </Text>
                  <Btn small variant="secondary" icon="search" label={busy ? `Looking up ${busy}…` : 'Look up symbols'} busy={!!busy} onPress={resolveSymbols} style={{ alignSelf: 'flex-start' }} />
                </View>
              ) : null}
              {resolved.ok.slice(0, 8).map((l, i) => (
                <Text key={i} style={styles.code} numberOfLines={1}>
                  {l.date} · {l.amount} {l.coin.symbol.toUpperCase()} ({l.coin.id}) @ {l.price} {l.currency.toUpperCase()}
                </Text>
              ))}
              {resolved.ok.length > 8 ? <Text style={T.tiny}>…and {resolved.ok.length - 8} more</Text> : null}
              {resolved.bad.map((r) => (
                <Text key={r.line} style={[T.small, { color: C.down }]}>
                  Line {r.line}: {r.error}
                </Text>
              ))}
            </>
          )}
        </Card>
      ) : null}

      {resolved.ok.length ? (
        <Row gap={S.sm} style={{ flexWrap: 'wrap' }}>
          <Btn icon="plus" label={`Add ${resolved.ok.length} lot${resolved.ok.length === 1 ? '' : 's'}`} onPress={() => doImport(false)} style={{ flexGrow: 1 }} />
          {existing ? <Btn variant="secondary" label="Replace portfolio" onPress={() => doImport(true)} /> : null}
        </Row>
      ) : null}
    </>
  )
}

const styles = StyleSheet.create({
  preview: { backgroundColor: C.bg, borderRadius: R.md, padding: S.md, maxHeight: 260 },
  code: { fontFamily: mono, fontSize: 12, color: C.textDim },
  header: { backgroundColor: C.bg, borderRadius: R.sm, padding: S.sm },
  textarea: { minHeight: 140, backgroundColor: C.bg, color: C.text, borderWidth: 1, borderColor: C.lineStrong, borderRadius: R.md, padding: S.md, fontFamily: mono, fontSize: 12, textAlignVertical: 'top' },
})
