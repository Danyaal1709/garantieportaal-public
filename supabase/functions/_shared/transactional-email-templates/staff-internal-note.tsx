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
  authorEmail?: string
  noteText?: string
}

const StaffInternalNoteEmail = ({
  claimId, invoiceNumber, firstName, lastName, licensePlate, authorEmail, noteText,
}: Props) => (
  <Html lang="nl" dir="ltr">
    <Head />
    <Preview>Nieuwe interne notitie — {invoiceNumber ?? ''}</Preview>
    <Body style={main}>
      <Container style={container}>
        <Section style={header}>
          <Text style={brand}>VOORBEELD — INTERNE NOTIFICATIE</Text>
        </Section>
        <Heading style={h1}>Nieuwe interne notitie</Heading>
        <Section style={dataBox}>
          <Text style={dataRow}><span style={dataLabel}>Factuurnummer: </span>{invoiceNumber ?? '—'}</Text>
          <Text style={dataRow}><span style={dataLabel}>Klant: </span>{firstName ?? ''} {lastName ?? ''}</Text>
          <Text style={dataRow}><span style={dataLabel}>Kenteken: </span>{licensePlate ?? '—'}</Text>
          <Text style={dataRow}><span style={dataLabel}>Geplaatst door: </span>{authorEmail ?? '—'}</Text>
        </Section>
        <Text style={text}><strong>Notitie:</strong></Text>
        <Text style={quote}>{noteText ?? ''}</Text>
        <Button href={`${ADMIN_BASE_URL}/admin/claim/${claimId ?? ''}`} style={button}>
          Open claim in dashboard
        </Button>
        <Text style={footer}>{SITE_NAME} — interne notificatie</Text>
      </Container>
    </Body>
  </Html>
)

export const template = {
  component: StaffInternalNoteEmail,
  subject: (d: Record<string, any>) =>
    `Interne notitie — ${d.invoiceNumber ?? ''} (${d.licensePlate ?? ''})`,
  displayName: 'Medewerker — interne notitie',
  previewData: {
    claimId: '00000000-0000-0000-0000-000000000000',
    invoiceNumber: 'F-12345', firstName: 'Jan', lastName: 'de Vries',
    licensePlate: '12-ABC-3', authorEmail: 'medewerker3@example.com',
    noteText: 'Klant heeft telefonisch toegelicht dat het probleem al voor aankoop bestond.',
  },
} satisfies TemplateEntry
