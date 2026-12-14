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
  employeeName?: string
  appointmentDate?: string
  appointmentTime?: string
  location?: string
  customerNotes?: string
  googleEventLink?: string
}

const AftersalesAppointmentBookedStaffEmail = ({
  claimId, invoiceNumber, firstName, lastName, licensePlate, employeeName,
  appointmentDate, appointmentTime, location, customerNotes, googleEventLink,
}: Props) => (
  <Html lang="nl" dir="ltr">
    <Head />
    <Preview>Aftersales-afspraak ingepland — {invoiceNumber ?? ''}</Preview>
    <Body style={main}>
      <Container style={container}>
        <Section style={header}>
          <Text style={brand}>VOORBEELD — INTERNE NOTIFICATIE</Text>
        </Section>
        <Heading style={h1}>Aftersales-afspraak ingepland</Heading>
        <Text style={text}>
          Er is een aftersales-afspraak ingepland. Controleer de afspraak voor de zekerheid in Google Agenda.
        </Text>
        <Section style={dataBox}>
          <Text style={dataRow}><span style={dataLabel}>Datum: </span><strong>{appointmentDate ?? '-'}</strong></Text>
          <Text style={dataRow}><span style={dataLabel}>Tijd: </span><strong>{appointmentTime ?? '-'}</strong></Text>
          <Text style={dataRow}><span style={dataLabel}>Locatie: </span>{location ?? '-'}</Text>
          <Text style={dataRow}><span style={dataLabel}>Medewerker: </span>{employeeName ?? '-'}</Text>
          <Text style={dataRow}><span style={dataLabel}>Factuurnummer: </span>{invoiceNumber ?? '-'}</Text>
          <Text style={dataRow}><span style={dataLabel}>Klant: </span>{firstName ?? ''} {lastName ?? ''}</Text>
          <Text style={dataRow}><span style={dataLabel}>Kenteken: </span>{licensePlate ?? '-'}</Text>
        </Section>
        {customerNotes && (
          <Section style={dataBox}>
            <Text style={dataRow}><span style={dataLabel}>Notitie klant: </span>{customerNotes}</Text>
          </Section>
        )}
        {googleEventLink && (
          <Button href={googleEventLink} style={button}>
            Bekijk in Google Agenda
          </Button>
        )}
        <Text style={{ ...text, marginTop: '16px' }}>
          <a href={`${ADMIN_BASE_URL}/admin/claim/${claimId ?? ''}`}>Open claim in dashboard</a>
        </Text>
        <Text style={footer}>{SITE_NAME} — interne notificatie</Text>
      </Container>
    </Body>
  </Html>
)

export const template = {
  component: AftersalesAppointmentBookedStaffEmail,
  subject: (d: Record<string, any>) =>
    `Aftersales-afspraak ingepland — ${d.appointmentDate ?? ''} ${d.appointmentTime ?? ''} (${d.invoiceNumber ?? ''})`,
  displayName: 'Medewerker — aftersales-afspraak geboekt',
  previewData: {
    claimId: '00000000-0000-0000-0000-000000000000',
    invoiceNumber: 'F-12345',
    firstName: 'Jan',
    lastName: 'de Vries',
    licensePlate: '12-ABC-3',
    employeeName: 'Medewerker Twee',
    appointmentDate: '02-05-2026',
    appointmentTime: '11:30',
    location: 'VOORBEELD Aftersales, Voorbeeldstraat 1, 1234 AB Voorbeeldstad',
    customerNotes: 'Klant wil graag de remmen laten controleren.',
    googleEventLink: 'https://calendar.google.com',
  },
} satisfies TemplateEntry
