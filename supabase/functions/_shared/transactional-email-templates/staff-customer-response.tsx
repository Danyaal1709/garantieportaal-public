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
  licensePlate?: string
  responseText?: string
  attachmentCount?: number
}

const StaffCustomerResponseEmail = ({
  claimId, invoiceNumber, firstName, lastName, licensePlate, responseText, attachmentCount,
}: Props) => (
  <Html lang="nl" dir="ltr">
    <Head />
    <Preview>Klantreactie ontvangen — {invoiceNumber ?? ''}</Preview>
    <Body style={main}>
      <Container style={container}>
        <Section style={header}>
          <Text style={brand}>VOORBEELD — INTERNE NOTIFICATIE</Text>
        </Section>
        <Heading style={h1}>Klant heeft aanvullende informatie gestuurd</Heading>
        <Section style={dataBox}>
          <Text style={dataRow}><span style={dataLabel}>Factuurnummer: </span>{invoiceNumber ?? '—'}</Text>
          <Text style={dataRow}><span style={dataLabel}>Klant: </span>{firstName ?? ''} {lastName ?? ''}</Text>
          <Text style={dataRow}><span style={dataLabel}>Kenteken: </span>{licensePlate ?? '—'}</Text>
          <Text style={dataRow}><span style={dataLabel}>Bijlagen: </span>{attachmentCount ?? 0}</Text>
        </Section>
        <Text style={text}><strong>Bericht klant:</strong></Text>
        <Text style={quote}>{responseText ?? ''}</Text>
        <Button href={`${ADMIN_BASE_URL}/admin/claim/${claimId ?? ''}`} style={button}>
          Open claim in dashboard
        </Button>
        <Text style={footer}>{SITE_NAME} — interne notificatie</Text>
      </Container>
    </Body>
  </Html>
)

export const template = {
  component: StaffCustomerResponseEmail,
  subject: (d: Record<string, any>) =>
    `Klantreactie — ${d.invoiceNumber ?? ''} (${d.licensePlate ?? ''})`,
  displayName: 'Medewerker — klantreactie ontvangen',
  previewData: {
    claimId: '00000000-0000-0000-0000-000000000000',
    invoiceNumber: 'F-12345', firstName: 'Jan', lastName: 'de Vries',
    licensePlate: '12-ABC-3', attachmentCount: 2,
    responseText: 'Hierbij de gevraagde foto en de aankoopbon.',
  },
} satisfies TemplateEntry
