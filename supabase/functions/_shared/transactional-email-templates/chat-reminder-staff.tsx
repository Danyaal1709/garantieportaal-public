import * as React from 'npm:react@18.3.1'
import {
  Body, Button, Container, Head, Heading, Html, Preview, Section, Text,
} from 'npm:@react-email/components@0.0.22'
import type { TemplateEntry } from './registry.ts'
import {
  ADMIN_BASE_URL, SITE_NAME, brand, button, container, dataBox, dataLabel, dataRow,
  footer, h1, header, main, text,
} from './_brand.ts'

interface Props {
  employeeName?: string
  invoiceNumber?: string
  firstName?: string
  lastName?: string
  licensePlate?: string
  appointmentDate?: string
  appointmentTime?: string
  chatUrl?: string
  claimId?: string
}

const ChatReminderStaffEmail = ({
  employeeName, invoiceNumber, firstName, lastName, licensePlate,
  appointmentDate, appointmentTime, chatUrl,
}: Props) => (
  <Html lang="nl" dir="ltr">
    <Head />
    <Preview>Chat-afspraak begint over 10 minuten — {invoiceNumber ?? ''}</Preview>
    <Body style={main}>
      <Container style={container}>
        <Section style={header}>
          <Text style={brand}>VOORBEELD — INTERNE NOTIFICATIE</Text>
        </Section>
        <Heading style={h1}>Chat-afspraak begint over 10 minuten</Heading>
        <Text style={text}>
          {employeeName ? `Hoi ${employeeName}, ` : ''}
          uw chat-afspraak met de klant begint over ongeveer 10 minuten.
        </Text>
        <Section style={dataBox}>
          <Text style={dataRow}><span style={dataLabel}>Datum: </span><strong>{appointmentDate ?? '—'}</strong></Text>
          <Text style={dataRow}><span style={dataLabel}>Tijd: </span><strong>{appointmentTime ?? '—'}</strong></Text>
          <Text style={dataRow}><span style={dataLabel}>Factuurnummer: </span>{invoiceNumber ?? '—'}</Text>
          <Text style={dataRow}><span style={dataLabel}>Klant: </span>{firstName ?? ''} {lastName ?? ''}</Text>
          <Text style={dataRow}><span style={dataLabel}>Kenteken: </span>{licensePlate ?? '—'}</Text>
        </Section>
        <Button href={chatUrl ?? '#'} style={button}>Open chat in dashboard</Button>
        <Text style={footer}>{SITE_NAME} — interne notificatie</Text>
      </Container>
    </Body>
  </Html>
)

export const template = {
  component: ChatReminderStaffEmail,
  subject: (d: Record<string, any>) =>
    `Chat-afspraak over 10 min — ${d.appointmentTime ?? ''} (${d.invoiceNumber ?? ''})`,
  displayName: 'Medewerker — chat-herinnering (10 min)',
  previewData: {
    employeeName: 'Medewerker Twee', invoiceNumber: 'F-12345', firstName: 'Jan', lastName: 'de Vries',
    licensePlate: '12-ABC-3', appointmentDate: 'donderdag 1 mei 2026', appointmentTime: '11:30',
    chatUrl: `${ADMIN_BASE_URL}/admin/claim/abc`,
  },
} satisfies TemplateEntry
