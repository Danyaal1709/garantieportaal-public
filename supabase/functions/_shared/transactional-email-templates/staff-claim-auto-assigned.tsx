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
  hoursWaited?: number
}

const StaffClaimAutoAssignedEmail = ({
  assigneeName, claimId, invoiceNumber, customerName, licensePlate, hoursWaited,
}: Props) => (
  <Html lang="nl" dir="ltr">
    <Head />
    <Preview>Er is automatisch een claim aan jou toegewezen</Preview>
    <Body style={main}>
      <Container style={container}>
        <Section style={header}>
          <Text style={brand}>VOORBEELD — INTERNE NOTIFICATIE</Text>
        </Section>
        <Heading style={h1}>Claim automatisch aan jou toegewezen</Heading>
        <Text style={text}>Hallo {assigneeName ?? 'collega'},</Text>
        <Text style={text}>
          Deze claim stond al {hoursWaited ?? 24} uur open zonder behandelaar
          en is daarom automatisch aan jou toegewezen.
        </Text>
        <Section style={dataBox}>
          <Text style={dataRow}><span style={dataLabel}>Factuurnummer: </span>{invoiceNumber ?? '—'}</Text>
          <Text style={dataRow}><span style={dataLabel}>Klant: </span>{customerName ?? '—'}</Text>
          <Text style={dataRow}><span style={dataLabel}>Kenteken: </span>{licensePlate ?? '—'}</Text>
        </Section>
        <Button href={`${ADMIN_BASE_URL}/admin/claim/${claimId ?? ''}`} style={button}>
          Open claim in dashboard
        </Button>
        <Text style={footer}>{SITE_NAME} — interne notificatie</Text>
      </Container>
    </Body>
  </Html>
)

export const template = {
  component: StaffClaimAutoAssignedEmail,
  subject: (d: Record<string, any>) =>
    `Claim automatisch toegewezen — ${d.invoiceNumber ?? ''}`,
  displayName: 'Medewerker — claim automatisch toegewezen',
  previewData: {
    assigneeName: 'Medewerker Twee',
    claimId: '00000000-0000-0000-0000-000000000000',
    invoiceNumber: 'F-12345',
    customerName: 'Jan de Vries',
    licensePlate: '12-ABC-3',
    hoursWaited: 24,
  },
} satisfies TemplateEntry
