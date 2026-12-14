import * as React from 'npm:react@18.3.1'
import {
  Body, Button, Container, Head, Heading, Html, Preview, Section, Text,
} from 'npm:@react-email/components@0.0.22'
import type { TemplateEntry } from './registry.ts'
import {
  ADMIN_BASE_URL, SITE_NAME, brand, button, container, dataBox, dataLabel,
  dataRow, footer, h1, header, main, text,
} from './_brand.ts'

interface Props {
  assigneeName?: string
  claimId?: string
  invoiceNumber?: string
  customerName?: string
  licensePlate?: string
  daysSinceUpdate?: number
  lastPublicUpdateAt?: string
}

const StaffClaimStaleReminderEmail = ({
  assigneeName, claimId, invoiceNumber, customerName, licensePlate, daysSinceUpdate, lastPublicUpdateAt,
}: Props) => (
  <Html lang="nl" dir="ltr">
    <Head />
    <Preview>Herinnering: claim heeft al meerdere dagen geen klantupdate</Preview>
    <Body style={main}>
      <Container style={container}>
        <Section style={header}>
          <Text style={brand}>VOORBEELD — INTERNE HERINNERING</Text>
        </Section>
        <Heading style={h1}>Garantieclaim vraagt om update</Heading>
        <Text style={text}>Hallo {assigneeName ?? 'collega'},</Text>
        <Text style={text}>
          Deze claim staat nog open en de klant heeft al ongeveer {daysSinceUpdate ?? 3}
          dagen geen publieke update ontvangen. Controleer de claim en plaats waar nodig
          een update voor de klant.
        </Text>
        <Section style={dataBox}>
          <Text style={dataRow}><span style={dataLabel}>Factuurnummer: </span>{invoiceNumber ?? '—'}</Text>
          <Text style={dataRow}><span style={dataLabel}>Klant: </span>{customerName ?? '—'}</Text>
          <Text style={dataRow}><span style={dataLabel}>Kenteken: </span>{licensePlate ?? '—'}</Text>
          <Text style={dataRow}><span style={dataLabel}>Laatste klantupdate: </span>{lastPublicUpdateAt ?? '—'}</Text>
        </Section>
        <Button href={`${ADMIN_BASE_URL}/admin/claim/${claimId ?? ''}`} style={button}>
          Open claim in dashboard
        </Button>
        <Text style={footer}>{SITE_NAME} — interne herinnering</Text>
      </Container>
    </Body>
  </Html>
)

export const template = {
  component: StaffClaimStaleReminderEmail,
  subject: (d: Record<string, any>) =>
    `Herinnering garantieclaim — ${d.invoiceNumber ?? ''}`,
  displayName: 'Medewerker — claim zonder klantupdate',
  previewData: {
    assigneeName: 'Medewerker Twee',
    claimId: '00000000-0000-0000-0000-000000000000',
    invoiceNumber: 'F-12345',
    customerName: 'Jan de Vries',
    licensePlate: '12-ABC-3',
    daysSinceUpdate: 3,
    lastPublicUpdateAt: '07-07-2026 10:30',
  },
} satisfies TemplateEntry
