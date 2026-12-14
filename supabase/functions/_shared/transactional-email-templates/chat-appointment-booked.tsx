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
  claimId?: string
  invoiceNumber?: string
  firstName?: string
  lastName?: string
  licensePlate?: string
  appointmentDate?: string
  appointmentTime?: string
}

const ChatAppointmentBookedEmail = ({
  claimId, invoiceNumber, firstName, lastName, licensePlate, appointmentDate, appointmentTime,
}: Props) => (
  <Html lang="nl" dir="ltr">
    <Head />
    <Preview>Nieuwe chat-afspraak — {invoiceNumber ?? ''}</Preview>
    <Body style={main}>
      <Container style={container}>
        <Section style={header}>
          <Text style={brand}>VOORBEELD — INTERNE NOTIFICATIE</Text>
        </Section>
        <Heading style={h1}>Nieuwe chat-afspraak ingepland</Heading>
        <Text style={text}>
          De klant heeft een chat-afspraak ingepland voor uw claim.
        </Text>
        <Section style={dataBox}>
          <Text style={dataRow}><span style={dataLabel}>Datum: </span><strong>{appointmentDate ?? '—'}</strong></Text>
          <Text style={dataRow}><span style={dataLabel}>Tijd: </span><strong>{appointmentTime ?? '—'}</strong></Text>
          <Text style={dataRow}><span style={dataLabel}>Factuurnummer: </span>{invoiceNumber ?? '—'}</Text>
          <Text style={dataRow}><span style={dataLabel}>Klant: </span>{firstName ?? ''} {lastName ?? ''}</Text>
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
  component: ChatAppointmentBookedEmail,
  subject: (d: Record<string, any>) =>
    `Nieuwe chat-afspraak — ${d.appointmentDate ?? ''} ${d.appointmentTime ?? ''} (${d.invoiceNumber ?? ''})`,
  displayName: 'Medewerker — chat-afspraak geboekt',
  previewData: {
    claimId: '00000000-0000-0000-0000-000000000000',
    invoiceNumber: 'F-12345', firstName: 'Jan', lastName: 'de Vries',
    licensePlate: '12-ABC-3', appointmentDate: '02-05-2026', appointmentTime: '11:30',
  },
} satisfies TemplateEntry
