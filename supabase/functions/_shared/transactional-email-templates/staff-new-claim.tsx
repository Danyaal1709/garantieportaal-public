import * as React from 'npm:react@18.3.1'
import {
  Body, Button, Container, Head, Heading, Html, Preview, Section, Text,
} from 'npm:@react-email/components@0.0.22'
import type { TemplateEntry } from './registry.ts'
import {
  ADMIN_BASE_URL, SITE_NAME, brand, button, container, dataBox, dataLabel,
  dataRow, footer, h1, header, main, quote, text,
} from './_brand.ts'

interface Props {
  claimId?: string
  invoiceNumber?: string
  firstName?: string
  lastName?: string
  customerEmail?: string
  licensePlate?: string
  brand_?: string
  model?: string
  incidentDate?: string
  incidentCountry?: string
  description?: string
}

const StaffNewClaimEmail = ({
  claimId, invoiceNumber, firstName, lastName, customerEmail, licensePlate,
  brand_, model, incidentDate, incidentCountry, description,
}: Props) => (
  <Html lang="nl" dir="ltr">
    <Head />
    <Preview>Nieuwe claim ingediend — {invoiceNumber ?? ''}</Preview>
    <Body style={main}>
      <Container style={container}>
        <Section style={header}>
          <Text style={brand}>VOORBEELD — INTERNE NOTIFICATIE</Text>
        </Section>
        <Heading style={h1}>Nieuwe claim ingediend</Heading>
        <Section style={dataBox}>
          <Text style={dataRow}><span style={dataLabel}>Factuurnummer: </span>{invoiceNumber ?? '—'}</Text>
          <Text style={dataRow}><span style={dataLabel}>Klant: </span>{firstName ?? ''} {lastName ?? ''}</Text>
          <Text style={dataRow}><span style={dataLabel}>E-mail: </span>{customerEmail ?? '—'}</Text>
          <Text style={dataRow}><span style={dataLabel}>Kenteken: </span>{licensePlate ?? '—'}</Text>
          <Text style={dataRow}><span style={dataLabel}>Merk / model: </span>{brand_ ?? '—'} {model ?? ''}</Text>
          <Text style={dataRow}><span style={dataLabel}>Datum gebrek: </span>{incidentDate ?? '—'}</Text>
          <Text style={dataRow}><span style={dataLabel}>Land: </span>{incidentCountry ?? '—'}</Text>
        </Section>
        <Text style={text}><strong>Omschrijving:</strong></Text>
        <Text style={quote}>{description ?? ''}</Text>
        <Button href={`${ADMIN_BASE_URL}/admin/claim/${claimId ?? ''}`} style={button}>
          Open claim in dashboard
        </Button>
        <Text style={footer}>{SITE_NAME} — interne notificatie</Text>
      </Container>
    </Body>
  </Html>
)

export const template = {
  component: StaffNewClaimEmail,
  subject: (d: Record<string, any>) =>
    `Nieuwe claim — ${d.invoiceNumber ?? ''} (${d.licensePlate ?? ''})`,
  displayName: 'Medewerker — nieuwe claim',
  previewData: {
    claimId: '00000000-0000-0000-0000-000000000000',
    invoiceNumber: 'F-12345', firstName: 'Jan', lastName: 'de Vries',
    customerEmail: 'jan@example.com', licensePlate: '12-ABC-3',
    brand_: 'Volkswagen', model: 'Golf', incidentDate: '2026-04-10',
    incidentCountry: 'Nederland',
    description: 'Motorlampje brandt continu na onderhoudsbeurt.',
  },
} satisfies TemplateEntry
