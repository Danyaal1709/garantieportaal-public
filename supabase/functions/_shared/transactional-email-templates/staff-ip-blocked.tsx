import * as React from 'npm:react@18.3.1'
import {
  Body, Container, Head, Heading, Html, Preview, Section, Text,
} from 'npm:@react-email/components@0.0.22'
import type { TemplateEntry } from './registry.ts'
import {
  SITE_NAME, brand, container, dataBox, dataLabel, dataRow, footer, h1,
  header, main, text,
} from './_brand.ts'

interface Props {
  ipAddress?: string
  attemptCount?: number
  triggeredRules?: string[]
}

const StaffIpBlockedEmail = ({ ipAddress, attemptCount, triggeredRules }: Props) => (
  <Html lang="nl" dir="ltr">
    <Head />
    <Preview>Beveiligingsmelding — IP geblokkeerd</Preview>
    <Body style={main}>
      <Container style={container}>
        <Section style={header}>
          <Text style={brand}>VOORBEELD — BEVEILIGING</Text>
        </Section>
        <Heading style={h1}>IP-adres geblokkeerd</Heading>
        <Text style={text}>
          Een IP-adres is automatisch geblokkeerd na herhaalde verdachte
          claim-pogingen. Geen actie vereist — dit bericht is ter informatie.
        </Text>
        <Section style={dataBox}>
          <Text style={dataRow}><span style={dataLabel}>IP-adres: </span>{ipAddress ?? '—'}</Text>
          <Text style={dataRow}><span style={dataLabel}>Aantal pogingen (laatste uur): </span>{attemptCount ?? 0}</Text>
        </Section>
        <Text style={text}><strong>Getriggerde regels:</strong></Text>
        <ul style={{ fontSize: '14px', color: '#141414', lineHeight: '1.6', paddingLeft: '20px' }}>
          {(triggeredRules ?? []).map((r, i) => (
            <li key={i}>{r}</li>
          ))}
        </ul>
        <Text style={footer}>{SITE_NAME} — automatische beveiligingsmelding</Text>
      </Container>
    </Body>
  </Html>
)

export const template = {
  component: StaffIpBlockedEmail,
  subject: (d: Record<string, any>) =>
    `Beveiliging — IP geblokkeerd (${d.ipAddress ?? 'onbekend'})`,
  displayName: 'Medewerker — IP geblokkeerd',
  previewData: {
    ipAddress: '203.0.113.42', attemptCount: 7,
    triggeredRules: [
      'Herhalende tekens in claimomschrijving',
      'E-mailadres heeft >=3 claims in 24u',
    ],
  },
} satisfies TemplateEntry
